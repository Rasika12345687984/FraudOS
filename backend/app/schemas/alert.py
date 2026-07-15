from datetime import datetime
from typing import Optional, Any
from uuid import UUID
from pydantic import BaseModel

class AlertUpdate(BaseModel):
    alert_status: str  # Investigating, Resolved-Fraud, Resolved-Legitimate
    analyst_notes: Optional[str] = None

class FraudAlertOut(BaseModel):
    id: int
    transaction_id: UUID
    alert_status: str
    risk_score: float
    rule_violations: Optional[Any] = None
    ml_prediction_details: Optional[Any] = None
    analyst_id: Optional[UUID] = None
    analyst_notes: Optional[str] = None
    resolved_at: Optional[datetime] = None
    created_at: datetime
    updated_at: datetime

    # Embedded helper summaries to avoid N+1 query hits on the frontend
    transaction_ref: Optional[str] = None
    sender_upi_id: Optional[str] = None
    receiver_upi_id: Optional[str] = None
    amount: Optional[float] = None
    transaction_timestamp: Optional[datetime] = None
    city: Optional[str] = None
    state: Optional[str] = None
    device_fingerprint: Optional[str] = None
    merchant_name: Optional[str] = None

    class Config:
        from_attributes = True
