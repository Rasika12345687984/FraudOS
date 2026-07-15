from typing import List, Optional, Tuple
from datetime import datetime
from sqlalchemy import and_, desc, asc
from sqlalchemy.orm import Session
from app.models.models import Transaction, Device, Location, Bank, Merchant
from app.schemas.transaction import TransactionCreate
from app.repositories.base import CRUDBase

class CRUDTransaction(CRUDBase[Transaction, TransactionCreate, Any := None]):
    def create_transaction(self, db: Session, *, obj_in: TransactionCreate) -> Transaction:
        # 1. Resolve Sender Bank
        sender_bank = db.query(Bank).filter(Bank.ifsc_prefix == obj_in.sender_ifsc_prefix).first()
        if not sender_bank:
            sender_bank = Bank(
                bank_name=obj_in.sender_bank_name,
                ifsc_prefix=obj_in.sender_ifsc_prefix,
                fraud_rate=0.0,
                total_transactions=1,
                status="Active"
            )
            db.add(sender_bank)
            db.flush()  # Get ID without committing
        else:
            sender_bank.total_transactions += 1

        # 2. Resolve Receiver Bank
        receiver_bank = db.query(Bank).filter(Bank.ifsc_prefix == obj_in.receiver_ifsc_prefix).first()
        if not receiver_bank:
            receiver_bank = Bank(
                bank_name=obj_in.receiver_bank_name,
                ifsc_prefix=obj_in.receiver_ifsc_prefix,
                fraud_rate=0.0,
                total_transactions=1,
                status="Active"
            )
            db.add(receiver_bank)
            db.flush()
        else:
            receiver_bank.total_transactions += 1

        # 3. Resolve Device
        device = db.query(Device).filter(Device.device_fingerprint == obj_in.device_fingerprint).first()
        if not device:
            device = Device(
                device_fingerprint=obj_in.device_fingerprint,
                os=obj_in.device_os,
                os_version=obj_in.device_os_version,
                brand=obj_in.device_brand,
                model=obj_in.device_model,
                is_rooted_or_jailbroken=obj_in.is_rooted_or_jailbroken,
                is_emulator=obj_in.is_emulator,
                ip_address=obj_in.ip_address
            )
            db.add(device)
            db.flush()
        else:
            # Update IP and model details if changed
            if obj_in.ip_address:
                device.ip_address = obj_in.ip_address

        # 4. Resolve Location (approximate by city and state to avoid duplicate location spamming)
        location = db.query(Location).filter(
            and_(
                Location.city == obj_in.city,
                Location.state == obj_in.state
            )
        ).first()
        if not location:
            location = Location(
                latitude=obj_in.latitude,
                longitude=obj_in.longitude,
                city=obj_in.city,
                state=obj_in.state,
                country=obj_in.country
            )
            db.add(location)
            db.flush()

        # 5. Resolve Merchant if applicable
        merchant_id = None
        if obj_in.is_merchant_txn:
            merchant = db.query(Merchant).filter(Merchant.upi_id == obj_in.receiver_upi_id).first()
            if not merchant:
                mcc = obj_in.merchant_category_code or "0000"
                merchant = Merchant(
                    merchant_name=obj_in.merchant_name or obj_in.receiver_upi_id.split('@')[0],
                    merchant_category_code=mcc,
                    upi_id=obj_in.receiver_upi_id,
                    fraud_rate=0.0,
                    chargeback_rate=0.0,
                    risk_level="Low"
                )
                db.add(merchant)
                db.flush()
            merchant_id = merchant.id

        # 6. Create Transaction
        db_obj = Transaction(
            transaction_ref=obj_in.transaction_ref,
            sender_upi_id=obj_in.sender_upi_id,
            receiver_upi_id=obj_in.receiver_upi_id,
            amount=obj_in.amount,
            timestamp=obj_in.timestamp,
            status=obj_in.status,
            failure_reason=obj_in.failure_reason,
            channel=obj_in.channel,
            device_id=device.id,
            merchant_id=merchant_id,
            location_id=location.id,
            sender_bank_id=sender_bank.id,
            receiver_bank_id=receiver_bank.id,
            is_fraud=False,  # Evaluated later by ML & rules
            fraud_probability=0.0,
            rule_risk_score=0.0,
            ml_risk_score=0.0,
            final_risk_score=0.0
        )
        db.add(db_obj)
        db.commit()
        db.refresh(db_obj)
        return db_obj

    def get_transactions_filtered(
        self,
        db: Session,
        *,
        skip: int = 0,
        limit: int = 100,
        sender_upi_id: Optional[str] = None,
        receiver_upi_id: Optional[str] = None,
        status: Optional[str] = None,
        is_fraud: Optional[bool] = None,
        min_amount: Optional[float] = None,
        max_amount: Optional[float] = None,
        start_date: Optional[datetime] = None,
        end_date: Optional[datetime] = None
    ) -> Tuple[List[Transaction], int]:
        query = db.query(Transaction)

        if sender_upi_id:
            query = query.filter(Transaction.sender_upi_id.ilike(f"%{sender_upi_id}%"))
        if receiver_upi_id:
            query = query.filter(Transaction.receiver_upi_id.ilike(f"%{receiver_upi_id}%"))
        if status:
            query = query.filter(Transaction.status == status)
        if is_fraud is not None:
            query = query.filter(Transaction.is_fraud == is_fraud)
        if min_amount is not None:
            query = query.filter(Transaction.amount >= min_amount)
        if max_amount is not None:
            query = query.filter(Transaction.amount <= max_amount)
        if start_date:
            query = query.filter(Transaction.timestamp >= start_date)
        if end_date:
            query = query.filter(Transaction.timestamp <= end_date)

        total = query.count()
        results = query.order_by(desc(Transaction.timestamp)).offset(skip).limit(limit).all()
        return results, total

transaction_repo = CRUDTransaction(Transaction)
