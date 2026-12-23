use argon2::{
    password_hash::{rand_core::OsRng, PasswordHash, PasswordHasher, PasswordVerifier, SaltString},
    Argon2,
};
use rand::Rng;
use serde::{Deserialize, Serialize};
use sqlx::SqlitePool;
use uuid::Uuid;

use super::audit;
use super::license;
use super::time::now_ist;
use crate::error::AppError;
use crate::session::Session;

const MAX_ATTEMPTS: i64 = 5;
const LOCKOUT_MINUTES: i64 = 5;

/// Default super admin credentials (seeded on first run).
/// Password must be changed on first login.
const DEFAULT_USERNAME: &str = "hectronic";
const DEFAULT_PASSWORD: &str = "FleetAccess1$";
const DEFAULT_FULL_NAME: &str = "Hectronic Administrator";

#[derive(Debug, Clone, Serialize, Deserialize, sqlx::FromRow)]
pub struct UserRow {
    pub id: String,
    pub username: String,
    pub full_name: String,
    pub role_id: String,
    pub is_active: bool,
    pub must_change_password: bool,
    pub failed_attempts: i64,
    pub locked_until: Option<String>,
    pub created_at: String,
}

/// Seed the default super admin if no users exist.
pub async fn seed_default_user(pool: &SqlitePool) -> Result<(), AppError> {
    let count: (i64,) = sqlx::query_as("SELECT COUNT(*) FROM users")
        .fetch_one(pool)
        .await?;
    if count.0 > 0 {
        return Ok(());
    }

    let password_hash = hash_password(DEFAULT_PASSWORD)?;
    let user_id = Uuid::new_v4().to_string();
    let now = now_ist();

    let mut tx = pool.begin().await?;
    sqlx::query(
        "INSERT INTO users (id, username, full_name, password_hash, is_active,
         failed_attempts, must_change_password, created_at, updated_at)
         VALUES (?, ?, ?, ?, 1, 0, 1, ?, ?)",
    )
    .bind(&user_id)
    .bind(DEFAULT_USERNAME)
    .bind(DEFAULT_FULL_NAME)
    .bind(&password_hash)
    .bind(&now)
    .bind(&now)
    .execute(&mut *tx)
    .await?;

    sqlx::query("INSERT INTO user_roles (user_id, role_id) VALUES (?, 'super_admin')")
        .bind(&user_id)
        .execute(&mut *tx)
        .await?;

    tx.commit().await?;
    Ok(())
}

pub async fn login(pool: &SqlitePool, username: &str, password: &str) -> Result<Session, AppError> {
    let row = sqlx::query_as::<
        _,
        (
            String,
            String,
            String,
            String,
            i64,
            Option<String>,
            i64,
            i64,
        ),
    >(
        "SELECT u.id, u.password_hash, r.id as role_id, u.full_name,
                u.failed_attempts, u.locked_until, u.is_active, u.must_change_password
         FROM users u
         JOIN user_roles ur ON ur.user_id = u.id
         JOIN roles r ON r.id = ur.role_id
         WHERE u.username = ? COLLATE NOCASE
         LIMIT 1",
    )
    .bind(username)
    .fetch_optional(pool)
    .await?
    .ok_or_else(|| AppError::AuthFailed("Invalid username or password".into()))?;

    let (
        user_id,
        password_hash,
        role_id,
        full_name,
        failed_attempts,
        locked_until,
        is_active,
        must_change,
    ) = row;

    if is_active == 0 {
        return Err(AppError::AuthFailed("Account is inactive".into()));
    }

    // Check lockout
    if let Some(ref locked) = locked_until {
        let locked_dt = chrono::DateTime::parse_from_rfc3339(locked)
            .map_err(|_| AppError::Internal("Invalid locked_until format".into()))?;
        if chrono::Utc::now() < locked_dt {
            return Err(AppError::Locked(locked.clone()));
        }
    }

    // Verify password
    let parsed_hash =
        PasswordHash::new(&password_hash).map_err(|e| AppError::Internal(e.to_string()))?;
    let argon2 = Argon2::default();

    if argon2
        .verify_password(password.as_bytes(), &parsed_hash)
        .is_err()
    {
        let new_attempts = failed_attempts + 1;
        let new_locked = if new_attempts >= MAX_ATTEMPTS {
            let until = chrono::Utc::now() + chrono::Duration::minutes(LOCKOUT_MINUTES);
            Some(until.to_rfc3339())
        } else {
            None
        };
        sqlx::query("UPDATE users SET failed_attempts = ?, locked_until = ? WHERE id = ?")
            .bind(new_attempts)
            .bind(&new_locked)
            .bind(&user_id)
            .execute(pool)
            .await?;
        audit::log(
            pool,
            Some(&user_id),
            "login_failed",
            Some("users"),
            Some(&user_id),
            None,
            None,
        )
        .await?;
        return Err(AppError::AuthFailed("Invalid username or password".into()));
    }

    // Reset failed attempts
    sqlx::query("UPDATE users SET failed_attempts = 0, locked_until = NULL WHERE id = ?")
        .bind(&user_id)
        .execute(pool)
        .await?;

    let username_stored: (String,) = sqlx::query_as("SELECT username FROM users WHERE id = ?")
        .bind(&user_id)
        .fetch_one(pool)
        .await?;

    audit::log(
        pool,
        Some(&user_id),
        "login",
        Some("users"),
        Some(&user_id),
        None,
        None,
    )
    .await?;

    // Block non-super_admin when license is expired
    license::ensure_usable(pool, &role_id).await?;

    Ok(Session {
        user_id,
        username: username_stored.0,
        role: role_id,
        must_change_password: must_change != 0,
        full_name,
    })
}

pub async fn change_password(
    pool: &SqlitePool,
    user_id: &str,
    current_password: &str,
    new_password: &str,
) -> Result<(), AppError> {
    if new_password.len() < 8 {
        return Err(AppError::Validation(
            "Password must be at least 8 characters".into(),
        ));
    }

    let row: (String,) = sqlx::query_as("SELECT password_hash FROM users WHERE id = ?")
        .bind(user_id)
        .fetch_optional(pool)
        .await?
        .ok_or_else(|| AppError::NotFound("User not found".into()))?;

    let parsed_hash = PasswordHash::new(&row.0).map_err(|e| AppError::Internal(e.to_string()))?;
    let argon2 = Argon2::default();
    if argon2
        .verify_password(current_password.as_bytes(), &parsed_hash)
        .is_err()
    {
        return Err(AppError::AuthFailed("Current password is incorrect".into()));
    }

    let new_hash = hash_password(new_password)?;
    let now = now_ist();
    sqlx::query(
        "UPDATE users SET password_hash = ?, must_change_password = 0, updated_at = ? WHERE id = ?",
    )
    .bind(&new_hash)
    .bind(&now)
    .bind(user_id)
    .execute(pool)
    .await?;

    audit::log(
        pool,
        Some(user_id),
        "change_password",
        Some("users"),
        Some(user_id),
        None,
        None,
    )
    .await?;
    Ok(())
}

pub async fn admin_reset_password(
    pool: &SqlitePool,
    actor_id: &str,
    actor_role: &str,
    target_user_id: &str,
    new_password: &str,
) -> Result<(), AppError> {
    if new_password.len() < 8 {
        return Err(AppError::Validation(
            "Password must be at least 8 characters".into(),
        ));
    }
    // Admin cannot reset super_admin passwords
    let target_role: Option<(String,)> =
        sqlx::query_as("SELECT role_id FROM user_roles WHERE user_id = ? LIMIT 1")
            .bind(target_user_id)
            .fetch_optional(pool)
            .await?;
    if let Some((role,)) = target_role {
        if role == "super_admin" && actor_role != "super_admin" {
            return Err(AppError::Forbidden);
        }
    }

    let new_hash = hash_password(new_password)?;
    let now = now_ist();
    sqlx::query(
        "UPDATE users SET password_hash = ?, must_change_password = 1, updated_at = ? WHERE id = ?",
    )
    .bind(&new_hash)
    .bind(&now)
    .bind(target_user_id)
    .execute(pool)
    .await?;

    audit::log(
        pool,
        Some(actor_id),
        "admin_reset_password",
        Some("users"),
        Some(target_user_id),
        None,
        None,
    )
    .await?;
    Ok(())
}

pub async fn create_user(
    pool: &SqlitePool,
    actor_id: &str,
    actor_role: &str,
    username: &str,
    full_name: &str,
    password: &str,
    role_id: &str,
) -> Result<UserRow, AppError> {
    if password.len() < 8 {
        return Err(AppError::Validation(
            "Password must be at least 8 characters".into(),
        ));
    }
    // Only super_admin can create super_admin
    if role_id == "super_admin" && actor_role != "super_admin" {
        return Err(AppError::Forbidden);
    }
    let valid_roles = ["super_admin", "admin", "operator", "viewer"];
    if !valid_roles.contains(&role_id) {
        return Err(AppError::Validation(format!("Invalid role: {role_id}")));
    }

    let password_hash = hash_password(password)?;
    let user_id = Uuid::new_v4().to_string();
    let now = now_ist();

    let mut tx = pool.begin().await?;
    sqlx::query(
        "INSERT INTO users (id, username, full_name, password_hash, is_active,
         failed_attempts, must_change_password, created_at, updated_at)
         VALUES (?, ?, ?, ?, 1, 0, 1, ?, ?)",
    )
    .bind(&user_id)
    .bind(username)
    .bind(full_name)
    .bind(&password_hash)
    .bind(&now)
    .bind(&now)
    .execute(&mut *tx)
    .await?;

    sqlx::query("INSERT INTO user_roles (user_id, role_id) VALUES (?, ?)")
        .bind(&user_id)
        .bind(role_id)
        .execute(&mut *tx)
        .await?;

    tx.commit().await?;

    audit::log(
        pool,
        Some(actor_id),
        "create_user",
        Some("users"),
        Some(&user_id),
        None,
        Some(username),
    )
    .await?;

    Ok(UserRow {
        id: user_id,
        username: username.to_string(),
        full_name: full_name.to_string(),
        role_id: role_id.to_string(),
        is_active: true,
        must_change_password: true,
        failed_attempts: 0,
        locked_until: None,
        created_at: now,
    })
}

pub async fn update_user(
    pool: &SqlitePool,
    actor_id: &str,
    actor_role: &str,
    target_user_id: &str,
    full_name: &str,
    role_id: &str,
) -> Result<(), AppError> {
    if full_name.trim().is_empty() {
        return Err(AppError::Validation("Full name is required".into()));
    }
    let valid_roles = ["super_admin", "admin", "operator", "viewer"];
    if !valid_roles.contains(&role_id) {
        return Err(AppError::Validation(format!("Invalid role: {role_id}")));
    }
    // Only super_admin can assign super_admin role
    if role_id == "super_admin" && actor_role != "super_admin" {
        return Err(AppError::Forbidden);
    }
    let now = now_ist();
    sqlx::query("UPDATE users SET full_name = ?, updated_at = ? WHERE id = ?")
        .bind(full_name.trim())
        .bind(&now)
        .bind(target_user_id)
        .execute(pool)
        .await?;
    sqlx::query("UPDATE user_roles SET role_id = ? WHERE user_id = ?")
        .bind(role_id)
        .bind(target_user_id)
        .execute(pool)
        .await?;
    audit::log(pool, Some(actor_id), "update_user", Some("users"), Some(target_user_id), None, None).await?;
    Ok(())
}

pub async fn list_users(pool: &SqlitePool, actor_role: &str) -> Result<Vec<UserRow>, AppError> {
    let sql = if actor_role == "super_admin" {
        "SELECT u.id, u.username, u.full_name, ur.role_id,
                u.is_active, u.must_change_password, u.failed_attempts,
                u.locked_until, u.created_at
         FROM users u
         LEFT JOIN user_roles ur ON ur.user_id = u.id
         ORDER BY u.created_at"
    } else {
        "SELECT u.id, u.username, u.full_name, ur.role_id,
                u.is_active, u.must_change_password, u.failed_attempts,
                u.locked_until, u.created_at
         FROM users u
         LEFT JOIN user_roles ur ON ur.user_id = u.id
         WHERE ur.role_id != 'super_admin'
         ORDER BY u.created_at"
    };
    Ok(sqlx::query_as(sql).fetch_all(pool).await?)
}

pub async fn set_user_active(
    pool: &SqlitePool,
    actor_id: &str,
    actor_role: &str,
    target_user_id: &str,
    active: bool,
) -> Result<(), AppError> {
    // Admin cannot activate/deactivate super_admin
    let target_role: Option<(String,)> =
        sqlx::query_as("SELECT role_id FROM user_roles WHERE user_id = ? LIMIT 1")
            .bind(target_user_id)
            .fetch_optional(pool)
            .await?;
    if let Some((role,)) = target_role {
        if role == "super_admin" && actor_role != "super_admin" {
            return Err(AppError::Forbidden);
        }
    }
    let now = now_ist();
    sqlx::query("UPDATE users SET is_active = ?, updated_at = ? WHERE id = ?")
        .bind(active as i64)
        .bind(&now)
        .bind(target_user_id)
        .execute(pool)
        .await?;
    audit::log(
        pool,
        Some(actor_id),
        if active {
            "activate_user"
        } else {
            "deactivate_user"
        },
        Some("users"),
        Some(target_user_id),
        None,
        None,
    )
    .await?;
    Ok(())
}

pub async fn unlock_user(
    pool: &SqlitePool,
    actor_id: &str,
    actor_role: &str,
    target_user_id: &str,
) -> Result<(), AppError> {
    // Admin cannot unlock super_admin
    let target_role: Option<(String,)> =
        sqlx::query_as("SELECT role_id FROM user_roles WHERE user_id = ? LIMIT 1")
            .bind(target_user_id)
            .fetch_optional(pool)
            .await?;
    if let Some((role,)) = target_role {
        if role == "super_admin" && actor_role != "super_admin" {
            return Err(AppError::Forbidden);
        }
    }
    let now = now_ist();
    sqlx::query(
        "UPDATE users SET failed_attempts = 0, locked_until = NULL, updated_at = ? WHERE id = ?",
    )
    .bind(&now)
    .bind(target_user_id)
    .execute(pool)
    .await?;
    audit::log(
        pool,
        Some(actor_id),
        "unlock_user",
        Some("users"),
        Some(target_user_id),
        None,
        None,
    )
    .await?;
    Ok(())
}

pub fn hash_password(password: &str) -> Result<String, AppError> {
    let salt = SaltString::generate(&mut OsRng);
    let argon2 = Argon2::default();
    argon2
        .hash_password(password.as_bytes(), &salt)
        .map(|h| h.to_string())
        .map_err(|e| AppError::Internal(e.to_string()))
}

fn generate_recovery_code() -> String {
    let mut rng = rand::thread_rng();
    (0..4)
        .map(|_| format!("{:04}", rng.gen_range(0..10000)))
        .collect::<Vec<_>>()
        .join("-")
}

// Keep for backward compat (unused but avoids dead_code warning in tests)
#[allow(dead_code)]
pub fn _recovery_code() -> String {
    generate_recovery_code()
}
