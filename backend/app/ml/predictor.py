import os
import joblib
import pandas as pd
import numpy as np
try:
    import shap
except ImportError:
    shap = None
from typing import Dict, Any, Tuple
from sqlalchemy.orm import Session

from app.models.models import Transaction
from app.ml.feature_engineer import extract_features, FEATURE_COLUMNS
from app.core.logging import logger

MODEL_DIR = os.path.join(os.path.dirname(__file__), "saved_models")

class PredictionService:
    def __init__(self):
        self.model = None
        self.scaler = None
        self.shap_background = None
        self.iso_forest = None
        self.metadata = {}
        self.explainer = None
        self.load_models()

    def load_models(self):
        try:
            model_path = os.path.join(MODEL_DIR, "best_model.joblib")
            scaler_path = os.path.join(MODEL_DIR, "scaler.joblib")
            bg_path = os.path.join(MODEL_DIR, "shap_background.joblib")
            iso_path = os.path.join(MODEL_DIR, "isolation_forest.joblib")
            meta_path = os.path.join(MODEL_DIR, "model_comparison.json")

            if os.path.exists(model_path):
                self.model = joblib.load(model_path)
                logger.info("Successfully loaded best model.")
            if os.path.exists(scaler_path):
                self.scaler = joblib.load(scaler_path)
            if os.path.exists(bg_path):
                self.shap_background = joblib.load(bg_path)
            if os.path.exists(iso_path):
                self.iso_forest = joblib.load(iso_path)
            if os.path.exists(meta_path):
                with open(meta_path, "r") as f:
                    self.metadata = joblib.load(meta_path) if meta_path.endswith(".joblib") else pd.read_json(meta_path).to_dict()
                    
            # Initialize SHAP explainer if model and background data are loaded
            if shap is not None and self.model and self.shap_background is not None:
                # Tree-based explainer works great for RF/XGB/GBM
                model_name = self.metadata.get("metadata", {}).get("best_model_name", "Random_Forest")
                if "Random_Forest" in model_name or "Gradient_Boosting" in model_name or "Decision_Tree" in model_name:
                    self.explainer = shap.TreeExplainer(self.model)
                else:
                    self.explainer = shap.Explainer(self.model, self.shap_background)
                logger.info("SHAP explainer initialized.")
        except Exception as e:
            logger.error(f"Failed to load ML models or SHAP: {str(e)}")

    def is_model_loaded(self) -> bool:
        return self.model is not None

    def predict(self, db: Session, transaction: Transaction) -> Tuple[float, Dict[str, Any]]:
        """
        Predicts fraud probability for a single transaction.
        Returns:
            Tuple[fraud_probability (0-100), SHAP feature contributions / metadata]
        """
        if not self.is_model_loaded():
            raise ValueError("Model is not loaded.")

        # 1. Fetch raw creation attributes using transaction relationships
        from app.schemas.transaction import TransactionCreate
        # Reconstruct TransactionCreate fields
        raw_input = TransactionCreate(
            transaction_ref=transaction.transaction_ref,
            sender_upi_id=transaction.sender_upi_id,
            receiver_upi_id=transaction.receiver_upi_id,
            amount=float(transaction.amount),
            timestamp=transaction.timestamp,
            status=transaction.status,
            device_fingerprint=transaction.device.device_fingerprint,
            device_os=transaction.device.os,
            device_os_version=transaction.device.os_version,
            device_brand=transaction.device.brand,
            device_model=transaction.device.model,
            is_rooted_or_jailbroken=transaction.device.is_rooted_or_jailbroken,
            is_emulator=transaction.device.is_emulator,
            ip_address=transaction.device.ip_address,
            latitude=transaction.location.latitude,
            longitude=transaction.location.longitude,
            city=transaction.location.city,
            state=transaction.location.state,
            country=transaction.location.country,
            sender_bank_name=transaction.sender_bank.bank_name,
            sender_ifsc_prefix=transaction.sender_bank.ifsc_prefix,
            receiver_bank_name=transaction.receiver_bank.bank_name,
            receiver_ifsc_prefix=transaction.receiver_bank.ifsc_prefix,
            is_merchant_txn=transaction.merchant_id is not None,
            merchant_name=transaction.merchant.merchant_name if transaction.merchant else None,
            merchant_category_code=transaction.merchant.merchant_category_code if transaction.merchant else None
        )

        # 2. Extract feature vector
        features_df = extract_features(db, transaction, raw_input)
        
        # 3. Model Inference
        model_name = self.metadata.get("metadata", {}).get("best_model_name", "Random_Forest")
        is_scaled = self.metadata.get("metadata", {}).get("scaled_required", False)
        
        if is_scaled and self.scaler:
            X_infer = self.scaler.transform(features_df)
        else:
            X_infer = features_df.values
            
        prob = self.model.predict_proba(X_infer)[0][1]
        prob_pct = float(round(prob * 100.0, 2))

        # 4. Isolation Forest anomaly checking
        anomaly_score = 0.0
        if self.iso_forest:
            # -1 = anomaly, 1 = normal
            anomaly_pred = self.iso_forest.predict(features_df.values)[0]
            anomaly_score = float(self.iso_forest.decision_function(features_df.values)[0])
            # normalize anomaly score (more negative is more anomalous)

        # 5. SHAP explainability
        shap_explanations = []
        if self.explainer:
            try:
                # Compute shap values
                if shap is not None and isinstance(self.explainer, shap.TreeExplainer):
                    # TreeExplainer might output a list for multiclass classifiers. 
                    # For binary classifier Random Forest, output shape can be (1, 13, 2). Class 1 is fraud.
                    shap_values = self.explainer.shap_values(features_df.values)
                    if isinstance(shap_values, list):
                        # List of len 2 (class 0, class 1)
                        shap_vals = shap_values[1][0]
                    elif len(shap_values.shape) == 3:
                        shap_vals = shap_values[0, :, 1]
                    else:
                        shap_vals = shap_values[0]
                else:
                    shap_values = self.explainer(features_df)
                    shap_vals = shap_values.values[0]
                
                # Pair with column names and sort
                contributions = []
                for col, val in zip(FEATURE_COLUMNS, shap_vals):
                    contributions.append({
                        "feature": col,
                        "value": float(features_df[col].iloc[0]),
                        "shap_contribution": float(val)
                    })
                # Sort by absolute SHAP contribution desc
                shap_explanations = sorted(contributions, key=lambda x: abs(x["shap_contribution"]), reverse=True)
            except Exception as shap_err:
                logger.error(f"SHAP explanation generation failed: {str(shap_err)}")
                shap_explanations = self._fallback_explanations(features_df, prob_pct)
        else:
            shap_explanations = self._fallback_explanations(features_df, prob_pct)

        ml_details = {
            "model_used": model_name,
            "anomaly_prediction": int(anomaly_pred) if self.iso_forest else 1,
            "anomaly_score": anomaly_score,
            "shap_features": shap_explanations[:5]  # send top 5 features
        }

        return prob_pct, ml_details

    def _fallback_explanations(self, df: pd.DataFrame, prob_pct: float) -> list:
        # Heuristics based fallback when SHAP fails to run
        contributions = []
        # Calculate contribution proxies
        if df["is_rooted_or_jailbroken"].iloc[0] == 1:
            contributions.append({"feature": "is_rooted_or_jailbroken", "value": 1.0, "shap_contribution": 0.4})
        if df["location_hop_speed"].iloc[0] > 150:
            contributions.append({"feature": "location_hop_speed", "value": float(df["location_hop_speed"].iloc[0]), "shap_contribution": 0.35})
        if df["user_tx_velocity_10m"].iloc[0] >= 3:
            contributions.append({"feature": "user_tx_velocity_10m", "value": float(df["user_tx_velocity_10m"].iloc[0]), "shap_contribution": 0.25})
        if df["amount"].iloc[0] > 50000:
            contributions.append({"feature": "amount", "value": float(df["amount"].iloc[0]), "shap_contribution": 0.2})
        if df["is_night"].iloc[0] == 1:
            contributions.append({"feature": "is_night", "value": 1.0, "shap_contribution": 0.15})
            
        # Ensure we have at least some features
        for col in FEATURE_COLUMNS:
            if len(contributions) >= 5:
                break
            if col not in [c["feature"] for c in contributions]:
                contributions.append({
                    "feature": col,
                    "value": float(df[col].iloc[0]),
                    "shap_contribution": 0.01
                })
        return contributions

prediction_service = PredictionService()
