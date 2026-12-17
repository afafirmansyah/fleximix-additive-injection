use super::audit;
use crate::error::AppError;
use sha2::{Digest, Sha256};
use sqlx::SqlitePool;
use std::path::Path;

pub async fn backup(
    pool: &SqlitePool,
    user_id: &str,
    dest_path: &Path,
) -> Result<String, AppError> {
    let dest_str = dest_path.to_string_lossy();

    // VACUUM INTO creates a clean copy without WAL
    sqlx::query(&format!("VACUUM INTO '{dest_str}'"))
        .execute(pool)
        .await?;

    // Verify integrity of the backup
    let backup_url = format!("sqlite://{}?mode=ro", dest_str);
    let backup_pool = sqlx::sqlite::SqlitePoolOptions::new()
        .max_connections(1)
        .connect(&backup_url)
        .await
        .map_err(|e| AppError::Internal(format!("Cannot open backup for verification: {e}")))?;

    let check: (String,) = sqlx::query_as("PRAGMA integrity_check")
        .fetch_one(&backup_pool)
        .await?;
    if check.0 != "ok" {
        return Err(AppError::Internal(format!(
            "Backup integrity check failed: {}",
            check.0
        )));
    }
    backup_pool.close().await;

    // Compute SHA-256 of backup file
    let bytes = std::fs::read(dest_path).map_err(|e| AppError::Internal(e.to_string()))?;
    let sha256 = format!("{:x}", Sha256::digest(&bytes));

    audit::log(
        pool,
        Some(user_id),
        "backup",
        Some("database"),
        None,
        None,
        Some(&sha256),
    )
    .await?;

    Ok(sha256)
}
