use crate::error::AppError;
use flexidose_core::calc::{calculate, CalcConfig, CalcResult};
use serde::{Deserialize, Serialize};
use sqlx::SqlitePool;

#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct TransactionRow {
    pub id: String,
    pub transaction_no: Option<String>,
    pub transaction_date: String,
    pub start_at: Option<String>,
    pub end_at: Option<String>,
    pub device_mac: String,
    pub site_name: Option<String>,
    pub bay_number: Option<String>,
    pub totaliser_start_milli: Option<i64>,
    pub totaliser_end_milli: Option<i64>,
    pub preset_milli: Option<i64>,
    pub tt_comp_milli: Option<i64>,
    pub ppm_milli: Option<i64>,
    pub start_epoch: Option<i64>,
    pub end_epoch: Option<i64>,
    pub raw_row: String,
    pub calc: Option<CalcResult>,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct TransactionFilter {
    pub date_from: Option<String>,
    pub date_to: Option<String>,
    pub site_ids: Option<Vec<String>>,
    pub bay_ids: Option<Vec<String>>,
    pub device_ids: Option<Vec<String>>,
    pub page: i64,
    pub page_size: i64,
    pub sort_col: Option<String>,
    pub sort_dir: Option<String>,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct TransactionPage {
    pub rows: Vec<TransactionRow>,
    pub total: i64,
    pub page: i64,
    pub page_size: i64,
}

const ALLOWED_SORT: &[&str] = &[
    "transaction_date",
    "start_at",
    "end_at",
    "device_mac",
    "site_name",
    "bay_number",
    "totaliser_start_milli",
    "totaliser_end_milli",
    "preset_milli",
    "transaction_no",
];

type TxDbRow = (
    String,
    Option<String>,
    String,
    Option<String>,
    Option<String>,
    String,
    Option<String>,
    Option<String>,
    Option<i64>,
    Option<i64>,
    Option<i64>,
    Option<i64>,
    Option<i64>,
    Option<i64>,
    Option<i64>,
    String,
);

fn map_row(row: TxDbRow, config: &CalcConfig) -> TransactionRow {
    let (
        id,
        transaction_no,
        transaction_date,
        start_at,
        end_at,
        device_mac,
        site_name,
        bay_number,
        totaliser_start_milli,
        totaliser_end_milli,
        preset_milli,
        tt_comp_milli,
        ppm_milli,
        start_epoch,
        end_epoch,
        raw_row,
    ) = row;
    let calc = match (totaliser_start_milli, totaliser_end_milli) {
        (Some(s), Some(e)) => Some(calculate(
            config,
            s,
            e,
            preset_milli,
            tt_comp_milli,
            start_epoch,
            end_epoch,
        )),
        _ => None,
    };
    TransactionRow {
        id,
        transaction_no,
        transaction_date,
        start_at,
        end_at,
        device_mac,
        site_name,
        bay_number,
        totaliser_start_milli,
        totaliser_end_milli,
        preset_milli,
        tt_comp_milli,
        ppm_milli,
        start_epoch,
        end_epoch,
        raw_row,
        calc,
    }
}

const TX_SELECT: &str = "SELECT t.id, t.transaction_no, t.transaction_date, t.start_at, t.end_at,
        d.mac as device_mac, s.name as site_name, b.bay_number,
        t.totaliser_start_milli, t.totaliser_end_milli, t.preset_milli,
        t.tt_comp_milli, t.ppm_milli, t.start_epoch, t.end_epoch, t.raw_row
 FROM transactions t
 LEFT JOIN devices d ON d.id = t.device_id
 LEFT JOIN sites s ON s.id = t.site_id
 LEFT JOIN bays b ON b.id = t.bay_id";

/// Build a safe IN-clause placeholder string and return (sql_fragment, values).
/// e.g. ids=["a","b"] → ("IN (?,?)", ["a","b"])
fn in_clause(ids: &[String]) -> (String, Vec<String>) {
    let placeholders = ids.iter().map(|_| "?").collect::<Vec<_>>().join(",");
    (format!("IN ({placeholders})"), ids.to_vec())
}

pub async fn list_transactions(
    pool: &SqlitePool,
    filter: &TransactionFilter,
    config: &CalcConfig,
) -> Result<TransactionPage, AppError> {
    let page_size = filter.page_size.clamp(1, 500);
    let offset = (filter.page.max(1) - 1) * page_size;

    let sort_col = filter
        .sort_col
        .as_deref()
        .filter(|c| ALLOWED_SORT.contains(c))
        .unwrap_or("transaction_date");
    let sort_dir = match filter.sort_dir.as_deref() {
        Some("asc") => "ASC",
        _ => "DESC",
    };

    // Build WHERE with bound params
    let mut conditions: Vec<String> = vec![];
    let mut params: Vec<String> = vec![];

    if let Some(ref d) = filter.date_from {
        conditions.push("t.transaction_date >= ?".into());
        params.push(d.clone());
    }
    if let Some(ref d) = filter.date_to {
        conditions.push("t.transaction_date <= ?".into());
        params.push(d.clone());
    }
    if let Some(ref ids) = filter.site_ids {
        if !ids.is_empty() {
            let (clause, vals) = in_clause(ids);
            conditions.push(format!("t.site_id {clause}"));
            params.extend(vals);
        }
    }
    if let Some(ref ids) = filter.bay_ids {
        if !ids.is_empty() {
            let (clause, vals) = in_clause(ids);
            conditions.push(format!("t.bay_id {clause}"));
            params.extend(vals);
        }
    }
    if let Some(ref ids) = filter.device_ids {
        if !ids.is_empty() {
            let (clause, vals) = in_clause(ids);
            conditions.push(format!("t.device_id {clause}"));
            params.extend(vals);
        }
    }

    let where_sql = if conditions.is_empty() {
        "1=1".to_string()
    } else {
        conditions.join(" AND ")
    };

    let count_sql = format!(
        "SELECT COUNT(*) FROM transactions t
         LEFT JOIN devices d ON d.id = t.device_id
         LEFT JOIN sites s ON s.id = t.site_id
         LEFT JOIN bays b ON b.id = t.bay_id
         WHERE {where_sql}"
    );
    let mut count_q = sqlx::query_as::<_, (i64,)>(&count_sql);
    for p in &params {
        count_q = count_q.bind(p);
    }
    let total = count_q.fetch_one(pool).await?;

    let query_sql = format!(
        "{TX_SELECT} WHERE {where_sql} ORDER BY {sort_col} {sort_dir} LIMIT {page_size} OFFSET {offset}"
    );
    let mut data_q = sqlx::query_as::<_, TxDbRow>(&query_sql);
    for p in &params {
        data_q = data_q.bind(p);
    }
    let db_rows: Vec<TxDbRow> = data_q.fetch_all(pool).await?;
    let rows = db_rows.into_iter().map(|r| map_row(r, config)).collect();

    Ok(TransactionPage {
        rows,
        total: total.0,
        page: filter.page,
        page_size,
    })
}

pub async fn get_transaction_by_id(
    pool: &SqlitePool,
    id: &str,
    config: &CalcConfig,
) -> Result<TransactionRow, AppError> {
    let row: Option<TxDbRow> = sqlx::query_as(&format!("{TX_SELECT} WHERE t.id = ?"))
        .bind(id)
        .fetch_optional(pool)
        .await?;
    row.map(|r| map_row(r, config))
        .ok_or_else(|| AppError::NotFound(id.to_string()))
}
