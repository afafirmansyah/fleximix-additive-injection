use super::audit;
use crate::error::AppError;
use super::time::now_ist;
use serde::{Deserialize, Serialize};
use sqlx::SqlitePool;
use uuid::Uuid;

#[derive(Debug, Clone, Serialize, Deserialize, sqlx::FromRow)]
pub struct Product {
    pub id: String,
    pub name: String,
    pub unit: Option<String>,
}

#[derive(Debug, Clone, Serialize, Deserialize, sqlx::FromRow)]
pub struct Site {
    pub id: String,
    pub company_id: String,
    pub name: String,
    pub is_active: bool,
}

#[derive(Debug, Clone, Serialize, Deserialize, sqlx::FromRow)]
pub struct Bay {
    pub id: String,
    pub site_id: String,
    pub bay_number: String,
    pub is_active: bool,
}

#[derive(Debug, Clone, Serialize, Deserialize, sqlx::FromRow)]
pub struct Device {
    pub id: String,
    pub mac: String,
    pub name: Option<String>,
    pub product_id: Option<String>,
    pub product_name: Option<String>,
    pub is_active: bool,
}

#[derive(Debug, Clone, Serialize, Deserialize, sqlx::FromRow)]
pub struct DeviceAssignment {
    pub id: String,
    pub device_id: String,
    pub bay_id: String,
    pub valid_from: String,
    pub valid_to: Option<String>,
    pub assigned_by: Option<String>,
}

#[derive(Debug, Clone, Serialize, Deserialize, sqlx::FromRow)]
pub struct AssignmentHistoryRow {
    pub id: String,
    pub device_id: String,
    pub device_mac: String,
    pub bay_id: String,
    pub bay_number: String,
    pub site_name: String,
    pub valid_from: String,
    pub valid_to: Option<String>,
}

pub async fn list_products(pool: &SqlitePool) -> Result<Vec<Product>, AppError> {
    Ok(sqlx::query_as("SELECT id, name, unit FROM products ORDER BY name")
        .fetch_all(pool)
        .await?)
}

pub async fn set_device_product(
    pool: &SqlitePool,
    user_id: &str,
    device_id: &str,
    product_id: Option<&str>,
) -> Result<(), AppError> {
    let rows = sqlx::query("UPDATE devices SET product_id = ? WHERE id = ?")
        .bind(product_id)
        .bind(device_id)
        .execute(pool)
        .await?
        .rows_affected();
    if rows == 0 {
        return Err(AppError::NotFound(device_id.to_string()));
    }
    audit::log(pool, Some(user_id), "set_device_product", Some("devices"), Some(device_id), None, product_id).await?;
    Ok(())
}

// --- Sites ---

pub async fn list_sites(pool: &SqlitePool) -> Result<Vec<Site>, AppError> {
    Ok(
        sqlx::query_as("SELECT id, company_id, name, is_active FROM sites ORDER BY name")
            .fetch_all(pool)
            .await?,
    )
}

pub async fn create_site(
    pool: &SqlitePool,
    user_id: &str,
    company_id: &str,
    name: &str,
) -> Result<Site, AppError> {
    let id = Uuid::new_v4().to_string();
    sqlx::query("INSERT INTO sites (id, company_id, name, is_active) VALUES (?, ?, ?, 1)")
        .bind(&id)
        .bind(company_id)
        .bind(name)
        .execute(pool)
        .await?;
    audit::log(
        pool,
        Some(user_id),
        "create_site",
        Some("sites"),
        Some(&id),
        None,
        Some(name),
    )
    .await?;
    Ok(Site {
        id,
        company_id: company_id.to_string(),
        name: name.to_string(),
        is_active: true,
    })
}

pub async fn update_site(
    pool: &SqlitePool,
    user_id: &str,
    site_id: &str,
    name: &str,
) -> Result<(), AppError> {
    let rows = sqlx::query("UPDATE sites SET name = ? WHERE id = ?")
        .bind(name)
        .bind(site_id)
        .execute(pool)
        .await?
        .rows_affected();
    if rows == 0 {
        return Err(AppError::NotFound(site_id.to_string()));
    }
    audit::log(
        pool,
        Some(user_id),
        "update_site",
        Some("sites"),
        Some(site_id),
        None,
        Some(name),
    )
    .await?;
    Ok(())
}

pub async fn deactivate_site(
    pool: &SqlitePool,
    user_id: &str,
    site_id: &str,
) -> Result<(), AppError> {
    let rows = sqlx::query("UPDATE sites SET is_active = 0 WHERE id = ?")
        .bind(site_id)
        .execute(pool)
        .await?
        .rows_affected();
    if rows == 0 {
        return Err(AppError::NotFound(site_id.to_string()));
    }
    audit::log(
        pool,
        Some(user_id),
        "deactivate_site",
        Some("sites"),
        Some(site_id),
        None,
        None,
    )
    .await?;
    Ok(())
}

pub async fn reactivate_site(
    pool: &SqlitePool,
    user_id: &str,
    site_id: &str,
) -> Result<(), AppError> {
    sqlx::query("UPDATE sites SET is_active = 1 WHERE id = ?")
        .bind(site_id)
        .execute(pool)
        .await?;
    audit::log(
        pool,
        Some(user_id),
        "reactivate_site",
        Some("sites"),
        Some(site_id),
        None,
        None,
    )
    .await?;
    Ok(())
}

pub async fn delete_site(pool: &SqlitePool, user_id: &str, site_id: &str) -> Result<(), AppError> {
    // Block if any bays reference this site
    let bay_count: (i64,) = sqlx::query_as("SELECT COUNT(*) FROM bays WHERE site_id = ?")
        .bind(site_id)
        .fetch_one(pool)
        .await?;
    if bay_count.0 > 0 {
        return Err(AppError::Conflict(format!(
            "Cannot delete: site has {} bay(s). Deactivate instead, or delete all bays first.",
            bay_count.0
        )));
    }
    let rows = sqlx::query("DELETE FROM sites WHERE id = ?")
        .bind(site_id)
        .execute(pool)
        .await?
        .rows_affected();
    if rows == 0 {
        return Err(AppError::NotFound(site_id.to_string()));
    }
    audit::log(
        pool,
        Some(user_id),
        "delete_site",
        Some("sites"),
        Some(site_id),
        None,
        None,
    )
    .await?;
    Ok(())
}

// --- Bays ---

pub async fn list_bays(pool: &SqlitePool, site_id: Option<&str>) -> Result<Vec<Bay>, AppError> {
    if let Some(sid) = site_id {
        Ok(sqlx::query_as("SELECT id, site_id, bay_number, is_active FROM bays WHERE site_id = ? ORDER BY bay_number")
            .bind(sid).fetch_all(pool).await?)
    } else {
        Ok(sqlx::query_as(
            "SELECT id, site_id, bay_number, is_active FROM bays ORDER BY bay_number",
        )
        .fetch_all(pool)
        .await?)
    }
}

pub async fn create_bay(
    pool: &SqlitePool,
    user_id: &str,
    site_id: &str,
    bay_number: &str,
) -> Result<Bay, AppError> {
    let id = Uuid::new_v4().to_string();
    sqlx::query("INSERT INTO bays (id, site_id, bay_number, is_active) VALUES (?, ?, ?, 1)")
        .bind(&id)
        .bind(site_id)
        .bind(bay_number)
        .execute(pool)
        .await?;
    audit::log(
        pool,
        Some(user_id),
        "create_bay",
        Some("bays"),
        Some(&id),
        None,
        Some(bay_number),
    )
    .await?;
    Ok(Bay {
        id,
        site_id: site_id.to_string(),
        bay_number: bay_number.to_string(),
        is_active: true,
    })
}

pub async fn update_bay(
    pool: &SqlitePool,
    user_id: &str,
    bay_id: &str,
    bay_number: &str,
) -> Result<(), AppError> {
    let rows = sqlx::query("UPDATE bays SET bay_number = ? WHERE id = ?")
        .bind(bay_number)
        .bind(bay_id)
        .execute(pool)
        .await?
        .rows_affected();
    if rows == 0 {
        return Err(AppError::NotFound(bay_id.to_string()));
    }
    audit::log(
        pool,
        Some(user_id),
        "update_bay",
        Some("bays"),
        Some(bay_id),
        None,
        Some(bay_number),
    )
    .await?;
    Ok(())
}

pub async fn deactivate_bay(
    pool: &SqlitePool,
    user_id: &str,
    bay_id: &str,
) -> Result<(), AppError> {
    let rows = sqlx::query("UPDATE bays SET is_active = 0 WHERE id = ?")
        .bind(bay_id)
        .execute(pool)
        .await?
        .rows_affected();
    if rows == 0 {
        return Err(AppError::NotFound(bay_id.to_string()));
    }
    audit::log(
        pool,
        Some(user_id),
        "deactivate_bay",
        Some("bays"),
        Some(bay_id),
        None,
        None,
    )
    .await?;
    Ok(())
}

pub async fn reactivate_bay(
    pool: &SqlitePool,
    user_id: &str,
    bay_id: &str,
) -> Result<(), AppError> {
    sqlx::query("UPDATE bays SET is_active = 1 WHERE id = ?")
        .bind(bay_id)
        .execute(pool)
        .await?;
    audit::log(
        pool,
        Some(user_id),
        "reactivate_bay",
        Some("bays"),
        Some(bay_id),
        None,
        None,
    )
    .await?;
    Ok(())
}

pub async fn delete_bay(pool: &SqlitePool, user_id: &str, bay_id: &str) -> Result<(), AppError> {
    // Block if any transactions or assignments reference this bay
    let tx_count: (i64,) = sqlx::query_as("SELECT COUNT(*) FROM transactions WHERE bay_id = ?")
        .bind(bay_id)
        .fetch_one(pool)
        .await?;
    if tx_count.0 > 0 {
        return Err(AppError::Conflict(format!(
            "Cannot delete: bay has {} transaction(s). Deactivate instead.",
            tx_count.0
        )));
    }
    let assign_count: (i64,) =
        sqlx::query_as("SELECT COUNT(*) FROM device_assignment_history WHERE bay_id = ?")
            .bind(bay_id)
            .fetch_one(pool)
            .await?;
    if assign_count.0 > 0 {
        return Err(AppError::Conflict(format!(
            "Cannot delete: bay has {} device assignment(s). Deactivate instead.",
            assign_count.0
        )));
    }
    let rows = sqlx::query("DELETE FROM bays WHERE id = ?")
        .bind(bay_id)
        .execute(pool)
        .await?
        .rows_affected();
    if rows == 0 {
        return Err(AppError::NotFound(bay_id.to_string()));
    }
    audit::log(
        pool,
        Some(user_id),
        "delete_bay",
        Some("bays"),
        Some(bay_id),
        None,
        None,
    )
    .await?;
    Ok(())
}

// --- Devices ---

pub async fn list_devices(pool: &SqlitePool) -> Result<Vec<Device>, AppError> {
    Ok(sqlx::query_as(
        "SELECT d.id, d.mac, d.name, d.product_id, p.name as product_name, d.is_active
         FROM devices d LEFT JOIN products p ON p.id = d.product_id ORDER BY d.mac",
    )
    .fetch_all(pool)
    .await?)
}

pub async fn create_device(
    pool: &SqlitePool,
    user_id: &str,
    mac: &str,
    name: Option<&str>,
) -> Result<Device, AppError> {
    let normalized =
        flexidose_core::mac::normalize_mac(mac).map_err(|e| AppError::Validation(e.to_string()))?;
    let existing: Option<Device> =
        sqlx::query_as(
            "SELECT d.id, d.mac, d.name, d.product_id, p.name as product_name, d.is_active
             FROM devices d LEFT JOIN products p ON p.id = d.product_id WHERE d.mac = ?",
        )
        .bind(&normalized)
        .fetch_optional(pool)
        .await?;
    if existing.is_some() {
        return Err(AppError::Duplicate(format!(
            "Device {normalized} already exists"
        )));
    }
    let id = Uuid::new_v4().to_string();
    sqlx::query("INSERT INTO devices (id, mac, name, is_active) VALUES (?, ?, ?, 1)")
        .bind(&id)
        .bind(&normalized)
        .bind(name)
        .execute(pool)
        .await?;
    audit::log(
        pool,
        Some(user_id),
        "create_device",
        Some("devices"),
        Some(&id),
        None,
        Some(&normalized),
    )
    .await?;
    Ok(Device {
        id,
        mac: normalized,
        name: name.map(|s| s.to_string()),
        product_id: None,
        product_name: None,
        is_active: true,
    })
}

pub async fn upsert_device(
    pool: &SqlitePool,
    mac: &str,
) -> Result<Device, AppError> {
    let normalized =
        flexidose_core::mac::normalize_mac(mac).map_err(|e| AppError::Validation(e.to_string()))?;
    // Use INSERT OR IGNORE so we never need a separate read under a live write transaction.
    let id = Uuid::new_v4().to_string();
    sqlx::query(
        "INSERT OR IGNORE INTO devices (id, mac, is_active) VALUES (?, ?, 1)",
    )
    .bind(&id)
    .bind(&normalized)
    .execute(pool)
    .await?;
    // Always fetch the canonical row (may have been inserted above or already existed).
    Ok(sqlx::query_as(
        "SELECT d.id, d.mac, d.name, d.product_id, p.name as product_name, d.is_active
         FROM devices d LEFT JOIN products p ON p.id = d.product_id WHERE d.mac = ?",
    )
    .bind(&normalized)
    .fetch_one(pool)
    .await?)
}

pub async fn update_device(
    pool: &SqlitePool,
    user_id: &str,
    device_id: &str,
    name: Option<&str>,
) -> Result<(), AppError> {
    let rows = sqlx::query("UPDATE devices SET name = ? WHERE id = ?")
        .bind(name)
        .bind(device_id)
        .execute(pool)
        .await?
        .rows_affected();
    if rows == 0 {
        return Err(AppError::NotFound(device_id.to_string()));
    }
    audit::log(
        pool,
        Some(user_id),
        "update_device",
        Some("devices"),
        Some(device_id),
        None,
        name,
    )
    .await?;
    Ok(())
}

pub async fn deactivate_device(
    pool: &SqlitePool,
    user_id: &str,
    device_id: &str,
) -> Result<(), AppError> {
    let rows = sqlx::query("UPDATE devices SET is_active = 0 WHERE id = ?")
        .bind(device_id)
        .execute(pool)
        .await?
        .rows_affected();
    if rows == 0 {
        return Err(AppError::NotFound(device_id.to_string()));
    }
    audit::log(
        pool,
        Some(user_id),
        "deactivate_device",
        Some("devices"),
        Some(device_id),
        None,
        None,
    )
    .await?;
    Ok(())
}

pub async fn reactivate_device(
    pool: &SqlitePool,
    user_id: &str,
    device_id: &str,
) -> Result<(), AppError> {
    sqlx::query("UPDATE devices SET is_active = 1 WHERE id = ?")
        .bind(device_id)
        .execute(pool)
        .await?;
    audit::log(
        pool,
        Some(user_id),
        "reactivate_device",
        Some("devices"),
        Some(device_id),
        None,
        None,
    )
    .await?;
    Ok(())
}

pub async fn delete_device(
    pool: &SqlitePool,
    user_id: &str,
    device_id: &str,
) -> Result<(), AppError> {
    let tx_count: (i64,) = sqlx::query_as("SELECT COUNT(*) FROM transactions WHERE device_id = ?")
        .bind(device_id)
        .fetch_one(pool)
        .await?;
    if tx_count.0 > 0 {
        return Err(AppError::Conflict(format!(
            "Cannot delete: device has {} transaction(s). Deactivate instead.",
            tx_count.0
        )));
    }
    let alarm_count: (i64,) = sqlx::query_as("SELECT COUNT(*) FROM alarms WHERE device_id = ?")
        .bind(device_id)
        .fetch_one(pool)
        .await?;
    if alarm_count.0 > 0 {
        return Err(AppError::Conflict(format!(
            "Cannot delete: device has {} alarm(s). Deactivate instead.",
            alarm_count.0
        )));
    }
    // Remove assignment history first (no transactions/alarms means safe)
    sqlx::query("DELETE FROM device_assignment_history WHERE device_id = ?")
        .bind(device_id)
        .execute(pool)
        .await?;
    let rows = sqlx::query("DELETE FROM devices WHERE id = ?")
        .bind(device_id)
        .execute(pool)
        .await?
        .rows_affected();
    if rows == 0 {
        return Err(AppError::NotFound(device_id.to_string()));
    }
    audit::log(
        pool,
        Some(user_id),
        "delete_device",
        Some("devices"),
        Some(device_id),
        None,
        None,
    )
    .await?;
    Ok(())
}

// --- Assignments ---

pub async fn assign_device(
    pool: &SqlitePool,
    user_id: &str,
    device_id: &str,
    bay_id: &str,
) -> Result<DeviceAssignment, AppError> {
    let now = now_ist();
    let mut tx = pool.begin().await?;

    // Close any open assignment for this device
    sqlx::query(
        "UPDATE device_assignment_history SET valid_to = ? WHERE device_id = ? AND valid_to IS NULL",
    )
    .bind(&now)
    .bind(device_id)
    .execute(&mut *tx)
    .await?;

    let id = Uuid::new_v4().to_string();
    sqlx::query(
        "INSERT INTO device_assignment_history (id, device_id, bay_id, valid_from, assigned_by)
         VALUES (?, ?, ?, ?, ?)",
    )
    .bind(&id)
    .bind(device_id)
    .bind(bay_id)
    .bind(&now)
    .bind(user_id)
    .execute(&mut *tx)
    .await?;

    tx.commit().await?;
    audit::log(
        pool,
        Some(user_id),
        "assign_device",
        Some("device_assignment_history"),
        Some(&id),
        None,
        None,
    )
    .await?;

    Ok(DeviceAssignment {
        id,
        device_id: device_id.to_string(),
        bay_id: bay_id.to_string(),
        valid_from: now,
        valid_to: None,
        assigned_by: Some(user_id.to_string()),
    })
}

pub async fn list_unmapped_devices(pool: &SqlitePool) -> Result<Vec<Device>, AppError> {
    Ok(sqlx::query_as(
        "SELECT d.id, d.mac, d.name, d.product_id, p.name as product_name, d.is_active
         FROM devices d LEFT JOIN products p ON p.id = d.product_id
         WHERE NOT EXISTS (
             SELECT 1 FROM device_assignment_history h
             WHERE h.device_id = d.id AND h.valid_to IS NULL
         )
         ORDER BY d.mac",
    )
    .fetch_all(pool)
    .await?)
}

pub async fn list_assignment_history(
    pool: &SqlitePool,
    device_id: Option<&str>,
) -> Result<Vec<AssignmentHistoryRow>, AppError> {
    if let Some(did) = device_id {
        Ok(sqlx::query_as(
            "SELECT h.id, h.device_id, d.mac as device_mac, h.bay_id,
                    b.bay_number, s.name as site_name, h.valid_from, h.valid_to
             FROM device_assignment_history h
             JOIN devices d ON d.id = h.device_id
             JOIN bays b ON b.id = h.bay_id
             JOIN sites s ON s.id = b.site_id
             WHERE h.device_id = ?
             ORDER BY h.valid_from DESC",
        )
        .bind(did)
        .fetch_all(pool)
        .await?)
    } else {
        Ok(sqlx::query_as(
            "SELECT h.id, h.device_id, d.mac as device_mac, h.bay_id,
                    b.bay_number, s.name as site_name, h.valid_from, h.valid_to
             FROM device_assignment_history h
             JOIN devices d ON d.id = h.device_id
             JOIN bays b ON b.id = h.bay_id
             JOIN sites s ON s.id = b.site_id
             ORDER BY h.valid_from DESC
             LIMIT 200",
        )
        .fetch_all(pool)
        .await?)
    }
}

pub const DEFAULT_COMPANY_ID: &str = "default";

pub async fn seed_default_company(pool: &SqlitePool) -> Result<(), AppError> {
    sqlx::query("INSERT OR IGNORE INTO companies (id, name) VALUES (?, 'Default')")
        .bind(DEFAULT_COMPANY_ID)
        .execute(pool)
        .await?;
    Ok(())
}

pub async fn get_app_settings(pool: &SqlitePool) -> Result<Vec<(String, String)>, AppError> {
    Ok(
        sqlx::query_as("SELECT key, value FROM app_settings ORDER BY key")
            .fetch_all(pool)
            .await?,
    )
}

pub async fn set_app_setting(
    pool: &SqlitePool,
    user_id: &str,
    key: &str,
    value: &str,
) -> Result<(), AppError> {
    sqlx::query("INSERT OR REPLACE INTO app_settings (key, value) VALUES (?, ?)")
        .bind(key)
        .bind(value)
        .execute(pool)
        .await?;
    audit::log(
        pool,
        Some(user_id),
        "update_setting",
        Some("app_settings"),
        Some(key),
        None,
        Some(value),
    )
    .await?;
    Ok(())
}
