use argon2::{
    password_hash::{rand_core::OsRng, PasswordHash, PasswordHasher, PasswordVerifier, SaltString},
    Argon2,
};
use chrono::Utc;
use rand::Rng;
use sqlx::SqlitePool;
use uuid::Uuid;

use super::audit;
use crate::error::AppError;
use crate::session::Session;

const MAX_ATTEMPTS: i64 = 5;
const LOCKOUT_MINUTES: i64 = 5;

pub async fn is_first_run(pool: &SqlitePool) -> Result<bool, AppError> {
    let count: (i64,) = sqlx::query_as("SELECT COUNT(*) FROM users")
        .fetch_one(pool)
        .await?;
    Ok(count.0 == 0)
}

pub async fn first_run_setup(
    pool: &SqlitePool,
    username: &str,
    full_name: &str,
    password: &str,
) -> Result<String, AppError> {
    if !is_first_run(pool).await? {
        return Err(AppError::Forbidden);
    }
    if password.len() < 8 {
        return Err(AppError::Validation(
            "Password must be at least 8 characters".into(),
        ));
    }

    let password_hash = hash_password(password)?;
    let recovery_plain = generate_recovery_code();
    let recovery_hash = hash_password(&recovery_plain)?;

    let user_id = Uuid::new_v4().to_string();
    let now = Utc::now().to_rfc3339();

    let mut tx = pool.begin().await?;
    sqlx::query(
        "INSERT INTO users (id, username, full_name, password_hash, recovery_hash, is_active,
         failed_attempts, must_change_password, created_at, updated_at)
         VALUES (?, ?, ?, ?, ?, 1, 0, 0, ?, ?)",
    )
    .bind(&user_id)
    .bind(username)
    .bind(full_name)
    .bind(&password_hash)
    .bind(&recovery_hash)
    .bind(&now)
    .bind(&now)
    .execute(&mut *tx)
    .await?;

    sqlx::query("INSERT INTO user_roles (user_id, role_id) VALUES (?, 'super_admin')")
        .bind(&user_id)
        .execute(&mut *tx)
        .await?;

    tx.commit().await?;

    audit::log(
        pool,
        Some(&user_id),
        "first_run_setup",
        Some("users"),
        Some(&user_id),
        None,
        None,
    )
    .await?;

    Ok(recovery_plain)
}

pub async fn login(pool: &SqlitePool, username: &str, password: &str) -> Result<Session, AppError> {
    let row = sqlx::query_as::<_, (String, String, String, i64, Option<String>, i64)>(
        "SELECT u.id, u.password_hash, r.id as role_id, u.failed_attempts, u.locked_until, u.is_active
         FROM users u
         JOIN user_roles ur ON ur.user_id = u.id
         JOIN roles r ON r.id = ur.role_id
         WHERE u.username = ? COLLATE NOCASE
         LIMIT 1"
    )
    .bind(username)
    .fetch_optional(pool)
    .await?
    .ok_or_else(|| AppError::AuthFailed("Invalid username or password".into()))?;

    let (user_id, password_hash, role_id, failed_attempts, locked_until, is_active) = row;

    if is_active == 0 {
        return Err(AppError::AuthFailed("Account is inactive".into()));
    }

    // Check lockout
    if let Some(ref locked) = locked_until {
        let locked_dt = chrono::DateTime::parse_from_rfc3339(locked)
            .map_err(|_| AppError::Internal("Invalid locked_until format".into()))?;
        if Utc::now() < locked_dt {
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
            let until = Utc::now() + chrono::Duration::minutes(LOCKOUT_MINUTES);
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

    Ok(Session {
        user_id,
        username: username_stored.0,
        role: role_id,
    })
}

fn hash_password(password: &str) -> Result<String, AppError> {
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
