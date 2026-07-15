import logging
from datetime import datetime
from sqlalchemy.orm import Session

from app.models.models import Transaction, FraudAlert, NotificationLog, User
from app.schemas.transaction import TransactionCreate
from app.services.rule_engine import rule_engine
from app.core.logging import logger

# Lazy load prediction service to avoid circular dependencies
try:
    from app.ml.predictor import prediction_service
except ImportError:
    prediction_service = None

class FraudDetectionService:
    def evaluate_transaction(self, db: Session, transaction: Transaction, raw_input: TransactionCreate) -> Transaction:
        logger.info(f"Evaluating transaction: {transaction.transaction_ref} (Amount: {transaction.amount})")
        
        # 1. Rule Engine Evaluation
        rule_score, violated_rules = rule_engine.evaluate(db, transaction, raw_input)
        transaction.rule_risk_score = rule_score
        
        # 2. ML Predictor Evaluation (with fallback if model not loaded or trained yet)
        ml_score = 0.0
        ml_details = {}
        if prediction_service and prediction_service.is_model_loaded():
            try:
                # We extract features for ML prediction
                ml_score, ml_details = prediction_service.predict(db, transaction)
            except Exception as e:
                logger.error(f"Error during ML prediction: {str(e)}")
                ml_score = 0.0
                ml_details = {"error": f"Prediction failed: {str(e)}"}
        else:
            logger.warning("ML model not loaded. Falling back to rule-based score.")
            ml_details = {"warning": "ML Model not trained or loaded yet. Heuristics fallback applied."}
            # Heuristics fallback for ML score
            ml_score = rule_score * 0.8
            
        transaction.ml_risk_score = ml_score
        transaction.fraud_probability = ml_score / 100.0
        
        # 3. Final Risk Score calculation
        # If any major critical rule is violated (like IMPOSSIBLE_TRAVEL_SPEED or ROOTED_OR_JAILBROKEN_DEVICE), boost final score
        weight_ml = 0.6
        weight_rules = 0.4
        final_score = (weight_ml * ml_score) + (weight_rules * rule_score)
        
        # Risk boost factors
        if "IMPOSSIBLE_TRAVEL_SPEED" in violated_rules:
            final_score = max(final_score, 85.0)
        if "ROOTED_OR_JAILBROKEN_DEVICE" in violated_rules and transaction.amount > 20000.0:
            final_score = max(final_score, 75.0)

        transaction.final_risk_score = round(min(final_score, 100.0), 2)
        
        # Flag as fraud if final risk score is above critical threshold (e.g. 70.0)
        # Note: final label can be adjusted by the fraud analyst later
        threshold = 65.0
        transaction.is_fraud = (transaction.final_risk_score >= threshold)
        
        if transaction.is_fraud:
            transaction.status = "Flagged"
            db.add(transaction)
            db.flush()
            
            # Create a Fraud Alert
            alert = FraudAlert(
                transaction_id=transaction.id,
                alert_status="Open",
                risk_score=transaction.final_risk_score,
                rule_violations={"rules": violated_rules},
                ml_prediction_details=ml_details,
                analyst_notes="System generated alert due to high risk scores."
            )
            db.add(alert)
            db.flush()
            
            # Trigger notification logs
            logger.info(f"FRAUD ALERT generated for txn: {transaction.transaction_ref}. Risk score: {transaction.final_risk_score}")
            self._create_notification(db, alert, transaction)
        else:
            db.add(transaction)
            
        db.commit()
        db.refresh(transaction)
        return transaction

    def _create_notification(self, db: Session, alert: FraudAlert, transaction: Transaction):
        # Email Notification Log simulation
        payload = f"CRITICAL FRAUD ALERT: Suspicious transaction {transaction.transaction_ref} detected. Amount: INR {transaction.amount}. Risk Score: {alert.risk_score}."
        
        notification = NotificationLog(
            alert_id=alert.id,
            channel="Email",
            recipient="fraud-ops@bank.com",
            status="Sent",
            payload=payload,
            sent_at=datetime.utcnow()
        )
        db.add(notification)

fraud_detection_service = FraudDetectionService()
