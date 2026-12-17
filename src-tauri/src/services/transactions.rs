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
    pub site_id: Option<String>,
    pub bay_id: Option<String>,
    pub device_id: Option<String>,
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

    let mut where_clauses = vec!["1=1".to_string()];
    if let Some(ref d) = filter.date_from {
        where_clauses.push(format!("t.transaction_date >= '{d}'"));
    }
    if let Some(ref d) = filter.date_to {
        where_clauses.push(format!("t.transaction_date <= '{d}'"));
    }
    if let Some(ref s) = filter.site_id {
        where_clauses.push(format!("t.site_id = '{s}'"));
    }
    if let Some(ref b) = filter.bay_id {
        where_clauses.push(format!("t.bay_id = '{b}'"));
    }
    if let Some(ref d) = filter.device_id {
        where_clauses.push(format!("t.device_id = '{d}'"));
    }
    let where_sql = where_clauses.join(" AND ");

    let count_sql = format!(
        "SELECT COUNT(*) FROM transactions t
         LEFT JOIN devices d ON d.id = t.device_id
         LEFT JOIN sites s ON s.id = t.site_id
         LEFT JOIN bays b ON b.id = t.bay_id
         WHERE {where_sql}"
    );
    let total: (i64,) = sqlx::query_as(&count_sql).fetch_one(pool).await?;

    let query_sql = format!(
        "SELECT t.id, t.transaction_no, t.transaction_date, t.start_at, t.end_at,
                d.mac as device_mac, s.name as site_name, b.bay_number,
                t.totaliser_start_milli, t.totaliser_end_milli, t.preset_milli,
                t.tt_comp_milli, t.ppm_milli, t.start_epoch, t.end_epoch, t.raw_row
         FROM transactions t
         LEFT JOIN devices d ON d.id = t.device_id
         LEFT JOIN sites s ON s.id = t.site_id
         LEFT JOIN bays b ON b.id = t.bay_id
         WHERE {where_sql}
         ORDER BY {sort_col} {sort_dir}
         LIMIT {page_size} OFFSET {offset}"
    );

    let db_rows: Vec<TxDbRow> = sqlx::query_as(&query_sql).fetch_all(pool).await?;

    let rows = db_rows
        .into_iter()
        .map(
            |(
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
            )| {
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
            },
        )
        .collect();

    Ok(TransactionPage {
        rows,
        total: total.0,
        page: filter.page,
        page_size,
    })
}
