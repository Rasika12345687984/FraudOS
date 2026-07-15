from typing import List, Dict, Any
from datetime import datetime, timedelta
from fastapi import APIRouter, Depends, HTTPException, BackgroundTasks
from sqlalchemy import func, case, desc, and_
from sqlalchemy.orm import Session
import os
import json

from app.core.database import get_db
from app.services.auth import get_current_user
from app.models.models import (
    Transaction, FraudAlert, Merchant, Device, Location, Bank, User
)
from app.schemas.analytics import (
    DashboardKPIs, BarChartItem, LineChartItem, DeviceIntelSummary,
    GeographicHeatmapPoint, DashboardSummary, UserRiskProfileSummary, MerchantRiskProfileSummary
)
from app.ml.trainer import train_and_evaluate_models

router = APIRouter()

@router.get("/kpis", response_model=DashboardKPIs)
def get_kpis(db: Session = Depends(get_db), current_user: User = Depends(get_current_user)):
    # Calculate key metrics
    stats = db.query(
        func.count(Transaction.id).label("total_txs"),
        func.coalesce(func.sum(Transaction.amount), 0).label("total_vol"),
        func.count(case((Transaction.is_fraud == True, 1))).label("fraud_cnt"),
        func.coalesce(func.avg(Transaction.amount), 0).label("avg_amt"),
        func.coalesce(func.sum(case((Transaction.is_fraud == True, Transaction.amount), else_=0)), 0).label("revenue_lost")
    ).first()

    total_txs = stats.total_txs or 0
    total_vol = float(stats.total_vol)
    fraud_cnt = stats.fraud_cnt or 0
    avg_amt = float(stats.avg_amt)
    rev_lost = float(stats.revenue_lost)
    
    fraud_pct = (fraud_cnt / total_txs * 100.0) if total_txs > 0 else 0.0

    # Chargebacks is count of alerts resolved as fraud or chargeback rates
    chargeback_cnt = db.query(func.count(FraudAlert.id)).filter(
        FraudAlert.alert_status == "Resolved-Fraud"
    ).scalar() or 0

    return DashboardKPIs(
        total_transactions=total_txs,
        total_volume=total_vol,
        fraud_count=fraud_cnt,
        fraud_percentage=round(fraud_pct, 2),
        average_amount=round(avg_amt, 2),
        revenue_lost=round(rev_lost, 2),
        chargebacks_count=chargeback_cnt
    )


@router.get("/dashboard", response_model=DashboardSummary)
def get_dashboard_summary(db: Session = Depends(get_db), current_user: User = Depends(get_current_user)):
    # 1. KPIs
    kpis = get_kpis(db)
    
    # 2. Hourly trends (24 hours)
    hourly_query = db.query(
        func.extract('hour', Transaction.timestamp).label("hour"),
        func.count(Transaction.id).label("total_count"),
        func.count(case((Transaction.is_fraud == True, 1))).label("fraud_count"),
        func.coalesce(func.sum(Transaction.amount), 0).label("total_amount"),
        func.coalesce(func.sum(case((Transaction.is_fraud == True, Transaction.amount), else_=0)), 0).label("fraud_amount")
    ).group_by("hour").order_by("hour").all()

    hourly_trends = []
    # Fill in all 24 hours to ensure continuous chart rendering on the frontend
    hourly_dict = {int(h.hour): h for h in hourly_query}
    for hr in range(24):
        if hr in hourly_dict:
            h = hourly_dict[hr]
            hourly_trends.append(LineChartItem(
                date_or_hour=f"{hr:02d}:00",
                total_count=h.total_count,
                fraud_count=h.fraud_count,
                total_amount=float(h.total_amount),
                fraud_amount=float(h.fraud_amount)
            ))
        else:
            hourly_trends.append(LineChartItem(
                date_or_hour=f"{hr:02d}:00",
                total_count=0,
                fraud_count=0,
                total_amount=0.0,
                fraud_amount=0.0
            ))

    # 3. Top Fraud Banks
    bank_query = db.query(
        Bank.bank_name.label("name"),
        func.coalesce(func.sum(case((Transaction.is_fraud == True, Transaction.amount), else_=0)), 0).label("value"),
        func.count(case((Transaction.is_fraud == True, 1))).label("count")
    ).join(Transaction, Transaction.sender_bank_id == Bank.id).group_by(Bank.bank_name).order_by(desc("value")).limit(5).all()
    
    top_banks = [BarChartItem(name=b.name, value=float(b.value), count=b.count) for b in bank_query]

    # 4. Top Fraud Cities
    city_query = db.query(
        Location.city.label("name"),
        func.coalesce(func.sum(case((Transaction.is_fraud == True, Transaction.amount), else_=0)), 0).label("value"),
        func.count(case((Transaction.is_fraud == True, 1))).label("count")
    ).join(Transaction, Transaction.location_id == Location.id).group_by(Location.city).order_by(desc("value")).limit(5).all()
    
    top_cities = [BarChartItem(name=c.name, value=float(c.value), count=c.count) for c in city_query]

    # 5. Top Fraud Merchants
    merchant_query = db.query(
        Merchant.merchant_name.label("name"),
        func.coalesce(func.sum(case((Transaction.is_fraud == True, Transaction.amount), else_=0)), 0).label("value"),
        func.count(case((Transaction.is_fraud == True, 1))).label("count")
    ).join(Transaction, Transaction.merchant_id == Merchant.id).group_by(Merchant.merchant_name).order_by(desc("value")).limit(5).all()
    
    top_merchants = [BarChartItem(name=m.name, value=float(m.value), count=m.count) for m in merchant_query]

    return DashboardSummary(
        kpis=kpis,
        hourly_trends=hourly_trends,
        top_fraud_banks=top_banks,
        top_fraud_cities=top_cities,
        top_fraud_merchants=top_merchants
    )


@router.get("/device-intel", response_model=DeviceIntelSummary)
def get_device_intelligence(db: Session = Depends(get_db), current_user: User = Depends(get_current_user)):
    total_devices = db.query(func.count(Device.id)).scalar() or 0
    rooted_count = db.query(func.count(Device.id)).filter(Device.is_rooted_or_jailbroken == True).scalar() or 0
    emulator_count = db.query(func.count(Device.id)).filter(Device.is_emulator == True).scalar() or 0
    
    # Fingerprints linked to more than 2 accounts
    multi_account_query = db.query(
        Transaction.device_id,
        func.count(Transaction.sender_upi_id.distinct()).label("user_count")
    ).group_by(Transaction.device_id).having(func.count(Transaction.sender_upi_id.distinct()) > 2).all()
    
    multiple_accounts = len(multi_account_query)

    return DeviceIntelSummary(
        total_devices=total_devices,
        rooted_count=rooted_count,
        emulator_count=emulator_count,
        multiple_accounts_count=multiple_accounts
    )


@router.get("/geo-analytics", response_model=List[GeographicHeatmapPoint])
def get_geographic_analytics(db: Session = Depends(get_db), current_user: User = Depends(get_current_user)):
    geo_query = db.query(
        Location.city,
        Location.state,
        Location.latitude,
        Location.longitude,
        func.count(case((Transaction.is_fraud == True, 1))).label("fraud_cnt"),
        func.count(Transaction.id).label("total_cnt"),
        func.avg(Transaction.final_risk_score).label("risk_avg")
    ).join(Transaction, Transaction.location_id == Location.id).group_by(
        Location.city, Location.state, Location.latitude, Location.longitude
    ).all()

    return [
        GeographicHeatmapPoint(
            city=g.city,
            state=g.state,
            latitude=g.latitude,
            longitude=g.longitude,
            fraud_count=g.fraud_cnt,
            total_count=g.total_cnt,
            risk_score_avg=float(g.risk_avg or 0.0)
        ) for g in geo_query
    ]


@router.get("/user-risk/{upi_id}", response_model=UserRiskProfileSummary)
def get_user_risk_profile(upi_id: str, db: Session = Depends(get_db), current_user: User = Depends(get_current_user)):
    # 1. Fetch transactions
    txs = db.query(Transaction).filter(Transaction.sender_upi_id == upi_id).order_by(desc(Transaction.timestamp)).all()
    if not txs:
        raise HTTPException(status_code=404, detail="No transaction records found for this user.")

    total_volume = sum(float(t.amount) for t in txs)
    fraud_count = sum(1 for t in txs if t.is_fraud)
    failed_count = sum(1 for t in txs if t.status == "Failed")
    
    # Device history
    devices_query = db.query(Device).join(Transaction).filter(Transaction.sender_upi_id == upi_id).distinct().all()
    device_history = [{
        "fingerprint": d.device_fingerprint,
        "os": d.os,
        "is_rooted": d.is_rooted_or_jailbroken,
        "is_emulator": d.is_emulator,
        "ip_address": d.ip_address
    } for d in devices_query]

    # Timeline of transactions
    timeline = [{
        "id": str(t.id),
        "ref": t.transaction_ref,
        "amount": float(t.amount),
        "timestamp": t.timestamp.isoformat(),
        "status": t.status,
        "final_risk_score": t.final_risk_score,
        "is_fraud": t.is_fraud
    } for t in txs[:15]]  # Last 15 transactions

    # Determine risk level based on max risk score and fraud history
    max_risk = max(t.final_risk_score for t in txs)
    risk_level = "Low"
    if max_risk > 75 or fraud_count > 0:
        risk_level = "High"
    elif max_risk > 40:
        risk_level = "Medium"

    # Identify suspicious behaviors
    behaviors = []
    if any(d.is_rooted_or_jailbroken for d in devices_query):
        behaviors.append("TRANSACTIONS_VIA_ROOTED_DEVICE")
    if len(devices_query) > 2:
        behaviors.append("MULTIPLE_DEVICES_USED")
    if fraud_count > 0:
        behaviors.append("CONFIRMED_PRIOR_FRAUD")
    if failed_count > 3:
        behaviors.append("MULTIPLE_PAYMENT_FAILURES")

    return UserRiskProfileSummary(
        sender_upi_id=upi_id,
        risk_score=max_risk,
        risk_level=risk_level,
        total_transactions=len(txs),
        total_volume=total_volume,
        fraud_count=fraud_count,
        failed_transactions_count=failed_count,
        device_history=device_history,
        transaction_timeline=timeline,
        suspicious_behaviors=behaviors
    )


@router.get("/merchant-risk/{upi_id}", response_model=MerchantRiskProfileSummary)
def get_merchant_risk_profile(upi_id: str, db: Session = Depends(get_db), current_user: User = Depends(get_current_user)):
    merchant = db.query(Merchant).filter(Merchant.upi_id == upi_id).first()
    if not merchant:
        raise HTTPException(status_code=404, detail="Merchant not found.")

    txs = db.query(Transaction).filter(Transaction.merchant_id == merchant.id).all()
    total_txs = len(txs)
    total_volume = sum(float(t.amount) for t in txs)
    avg_amt = (total_volume / total_txs) if total_txs > 0 else 0.0
    fraud_count = sum(1 for t in txs if t.is_fraud)
    failed_count = sum(1 for t in txs if t.status == "Failed")

    fraud_rate = (fraud_count / total_txs) if total_txs > 0 else 0.0

    return MerchantRiskProfileSummary(
        merchant_name=merchant.merchant_name,
        upi_id=merchant.upi_id,
        mcc=merchant.merchant_category_code,
        risk_level=merchant.risk_level,
        total_transactions=total_txs,
        total_volume=total_volume,
        avg_amount=round(avg_amt, 2),
        failed_count=failed_count,
        fraud_count=fraud_count,
        chargeback_rate=merchant.chargeback_rate,
        fraud_rate=round(fraud_rate, 4)
    )

@router.get("/model-info")
def get_model_info(current_user: User = Depends(get_current_user)):
    meta_path = os.path.join(os.path.dirname(os.path.dirname(__file__)), "ml", "saved_models", "model_comparison.json")
    if not os.path.exists(meta_path):
        raise HTTPException(status_code=404, detail="Model metrics have not been generated yet. Please trigger model retraining.")
    
    try:
        with open(meta_path, "r") as f:
            data = json.load(f)
        return data
    except Exception as e:
        raise HTTPException(status_code=500, detail=f"Failed to read model comparison log: {str(e)}")

def run_retraining():
    try:
        train_and_evaluate_models()
        # reload predictions service dynamically
        from app.ml.predictor import prediction_service
        prediction_service.load_models()
    except Exception as e:
        from app.core.logging import logger
        logger.error(f"Async retraining failed: {str(e)}")

@router.post("/model-retrain")
def trigger_model_retrain(
    background_tasks: BackgroundTasks,
    current_user: User = Depends(get_current_user)
):
    background_tasks.add_task(run_retraining)
    return {"message": "Model retraining task initiated in background."}

