use serde::{Deserialize, Serialize};
use thiserror::Error;

#[derive(Debug, Error, Serialize, Deserialize)]
#[serde(tag = "code", content = "message")]
pub enum AppError {
    #[error("Database error: {0}")]
    #[serde(rename = "DB_ERROR")]
    Database(String),

    #[error("Not found: {0}")]
    #[serde(rename = "NOT_FOUND")]
    NotFound(String),

    #[error("Unauthorized")]
    #[serde(rename = "UNAUTHORIZED")]
    Unauthorized,

    #[error("Forbidden: insufficient permissions")]
    #[serde(rename = "FORBIDDEN")]
    Forbidden,

    #[error("Validation error: {0}")]
    #[serde(rename = "VALIDATION")]
    Validation(String),

    #[error("Authentication failed: {0}")]
    #[serde(rename = "AUTH_FAILED")]
    AuthFailed(String),

    #[error("Account locked until {0}")]
    #[serde(rename = "LOCKED")]
    Locked(String),

    #[error("Internal error: {0}")]
    #[serde(rename = "INTERNAL")]
    Internal(String),

    #[error("Duplicate: {0}")]
    #[serde(rename = "DUPLICATE")]
    Duplicate(String),

    #[error("Conflict: {0}")]
    #[serde(rename = "CONFLICT")]
    Conflict(String),

    #[error("License expired — contact Hectronic to activate")]
    #[serde(rename = "LICENSE_EXPIRED")]
    LicenseExpired,

    #[error("Invalid license key")]
    #[serde(rename = "LICENSE_INVALID")]
    LicenseInvalid,
}

impl From<sqlx::Error> for AppError {
    fn from(e: sqlx::Error) -> Self {
        AppError::Database(e.to_string())
    }
}

impl From<argon2::password_hash::Error> for AppError {
    fn from(e: argon2::password_hash::Error) -> Self {
        AppError::Internal(e.to_string())
    }
}
