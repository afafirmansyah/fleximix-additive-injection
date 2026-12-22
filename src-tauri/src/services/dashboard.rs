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

#[derive(Debug, Clone, Serialize, Deserialize, sqlx::FromRow)]
pub struct BreakdownRow {
    pub label: String,
    pub transaction_count: i64,
    pub total_issued_milli: i64,
    pub total_preset_milli: i64,
    pub alarm_count: i64,
}

#[derive(Debug, Clone, Serialize, Deserialize, sqlx::FromRow)]
pub struct AlarmTypeRow {
    pub alarm_type: String,
    pub count: i64,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct DashboardBreakdowns {
    pub by_site: Vec<BreakdownRow>,
    pub by_bay: Vec<BreakdownRow>,
    pub by_product: Vec<BreakdownRow>,
    pub alarm_types: Vec<AlarmTypeRow>,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct DashboardFilter {
    pub date_from: Option<String>,
    pub date_to: Option<String>,
    pub site_ids: Option<Vec<String>>,
    pub bay_ids: Option<Vec<String>>,
    pub device_ids: Option<Vec<String>>,
}

fn in_list(ids: &[String]) -> String {
    ids.iter().map(|id| format!("'{id}'")).collect::<Vec<_>>().join(",")
}

fn date_where(filter: &DashboardFilter, table: &str) -> String {
    let mut parts = vec!["1=1".to_string()];
    if let Some(ref d) = filter.date_from {
        parts.push(format!("{table}.transaction_date >= '{d}'"));
    }
    if let Some(ref d) = filter.date_to {
        parts.push(format!("{table}.transaction_date <= '{d}'"));
    }
    if let Some(ref ids) = filter.site_ids {
        if !ids.is_empty() {
            parts.push(format!("COALESCE({table}.site_id, b2.site_id) IN ({})", in_list(ids)));
        }
    }
    if let Some(ref ids) = filter.bay_ids {
        if !ids.is_empty() {
            parts.push(format!("COALESCE({table}.bay_id, h2.bay_id) IN ({})", in_list(ids)));
        }
    }
    if let Some(ref ids) = filter.device_ids {
        if !ids.is_empty() {
            parts.push(format!("{table}.device_id IN ({})", in_list(ids)));
        }
    }
    parts.join(" AND ")
}

const TX_JOINS: &str = "
 LEFT JOIN devices d ON d.id = t.device_id
 LEFT JOIN device_assignment_history h2 ON h2.device_id = t.device_id AND h2.valid_to IS NULL
 LEFT JOIN bays b2 ON b2.id = h2.bay_id
 LEFT JOIN sites s2 ON s2.id = b2.site_id
 LEFT JOIN sites s ON s.id = t.site_id
 LEFT JOIN bays b ON b.id = t.bay_id";

pub async fn get_kpis(pool: &SqlitePool, filter: &DashboardFilter) -> Result<DashboardKpis, AppError> {
    let where_sql = date_where(filter, "t");

    let tx_stats: (i64, Option<i64>, Option<i64>) = sqlx::query_as(&format!(
        "SELECT COUNT(*), SUM(t.totaliser_end_milli - t.totaliser_start_milli), SUM(t.preset_milli)
         FROM transactions t {TX_JOINS} WHERE {where_sql}"
    ))
    .fetch_one(pool).await?;

    let active_devices: (i64,) = sqlx::query_as("SELECT COUNT(*) FROM devices WHERE is_active = 1").fetch_one(pool).await?;
    let active_sites: (i64,) = sqlx::query_as("SELECT COUNT(*) FROM sites WHERE is_active = 1").fetch_one(pool).await?;
    let active_bays: (i64,) = sqlx::query_as("SELECT COUNT(*) FROM bays WHERE is_active = 1").fetch_one(pool).await?;
    let total_alarms: (i64,) = sqlx::query_as("SELECT COUNT(*) FROM alarms").fetch_one(pool).await?;
    let critical_alarms: (i64,) = sqlx::query_as(
        "SELECT COUNT(*) FROM alarms a
         JOIN alarm_severity_map sm ON sm.alarm_type = a.alarm_type AND sm.alarm_code = a.alarm_code
         WHERE sm.severity = 'critical'",
    ).fetch_one(pool).await?;
    let unmapped: (i64,) = sqlx::query_as(
        "SELECT COUNT(*) FROM devices d
         WHERE NOT EXISTS (SELECT 1 FROM device_assignment_history h WHERE h.device_id = d.id AND h.valid_to IS NULL)",
    ).fetch_one(pool).await?;
    let recent_imports: (i64,) = sqlx::query_as(
        "SELECT COUNT(*) FROM import_batches WHERE created_at >= datetime('now', '-7 days')",
    ).fetch_one(pool).await?;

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

pub async fn get_daily_chart_data(pool: &SqlitePool, filter: &DashboardFilter) -> Result<Vec<DailyChartRow>, AppError> {
    let where_sql = date_where(filter, "t");
    Ok(sqlx::query_as(&format!(
        "SELECT t.transaction_date as date,
                COUNT(*) as transaction_count,
                COALESCE(SUM(t.totaliser_end_milli - t.totaliser_start_milli), 0) as total_issued_milli,
                0 as alarm_count
         FROM transactions t {TX_JOINS}
         WHERE {where_sql}
         GROUP BY t.transaction_date
         ORDER BY t.transaction_date
         LIMIT 90"
    ))
    .fetch_all(pool).await?)
}

pub async fn get_breakdowns(pool: &SqlitePool, filter: &DashboardFilter) -> Result<DashboardBreakdowns, AppError> {
    let where_sql = date_where(filter, "t");

    // By site
    let by_site: Vec<BreakdownRow> = sqlx::query_as(&format!(
        "SELECT COALESCE(s.name, s2.name, 'Unmapped') as label,
                COUNT(*) as transaction_count,
                COALESCE(SUM(t.totaliser_end_milli - t.totaliser_start_milli), 0) as total_issued_milli,
                COALESCE(SUM(t.preset_milli), 0) as total_preset_milli,
                0 as alarm_count
         FROM transactions t {TX_JOINS}
         WHERE {where_sql}
         GROUP BY COALESCE(s.name, s2.name, 'Unmapped')
         ORDER BY total_issued_milli DESC
         LIMIT 20"
    ))
    .fetch_all(pool).await?;

    // By bay
    let by_bay: Vec<BreakdownRow> = sqlx::query_as(&format!(
        "SELECT COALESCE(s.name, s2.name, '?') || ' / ' || COALESCE(b.bay_number, b2.bay_number, 'Unmapped') as label,
                COUNT(*) as transaction_count,
                COALESCE(SUM(t.totaliser_end_milli - t.totaliser_start_milli), 0) as total_issued_milli,
                COALESCE(SUM(t.preset_milli), 0) as total_preset_milli,
                0 as alarm_count
         FROM transactions t {TX_JOINS}
         WHERE {where_sql}
         GROUP BY label
         ORDER BY total_issued_milli DESC
         LIMIT 20"
    ))
    .fetch_all(pool).await?;

    // By product (device name)
    let by_product: Vec<BreakdownRow> = sqlx::query_as(&format!(
        "SELECT COALESCE(d.name, d.mac) as label,
                COUNT(*) as transaction_count,
                COALESCE(SUM(t.totaliser_end_milli - t.totaliser_start_milli), 0) as total_issued_milli,
                COALESCE(SUM(t.preset_milli), 0) as total_preset_milli,
                0 as alarm_count
         FROM transactions t {TX_JOINS}
         WHERE {where_sql}
         GROUP BY d.id
         ORDER BY total_issued_milli DESC
         LIMIT 20"
    ))
    .fetch_all(pool).await?;

    // Alarm types
    let alarm_types: Vec<AlarmTypeRow> = sqlx::query_as(
        "SELECT alarm_type, COUNT(*) as count FROM alarms GROUP BY alarm_type ORDER BY count DESC LIMIT 10"
    )
    .fetch_all(pool).await?;

    Ok(DashboardBreakdowns { by_site, by_bay, by_product, alarm_types })
}
