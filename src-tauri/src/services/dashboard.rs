use crate::error::AppError;
use serde::{Deserialize, Serialize};
use sqlx::SqlitePool;

#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct DashboardKpis {
    pub total_transactions: i64,
    pub total_issued_milli: i64,
    pub total_preset_milli: i64,
    pub active_devices: i64,
    pub active_sites: i64,
    pub active_bays: i64,
    pub total_alarms: i64,
    pub critical_alarms: i64,
    pub unmapped_devices: i64,
    pub recent_imports: i64,
}

#[derive(Debug, Clone, Serialize, Deserialize, sqlx::FromRow)]
pub struct DailyChartRow {
    pub date: String,
    pub transaction_count: i64,
    pub total_issued_milli: i64,
    pub alarm_count: i64,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct DashboardFilter {
    pub date_from: Option<String>,
    pub date_to: Option<String>,
    pub site_id: Option<String>,
    pub bay_id: Option<String>,
    pub device_id: Option<String>,
}

pub async fn get_kpis(
    pool: &SqlitePool,
    filter: &DashboardFilter,
) -> Result<DashboardKpis, AppError> {
    let mut where_tx = vec!["1=1".to_string()];
    if let Some(ref d) = filter.date_from {
        where_tx.push(format!("t.transaction_date >= '{d}'"));
    }
    if let Some(ref d) = filter.date_to {
        where_tx.push(format!("t.transaction_date <= '{d}'"));
    }
    if let Some(ref s) = filter.site_id {
        where_tx.push(format!("t.site_id = '{s}'"));
    }
    if let Some(ref b) = filter.bay_id {
        where_tx.push(format!("t.bay_id = '{b}'"));
    }
    if let Some(ref d) = filter.device_id {
        where_tx.push(format!("t.device_id = '{d}'"));
    }
    let where_tx_sql = where_tx.join(" AND ");

    let tx_stats: (i64, Option<i64>, Option<i64>) = sqlx::query_as(&format!(
        "SELECT COUNT(*), SUM(totaliser_end_milli - totaliser_start_milli), SUM(preset_milli)
         FROM transactions t WHERE {where_tx_sql}"
    ))
    .fetch_one(pool)
    .await?;

    let active_devices: (i64,) = sqlx::query_as("SELECT COUNT(*) FROM devices WHERE is_active = 1")
        .fetch_one(pool)
        .await?;

    let active_sites: (i64,) = sqlx::query_as("SELECT COUNT(*) FROM sites WHERE is_active = 1")
        .fetch_one(pool)
        .await?;

    let active_bays: (i64,) = sqlx::query_as("SELECT COUNT(*) FROM bays WHERE is_active = 1")
        .fetch_one(pool)
        .await?;

    let total_alarms: (i64,) = sqlx::query_as("SELECT COUNT(*) FROM alarms")
        .fetch_one(pool)
        .await?;

    let critical_alarms: (i64,) = sqlx::query_as(
        "SELECT COUNT(*) FROM alarms a
         JOIN alarm_severity_map sm ON sm.alarm_type = a.alarm_type AND sm.alarm_code = a.alarm_code
         WHERE sm.severity = 'critical'",
    )
    .fetch_one(pool)
    .await?;

    let unmapped: (i64,) = sqlx::query_as(
        "SELECT COUNT(*) FROM devices d
         WHERE NOT EXISTS (SELECT 1 FROM device_assignment_history h WHERE h.device_id = d.id AND h.valid_to IS NULL)",
    )
    .fetch_one(pool)
    .await?;

    let recent_imports: (i64,) = sqlx::query_as(
        "SELECT COUNT(*) FROM import_batches WHERE created_at >= datetime('now', '-7 days')",
    )
    .fetch_one(pool)
    .await?;

    Ok(DashboardKpis {
        total_transactions: tx_stats.0,
        total_issued_milli: tx_stats.1.unwrap_or(0),
        total_preset_milli: tx_stats.2.unwrap_or(0),
        active_devices: active_devices.0,
        active_sites: active_sites.0,
        active_bays: active_bays.0,
        total_alarms: total_alarms.0,
        critical_alarms: critical_alarms.0,
        unmapped_devices: unmapped.0,
        recent_imports: recent_imports.0,
    })
}

pub async fn get_daily_chart_data(
    pool: &SqlitePool,
    filter: &DashboardFilter,
) -> Result<Vec<DailyChartRow>, AppError> {
    let mut where_tx = vec!["1=1".to_string()];
    if let Some(ref d) = filter.date_from {
        where_tx.push(format!("transaction_date >= '{d}'"));
    }
    if let Some(ref d) = filter.date_to {
        where_tx.push(format!("transaction_date <= '{d}'"));
    }
    if let Some(ref s) = filter.site_id {
        where_tx.push(format!("site_id = '{s}'"));
    }
    let where_sql = where_tx.join(" AND ");

    Ok(sqlx::query_as(&format!(
        "SELECT transaction_date as date,
                COUNT(*) as transaction_count,
                COALESCE(SUM(totaliser_end_milli - totaliser_start_milli), 0) as total_issued_milli,
                0 as alarm_count
         FROM transactions
         WHERE {where_sql}
         GROUP BY transaction_date
         ORDER BY transaction_date
         LIMIT 90"
    ))
    .fetch_all(pool)
    .await?)
}
