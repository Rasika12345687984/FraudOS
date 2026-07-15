import math
from datetime import datetime, timedelta
from typing import List, Tuple
from sqlalchemy import desc, and_
from sqlalchemy.orm import Session

from app.models.models import Transaction, Device, Location, Merchant
from app.schemas.transaction import TransactionCreate

def haversine_distance(lat1: float, lon1: float, lat2: float, lon2: float) -> float:
    # Haversine formula to calculate distance in km between two lat/lon coordinates
    R = 6371.0  # Earth radius in km
    
    dlat = math.radians(lat2 - lat1)
    dlon = math.radians(lon2 - lon1)
    
    a = math.sin(dlat / 2)**2 + math.cos(math.radians(lat1)) * math.cos(math.radians(lat2)) * math.sin(dlon / 2)**2
    c = 2 * math.atan2(math.sqrt(a), math.sqrt(1 - a))
    
    return R * c

class BusinessRuleEngine:
    def evaluate(self, db: Session, transaction: Transaction, raw_input: TransactionCreate) -> Tuple[float, List[str]]:
        score = 0.0
        rules_triggered = []

        # 1. High Amount Rule
        if transaction.amount > 50000.0:
            score += 30
            rules_triggered.append("HIGH_AMOUNT_LIMIT_EXCEEDED")
        elif transaction.amount > 10000.0:
            score += 10
            rules_triggered.append("MODERATE_AMOUNT_CHECK")

        # 2. Midnight Transaction Rule (11 PM to 5 AM)
        hour = transaction.timestamp.hour
        if hour >= 23 or hour < 5:
            score += 20
            rules_triggered.append("MIDNIGHT_TRANSACTION")

        # 3. Rooted or Jailbroken Device Check
        if raw_input.is_rooted_or_jailbroken:
            score += 40
            rules_triggered.append("ROOTED_OR_JAILBROKEN_DEVICE")

        # 4. Emulator Device Check
        if raw_input.is_emulator:
            score += 25
            rules_triggered.append("EMULATOR_DEVICE_DETECTED")

        # 5. New Device Check
        previous_device_tx = db.query(Transaction).filter(
            and_(
                Transaction.sender_upi_id == transaction.sender_upi_id,
                Transaction.device_id == transaction.device_id,
                Transaction.id != transaction.id
            )
        ).first()
        if not previous_device_tx:
            score += 15
            rules_triggered.append("NEW_DEVICE_USER_LINK")

        # 6. New Merchant Check
        if transaction.merchant_id:
            previous_merchant_tx = db.query(Transaction).filter(
                and_(
                    Transaction.sender_upi_id == transaction.sender_upi_id,
                    Transaction.merchant_id == transaction.merchant_id,
                    Transaction.id != transaction.id
                )
            ).first()
            if not previous_merchant_tx:
                score += 10
                rules_triggered.append("NEW_MERCHANT_TRANSACTION")

        # 7. Velocity Check: Number of transactions in the last 10 minutes
        ten_mins_ago = transaction.timestamp - timedelta(minutes=10)
        recent_txs_count = db.query(Transaction).filter(
            and_(
                Transaction.sender_upi_id == transaction.sender_upi_id,
                Transaction.timestamp >= ten_mins_ago,
                Transaction.id != transaction.id
            )
        ).count()
        
        if recent_txs_count >= 5:
            score += 40
            rules_triggered.append("HIGH_VELOCITY_SUSPICION")
        elif recent_txs_count >= 3:
            score += 20
            rules_triggered.append("MODERATE_VELOCITY_WARN")

        # 8. Location Hop / Fast Travel Check
        last_tx = db.query(Transaction).join(Location).filter(
            and_(
                Transaction.sender_upi_id == transaction.sender_upi_id,
                Transaction.timestamp < transaction.timestamp
            )
        ).order_by(desc(Transaction.timestamp)).first()
        
        if last_tx:
            time_diff_minutes = (transaction.timestamp - last_tx.timestamp).total_seconds() / 60.0
            if time_diff_minutes > 0 and time_diff_minutes < 180:  # within 3 hours
                dist_km = haversine_distance(
                    last_tx.location.latitude, last_tx.location.longitude,
                    raw_input.latitude, raw_input.longitude
                )
                # Compute required velocity in km/hr
                speed_kmh = dist_km / (time_diff_minutes / 60.0)
                if speed_kmh > 800.0:  # Faster than a commercial jet
                    score += 50
                    rules_triggered.append("IMPOSSIBLE_TRAVEL_SPEED")
                elif speed_kmh > 150.0:  # Too fast for normal driving
                    score += 25
                    rules_triggered.append("SUSPICIOUS_VELOCITY_LOCATION_HOP")

        # 9. Multiple Accounts on Single Device Check
        distinct_users_count = db.query(Transaction.sender_upi_id).filter(
            Transaction.device_id == transaction.device_id
        ).distinct().count()
        if distinct_users_count > 2:
            score += 30
            rules_triggered.append("MULTIPLE_ACCOUNTS_SINGLE_DEVICE")

        # Clamp final rule score to 100
        score = min(score, 100.0)
        return score, rules_triggered

rule_engine = BusinessRuleEngine()
