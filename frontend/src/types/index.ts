export interface User {
  id: string;
  username: string;
  email: string;
  role: 'Admin' | 'Fraud Analyst' | 'Bank Officer' | 'Viewer';
  is_active: boolean;
  created_at: string;
  updated_at: string;
}

export interface Transaction {
  id: string;
  transaction_ref: string;
  sender_upi_id: string;
  receiver_upi_id: string;
  amount: number;
  timestamp: string;
  status: 'Success' | 'Failed' | 'Pending' | 'Flagged';
  failure_reason?: string;
  channel: string;
  device_id: number;
  merchant_id?: number;
  location_id: number;
  sender_bank_id: number;
  receiver_bank_id: number;
  is_fraud: boolean;
  fraud_probability: number;
  rule_risk_score: number;
  ml_risk_score: number;
  final_risk_score: number;
  created_at: string;
}

export interface FraudAlert {
  id: number;
  transaction_id: string;
  alert_status: 'Open' | 'Investigating' | 'Resolved-Fraud' | 'Resolved-Legitimate';
  risk_score: number;
  rule_violations?: { rules: string[] };
  ml_prediction_details?: {
    model_used: string;
    anomaly_prediction: number;
    anomaly_score: number;
    shap_features: Array<{ feature: string; value: number; shap_contribution: number }>;
  };
  analyst_id?: string;
  analyst_notes?: string;
  resolved_at?: string;
  created_at: string;
  updated_at: string;
  
  // Flattened transaction summaries
  transaction_ref?: string;
  sender_upi_id?: string;
  receiver_upi_id?: string;
  amount?: number;
  transaction_timestamp?: string;
  city?: string;
  state?: string;
  device_fingerprint?: string;
  merchant_name?: string;
}

export interface DashboardKPIs {
  total_transactions: number;
  total_volume: number;
  fraud_count: number;
  fraud_percentage: number;
  average_amount: number;
  revenue_lost: number;
  chargebacks_count: number;
}

export interface LineChartItem {
  date_or_hour: string;
  total_count: number;
  fraud_count: number;
  total_amount: number;
  fraud_amount: number;
}

export interface BarChartItem {
  name: string;
  value: number;
  count: number;
}

export interface DashboardSummary {
  kpis: DashboardKPIs;
  hourly_trends: LineChartItem[];
  top_fraud_banks: BarChartItem[];
  top_fraud_cities: BarChartItem[];
  top_fraud_merchants: BarChartItem[];
}

export interface DeviceIntelSummary {
  total_devices: number;
  rooted_count: number;
  emulator_count: number;
  multiple_accounts_count: number;
}

export interface GeographicPoint {
  city: string;
  state: string;
  latitude: number;
  longitude: number;
  fraud_count: number;
  total_count: number;
  risk_score_avg: number;
}

export interface UserRiskProfile {
  sender_upi_id: string;
  risk_score: number;
  risk_level: string;
  total_transactions: number;
  total_volume: number;
  fraud_count: number;
  failed_transactions_count: number;
  device_history: Array<{
    fingerprint: string;
    os: string;
    is_rooted: boolean;
    is_emulator: boolean;
    ip_address?: string;
  }>;
  transaction_timeline: Array<{
    id: string;
    ref: string;
    amount: number;
    timestamp: string;
    status: string;
    final_risk_score: number;
    is_fraud: boolean;
  }>;
  suspicious_behaviors: string[];
}

export interface MerchantRiskProfile {
  merchant_name: string;
  upi_id: string;
  mcc: string;
  risk_level: string;
  total_transactions: number;
  total_volume: number;
  avg_amount: number;
  failed_count: number;
  fraud_count: number;
  chargeback_rate: number;
  fraud_rate: number;
}
