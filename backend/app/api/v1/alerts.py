from typing import List, Optional
from fastapi import APIRouter, Depends, HTTPException, status
from sqlalchemy.orm import Session

from app.core.database import get_db
from app.schemas.alert import FraudAlertOut, AlertUpdate
from app.repositories.alert import alert_repo
from app.services.auth import RoleChecker, get_current_user
from app.models.models import User, FraudAlert

router = APIRouter()

# Role checks
analyst_checker = RoleChecker(allowed_roles=["Admin", "Fraud Analyst"])

@router.get("/", response_model=List[FraudAlertOut])
def read_alerts(
    skip: int = 0,
    limit: int = 100,
    status: Optional[str] = None,
    min_risk: Optional[float] = None,
    max_risk: Optional[float] = None,
    analyst_id: Optional[str] = None,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user)
):
    alerts, total = alert_repo.get_alerts_filtered(
        db,
        skip=skip,
        limit=limit,
        status=status,
        min_risk=min_risk,
        max_risk=max_risk,
        analyst_id=analyst_id
    )
    
    # Flatten database output slightly to map it into FraudAlertOut fields
    results = []
    for a in alerts:
        out = FraudAlertOut.model_validate(a)
        # Populate transaction fields
        if a.transaction:
            out.transaction_ref = a.transaction.transaction_ref
            out.sender_upi_id = a.transaction.sender_upi_id
            out.receiver_upi_id = a.transaction.receiver_upi_id
            out.amount = float(a.transaction.amount)
            out.transaction_timestamp = a.transaction.timestamp
            
            if a.transaction.location:
                out.city = a.transaction.location.city
                out.state = a.transaction.location.state
            if a.transaction.device:
                out.device_fingerprint = a.transaction.device.device_fingerprint
            if a.transaction.merchant:
                out.merchant_name = a.transaction.merchant.merchant_name
        results.append(out)

    return results

@router.put("/{alert_id}", response_model=FraudAlertOut)
def update_alert(
    alert_id: int,
    alert_in: AlertUpdate,
    db: Session = Depends(get_db),
    current_user: User = Depends(analyst_checker)
):
    # Assign current analyst's ID as the handler if not already assigned or updating status
    updated = alert_repo.update_alert_status(
        db,
        alert_id=alert_id,
        analyst_id=current_user.id,
        alert_in=alert_in
    )
    if not updated:
        raise HTTPException(status_code=404, detail="Alert not found")
        
    out = FraudAlertOut.model_validate(updated)
    if updated.transaction:
        out.transaction_ref = updated.transaction.transaction_ref
        out.sender_upi_id = updated.transaction.sender_upi_id
        out.receiver_upi_id = updated.transaction.receiver_upi_id
        out.amount = float(updated.transaction.amount)
        out.transaction_timestamp = updated.transaction.timestamp
        if updated.transaction.location:
            out.city = updated.transaction.location.city
            out.state = updated.transaction.location.state
        if updated.transaction.device:
            out.device_fingerprint = updated.transaction.device.device_fingerprint
        if updated.transaction.merchant:
            out.merchant_name = updated.transaction.merchant.merchant_name
            
    return out
