from datetime import datetime, timedelta
import random
from sqlalchemy.orm import Session
from app.core.database import SessionLocal
from app.core.security import get_password_hash
from app.models.models import User, Bank, Merchant, Device, Location, Transaction
from app.schemas.transaction import TransactionCreate
from app.services.fraud_detector import fraud_detection_service
from app.core.logging import logger

def seed_database():
    db = SessionLocal()
    try:
        logger.info("Starting database seeding...")

        # 1. Check and Seed Users
        admin = db.query(User).filter(User.username == "admin_demo").first()
        if not admin:
            logger.info("Seeding default demo users...")
            demo_users = [
                User(
                    username="admin_demo",
                    email="admin@bank.com",
                    hashed_password=get_password_hash("admin123"),
                    role="Admin",
                    is_active=True
                ),
                User(
                    username="analyst_demo",
                    email="analyst@bank.com",
                    hashed_password=get_password_hash("analyst123"),
                    role="Fraud Analyst",
                    is_active=True
                ),
                User(
                    username="viewer_demo",
                    email="viewer@bank.com",
                    hashed_password=get_password_hash("viewer123"),
                    role="Viewer",
                    is_active=True
                )
            ]
            db.add_all(demo_users)
            db.commit()

        # 2. Check and Seed Banks
        bank_count = db.query(Bank).count()
        if bank_count == 0:
            logger.info("Seeding default banks...")
            banks = [
                Bank(bank_name="HDFC Bank", ifsc_prefix="HDFC", status="Active"),
                Bank(bank_name="ICICI Bank", ifsc_prefix="ICIC", status="Active"),
                Bank(bank_name="State Bank of India", ifsc_prefix="SBIN", status="Active"),
                Bank(bank_name="Axis Bank", ifsc_prefix="UTIB", status="Active"),
            ]
            db.add_all(banks)
            db.commit()

        # 3. Check and Seed Merchants
        merchant_count = db.query(Merchant).count()
        if merchant_count == 0:
            logger.info("Seeding default merchants...")
            merchants = [
                Merchant(merchant_name="Mega Mart Store", merchant_category_code="5411", upi_id="megamart@okmerchant", risk_level="Low"),
                Merchant(merchant_name="Luxury Electronics", merchant_category_code="5732", upi_id="luxe_elec@okmerchant", risk_level="Low"),
                Merchant(merchant_name="UPI Gas Station", merchant_category_code="5541", upi_id="gasservice@okmerchant", risk_level="Low"),
            ]
            db.add_all(merchants)
            db.commit()

        # 4. Check and Seed Mock Transactions & Fraud Alerts
        tx_count = db.query(Transaction).count()
        if tx_count == 0:
            logger.info("Seeding synthetic transactions & generating alerts queue...")
            
            # Fetch resources for FK mappings
            banks = db.query(Bank).all()
            merchants = db.query(Merchant).all()
            
            # Helper to generate random timestamps over the last 24 hours
            now = datetime.utcnow()
            
            # Ingest transactions
            transactions_data = [
                # Normal Day Transactions
                {"amount": 1500.0, "time_offset": 23, "sender": "amit@okhdfc", "receiver": "megamart@okmerchant", "city": "Mumbai", "state": "Maharashtra", "lat": 19.0760, "lon": 72.8777, "is_merchant": True, "rooted": False, "emulator": False, "fingerprint": "dev_android_901"},
                {"amount": 800.0, "time_offset": 21, "sender": "sneha@okicici", "receiver": "rohan@oksbi", "city": "Pune", "state": "Maharashtra", "lat": 18.5204, "lon": 73.8567, "is_merchant": False, "rooted": False, "emulator": False, "fingerprint": "dev_android_303"},
                {"amount": 3500.0, "time_offset": 19, "sender": "rohit@oksbi", "receiver": "gasservice@okmerchant", "city": "Delhi", "state": "Delhi", "lat": 28.6139, "lon": 77.2090, "is_merchant": True, "rooted": False, "emulator": False, "fingerprint": "dev_ios_401"},
                {"amount": 250.0, "time_offset": 17, "sender": "priya@okaxis", "receiver": "amit@okhdfc", "city": "Mumbai", "state": "Maharashtra", "lat": 19.0800, "lon": 72.8800, "is_merchant": False, "rooted": False, "emulator": False, "fingerprint": "dev_android_705"},
                {"amount": 12000.0, "time_offset": 15, "sender": "amit@okhdfc", "receiver": "luxe_elec@okmerchant", "city": "Mumbai", "state": "Maharashtra", "lat": 19.0760, "lon": 72.8777, "is_merchant": True, "rooted": False, "emulator": False, "fingerprint": "dev_android_901"},
                
                # Suspicious Cases
                # 1. Midnight + Rooted + High Amount
                {"amount": 75000.0, "time_offset": 5, "sender": "vikram@okhdfc", "receiver": "luxe_elec@okmerchant", "city": "Mumbai", "state": "Maharashtra", "lat": 19.0760, "lon": 72.8777, "is_merchant": True, "rooted": True, "emulator": False, "fingerprint": "dev_rooted_111", "hour_override": 2},
                # 2. Fast Speed Hop
                {"amount": 18000.0, "time_offset": 3, "sender": "grish@okaxis", "receiver": "raj@okicici", "city": "Delhi", "state": "Delhi", "lat": 28.6139, "lon": 77.2090, "is_merchant": False, "rooted": False, "emulator": False, "fingerprint": "dev_android_222", "hour_override": 14},
                # Preceding point for grish (Mumbai 8 minutes earlier)
                {"amount": 500.0, "time_offset": 3.1, "sender": "grish@okaxis", "receiver": "gasservice@okmerchant", "city": "Mumbai", "state": "Maharashtra", "lat": 19.0760, "lon": 72.8777, "is_merchant": True, "rooted": False, "emulator": False, "fingerprint": "dev_android_222", "hour_override": 13},
                
                # 3. Emulator Account Flood
                {"amount": 34000.0, "time_offset": 1, "sender": "bot1@oksbi", "receiver": "megamart@okmerchant", "city": "Bangalore", "state": "Karnataka", "lat": 12.9716, "lon": 77.5946, "is_merchant": True, "rooted": False, "emulator": True, "fingerprint": "dev_emulator_555"},
            ]

            for idx, data in enumerate(transactions_data):
                # Calculate time
                ts = now - timedelta(hours=data["time_offset"])
                if "hour_override" in data:
                    ts = ts.replace(hour=data["hour_override"])

                ref = f"txn_seed_90283{idx}"
                
                # Format banks info
                sender_prefix = data["sender"].split("@")[1][2:6].upper()
                if len(sender_prefix) < 4:
                    sender_prefix = "HDFC"
                receiver_prefix = data["receiver"].split("@")[1][2:6].upper()
                if len(receiver_prefix) < 4:
                    receiver_prefix = "ICIC"

                txn_in = TransactionCreate(
                    transaction_ref=ref,
                    sender_upi_id=data["sender"],
                    receiver_upi_id=data["receiver"],
                    amount=data["amount"],
                    timestamp=ts,
                    status="Success",
                    channel="UPI Mobile App",
                    device_fingerprint=data["fingerprint"],
                    device_os="iOS" if "ios" in data["fingerprint"] else "Android",
                    device_os_version="15.0",
                    device_brand="Apple" if "ios" in data["fingerprint"] else "Samsung",
                    device_model="iPhone" if "ios" in data["fingerprint"] else "Galaxy S21",
                    is_rooted_or_jailbroken=data["rooted"],
                    is_emulator=data["emulator"],
                    ip_address="192.168.1." + str(random.randint(10, 200)),
                    latitude=data["lat"],
                    longitude=data["lon"],
                    city=data["city"],
                    state=data["state"],
                    country="India",
                    sender_bank_name="Seed Bank S",
                    sender_ifsc_prefix=sender_prefix[:4],
                    receiver_bank_name="Seed Bank R",
                    receiver_ifsc_prefix=receiver_prefix[:4],
                    is_merchant_txn=data["is_merchant"],
                    merchant_name=merchants[0].merchant_name if data["is_merchant"] else None,
                    merchant_category_code=merchants[0].merchant_category_code if data["is_merchant"] else None
                )

                # Ingest & Evaluate via service
                from app.repositories.transaction import transaction_repo
                tx_obj = transaction_repo.create_transaction(db, obj_in=txn_in)
                fraud_detection_service.evaluate_transaction(db, tx_obj, txn_in)

            logger.info("Successfully seeded database records.")

    except Exception as e:
        logger.error(f"Seeding failed: {str(e)}")
    finally:
        db.close()
