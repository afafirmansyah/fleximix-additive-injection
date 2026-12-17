use crate::error::AppError;
use chrono::Utc;
use sqlx::SqlitePool;
use uuid::Uuid;

pub async fn log(
    pool: &SqlitePool,
    user_id: Option<&str>,
    action: &str,
    entity: Option<&str>,
    entity_id: Option<&str>,
    before_json: Option<&str>,
    after_json: Option<&str>,
) -> Result<(), AppError> {
    let id = Uuid::new_v4().to_string();
    let at = Utc::now().to_rfc3339();
    sqlx::query(
        "INSERT INTO audit_logs (id, at, user_id, action, entity, entity_id, before_json, after_json)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?)"
    )
    .bind(&id)
    .bind(&at)
    .bind(user_id)
    .bind(action)
    .bind(entity)
    .bind(entity_id)
    .bind(before_json)
    .bind(after_json)
    .execute(pool)
    .await?;
    Ok(())
}
