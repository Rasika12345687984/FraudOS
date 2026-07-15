-- ====================================================================
-- ADVANCED SQL ANALYTICAL QUERIES
-- ====================================================================

-- 1. QUERY: Detecting Suspicious Geographic Hops (Velocity Travel)
-- Goal: Find transactions where a user traveled faster than 150 km/h between contiguous events.
-- Uses: CTEs, Window Functions (LAG), JOINs, Mathematical speed metrics.
WITH UserTxHistory AS (
    SELECT 
        t.id AS tx_id,
        t.transaction_ref,
        t.sender_upi_id,
        t.amount,
        t.timestamp AS current_tx_time,
        l.city AS current_city,
        l.latitude AS lat1,
        l.longitude AS lon1,
        -- Previous transaction details
        LAG(t.timestamp) OVER(PARTITION BY t.sender_upi_id ORDER BY t.timestamp) AS prev_tx_time,
        LAG(l.city) OVER(PARTITION BY t.sender_upi_id ORDER BY t.timestamp) AS prev_city,
        LAG(l.latitude) OVER(PARTITION BY t.sender_upi_id ORDER BY t.timestamp) AS prev_lat,
        LAG(l.longitude) OVER(PARTITION BY t.sender_upi_id ORDER BY t.timestamp) AS prev_lon
    FROM transactions t
    JOIN locations l ON t.location_id = l.id
),
HopDistances AS (
    SELECT 
        tx_id,
        transaction_ref,
        sender_upi_id,
        amount,
        current_tx_time,
        prev_tx_time,
        current_city,
        prev_city,
        EXTRACT(EPOCH FROM (current_tx_time - prev_tx_time)) / 60.0 AS time_diff_minutes,
        -- Haversine formula calculation in SQL (6371 * ACOS(...))
        6371.0 * ACOS(
            LEAST(1.0, 
                COS(RADIANS(prev_lat)) * COS(RADIANS(lat1)) * 
                COS(RADIANS(lon1) - RADIANS(prev_lon)) + 
                SIN(RADIANS(prev_lat)) * SIN(RADIANS(lat1))
            )
        ) AS distance_km
    FROM UserTxHistory
    WHERE prev_tx_time IS NOT NULL AND current_tx_time != prev_tx_time
)
SELECT 
    tx_id,
    transaction_ref,
    sender_upi_id,
    amount,
    current_tx_time,
    time_diff_minutes,
    distance_km,
    (distance_km / (time_diff_minutes / 60.0)) AS calculated_speed_kmh,
    CONCAT(prev_city, ' -> ', current_city) AS travel_hop
FROM HopDistances
WHERE time_diff_minutes < 180.0 AND (distance_km / (time_diff_minutes / 60.0)) > 150.0
ORDER BY calculated_speed_kmh DESC;


-- 2. QUERY: Transaction Rolling Analytics & Spikes Detection
-- Goal: Calculate rolling averages and flag transactions that exceed 3x the user's recent rolling average.
-- Uses: Window Functions (AVG, SUM with rolling frame), ROW_NUMBER, CTEs.
WITH RollingMetrics AS (
    SELECT 
        id AS tx_id,
        transaction_ref,
        sender_upi_id,
        amount,
        timestamp,
        -- Average amount of preceding 5 transactions for this user
        AVG(amount) OVER (
            PARTITION BY sender_upi_id 
            ORDER BY timestamp 
            ROWS BETWEEN 5 PRECEDING AND 1 PRECEDING
        ) AS rolling_avg_amount_last_5,
        -- Row number to filter out initial transactions with little history
        ROW_NUMBER() OVER (PARTITION BY sender_upi_id ORDER BY timestamp) AS user_tx_seq
    FROM transactions
)
SELECT 
    tx_id,
    transaction_ref,
    sender_upi_id,
    amount,
    timestamp,
    ROUND(COALESCE(rolling_avg_amount_last_5, amount)::NUMERIC, 2) AS user_prev_rolling_avg,
    ROUND((amount / NULLIF(rolling_avg_amount_last_5, 0))::NUMERIC, 2) AS volume_multiplier
FROM RollingMetrics
WHERE user_tx_seq > 3 AND amount > (3.0 * rolling_avg_amount_last_5)
ORDER BY amount DESC;


-- 3. QUERY: High-Risk Merchants Aggregation
-- Goal: Aggregate merchant metrics, compute fraud percentages, and filter for high-risk vendors.
-- Uses: LEFT JOIN, GROUP BY, HAVING, complex aggregations.
SELECT 
    m.id AS merchant_id,
    m.merchant_name,
    m.upi_id AS merchant_upi_id,
    m.merchant_category_code AS mcc,
    COUNT(t.id) AS transaction_count,
    ROUND(SUM(t.amount)::NUMERIC, 2) AS total_processed_volume,
    COUNT(CASE WHEN t.is_fraud = TRUE THEN 1 END) AS total_fraud_transactions,
    ROUND((COUNT(CASE WHEN t.is_fraud = TRUE THEN 1 END)::FLOAT / NULLIF(COUNT(t.id), 0) * 100)::NUMERIC, 2) AS calculated_fraud_rate_pct,
    m.chargeback_rate
FROM merchants m
LEFT JOIN transactions t ON m.id = t.merchant_id
GROUP BY m.id, m.merchant_name, m.upi_id, m.merchant_category_code, m.chargeback_rate
HAVING COUNT(t.id) >= 5 AND (
    COUNT(CASE WHEN t.is_fraud = TRUE THEN 1 END)::FLOAT / COUNT(t.id) > 0.05 OR m.chargeback_rate > 0.02
)
ORDER BY calculated_fraud_rate_pct DESC, chargeback_rate DESC;


-- 4. QUERY: Analyst Case Workload audit logs
-- Goal: Audit analysts alert resolution timelines, rank workload resolution counts.
-- Uses: CTEs, Window Functions (DENSE_RANK, ROW_NUMBER, LAG).
WITH CaseResolutionLog AS (
    SELECT 
        fa.id AS alert_id,
        fa.analyst_id,
        u.username AS analyst_name,
        fa.risk_score,
        fa.alert_status,
        fa.created_at AS alert_open_time,
        fa.resolved_at AS alert_resolution_time,
        EXTRACT(EPOCH FROM (fa.resolved_at - fa.created_at)) / 60.0 AS resolution_time_minutes
    FROM fraud_alerts fa
    JOIN users u ON fa.analyst_id = u.id
    WHERE fa.alert_status IN ('Resolved-Fraud', 'Resolved-Legitimate')
),
AnalystRanks AS (
    SELECT 
        analyst_id,
        analyst_name,
        COUNT(alert_id) AS resolved_count,
        ROUND(AVG(resolution_time_minutes)::NUMERIC, 2) AS avg_resolution_time_mins,
        -- Dense rank of analysts based on their total caseload resolved
        DENSE_RANK() OVER (ORDER BY COUNT(alert_id) DESC) AS rank_by_caseload
    FROM CaseResolutionLog
    GROUP BY analyst_id, analyst_name
)
SELECT 
    rank_by_caseload,
    analyst_name,
    resolved_count,
    avg_resolution_time_mins
FROM AnalystRanks
ORDER BY rank_by_caseload ASC;
