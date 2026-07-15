from typing import List, Optional, Tuple
from datetime import datetime
from sqlalchemy import desc
from sqlalchemy.orm import Session, joinedload
from app.models.models import FraudAlert, Transaction, Location, Device, Merchant
from app.schemas.alert import AlertUpdate
from app.repositories.base import CRUDBase

class CRUDAlert(CRUDBase[FraudAlert, Any := None, AlertUpdate]):
    def get_alerts_filtered(
        self,
        db: Session,
        *,
        skip: int = 0,
        limit: int = 100,
        status: Optional[str] = None,
        min_risk: Optional[float] = None,
        max_risk: Optional[float] = None,
        analyst_id: Optional[str] = None
    ) -> Tuple[List[FraudAlert], int]:
        # Perform joins to get details in one query for UI dashboards
        query = db.query(FraudAlert).options(
            joinedload(FraudAlert.transaction).joinedload(Transaction.location),
            joinedload(FraudAlert.transaction).joinedload(Transaction.device),
            joinedload(FraudAlert.transaction).joinedload(Transaction.merchant),
            joinedload(FraudAlert.analyst)
        )

        if status:
            query = query.filter(FraudAlert.alert_status == status)
        if min_risk is not None:
            query = query.filter(FraudAlert.risk_score >= min_risk)
        if max_risk is not None:
            query = query.filter(FraudAlert.risk_score <= max_risk)
        if analyst_id:
            query = query.filter(FraudAlert.analyst_id == analyst_id)

        total = query.count()
        results = query.order_by(desc(FraudAlert.created_at)).offset(skip).limit(limit).all()
        return results, total

    def update_alert_status(
        self,
        db: Session,
        *,
        alert_id: int,
        analyst_id: Optional[str],
        alert_in: AlertUpdate
    ) -> Optional[FraudAlert]:
        alert = db.query(FraudAlert).filter(FraudAlert.id == alert_id).first()
        if not alert:
            return None
        
        alert.alert_status = alert_in.alert_status
        if alert_in.analyst_notes is not None:
            alert.analyst_notes = alert_in.analyst_notes
        if analyst_id:
            alert.analyst_id = analyst_id
        
        if alert_in.alert_status.startswith("Resolved"):
            alert.resolved_at = datetime.utcnow()
            
            # If resolved as Fraud, we should also update the underlying Transaction is_fraud flag!
            transaction = db.query(Transaction).filter(Transaction.id == alert.transaction_id).first()
            if transaction:
                transaction.is_fraud = (alert_in.alert_status == "Resolved-Fraud")
                
                # Update merchant rates / bank rates if resolved as fraud
                if alert_in.alert_status == "Resolved-Fraud":
                    if transaction.merchant_id:
                        merchant = db.query(Merchant).filter(Merchant.id == transaction.merchant_id).first()
                        if merchant:
                            merchant.fraud_rate = 0.8 * merchant.fraud_rate + 0.2  # simple exponential moving updates
                            merchant.risk_level = "High" if merchant.fraud_rate > 0.05 else "Medium"
        else:
            alert.resolved_at = None

        db.add(alert)
        db.commit()
        db.refresh(alert)
        return alert

alert_repo = CRUDAlert(FraudAlert)
