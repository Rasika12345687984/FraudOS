-- ====================================================================
-- VIEWS
-- ====================================================================

-- 1. View: Analyst Alert Summary for rapid queue management
CREATE OR REPLACE VIEW v_analyst_alert_summary AS
SELECT 
    fa.id AS alert_id,
    fa.alert_status,
    fa.risk_score,
    fa.rule_violations,
    fa.created_at AS alert_created_at,
    t.id AS transaction_id,
    t.transaction_ref,
    t.sender_upi_id,
    t.receiver_upi_id,
    t.amount,
    t.timestamp AS transaction_timestamp,
    d.device_fingerprint,
    d.is_rooted_or_jailbroken,
    m.merchant_name,
    l.city,
    l.state,
    u.username AS assigned_analyst
FROM fraud_alerts fa
JOIN transactions t ON fa.transaction_id = t.id
JOIN devices d ON t.device_id = d.id
JOIN locations l ON t.location_id = l.id
LEFT JOIN merchants m ON t.merchant_id = m.id
LEFT JOIN users u ON fa.analyst_id = u.id;

-- 2. View: Merchant Risk Analytics Profile
CREATE OR REPLACE VIEW v_merchant_risk_profile AS
SELECT 
    m.id AS merchant_id,
    m.merchant_name,
    m.merchant_category_code,
    m.upi_id,
    m.risk_level,
    COUNT(t.id) AS total_transactions,
    COALESCE(SUM(t.amount), 0) AS total_volume,
    COALESCE(AVG(t.amount), 0) AS avg_amount,
    COUNT(CASE WHEN t.is_fraud = TRUE THEN 1 END) AS fraud_count,
    CASE 
        WHEN COUNT(t.id) > 0 THEN COUNT(CASE WHEN t.is_fraud = TRUE THEN 1 END)::FLOAT / COUNT(t.id) 
        ELSE 0.0 
    END AS calculated_fraud_rate,
    m.chargeback_rate
FROM merchants m
LEFT JOIN transactions t ON m.id = t.merchant_id
GROUP BY m.id, m.merchant_name, m.merchant_category_code, m.upi_id, m.risk_level, m.chargeback_rate;

-- 3. View: User Risk Profile
CREATE OR REPLACE VIEW v_user_risk_profile AS
SELECT 
    t.sender_upi_id,
    COUNT(t.id) AS total_transactions,
    COALESCE(SUM(t.amount), 0) AS total_volume,
    COALESCE(AVG(t.amount), 0) AS avg_amount,
    COUNT(CASE WHEN t.is_fraud = TRUE THEN 1 END) AS fraud_count,
    MAX(t.final_risk_score) AS max_risk_score,
    CASE 
        WHEN COUNT(t.id) > 0 THEN COUNT(CASE WHEN t.is_fraud = TRUE THEN 1 END)::FLOAT / COUNT(t.id) 
        ELSE 0.0 
    END AS calculated_fraud_rate
FROM transactions t
GROUP BY t.sender_upi_id;


-- ====================================================================
-- TRIGGERS & TRIGGER FUNCTIONS
-- ====================================================================

-- 1. Trigger to log alert status changes in the audit logs table
CREATE OR REPLACE FUNCTION log_alert_status_change()
RETURNS TRIGGER AS $$
BEGIN
    IF OLD.alert_status IS DISTINCT FROM NEW.alert_status THEN
        INSERT INTO audit_logs (user_id, action, details, created_at)
        VALUES (
            NEW.analyst_id,
            'ALERT_STATUS_UPDATE',
            CONCAT('Alert ID ', NEW.id, ' status changed from ', OLD.alert_status, ' to ', NEW.alert_status, '. Notes: ', COALESCE(NEW.analyst_notes, 'None')),
            timezone('utc', now())
        );
    END IF;
    RETURN NEW;
END;
$$ LANGUAGE plpgsql;

DROP TRIGGER IF EXISTS trg_log_alert_status_change ON fraud_alerts;
CREATE TRIGGER trg_log_alert_status_change
AFTER UPDATE ON fraud_alerts
FOR EACH ROW
EXECUTE FUNCTION log_alert_status_change();

-- 2. Trigger to automatically update updated_at fields
CREATE OR REPLACE FUNCTION update_modified_column()
RETURNS TRIGGER AS $$
BEGIN
    NEW.updated_at = timezone('utc', now());
    RETURN NEW;
END;
$$ LANGUAGE plpgsql;

-- Apply modified_at trigger on tables
DROP TRIGGER IF EXISTS update_users_modtime ON users;
CREATE TRIGGER update_users_modtime BEFORE UPDATE ON users FOR EACH ROW EXECUTE FUNCTION update_modified_column();

DROP TRIGGER IF EXISTS update_banks_modtime ON banks;
CREATE TRIGGER update_banks_modtime BEFORE UPDATE ON banks FOR EACH ROW EXECUTE FUNCTION update_modified_column();

DROP TRIGGER IF EXISTS update_merchants_modtime ON merchants;
CREATE TRIGGER update_merchants_modtime BEFORE UPDATE ON merchants FOR EACH ROW EXECUTE FUNCTION update_modified_column();

DROP TRIGGER IF EXISTS update_devices_modtime ON devices;
CREATE TRIGGER update_devices_modtime BEFORE UPDATE ON devices FOR EACH ROW EXECUTE FUNCTION update_modified_column();

DROP TRIGGER IF EXISTS update_locations_modtime ON locations;
CREATE TRIGGER update_locations_modtime BEFORE UPDATE ON locations FOR EACH ROW EXECUTE FUNCTION update_modified_column();

DROP TRIGGER IF EXISTS update_fraud_alerts_modtime ON fraud_alerts;
CREATE TRIGGER update_fraud_alerts_modtime BEFORE UPDATE ON fraud_alerts FOR EACH ROW EXECUTE FUNCTION update_modified_column();


-- ====================================================================
-- STORED PROCEDURES
-- ====================================================================

-- Stored Procedure: Generate Daily Fraud Metrics
CREATE OR REPLACE PROCEDURE sp_generate_daily_report(
    IN p_report_date DATE,
    OUT p_total_txs BIGINT,
    OUT p_fraud_txs BIGINT,
    OUT p_fraud_pct FLOAT,
    OUT p_total_volume NUMERIC,
    OUT p_revenue_lost NUMERIC
)
LANGUAGE plpgsql
AS $$
BEGIN
    SELECT 
        COUNT(id),
        COUNT(CASE WHEN is_fraud = TRUE THEN 1 END),
        CASE WHEN COUNT(id) > 0 THEN COUNT(CASE WHEN is_fraud = TRUE THEN 1 END)::FLOAT / COUNT(id) * 100 ELSE 0.0 END,
        COALESCE(SUM(amount), 0),
        COALESCE(SUM(CASE WHEN is_fraud = TRUE THEN amount ELSE 0 END), 0)
    INTO 
        p_total_txs,
        p_fraud_txs,
        p_fraud_pct,
        p_total_volume,
        p_revenue_lost
    FROM transactions
    WHERE timestamp::DATE = p_report_date;
END;
$$;
