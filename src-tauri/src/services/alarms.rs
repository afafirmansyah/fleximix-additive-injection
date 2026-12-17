use crate::error::AppError;
use serde::{Deserialize, Serialize};
use sqlx::SqlitePool;

use super::audit;

#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct AlarmRow {
    pub id: String,
    pub alarm_at: String,
    pub alarm_type: String,
    pub alarm_code: Option<String>,
    pub description: Option<String>,
    pub device_mac: String,
    pub site_name: Option<String>,
    pub bay_number: Option<String>,
    pub severity: Option<String>,
    pub source_transaction_id: Option<String>,
}

#[derive(Debug, Clone, Serialize, Deserialize, sqlx::FromRow)]
pub struct SeverityMapRow {
    pub alarm_type: String,
    pub alarm_code: String,
    pub severity: String,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct AlarmFilter {
    pub date_from: Option<String>,
    pub date_to: Option<String>,
    pub site_ids: Option<Vec<String>>,
    pub device_ids: Option<Vec<String>>,
    pub severities: Option<Vec<String>>,
    pub page: i64,
    pub page_size: i64,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct AlarmPage {
    pub rows: Vec<AlarmRow>,
    pub total: i64,
    pub page: i64,
    pub page_size: i64,
}

type AlarmDbRow = (
    String,
    String,
    String,
    Option<String>,
    Option<String>,
    String,
    Option<String>,
    Option<String>,
    Option<String>,
    Option<String>,
);

fn in_clause(ids: &[String]) -> (String, Vec<String>) {
    let placeholders = ids.iter().map(|_| "?").collect::<Vec<_>>().join(",");
    (format!("IN ({placeholders})"), ids.to_vec())
}

pub async fn list_alarms(pool: &SqlitePool, filter: &AlarmFilter) -> Result<AlarmPage, AppError> {
    let page_size = filter.page_size.clamp(1, 500);
    let offset = (filter.page.max(1) - 1) * page_size;

    let mut conditions: Vec<String> = vec![];
    let mut params: Vec<String> = vec![];

    if let Some(ref d) = filter.date_from {
        conditions.push("a.alarm_at >= ?".into());
        params.push(d.clone());
    }
    if let Some(ref d) = filter.date_to {
        conditions.push("a.alarm_at <= ?".into());
        params.push(d.clone());
    }
    if let Some(ref ids) = filter.site_ids {
        if !ids.is_empty() {
            let (clause, vals) = in_clause(ids);
            conditions.push(format!("a.site_id {clause}"));
            params.extend(vals);
        }
    }
    if let Some(ref ids) = filter.device_ids {
        if !ids.is_empty() {
            let (clause, vals) = in_clause(ids);
            conditions.push(format!("a.device_id {clause}"));
            params.extend(vals);
        }
    }
    if let Some(ref sevs) = filter.severities {
        if !sevs.is_empty() {
            let (clause, vals) = in_clause(sevs);
            conditions.push(format!("sm.severity {clause}"));
            params.extend(vals);
        }
    }

    let where_sql = if conditions.is_empty() {
        "1=1".to_string()
    } else {
        conditions.join(" AND ")
    };

    let count_sql = format!(
        "SELECT COUNT(*) FROM alarms a
         LEFT JOIN devices d ON d.id = a.device_id
         LEFT JOIN sites s ON s.id = a.site_id
         LEFT JOIN bays b ON b.id = a.bay_id
         LEFT JOIN alarm_severity_map sm ON sm.alarm_type = a.alarm_type AND sm.alarm_code = a.alarm_code
         WHERE {where_sql}"
    );
    let mut count_q = sqlx::query_as::<_, (i64,)>(&count_sql);
    for p in &params {
        count_q = count_q.bind(p);
    }
    let total = count_q.fetch_one(pool).await?;

    let query_sql = format!(
        "SELECT a.id, a.alarm_at, a.alarm_type, a.alarm_code, a.description,
                d.mac as device_mac, s.name as site_name, b.bay_number,
                sm.severity, a.source_transaction_id
         FROM alarms a
         LEFT JOIN devices d ON d.id = a.device_id
         LEFT JOIN sites s ON s.id = a.site_id
         LEFT JOIN bays b ON b.id = a.bay_id
         LEFT JOIN alarm_severity_map sm ON sm.alarm_type = a.alarm_type AND sm.alarm_code = a.alarm_code
         WHERE {where_sql}
         ORDER BY a.alarm_at DESC
         LIMIT {page_size} OFFSET {offset}"
    );
    let mut data_q = sqlx::query_as::<_, AlarmDbRow>(&query_sql);
    for p in &params {
        data_q = data_q.bind(p);
    }
    let db_rows: Vec<AlarmDbRow> = data_q.fetch_all(pool).await?;

    let rows = db_rows
        .into_iter()
        .map(
            |(
                id,
                alarm_at,
                alarm_type,
                alarm_code,
                description,
                device_mac,
                site_name,
                bay_number,
                severity,
                source_transaction_id,
            )| AlarmRow {
                id,
                alarm_at,
                alarm_type,
                alarm_code,
                description,
                device_mac,
                site_name,
                bay_number,
                severity,
                source_transaction_id,
            },
        )
        .collect();

    Ok(AlarmPage {
        rows,
        total: total.0,
        page: filter.page,
        page_size,
    })
}

pub async fn list_severity_map(pool: &SqlitePool) -> Result<Vec<SeverityMapRow>, AppError> {
    Ok(
        sqlx::query_as("SELECT alarm_type, alarm_code, severity FROM alarm_severity_map ORDER BY alarm_type, alarm_code")
            .fetch_all(pool)
            .await?,
    )
}

pub async fn set_severity(
    pool: &SqlitePool,
    user_id: &str,
    alarm_type: &str,
    alarm_code: &str,
    severity: &str,
) -> Result<(), AppError> {
    let valid = ["info", "warning", "critical"];
    if !valid.contains(&severity) {
        return Err(AppError::Validation(format!(
            "Invalid severity: {severity}"
        )));
    }
    sqlx::query(
        "INSERT OR REPLACE INTO alarm_severity_map (alarm_type, alarm_code, severity) VALUES (?, ?, ?)",
    )
    .bind(alarm_type)
    .bind(alarm_code)
    .bind(severity)
    .execute(pool)
    .await?;
    audit::log(
        pool,
        Some(user_id),
        "set_alarm_severity",
        Some("alarm_severity_map"),
        None,
        None,
        Some(severity),
    )
    .await?;
    Ok(())
}
