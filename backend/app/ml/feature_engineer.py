import pandas as pd
from datetime import datetime, timedelta
from sqlalchemy import func, desc, and_
from sqlalchemy.orm import Session
from app.models.models import Transaction, Device, Location, Merchant
from app.schemas.transaction import TransactionCreate
from app.services.rule_engine import haversine_distance

FEATURE_COLUMNS = [
    "amount",
    "hour",
    "day_of_week",
    "is_weekend",
    "is_night",
    "is_rooted_or_jailbroken",
    "is_emulator",
    "location_hop_speed",
    "user_tx_velocity_10m",
    "avg_amount_24h",
    "is_new_device",
    "is_new_merchant",
    "device_accounts_count"
]

def extract_features(db: Session, transaction: Transaction, raw_input: TransactionCreate) -> pd.DataFrame:
    """
    Extracts a feature vector for a single transaction in real-time.
    """
    # 1. Basic properties
    amount = float(transaction.amount)
    hour = transaction.timestamp.hour
    day_of_week = transaction.timestamp.weekday()
    is_weekend = 1 if day_of_week >= 5 else 0
    is_night = 1 if (hour >= 23 or hour < 5) else 0

    # 2. Device flags
    is_rooted = 1 if raw_input.is_rooted_or_jailbroken else 0
    is_emulator = 1 if raw_input.is_emulator else 0

    # 3. Location speed check (hop speed in km/hr)
    location_hop_speed = 0.0
    last_tx = db.query(Transaction).join(Location).filter(
        and_(
            Transaction.sender_upi_id == transaction.sender_upi_id,
            Transaction.timestamp < transaction.timestamp
        )
    ).order_by(desc(Transaction.timestamp)).first()

    if last_tx:
        time_diff_hours = (transaction.timestamp - last_tx.timestamp).total_seconds() / 3600.0
        if time_diff_hours > 0 and time_diff_hours < 5.0:  # within 5 hours
            dist_km = haversine_distance(
                last_tx.location.latitude, last_tx.location.longitude,
                raw_input.latitude, raw_input.longitude
            )
            location_hop_speed = dist_km / time_diff_hours

    # 4. User velocity (tx count in last 10 minutes)
    ten_mins_ago = transaction.timestamp - timedelta(minutes=10)
    user_tx_velocity_10m = db.query(Transaction).filter(
        and_(
            Transaction.sender_upi_id == transaction.sender_upi_id,
            Transaction.timestamp >= ten_mins_ago,
            Transaction.id != transaction.id
        )
    ).count()

    # 5. Average amount in last 24h
    one_day_ago = transaction.timestamp - timedelta(hours=24)
    avg_amt_24h_res = db.query(func.avg(Transaction.amount)).filter(
        and_(
            Transaction.sender_upi_id == transaction.sender_upi_id,
            Transaction.timestamp >= one_day_ago,
            Transaction.id != transaction.id
        )
    ).scalar()
    avg_amount_24h = float(avg_amt_24h_res) if avg_amt_24h_res else amount

    # 6. New device check
    prev_device_tx = db.query(Transaction).filter(
        and_(
            Transaction.sender_upi_id == transaction.sender_upi_id,
            Transaction.device_id == transaction.device_id,
            Transaction.id != transaction.id
        )
    ).first()
    is_new_device = 0 if prev_device_tx else 1

    # 7. New merchant check
    is_new_merchant = 0
    if transaction.merchant_id:
        prev_merchant_tx = db.query(Transaction).filter(
            and_(
                Transaction.sender_upi_id == transaction.sender_upi_id,
                Transaction.merchant_id == transaction.merchant_id,
                Transaction.id != transaction.id
            )
        ).first()
        is_new_merchant = 0 if prev_merchant_tx else 1

    # 8. Accounts linked to device
    device_accounts_count = db.query(Transaction.sender_upi_id).filter(
        Transaction.device_id == transaction.device_id
    ).distinct().count()

    # Construct dataframe
    feature_dict = {
        "amount": [amount],
        "hour": [hour],
        "day_of_week": [day_of_week],
        "is_weekend": [is_weekend],
        "is_night": [is_night],
        "is_rooted_or_jailbroken": [is_rooted],
        "is_emulator": [is_emulator],
        "location_hop_speed": [location_hop_speed],
        "user_tx_velocity_10m": [user_tx_velocity_10m],
        "avg_amount_24h": [avg_amount_24h],
        "is_new_device": [is_new_device],
        "is_new_merchant": [is_new_merchant],
        "device_accounts_count": [device_accounts_count]
    }
    
    return pd.DataFrame(feature_dict)[FEATURE_COLUMNS]
