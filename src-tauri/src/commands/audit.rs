use crate::error::AppError;
use crate::AppState;
use serde::{Deserialize, Serialize};
use sqlx::SqlitePool;
use tauri::State;

#[derive(Debug, Clone, Serialize, Deserialize, sqlx::FromRow)]
pub struct AuditLogRow {
    pub id: String,
    pub at: String,
    pub user_id: Option<String>,
    pub user_name: Option<String>,
    pub action: String,
    pub entity: Option<String>,
    pub entity_id: Option<String>,
}

#[tauri::command]
pub async fn get_audit_logs(
    state: State<'_, AppState>,
    page: i64,
    page_size: i64,
) -> Result<Vec<AuditLogRow>, AppError> {
    state.session.require_role(&["super_admin", "admin"])?;
    let ps = page_size.clamp(1, 200);
    let offset = (page.max(1) - 1) * ps;
    Ok(sqlx::query_as(
        "SELECT a.id, a.at, a.user_id, u.full_name as user_name, a.action, a.entity, a.entity_id
         FROM audit_logs a LEFT JOIN users u ON u.id = a.user_id
         ORDER BY a.at DESC LIMIT ? OFFSET ?"
    )
    .bind(ps).bind(offset)
    .fetch_all(&state.pool).await?)
}

pub async fn _list_audit(pool: &SqlitePool) -> Result<Vec<AuditLogRow>, AppError> {
    Ok(sqlx::query_as("SELECT id, at, user_id, action, entity, entity_id FROM audit_logs ORDER BY at DESC LIMIT 100")
        .fetch_all(pool).await?)
}
