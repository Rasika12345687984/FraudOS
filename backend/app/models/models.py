import uuid
from datetime import datetime, date
from typing import Optional, List, Any
from sqlalchemy import String, ForeignKey, DateTime, Date, Numeric, Boolean, Float, Text, Index, text
from sqlalchemy.dialects.postgresql import JSONB, UUID as PG_UUID
from sqlalchemy.orm import Mapped, mapped_column, relationship

from app.models.base import Base

class User(Base):
    __tablename__ = "users"
    
    id: Mapped[uuid.UUID] = mapped_column(PG_UUID(as_uuid=True), primary_key=True, default=uuid.uuid4)
    username: Mapped[str] = mapped_column(String(50), unique=True, nullable=False, index=True)
    email: Mapped[str] = mapped_column(String(100), unique=True, nullable=False, index=True)
    hashed_password: Mapped[str] = mapped_column(String(255), nullable=False)
    role: Mapped[str] = mapped_column(String(30), default="Viewer", nullable=False)  # Admin, Fraud Analyst, Bank Officer, Viewer
    is_active: Mapped[bool] = mapped_column(Boolean, default=True, nullable=False)
    created_at: Mapped[datetime] = mapped_column(DateTime, default=datetime.utcnow, server_default=text("timezone('utc', now())"))
    updated_at: Mapped[datetime] = mapped_column(DateTime, default=datetime.utcnow, server_default=text("timezone('utc', now())"), onupdate=datetime.utcnow)

    # Relationships
    alerts: Mapped[List["FraudAlert"]] = relationship(back_populates="analyst")
    audit_logs: Mapped[List["AuditLog"]] = relationship(back_populates="user")
    notification_logs: Mapped[List["NotificationLog"]] = relationship(back_populates="user")


class Bank(Base):
    __tablename__ = "banks"
    
    id: Mapped[int] = mapped_column(primary_key=True, autoincrement=True)
    bank_name: Mapped[str] = mapped_column(String(100), unique=True, nullable=False)
    ifsc_prefix: Mapped[str] = mapped_column(String(4), unique=True, nullable=False)  # First 4 chars of IFSC code
    fraud_rate: Mapped[float] = mapped_column(Float, default=0.0, nullable=False)
    total_transactions: Mapped[int] = mapped_column(default=0, nullable=False)
    status: Mapped[str] = mapped_column(String(20), default="Active", nullable=False)  # Active, Under Review, Blocked
    created_at: Mapped[datetime] = mapped_column(DateTime, default=datetime.utcnow, server_default=text("timezone('utc', now())"))
    updated_at: Mapped[datetime] = mapped_column(DateTime, default=datetime.utcnow, server_default=text("timezone('utc', now())"), onupdate=datetime.utcnow)

    # Relationships
    sent_transactions: Mapped[List["Transaction"]] = relationship("Transaction", foreign_keys="[Transaction.sender_bank_id]", back_populates="sender_bank")
    received_transactions: Mapped[List["Transaction"]] = relationship("Transaction", foreign_keys="[Transaction.receiver_bank_id]", back_populates="receiver_bank")


class Merchant(Base):
    __tablename__ = "merchants"
    
    id: Mapped[int] = mapped_column(primary_key=True, autoincrement=True)
    merchant_name: Mapped[str] = mapped_column(String(100), nullable=False)
    merchant_category_code: Mapped[str] = mapped_column(String(4), nullable=False)  # MCC (e.g., 5411)
    upi_id: Mapped[str] = mapped_column(String(100), unique=True, nullable=False, index=True)
    fraud_rate: Mapped[float] = mapped_column(Float, default=0.0, nullable=False)
    chargeback_rate: Mapped[float] = mapped_column(Float, default=0.0, nullable=False)
    risk_level: Mapped[str] = mapped_column(String(10), default="Low", nullable=False)  # Low, Medium, High
    created_at: Mapped[datetime] = mapped_column(DateTime, default=datetime.utcnow, server_default=text("timezone('utc', now())"))
    updated_at: Mapped[datetime] = mapped_column(DateTime, default=datetime.utcnow, server_default=text("timezone('utc', now())"), onupdate=datetime.utcnow)

    # Relationships
    transactions: Mapped[List["Transaction"]] = relationship(back_populates="merchant")


class Device(Base):
    __tablename__ = "devices"
    
    id: Mapped[int] = mapped_column(primary_key=True, autoincrement=True)
    device_fingerprint: Mapped[str] = mapped_column(String(255), unique=True, nullable=False, index=True)
    os: Mapped[str] = mapped_column(String(50), nullable=False)  # Android, iOS, Web
    os_version: Mapped[str] = mapped_column(String(50), nullable=True)
    brand: Mapped[str] = mapped_column(String(100), nullable=True)
    model: Mapped[str] = mapped_column(String(100), nullable=True)
    is_rooted_or_jailbroken: Mapped[bool] = mapped_column(Boolean, default=False, nullable=False)
    is_emulator: Mapped[bool] = mapped_column(Boolean, default=False, nullable=False)
    ip_address: Mapped[str] = mapped_column(String(45), nullable=True)  # IPv4 or IPv6
    created_at: Mapped[datetime] = mapped_column(DateTime, default=datetime.utcnow, server_default=text("timezone('utc', now())"))
    updated_at: Mapped[datetime] = mapped_column(DateTime, default=datetime.utcnow, server_default=text("timezone('utc', now())"), onupdate=datetime.utcnow)

    # Relationships
    transactions: Mapped[List["Transaction"]] = relationship(back_populates="device")


class Location(Base):
    __tablename__ = "locations"
    
    id: Mapped[int] = mapped_column(primary_key=True, autoincrement=True)
    latitude: Mapped[float] = mapped_column(Float, nullable=False)
    longitude: Mapped[float] = mapped_column(Float, nullable=False)
    city: Mapped[str] = mapped_column(String(100), nullable=False)
    state: Mapped[str] = mapped_column(String(100), nullable=False)
    country: Mapped[str] = mapped_column(String(100), default="India", nullable=False)
    created_at: Mapped[datetime] = mapped_column(DateTime, default=datetime.utcnow, server_default=text("timezone('utc', now())"))
    updated_at: Mapped[datetime] = mapped_column(DateTime, default=datetime.utcnow, server_default=text("timezone('utc', now())"), onupdate=datetime.utcnow)

    # Relationships
    transactions: Mapped[List["Transaction"]] = relationship(back_populates="location")


class Transaction(Base):
    __tablename__ = "transactions"
    
    id: Mapped[uuid.UUID] = mapped_column(PG_UUID(as_uuid=True), primary_key=True, default=uuid.uuid4)
    transaction_ref: Mapped[str] = mapped_column(String(100), unique=True, nullable=False, index=True)
    sender_upi_id: Mapped[str] = mapped_column(String(100), nullable=False, index=True)
    receiver_upi_id: Mapped[str] = mapped_column(String(100), nullable=False, index=True)
    amount: Mapped[float] = mapped_column(Numeric(12, 2), nullable=False)
    timestamp: Mapped[datetime] = mapped_column(DateTime, nullable=False, index=True)
    status: Mapped[str] = mapped_column(String(20), default="Success", nullable=False)  # Success, Failed, Pending, Flagged
    failure_reason: Mapped[Optional[str]] = mapped_column(String(255), nullable=True)
    channel: Mapped[str] = mapped_column(String(30), default="UPI Mobile App", nullable=False)
    
    device_id: Mapped[int] = mapped_column(ForeignKey("devices.id"), nullable=False)
    merchant_id: Mapped[Optional[int]] = mapped_column(ForeignKey("merchants.id"), nullable=True)
    location_id: Mapped[int] = mapped_column(ForeignKey("locations.id"), nullable=False)
    sender_bank_id: Mapped[int] = mapped_column(ForeignKey("banks.id"), nullable=False)
    receiver_bank_id: Mapped[int] = mapped_column(ForeignKey("banks.id"), nullable=False)

    is_fraud: Mapped[bool] = mapped_column(Boolean, default=False, nullable=False, index=True)
    fraud_probability: Mapped[float] = mapped_column(Float, default=0.0, nullable=False)
    rule_risk_score: Mapped[float] = mapped_column(Float, default=0.0, nullable=False)
    ml_risk_score: Mapped[float] = mapped_column(Float, default=0.0, nullable=False)
    final_risk_score: Mapped[float] = mapped_column(Float, default=0.0, nullable=False, index=True)
    created_at: Mapped[datetime] = mapped_column(DateTime, default=datetime.utcnow, server_default=text("timezone('utc', now())"))

    # Relationships
    device: Mapped["Device"] = relationship(back_populates="transactions")
    merchant: Mapped[Optional["Merchant"]] = relationship(back_populates="transactions")
    location: Mapped["Location"] = relationship(back_populates="transactions")
    sender_bank: Mapped["Bank"] = relationship("Bank", foreign_keys=[sender_bank_id], back_populates="sent_transactions")
    receiver_bank: Mapped["Bank"] = relationship("Bank", foreign_keys=[receiver_bank_id], back_populates="received_transactions")
    alerts: Mapped[List["FraudAlert"]] = relationship(back_populates="transaction")


class FraudAlert(Base):
    __tablename__ = "fraud_alerts"
    
    id: Mapped[int] = mapped_column(primary_key=True, autoincrement=True)
    transaction_id: Mapped[uuid.UUID] = mapped_column(ForeignKey("transactions.id"), nullable=False, index=True)
    alert_status: Mapped[str] = mapped_column(String(30), default="Open", nullable=False, index=True)  # Open, Investigating, Resolved-Fraud, Resolved-Legitimate
    risk_score: Mapped[float] = mapped_column(Float, nullable=False)
    rule_violations: Mapped[Optional[Any]] = mapped_column(JSONB, nullable=True)  # List of triggered rules
    ml_prediction_details: Mapped[Optional[Any]] = mapped_column(JSONB, nullable=True)  # SHAP features and predictions
    analyst_id: Mapped[Optional[uuid.UUID]] = mapped_column(ForeignKey("users.id"), nullable=True)
    analyst_notes: Mapped[Optional[str]] = mapped_column(Text, nullable=True)
    resolved_at: Mapped[Optional[datetime]] = mapped_column(DateTime, nullable=True)
    created_at: Mapped[datetime] = mapped_column(DateTime, default=datetime.utcnow, server_default=text("timezone('utc', now())"))
    updated_at: Mapped[datetime] = mapped_column(DateTime, default=datetime.utcnow, server_default=text("timezone('utc', now())"), onupdate=datetime.utcnow)

    # Relationships
    transaction: Mapped["Transaction"] = relationship(back_populates="alerts")
    analyst: Mapped[Optional["User"]] = relationship(back_populates="alerts")
    notification_logs: Mapped[List["NotificationLog"]] = relationship(back_populates="alert")


class AuditLog(Base):
    __tablename__ = "audit_logs"
    
    id: Mapped[int] = mapped_column(primary_key=True, autoincrement=True)
    user_id: Mapped[Optional[uuid.UUID]] = mapped_column(ForeignKey("users.id"), nullable=True, index=True)
    action: Mapped[str] = mapped_column(String(100), nullable=False)  # e.g., LOGIN, UPDATE_ALERT, DOWNLOAD_REPORT
    details: Mapped[str] = mapped_column(Text, nullable=False)
    ip_address: Mapped[Optional[str]] = mapped_column(String(45), nullable=True)
    created_at: Mapped[datetime] = mapped_column(DateTime, default=datetime.utcnow, server_default=text("timezone('utc', now())"))

    # Relationships
    user: Mapped[Optional["User"]] = relationship(back_populates="audit_logs")


class RiskScore(Base):
    __tablename__ = "risk_scores"
    
    id: Mapped[int] = mapped_column(primary_key=True, autoincrement=True)
    entity_type: Mapped[str] = mapped_column(String(30), nullable=False, index=True)  # USER, MERCHANT, DEVICE
    entity_identifier: Mapped[str] = mapped_column(String(100), nullable=False, index=True)  # upi_id, device_fingerprint
    score: Mapped[float] = mapped_column(Float, nullable=False)
    evaluation_date: Mapped[date] = mapped_column(Date, default=date.today, nullable=False, index=True)
    created_at: Mapped[datetime] = mapped_column(DateTime, default=datetime.utcnow, server_default=text("timezone('utc', now())"))


class NotificationLog(Base):
    __tablename__ = "notification_logs"
    
    id: Mapped[int] = mapped_column(primary_key=True, autoincrement=True)
    alert_id: Mapped[Optional[int]] = mapped_column(ForeignKey("fraud_alerts.id"), nullable=True)
    user_id: Mapped[Optional[uuid.UUID]] = mapped_column(ForeignKey("users.id"), nullable=True)
    channel: Mapped[str] = mapped_column(String(20), nullable=False)  # Email, SMS, Push
    recipient: Mapped[str] = mapped_column(String(100), nullable=False)
    status: Mapped[str] = mapped_column(String(20), default="Pending", nullable=False)  # Sent, Failed, Pending
    payload: Mapped[str] = mapped_column(Text, nullable=False)
    sent_at: Mapped[Optional[datetime]] = mapped_column(DateTime, nullable=True)

    # Relationships
    alert: Mapped[Optional["FraudAlert"]] = relationship(back_populates="notification_logs")
    user: Mapped[Optional["User"]] = relationship(back_populates="notification_logs")
