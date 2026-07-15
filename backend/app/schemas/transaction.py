from datetime import datetime
from typing import Optional, List
from uuid import UUID
from pydantic import BaseModel, Field

class TransactionCreate(BaseModel):
    # Transaction Info
    transaction_ref: str = Field(..., description="Unique UPI reference number")
    sender_upi_id: str = Field(..., description="Sender's UPI ID (e.g., user@okaxis)")
    receiver_upi_id: str = Field(..., description="Receiver's UPI ID or merchant VPA")
    amount: float = Field(..., gt=0, description="Transaction amount in INR")
    timestamp: datetime = Field(..., description="Timestamp of the transaction")
    status: str = Field("Success", description="Success, Failed, Pending, Flagged")
    failure_reason: Optional[str] = None
    channel: str = Field("UPI Mobile App", description="Channel used")

    # Device Info
    device_fingerprint: str = Field(..., description="Hardware-bound device fingerprint hash")
    device_os: str = Field(..., description="Android, iOS, Web")
    device_os_version: Optional[str] = None
    device_brand: Optional[str] = None
    device_model: Optional[str] = None
    is_rooted_or_jailbroken: bool = Field(False, description="Whether device check detected root access")
    is_emulator: bool = Field(False, description="Whether transaction was run from an emulator")
    ip_address: Optional[str] = None

    # Location Info
    latitude: float = Field(..., ge=-90, le=90)
    longitude: float = Field(..., ge=-180, le=180)
    city: str
    state: str
    country: str = "India"

    # Banks Info
    sender_bank_name: str
    sender_ifsc_prefix: str = Field(..., min_length=4, max_length=4)
    receiver_bank_name: str
    receiver_ifsc_prefix: str = Field(..., min_length=4, max_length=4)

    # Optional Merchant Info (if receiver is a merchant)
    is_merchant_txn: bool = Field(False, description="True if receiver is a merchant")
    merchant_name: Optional[str] = None
    merchant_category_code: Optional[str] = Field(None, max_length=4)


class TransactionOut(BaseModel):
    id: UUID
    transaction_ref: str
    sender_upi_id: str
    receiver_upi_id: str
    amount: float
    timestamp: datetime
    status: str
    failure_reason: Optional[str]
    channel: str
    
    device_id: int
    merchant_id: Optional[int]
    location_id: int
    sender_bank_id: int
    receiver_bank_id: int
    
    is_fraud: bool
    fraud_probability: float
    rule_risk_score: float
    ml_risk_score: float
    final_risk_score: float
    created_at: datetime

    class Config:
        from_attributes = True


class BulkUploadResult(BaseModel):
    success: bool
    total_records: int
    inserted_records: int
    fraud_detected: int
    errors: List[str]
