from typing import List, Dict, Any, Optional
from pydantic import BaseModel

class DashboardKPIs(BaseModel):
    total_transactions: int
    total_volume: float
    fraud_count: int
    fraud_percentage: float
    average_amount: float
    revenue_lost: float
    chargebacks_count: int

class BarChartItem(BaseModel):
    name: str
    value: float
    count: int = 0

class LineChartItem(BaseModel):
    date_or_hour: str
    total_count: int
    fraud_count: int
    total_amount: float
    fraud_amount: float

class DeviceIntelSummary(BaseModel):
    total_devices: int
    rooted_count: int
    emulator_count: int
    multiple_accounts_count: int  # Devices with > 2 accounts linked

class GeographicHeatmapPoint(BaseModel):
    city: str
    state: str
    latitude: float
    longitude: float
    fraud_count: int
    total_count: int
    risk_score_avg: float

class DashboardSummary(BaseModel):
    kpis: DashboardKPIs
    hourly_trends: List[LineChartItem]
    top_fraud_banks: List[BarChartItem]
    top_fraud_cities: List[BarChartItem]
    top_fraud_merchants: List[BarChartItem]

class UserRiskProfileSummary(BaseModel):
    sender_upi_id: str
    risk_score: float
    risk_level: str
    total_transactions: int
    total_volume: float
    fraud_count: int
    failed_transactions_count: int
    device_history: List[Dict[str, Any]]
    transaction_timeline: List[Dict[str, Any]]
    suspicious_behaviors: List[str]

class MerchantRiskProfileSummary(BaseModel):
    merchant_name: str
    upi_id: str
    mcc: str
    risk_level: str
    total_transactions: int
    total_volume: float
    avg_amount: float
    failed_count: int
    fraud_count: int
    chargeback_rate: float
    fraud_rate: float
