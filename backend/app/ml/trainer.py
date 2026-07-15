import os
import json
import joblib
import numpy as np
import pandas as pd
from datetime import datetime
from typing import Dict, Any, Tuple

from sklearn.model_selection import train_test_split
from sklearn.preprocessing import StandardScaler
from sklearn.linear_model import LogisticRegression
from sklearn.tree import DecisionTreeClassifier
from sklearn.ensemble import RandomForestClassifier, GradientBoostingClassifier
from sklearn.ensemble import IsolationForest
from sklearn.metrics import accuracy_score, precision_score, recall_score, f1_score, roc_auc_score, confusion_matrix

from app.ml.feature_engineer import FEATURE_COLUMNS
from app.core.logging import logger

MODEL_DIR = os.path.join(os.path.dirname(__file__), "saved_models")

def generate_synthetic_data(n_samples: int = 5000) -> Tuple[pd.DataFrame, np.ndarray]:
    """
    Generates a realistic synthetic dataset of UPI transactions with normal and fraud labels.
    """
    np.random.seed(42)
    
    # Target: ~5% fraud
    y = np.random.choice([0, 1], size=n_samples, p=[0.95, 0.05])
    
    data = []
    for label in y:
        if label == 0:  # Legitimate txn
            amount = np.random.exponential(scale=1500.0) + 10.0
            hour = np.random.choice(list(range(6, 23)))  # daytime mainly
            day_of_week = np.random.randint(0, 7)
            is_weekend = 1 if day_of_week >= 5 else 0
            is_night = 0
            is_rooted = np.random.choice([0, 1], p=[0.99, 0.01])
            is_emulator = np.random.choice([0, 1], p=[0.995, 0.005])
            location_hop_speed = np.random.exponential(scale=30.0)  # low speeds
            user_tx_velocity_10m = np.random.choice([0, 1, 2], p=[0.8, 0.15, 0.05])
            avg_amount_24h = amount * np.random.uniform(0.8, 1.2)
            is_new_device = np.random.choice([0, 1], p=[0.90, 0.10])
            is_new_merchant = np.random.choice([0, 1], p=[0.80, 0.20])
            device_accounts_count = np.random.choice([1, 2], p=[0.9, 0.1])
        else:  # Fraudulent txn (inject extreme variables)
            amount = np.random.uniform(10000.0, 95000.0)  # high amount
            hour = np.random.choice([23, 0, 1, 2, 3, 4])  # night
            day_of_week = np.random.randint(0, 7)
            is_weekend = 1 if day_of_week >= 5 else 0
            is_night = 1
            is_rooted = np.random.choice([0, 1], p=[0.4, 0.6])  # high probability
            is_emulator = np.random.choice([0, 1], p=[0.6, 0.4])
            location_hop_speed = np.random.uniform(100.0, 950.0)  # fast travel
            user_tx_velocity_10m = np.random.randint(3, 8)  # high frequency
            avg_amount_24h = amount * np.random.uniform(2.0, 5.0)
            is_new_device = np.random.choice([0, 1], p=[0.1, 0.9])
            is_new_merchant = np.random.choice([0, 1], p=[0.15, 0.85])
            device_accounts_count = np.random.choice([3, 4, 5], p=[0.4, 0.4, 0.2])

        data.append([
            amount, hour, day_of_week, is_weekend, is_night,
            is_rooted, is_emulator, location_hop_speed, user_tx_velocity_10m,
            avg_amount_24h, is_new_device, is_new_merchant, device_accounts_count
        ])

    df = pd.DataFrame(data, columns=FEATURE_COLUMNS)
    return df, y

def train_and_evaluate_models():
    """
    Trains multiple ML models, saves metrics comparison and saves the best model.
    """
    if not os.path.exists(MODEL_DIR):
        os.makedirs(MODEL_DIR)

    logger.info("Generating synthetic training data...")
    X, y = generate_synthetic_data(5000)
    
    # Split
    X_train, X_test, y_train, y_test = train_test_split(X, y, test_size=0.2, random_state=42, stratify=y)
    
    # Scale features
    scaler = StandardScaler()
    X_train_scaled = scaler.fit_transform(X_train)
    X_test_scaled = scaler.transform(X_test)
    
    # Save scaler
    joblib.dump(scaler, os.path.join(MODEL_DIR, "scaler.joblib"))
    # Save a small training background sample for SHAP values
    joblib.dump(X_train.sample(100, random_state=42), os.path.join(MODEL_DIR, "shap_background.joblib"))

    # Instantiate models
    models = {
        "Logistic_Regression": LogisticRegression(random_state=42, class_weight="balanced"),
        "Decision_Tree": DecisionTreeClassifier(random_state=42, class_weight="balanced", max_depth=6),
        "Random_Forest": RandomForestClassifier(random_state=42, class_weight="balanced", n_estimators=100),
        "Gradient_Boosting": GradientBoostingClassifier(random_state=42, n_estimators=100)
    }

    comparison = {}
    best_model_name = None
    best_f1 = -1.0
    best_model_obj = None
    best_scaler_needed = False

    logger.info("Starting model training and evaluation loop...")
    for name, model in models.items():
        # Scale for Logistic Regression; trees can work on raw features
        needs_scale = (name == "Logistic_Regression")
        X_tr = X_train_scaled if needs_scale else X_train.values
        X_te = X_test_scaled if needs_scale else X_test.values

        # Train
        model.fit(X_tr, y_train)
        
        # Predict
        preds = model.predict(X_te)
        probs = model.predict_proba(X_te)[:, 1]

        # Calculate metrics
        acc = accuracy_score(y_test, preds)
        prec = precision_score(y_test, preds, zero_division=0)
        rec = recall_score(y_test, preds, zero_division=0)
        f1 = f1_score(y_test, preds, zero_division=0)
        auc = roc_auc_score(y_test, probs)
        cm = confusion_matrix(y_test, preds).tolist()

        comparison[name] = {
            "accuracy": float(acc),
            "precision": float(prec),
            "recall": float(rec),
            "f1_score": float(f1),
            "roc_auc": float(auc),
            "confusion_matrix": cm,
            "scaled_required": needs_scale
        }

        # Random Forest or Gradient Boosting usually gets best feature importance
        if hasattr(model, "feature_importances_"):
            importances = model.feature_importances_.tolist()
            feat_imp = sorted(zip(FEATURE_COLUMNS, importances), key=lambda x: x[1], reverse=True)
            comparison[name]["feature_importance"] = {f: float(val) for f, val in feat_imp}

        logger.info(f"Model {name} trained. F1: {f1:.4f}, AUC: {auc:.4f}")

        if f1 > best_f1:
            best_f1 = f1
            best_model_name = name
            best_model_obj = model
            best_scaler_needed = needs_scale

    # Train Isolation Forest for unsupervised anomaly metrics check
    logger.info("Training Unsupervised Isolation Forest...")
    iso_forest = IsolationForest(contamination=0.05, random_state=42)
    iso_forest.fit(X_train.values)
    joblib.dump(iso_forest, os.path.join(MODEL_DIR, "isolation_forest.joblib"))

    # Save best model details
    logger.info(f"Saving best model: {best_model_name} (F1 Score: {best_f1:.4f})")
    model_metadata = {
        "best_model_name": best_model_name,
        "scaled_required": best_scaler_needed,
        "trained_date": datetime.utcnow().isoformat(),
        "performance": comparison[best_model_name]
    }
    
    # Save serialized best model pipeline
    joblib.dump(best_model_obj, os.path.join(MODEL_DIR, "best_model.joblib"))
    
    with open(os.path.join(MODEL_DIR, "model_comparison.json"), "w") as f:
        json.dump({
            "metadata": model_metadata,
            "comparison": comparison
        }, f, indent=4)
        
    logger.info("ML training pipeline finished. Saved all models.")
    return best_model_name, comparison

if __name__ == "__main__":
    train_and_evaluate_models()
