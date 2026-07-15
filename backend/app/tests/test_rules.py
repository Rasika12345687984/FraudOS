import pytest
from datetime import datetime
from app.services.rule_engine import haversine_distance, BusinessRuleEngine
from app.schemas.transaction import TransactionCreate
from app.models.models import Transaction, Device, Location, Bank

def test_haversine_distance():
    # Mumbai (19.0760, 72.8777) to Pune (18.5204, 73.8567) is ~120-130 km
    dist = haversine_distance(19.0760, 72.8777, 18.5204, 73.8567)
    assert 110.0 < dist < 140.0
    
    # Distance between same points should be 0
    assert haversine_distance(12.9716, 77.5946, 12.9716, 77.5946) == 0.0

def test_rule_engine_basic_heuristics():
    # Setup mock transaction parameters
    tx = Transaction(
        amount=65000.0,  # exceeds amount threshold (> 50,000 => 30 points)
        timestamp=datetime(2026, 7, 15, 23, 30),  # midnight time window => 20 points
        sender_upi_id="test@okaxis",
        receiver_upi_id="merchant@okicici",
        device_id=1,
        merchant_id=1,
        location_id=1,
        sender_bank_id=1,
        receiver_bank_id=1
    )
    
    raw_in = TransactionCreate(
        transaction_ref="txn_test",
        sender_upi_id="test@okaxis",
        receiver_upi_id="merchant@okicici",
        amount=65000.0,
        timestamp=datetime(2026, 7, 15, 23, 30),
        device_fingerprint="test_fingerprint",
        device_os="Android",
        is_rooted_or_jailbroken=True,  # rooted device => 40 points
        is_emulator=False,
        latitude=19.0760,
        longitude=72.8777,
        city="Mumbai",
        state="Maharashtra",
        sender_bank_name="HDFC",
        sender_ifsc_prefix="HDFC",
        receiver_bank_name="ICICI",
        receiver_ifsc_prefix="ICIC"
    )
    
    # Create rule engine instances (mocking DB calls internally inside rules where appropriate, or skipping since we evaluate individual rules)
    # We will mock the database session
    class MockDbSession:
        def query(self, *args, **kwargs):
            return self
        def join(self, *args, **kwargs):
            return self
        def filter(self, *args, **kwargs):
            return self
        def order_by(self, *args, **kwargs):
            return self
        def first(self):
            return None  # simulates no previous transactions => handles new device/new merchant rule
        def count(self):
            return 0  # simulates velocity checks = 0
            
    db = MockDbSession()
    
    engine = BusinessRuleEngine()
    score, triggered = engine.evaluate(db, tx, raw_in)
    
    # Expected points:
    # 1. High Amount (amount > 50000) = 30 points
    # 2. Midnight Transaction = 20 points
    # 3. Rooted device = 40 points
    # 4. New Device User Link = 15 points
    # 5. New Merchant Transaction = 10 points
    # Total points = 115 (clamped to 100)
    assert score == 100.0
    assert "HIGH_AMOUNT_LIMIT_EXCEEDED" in triggered
    assert "MIDNIGHT_TRANSACTION" in triggered
    assert "ROOTED_OR_JAILBROKEN_DEVICE" in triggered
    assert "NEW_DEVICE_USER_LINK" in triggered
