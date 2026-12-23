use flexidose_core::license::{
    check_trial_status, get_hardware_id, validate_license_key, LicenseStatus,
};
use sqlx::SqlitePool;

use super::audit;
use super::time::now_ist;
use crate::error::AppError;

/// Ensure the license row exists (called once at startup).
pub async fn seed_license(pool: &SqlitePool) -> Result<(), AppError> {
    let exists: (i64,) = sqlx::query_as("SELECT COUNT(*) FROM license")
        .fetch_one(pool)
        .await?;
    if exists.0 == 0 {
        let now = now_ist();
        sqlx::query("INSERT INTO license (id, installed_at, status) VALUES (1, ?, 'trial')")
            .bind(&now)
            .execute(pool)
            .await?;
    }
    Ok(())
}

pub async fn get_status(pool: &SqlitePool) -> Result<LicenseStatus, AppError> {
    let row: (String, String) =
        sqlx::query_as("SELECT status, installed_at FROM license WHERE id = 1")
            .fetch_one(pool)
            .await?;
    let (status, installed_at) = row;

    if status == "active" {
        return Ok(LicenseStatus::Active);
    }

    let computed = check_trial_status(&installed_at);

    // Persist transition to expired so future reads are fast
    if computed == LicenseStatus::Expired && status != "expired" {
        sqlx::query("UPDATE license SET status = 'expired' WHERE id = 1")
            .execute(pool)
            .await?;
    }

    Ok(computed)
}

/// Returns the hardware ID for this machine.
pub fn hardware_id() -> String {
    get_hardware_id()
}

/// Validates and activates a license key. Only callable by super_admin (enforced in command layer).
pub async fn activate(pool: &SqlitePool, user_id: &str, key: &str) -> Result<(), AppError> {
    let hw = get_hardware_id();
    if !validate_license_key(key, &hw) {
        return Err(AppError::LicenseInvalid);
    }

    let now = now_ist();
    sqlx::query(
        "UPDATE license SET status = 'active', license_key = ?, activated_at = ?, activated_by = ? WHERE id = 1",
    )
    .bind(key)
    .bind(&now)
    .bind(user_id)
    .execute(pool)
    .await?;

    audit::log(pool, Some(user_id), "license_activated", Some("license"), Some("1"), None, None)
        .await?;

    Ok(())
}

/// Called inside login() after credential check.
/// Super Admin is always allowed through; all other roles are blocked when expired.
pub async fn ensure_usable(pool: &SqlitePool, role: &str) -> Result<(), AppError> {
    if role == "super_admin" {
        return Ok(());
    }
    match get_status(pool).await? {
        LicenseStatus::Active | LicenseStatus::Trial { .. } => Ok(()),
        LicenseStatus::Expired => Err(AppError::LicenseExpired),
    }
}
