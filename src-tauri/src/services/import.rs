use super::time::now_ist;
use serde::{Deserialize, Serialize};
use sha2::{Digest, Sha256};
use sqlx::SqlitePool;
use std::path::Path;
use uuid::Uuid;

use super::audit;
use super::master_data::upsert_device;
use crate::error::AppError;
use flexidose_core::fingerprint::{alarm_fingerprint, transaction_fingerprint};
use flexidose_core::parser::{parse_alarm_row, parse_transaction_row, RowResult};

#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct ImportSummary {
    pub file_id: String,
    pub batch_id: String,
    pub original_name: String,
    pub total_rows: i64,
    pub imported_rows: i64,
    pub duplicate_rows: i64,
    pub rejected_rows: i64,
    pub unmapped_rows: i64,
    pub warning_rows: i64,
}

#[derive(Debug, Clone, Serialize, Deserialize, sqlx::FromRow)]
pub struct ImportBatch {
    pub id: String,
    pub created_by: String,
    pub created_by_name: Option<String>,
    pub created_at: String,
    pub file_count: i64,
    pub total_imported: i64,
}

#[derive(Debug, Clone, Serialize, Deserialize, sqlx::FromRow)]
pub struct ImportError {
    pub id: String,
    pub file_id: String,
    pub row_number: i64,
    pub severity: String,
    pub column_name: Option<String>,
    pub message: String,
    pub raw_row: String,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct ParserSettings {
    pub kind: FileKind,
}

#[derive(Debug, Clone, Serialize, Deserialize, PartialEq)]
#[serde(rename_all = "snake_case")]
pub enum FileKind {
    Transaction,
    Alarm,
}

pub async fn import_csv_file(
    pool: &SqlitePool,
    user_id: &str,
    batch_id: &str,
    file_path: &Path,
    original_name: &str,
    settings: &ParserSettings,
) -> Result<ImportSummary, AppError> {
    let content = std::fs::read(file_path).map_err(|e| AppError::Internal(e.to_string()))?;
    let sha256_raw = format!("{:x}", Sha256::digest(&content));

    let text = String::from_utf8_lossy(&content);
    let mut lines = text.lines();
    let header_line = lines
        .next()
        .ok_or_else(|| AppError::Validation("Empty file".into()))?;
    let headers: Vec<String> = header_line
        .split(',')
        .map(|h| h.trim().to_string())
        .collect();

    let data_lines: Vec<&str> = lines.filter(|l| !l.trim().is_empty()).collect();

    let file_id = Uuid::new_v4().to_string();
    let stored_path = file_path.to_string_lossy().to_string();
    let settings_json =
        serde_json::to_string(settings).map_err(|e| AppError::Internal(e.to_string()))?;
    // Append file_id to sha256 so the same file content can be re-imported.
    // Per-row fingerprints handle actual deduplication.
    let sha256 = format!("{sha256_raw}-{file_id}");

    // ── Phase 1: parse all rows and resolve devices/assignments BEFORE opening write tx ──

    struct TxRow {
        row_num: usize,
        fingerprint: String,
        device_id: String,
        site_id: Option<String>,
        bay_id: Option<String>,
        sno: Option<String>,
        transaction_date: Option<String>,
        start_time: Option<String>,
        end_time: Option<String>,
        start_epoch: Option<i64>,
        end_epoch: Option<i64>,
        totaliser_start_milli: Option<i64>,
        totaliser_end_milli: Option<i64>,
        preset_milli: Option<i64>,
        tt_comp_milli: Option<i64>,
        ppm_milli: Option<i64>,
        raw_row: String,
        is_warning: bool,
    }

    struct AlarmRow {
        row_num: usize,
        fingerprint: String,
        device_id: String,
        source_transaction_id: Option<String>,
        alarm_at: String,
        alarm_type: String,
        alarm_code: Option<String>,
        description: Option<String>,
        raw_row: String,
    }

    struct ErrRow {
        row_num: usize,
        severity: &'static str,
        message: String,
        raw_row: String,
    }

    let mut tx_rows: Vec<TxRow> = Vec::new();
    let mut alarm_rows: Vec<AlarmRow> = Vec::new();
    let mut err_rows: Vec<ErrRow> = Vec::new();
    let mut total = 0i64;

    for (i, line) in data_lines.iter().enumerate() {
        total += 1;
        let row_num = i + 2;
        let fields: Vec<&str> = line.split(',').collect();

        match settings.kind {
            FileKind::Transaction => {
                let result = parse_transaction_row(&fields, &headers, row_num);
                match result {
                    RowResult::Rejected { reason, raw_row } => {
                        err_rows.push(ErrRow { row_num, severity: "error", message: reason, raw_row });
                    }
                    RowResult::Ok(row) | RowResult::Warning { row, .. } => {
                        let is_warning = matches!(
                            parse_transaction_row(&fields, &headers, row_num),
                            RowResult::Warning { .. }
                        );
                        let fingerprint = transaction_fingerprint(&row);
                        let device = upsert_device(pool, &row.mac).await?;
                        let tx_datetime = format!(
                            "{}T{}",
                            row.transaction_date.as_deref().unwrap_or(""),
                            row.start_time.as_deref().unwrap_or("00:00:00")
                        );
                        let assignment: Option<(String, String)> = sqlx::query_as(
                            "SELECT bay_id, (SELECT site_id FROM bays WHERE id = h.bay_id) as site_id
                             FROM device_assignment_history h
                             WHERE device_id = ?
                               AND datetime(valid_from) <= datetime(?)
                               AND (valid_to IS NULL OR datetime(valid_to) > datetime(?))
                             LIMIT 1",
                        )
                        .bind(&device.id)
                        .bind(&tx_datetime)
                        .bind(&tx_datetime)
                        .fetch_optional(pool)
                        .await?;

                        let (bay_id, site_id) = match assignment {
                            Some((b, s)) => (Some(b), Some(s)),
                            None => (None, None),
                        };

                        tx_rows.push(TxRow {
                            row_num,
                            fingerprint,
                            device_id: device.id,
                            site_id,
                            bay_id,
                            sno: row.sno,
                            transaction_date: row.transaction_date,
                            start_time: row.start_time,
                            end_time: row.end_time,
                            start_epoch: row.start_epoch,
                            end_epoch: row.end_epoch,
                            totaliser_start_milli: row.totaliser_start_milli,
                            totaliser_end_milli: row.totaliser_end_milli,
                            preset_milli: row.preset_milli,
                            tt_comp_milli: row.tt_comp_milli,
                            ppm_milli: row.ppm_milli,
                            raw_row: row.raw_row,
                            is_warning,
                        });
                    }
                }
            }
            FileKind::Alarm => {
                let result = parse_alarm_row(&fields, &headers, row_num);
                match result {
                    RowResult::Rejected { reason, raw_row } => {
                        err_rows.push(ErrRow { row_num, severity: "error", message: reason, raw_row });
                    }
                    RowResult::Ok(row) | RowResult::Warning { row, .. } => {
                        let fingerprint = alarm_fingerprint(&row);
                        let device = upsert_device(pool, &row.mac).await?;
                        alarm_rows.push(AlarmRow {
                            row_num,
                            fingerprint,
                            device_id: device.id,
                            source_transaction_id: row.source_transaction_id,
                            alarm_at: row.alarm_at,
                            alarm_type: row.alarm_type,
                            alarm_code: row.alarm_code,
                            description: row.description,
                            raw_row: row.raw_row,
                        });
                    }
                }
            }
        }
    }

    // ── Phase 2: single write transaction ──
    let mut imported = 0i64;
    let mut duplicates = 0i64;
    let rejected = err_rows.len() as i64;
    let mut unmapped = 0i64;
    let mut warnings = 0i64;

    let mut db_tx = pool.begin().await?;

    // Insert batch file record first (FK anchor)
    sqlx::query(
        "INSERT INTO import_batch_files (id, import_batch_id, kind, original_name, sha256, stored_path,
         parser_settings, total_rows, imported_rows, duplicate_rows, rejected_rows, unmapped_rows, warning_rows)
         VALUES (?, ?, ?, ?, ?, ?, ?, 0, 0, 0, 0, 0, 0)",
    )
    .bind(&file_id)
    .bind(batch_id)
    .bind(match settings.kind {
        FileKind::Transaction => "transaction",
        FileKind::Alarm => "alarm",
    })
    .bind(original_name)
    .bind(&sha256)
    .bind(&stored_path)
    .bind(&settings_json)
    .execute(&mut *db_tx)
    .await?;

    // Insert parse errors
    for e in &err_rows {
        let err_id = Uuid::new_v4().to_string();
        sqlx::query(
            "INSERT INTO import_errors (id, file_id, row_number, severity, message, raw_row)
             VALUES (?, ?, ?, ?, ?, ?)",
        )
        .bind(&err_id)
        .bind(&file_id)
        .bind(e.row_num as i64)
        .bind(e.severity)
        .bind(&e.message)
        .bind(&e.raw_row)
        .execute(&mut *db_tx)
        .await?;
    }

    // Insert transactions
    for row in tx_rows {
        let dup: Option<(String,)> =
            sqlx::query_as("SELECT id FROM transactions WHERE fingerprint = ?")
                .bind(&row.fingerprint)
                .fetch_optional(&mut *db_tx)
                .await?;

        if dup.is_some() {
            duplicates += 1;
            let err_id = Uuid::new_v4().to_string();
            sqlx::query(
                "INSERT INTO import_errors (id, file_id, row_number, severity, message, raw_row)
                 VALUES (?, ?, ?, 'duplicate', 'Duplicate transaction', ?)",
            )
            .bind(&err_id)
            .bind(&file_id)
            .bind(row.row_num as i64)
            .bind(&row.raw_row)
            .execute(&mut *db_tx)
            .await?;
            continue;
        }

        if row.bay_id.is_none() {
            unmapped += 1;
        }

        let tx_id = Uuid::new_v4().to_string();
        sqlx::query(
            "INSERT INTO transactions (id, file_id, row_number, raw_row, fingerprint,
             device_id, site_id, bay_id, transaction_no, transaction_date,
             start_at, end_at, start_epoch, end_epoch,
             totaliser_start_milli, totaliser_end_milli, preset_milli, tt_comp_milli, ppm_milli)
             VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)",
        )
        .bind(&tx_id)
        .bind(&file_id)
        .bind(row.row_num as i64)
        .bind(&row.raw_row)
        .bind(&row.fingerprint)
        .bind(&row.device_id)
        .bind(&row.site_id)
        .bind(&row.bay_id)
        .bind(&row.sno)
        .bind(row.transaction_date.as_deref())
        .bind(row.start_time.as_deref())
        .bind(row.end_time.as_deref())
        .bind(row.start_epoch)
        .bind(row.end_epoch)
        .bind(row.totaliser_start_milli)
        .bind(row.totaliser_end_milli)
        .bind(row.preset_milli)
        .bind(row.tt_comp_milli)
        .bind(row.ppm_milli)
        .execute(&mut *db_tx)
        .await?;

        if row.is_warning {
            warnings += 1;
            let err_id = Uuid::new_v4().to_string();
            sqlx::query(
                "INSERT INTO import_errors (id, file_id, row_number, severity, message, raw_row)
                 VALUES (?, ?, ?, 'warning', 'Epoch in scientific notation (precision lost)', ?)",
            )
            .bind(&err_id)
            .bind(&file_id)
            .bind(row.row_num as i64)
            .bind(&row.raw_row)
            .execute(&mut *db_tx)
            .await?;
        }

        imported += 1;
    }

    // Insert alarms
    for row in alarm_rows {
        let dup: Option<(String,)> =
            sqlx::query_as("SELECT id FROM alarms WHERE fingerprint = ?")
                .bind(&row.fingerprint)
                .fetch_optional(&mut *db_tx)
                .await?;

        if dup.is_some() {
            duplicates += 1;
            continue;
        }

        let alarm_id = Uuid::new_v4().to_string();
        sqlx::query(
            "INSERT INTO alarms (id, file_id, row_number, raw_row, fingerprint,
             device_id, site_id, bay_id, source_transaction_id, alarm_at,
             alarm_type, alarm_code, description)
             VALUES (?, ?, ?, ?, ?, ?, NULL, NULL, ?, ?, ?, ?, ?)",
        )
        .bind(&alarm_id)
        .bind(&file_id)
        .bind(row.row_num as i64)
        .bind(&row.raw_row)
        .bind(&row.fingerprint)
        .bind(&row.device_id)
        .bind(&row.source_transaction_id)
        .bind(Some(&row.alarm_at))
        .bind(&row.alarm_type)
        .bind(&row.alarm_code)
        .bind(&row.description)
        .execute(&mut *db_tx)
        .await?;

        imported += 1;
    }

    // Update counts
    sqlx::query(
        "UPDATE import_batch_files SET total_rows=?, imported_rows=?, duplicate_rows=?,
         rejected_rows=?, unmapped_rows=?, warning_rows=? WHERE id=?",
    )
    .bind(total)
    .bind(imported)
    .bind(duplicates)
    .bind(rejected)
    .bind(unmapped)
    .bind(warnings)
    .bind(&file_id)
    .execute(&mut *db_tx)
    .await?;

    db_tx.commit().await?;

    audit::log(
        pool,
        Some(user_id),
        "import_file",
        Some("import_batch_files"),
        Some(&file_id),
        None,
        Some(original_name),
    )
    .await?;

    Ok(ImportSummary {
        file_id,
        batch_id: batch_id.to_string(),
        original_name: original_name.to_string(),
        total_rows: total,
        imported_rows: imported,
        duplicate_rows: duplicates,
        rejected_rows: rejected,
        unmapped_rows: unmapped,
        warning_rows: warnings,
    })
}

pub async fn create_batch(pool: &SqlitePool, user_id: &str) -> Result<String, AppError> {
    let id = Uuid::new_v4().to_string();
    let now = now_ist();
    sqlx::query("INSERT INTO import_batches (id, created_by, created_at) VALUES (?, ?, ?)")
        .bind(&id)
        .bind(user_id)
        .bind(&now)
        .execute(pool)
        .await?;
    Ok(id)
}

pub async fn list_batches(
    pool: &SqlitePool,
    page: i64,
    page_size: i64,
) -> Result<Vec<ImportBatch>, AppError> {
    let ps = page_size.clamp(1, 100);
    let offset = (page.max(1) - 1) * ps;
    Ok(sqlx::query_as(
        "SELECT b.id, b.created_by, u.full_name as created_by_name, b.created_at,
                COUNT(f.id) as file_count,
                COALESCE(SUM(f.imported_rows), 0) as total_imported
         FROM import_batches b
         LEFT JOIN users u ON u.id = b.created_by
         LEFT JOIN import_batch_files f ON f.import_batch_id = b.id
         GROUP BY b.id
         ORDER BY b.created_at DESC
         LIMIT ? OFFSET ?",
    )
    .bind(ps)
    .bind(offset)
    .fetch_all(pool)
    .await?)
}

pub async fn get_errors(pool: &SqlitePool, file_id: &str) -> Result<Vec<ImportError>, AppError> {
    Ok(sqlx::query_as(
        "SELECT id, file_id, row_number, severity, column_name, message, raw_row
         FROM import_errors WHERE file_id = ? ORDER BY row_number",
    )
    .bind(file_id)
    .fetch_all(pool)
    .await?)
}
