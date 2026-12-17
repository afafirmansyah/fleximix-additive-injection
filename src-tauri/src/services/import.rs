use chrono::Utc;
use serde::{Deserialize, Serialize};
use sha2::{Digest, Sha256};
use sqlx::SqlitePool;
use std::path::Path;
use uuid::Uuid;

use super::audit;
use super::master_data::upsert_device;
use crate::error::AppError;
use flexidose_core::fingerprint::{alarm_fingerprint, transaction_fingerprint};
use flexidose_core::parser::{parse_alarm_row, parse_transaction_row, DateOrder, RowResult};

#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct ImportSummary {
    pub file_id: String,
    pub original_name: String,
    pub total_rows: i64,
    pub imported_rows: i64,
    pub duplicate_rows: i64,
    pub rejected_rows: i64,
    pub unmapped_rows: i64,
    pub warning_rows: i64,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct ParserSettings {
    pub date_order: DateOrder,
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
    // Read file and compute SHA-256
    let content = std::fs::read(file_path).map_err(|e| AppError::Internal(e.to_string()))?;
    let sha256 = format!("{:x}", Sha256::digest(&content));

    // Block identical committed files
    let existing: Option<(String,)> =
        sqlx::query_as("SELECT id FROM import_batch_files WHERE sha256 = ?")
            .bind(&sha256)
            .fetch_optional(pool)
            .await?;
    if existing.is_some() {
        return Err(AppError::Duplicate(format!(
            "File '{original_name}' was already imported"
        )));
    }

    let text = String::from_utf8_lossy(&content);
    let mut lines = text.lines();
    let header_line = lines
        .next()
        .ok_or_else(|| AppError::Validation("Empty file".into()))?;
    let headers: Vec<String> = header_line
        .split(',')
        .map(|h| h.trim().to_string())
        .collect();

    let file_id = Uuid::new_v4().to_string();
    let stored_path = file_path.to_string_lossy().to_string();
    let settings_json =
        serde_json::to_string(settings).map_err(|e| AppError::Internal(e.to_string()))?;

    let mut total = 0i64;
    let mut imported = 0i64;
    let mut duplicates = 0i64;
    let mut rejected = 0i64;
    let mut unmapped = 0i64;

    let mut db_tx = pool.begin().await?;

    for (i, line) in lines.enumerate() {
        if line.trim().is_empty() {
            continue;
        }
        total += 1;
        let row_num = i + 2; // 1-based, header is row 1
        let fields: Vec<&str> = line.split(',').collect();

        match settings.kind {
            FileKind::Transaction => {
                let result = parse_transaction_row(&fields, &headers, settings.date_order, row_num);
                match result {
                    RowResult::Rejected { reason, raw_row } => {
                        rejected += 1;
                        let err_id = Uuid::new_v4().to_string();
                        sqlx::query(
                            "INSERT INTO import_errors (id, file_id, row_number, severity, message, raw_row)
                             VALUES (?, ?, ?, 'error', ?, ?)"
                        )
                        .bind(&err_id).bind(&file_id).bind(row_num as i64)
                        .bind(&reason).bind(&raw_row)
                        .execute(&mut *db_tx).await?;
                    }
                    RowResult::Ok(row) | RowResult::Warning { row, .. } => {
                        let is_warning = matches!(
                            parse_transaction_row(&fields, &headers, settings.date_order, row_num),
                            RowResult::Warning { .. }
                        );
                        let fingerprint = transaction_fingerprint(&row);

                        // Check duplicate
                        let dup: Option<(String,)> =
                            sqlx::query_as("SELECT id FROM transactions WHERE fingerprint = ?")
                                .bind(&fingerprint)
                                .fetch_optional(&mut *db_tx)
                                .await?;

                        if dup.is_some() {
                            duplicates += 1;
                            let err_id = Uuid::new_v4().to_string();
                            sqlx::query(
                                "INSERT INTO import_errors (id, file_id, row_number, severity, message, raw_row)
                                 VALUES (?, ?, ?, 'duplicate', 'Duplicate transaction', ?)"
                            )
                            .bind(&err_id).bind(&file_id).bind(row_num as i64).bind(&row.raw_row)
                            .execute(&mut *db_tx).await?;
                            continue;
                        }

                        // Upsert device
                        let device = upsert_device(pool, &row.mac).await?;

                        // Look up site/bay from assignment at transaction time
                        let tx_datetime = format!(
                            "{}T{}",
                            row.transaction_date.as_deref().unwrap_or(""),
                            row.start_time.as_deref().unwrap_or("00:00:00")
                        );
                        let assignment: Option<(String, String)> = sqlx::query_as(
                            "SELECT bay_id, (SELECT site_id FROM bays WHERE id = h.bay_id) as site_id
                             FROM device_assignment_history h
                             WHERE device_id = ? AND valid_from <= ? AND (valid_to IS NULL OR valid_to > ?)
                             LIMIT 1"
                        )
                        .bind(&device.id).bind(&tx_datetime).bind(&tx_datetime)
                        .fetch_optional(&mut *db_tx).await?;

                        let (bay_id, site_id) = match assignment {
                            Some((b, s)) => (Some(b), Some(s)),
                            None => {
                                unmapped += 1;
                                (None, None)
                            }
                        };

                        let tx_id = Uuid::new_v4().to_string();
                        sqlx::query(
                            "INSERT INTO transactions (id, file_id, row_number, raw_row, fingerprint,
                             device_id, site_id, bay_id, transaction_no, transaction_date,
                             start_at, end_at, start_epoch, end_epoch,
                             totaliser_start_milli, totaliser_end_milli, preset_milli, tt_comp_milli, ppm_milli)
                             VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)"
                        )
                        .bind(&tx_id).bind(&file_id).bind(row_num as i64)
                        .bind(&row.raw_row).bind(&fingerprint)
                        .bind(&device.id).bind(&site_id).bind(&bay_id)
                        .bind(&row.sno)
                        .bind(row.transaction_date.as_deref())
                        .bind(row.start_time.as_deref())
                        .bind(row.end_time.as_deref())
                        .bind(row.start_epoch).bind(row.end_epoch)
                        .bind(row.totaliser_start_milli).bind(row.totaliser_end_milli)
                        .bind(row.preset_milli).bind(row.tt_comp_milli).bind(row.ppm_milli)
                        .execute(&mut *db_tx).await?;

                        if is_warning {
                            let err_id = Uuid::new_v4().to_string();
                            sqlx::query(
                                "INSERT INTO import_errors (id, file_id, row_number, severity, message, raw_row)
                                 VALUES (?, ?, ?, 'warning', 'Epoch in scientific notation', ?)"
                            )
                            .bind(&err_id).bind(&file_id).bind(row_num as i64).bind(&row.raw_row)
                            .execute(&mut *db_tx).await?;
                        }

                        imported += 1;
                    }
                }
            }
            FileKind::Alarm => {
                let result = parse_alarm_row(&fields, &headers, row_num);
                match result {
                    RowResult::Rejected { reason, raw_row } => {
                        rejected += 1;
                        let err_id = Uuid::new_v4().to_string();
                        sqlx::query(
                            "INSERT INTO import_errors (id, file_id, row_number, severity, message, raw_row)
                             VALUES (?, ?, ?, 'error', ?, ?)"
                        )
                        .bind(&err_id).bind(&file_id).bind(row_num as i64)
                        .bind(&reason).bind(&raw_row)
                        .execute(&mut *db_tx).await?;
                    }
                    RowResult::Ok(row) | RowResult::Warning { row, .. } => {
                        let fingerprint = alarm_fingerprint(&row);
                        let dup: Option<(String,)> =
                            sqlx::query_as("SELECT id FROM alarms WHERE fingerprint = ?")
                                .bind(&fingerprint)
                                .fetch_optional(&mut *db_tx)
                                .await?;

                        if dup.is_some() {
                            duplicates += 1;
                            continue;
                        }

                        let device = upsert_device(pool, &row.mac).await?;
                        let alarm_id = Uuid::new_v4().to_string();
                        sqlx::query(
                            "INSERT INTO alarms (id, file_id, row_number, raw_row, fingerprint,
                             device_id, site_id, bay_id, source_transaction_id, alarm_at,
                             alarm_type, alarm_code, description)
                             VALUES (?, ?, ?, ?, ?, ?, NULL, NULL, ?, ?, ?, ?, ?)",
                        )
                        .bind(&alarm_id)
                        .bind(&file_id)
                        .bind(row_num as i64)
                        .bind(&row.raw_row)
                        .bind(&fingerprint)
                        .bind(&device.id)
                        .bind(&row.source_transaction_id)
                        .bind(Some(&row.alarm_at))
                        .bind(&row.alarm_type)
                        .bind(&row.alarm_code)
                        .bind(&row.description)
                        .execute(&mut *db_tx)
                        .await?;

                        imported += 1;
                    }
                }
            }
        }
    }

    // Insert file record
    sqlx::query(
        "INSERT INTO import_batch_files (id, import_batch_id, kind, original_name, sha256, stored_path,
         parser_settings, total_rows, imported_rows, duplicate_rows, rejected_rows, unmapped_rows)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)"
    )
    .bind(&file_id).bind(batch_id)
    .bind(match settings.kind { FileKind::Transaction => "transaction", FileKind::Alarm => "alarm" })
    .bind(original_name).bind(&sha256).bind(&stored_path)
    .bind(&settings_json)
    .bind(total).bind(imported).bind(duplicates).bind(rejected).bind(unmapped)
    .execute(&mut *db_tx).await?;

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
        original_name: original_name.to_string(),
        total_rows: total,
        imported_rows: imported,
        duplicate_rows: duplicates,
        rejected_rows: rejected,
        unmapped_rows: unmapped,
        warning_rows: 0,
    })
}

pub async fn create_batch(pool: &SqlitePool, user_id: &str) -> Result<String, AppError> {
    let id = Uuid::new_v4().to_string();
    let now = Utc::now().to_rfc3339();
    sqlx::query("INSERT INTO import_batches (id, created_by, created_at) VALUES (?, ?, ?)")
        .bind(&id)
        .bind(user_id)
        .bind(&now)
        .execute(pool)
        .await?;
    Ok(id)
}
