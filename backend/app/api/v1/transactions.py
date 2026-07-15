import io
from datetime import datetime
from typing import List, Optional
from fastapi import APIRouter, Depends, HTTPException, UploadFile, File, BackgroundTasks, status
from sqlalchemy.orm import Session
import pandas as pd

from app.core.database import get_db
from app.schemas.transaction import TransactionCreate, TransactionOut, BulkUploadResult
from app.repositories.transaction import transaction_repo
from app.services.auth import RoleChecker, get_current_user
from app.services.fraud_detector import fraud_detection_service
from app.models.models import User, Transaction
from app.core.logging import logger

router = APIRouter()

# Role checkers
write_checker = RoleChecker(allowed_roles=["Admin", "Fraud Analyst", "Bank Officer"])

@router.get("/", response_model=List[TransactionOut])
def read_transactions(
    skip: int = 0,
    limit: int = 100,
    sender_upi_id: Optional[str] = None,
    receiver_upi_id: Optional[str] = None,
    status: Optional[str] = None,
    is_fraud: Optional[bool] = None,
    min_amount: Optional[float] = None,
    max_amount: Optional[float] = None,
    start_date: Optional[str] = None,
    end_date: Optional[str] = None,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user)
):
    # Parse date strings if supplied
    parsed_start = None
    parsed_end = None
    if start_date:
        try:
            parsed_start = datetime.fromisoformat(start_date)
        except ValueError:
            raise HTTPException(status_code=400, detail="Invalid start_date format. Use ISO format.")
    if end_date:
        try:
            parsed_end = datetime.fromisoformat(end_date)
        except ValueError:
            raise HTTPException(status_code=400, detail="Invalid end_date format. Use ISO format.")

    txs, total = transaction_repo.get_transactions_filtered(
        db,
        skip=skip,
        limit=limit,
        sender_upi_id=sender_upi_id,
        receiver_upi_id=receiver_upi_id,
        status=status,
        is_fraud=is_fraud,
        min_amount=min_amount,
        max_amount=max_amount,
        start_date=parsed_start,
        end_date=parsed_end
    )
    return txs

@router.post("/", response_model=TransactionOut, status_code=status.HTTP_201_CREATED)
def create_manual_transaction(
    transaction_in: TransactionCreate,
    db: Session = Depends(get_db),
    current_user: User = Depends(write_checker)
):
    # Check for duplicate transaction ref
    existing = db.query(Transaction).filter(Transaction.transaction_ref == transaction_in.transaction_ref).first()
    if existing:
        raise HTTPException(status_code=400, detail="Transaction reference already exists")

    # 1. Create Transaction (resolves Device, Bank, Location, Merchant)
    tx = transaction_repo.create_transaction(db, obj_in=transaction_in)
    
    # 2. Evaluate Fraud & Risk Scores (ML + Rules)
    tx_evaluated = fraud_detection_service.evaluate_transaction(db, tx, transaction_in)
    
    return tx_evaluated


def process_bulk_csv(file_content: bytes, db: Session) -> BulkUploadResult:
    try:
        # Load CSV using Pandas
        df = pd.read_csv(io.BytesIO(file_content))
        logger.info(f"Loaded CSV with {len(df)} rows")
        
        # Verify required columns are present
        required_cols = [
            "transaction_ref", "sender_upi_id", "receiver_upi_id", "amount", 
            "timestamp", "device_fingerprint", "device_os", "latitude", "longitude",
            "city", "state", "sender_bank_name", "sender_ifsc_prefix",
            "receiver_bank_name", "receiver_ifsc_prefix"
        ]
        missing = [col for col in required_cols if col not in df.columns]
        if missing:
            return BulkUploadResult(
                success=False,
                total_records=len(df),
                inserted_records=0,
                fraud_detected=0,
                errors=[f"Missing columns: {missing}"]
            )

        inserted = 0
        fraud_count = 0
        errors = []

        for index, row in df.iterrows():
            try:
                # Deduplicate check
                ref = str(row["transaction_ref"])
                existing = db.query(Transaction).filter(Transaction.transaction_ref == ref).first()
                if existing:
                    errors.append(f"Row {index}: Ref {ref} already exists.")
                    continue
                
                # Check optional merchant columns
                is_merchant = False
                if "is_merchant_txn" in df.columns:
                    is_merchant = bool(row["is_merchant_txn"])
                elif row["receiver_upi_id"].endswith("@merchant") or "merchant" in str(row["receiver_upi_id"]).lower():
                    is_merchant = True

                # Parse timestamp
                try:
                    ts = pd.to_datetime(row["timestamp"])
                    if pd.isnull(ts):
                        ts = datetime.utcnow()
                    else:
                        ts = ts.to_pydatetime()
                except Exception:
                    ts = datetime.utcnow()

                txn_in = TransactionCreate(
                    transaction_ref=ref,
                    sender_upi_id=str(row["sender_upi_id"]),
                    receiver_upi_id=str(row["receiver_upi_id"]),
                    amount=float(row["amount"]),
                    timestamp=ts,
                    status=str(row.get("status", "Success")),
                    failure_reason=str(row["failure_reason"]) if not pd.isna(row.get("failure_reason")) else None,
                    channel=str(row.get("channel", "UPI Mobile App")),
                    device_fingerprint=str(row["device_fingerprint"]),
                    device_os=str(row["device_os"]),
                    device_os_version=str(row["device_os_version"]) if not pd.isna(row.get("device_os_version")) else None,
                    device_brand=str(row["device_brand"]) if not pd.isna(row.get("device_brand")) else None,
                    device_model=str(row["device_model"]) if not pd.isna(row.get("device_model")) else None,
                    is_rooted_or_jailbroken=bool(row.get("is_rooted_or_jailbroken", False)),
                    is_emulator=bool(row.get("is_emulator", False)),
                    ip_address=str(row.get("ip_address", "192.168.1.1")),
                    latitude=float(row["latitude"]),
                    longitude=float(row["longitude"]),
                    city=str(row["city"]),
                    state=str(row["state"]),
                    country=str(row.get("country", "India")),
                    sender_bank_name=str(row["sender_bank_name"]),
                    sender_ifsc_prefix=str(row["sender_ifsc_prefix"]),
                    receiver_bank_name=str(row["receiver_bank_name"]),
                    receiver_ifsc_prefix=str(row["receiver_ifsc_prefix"]),
                    is_merchant_txn=is_merchant,
                    merchant_name=str(row["merchant_name"]) if not pd.isna(row.get("merchant_name")) else None,
                    merchant_category_code=str(row["merchant_category_code"]) if not pd.isna(row.get("merchant_category_code")) else None
                )

                # Create and evaluate
                tx = transaction_repo.create_transaction(db, obj_in=txn_in)
                tx_evaluated = fraud_detection_service.evaluate_transaction(db, tx, txn_in)
                inserted += 1
                if tx_evaluated.is_fraud:
                    fraud_count += 1

            except Exception as row_error:
                errors.append(f"Row {index} failed: {str(row_error)}")
                logger.error(f"Row {index} failed: {str(row_error)}")

        return BulkUploadResult(
            success=True,
            total_records=len(df),
            inserted_records=inserted,
            fraud_detected=fraud_count,
            errors=errors[:100]  # cap errors reported to first 100
        )
    except Exception as e:
        logger.error(f"Failed to process bulk upload: {str(e)}")
        return BulkUploadResult(
            success=False,
            total_records=0,
            inserted_records=0,
            fraud_detected=0,
            errors=[f"Global parse failure: {str(e)}"]
        )

@router.post("/import", response_model=BulkUploadResult)
def upload_transactions_csv(
    file: UploadFile = File(...),
    db: Session = Depends(get_db),
    current_user: User = Depends(write_checker)
):
    if not file.filename.endswith(".csv"):
        raise HTTPException(status_code=400, detail="Only CSV uploads are supported")
    
    try:
        content = file.file.read()
        return process_bulk_csv(content, db)
    except Exception as e:
        raise HTTPException(status_code=500, detail=f"CSV ingestion failed: {str(e)}")
