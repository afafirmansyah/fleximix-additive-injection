use crate::error::AppError;
use crate::services::backup::backup;
use crate::AppState;
use tauri::State;

#[tauri::command]
pub async fn create_backup(
    state: State<'_, AppState>,
    dest_path: String,
) -> Result<String, AppError> {
    let s = state.session.require_role(&["super_admin"])?;
    backup(&state.pool, &s.user_id, std::path::Path::new(&dest_path)).await
}
