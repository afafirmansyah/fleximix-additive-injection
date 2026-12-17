use crate::error::AppError;
use crate::services::import::{self, ImportBatch, ImportError, ImportSummary, ParserSettings};
use crate::AppState;
use tauri::State;

#[tauri::command]
pub async fn import_file(
    state: State<'_, AppState>,
    file_path: String,
    original_name: String,
    settings: ParserSettings,
) -> Result<ImportSummary, AppError> {
    let s = state
        .session
        .require_role(&["super_admin", "admin", "operator"])?;
    let batch_id = import::create_batch(&state.pool, &s.user_id).await?;
    import::import_csv_file(
        &state.pool,
        &s.user_id,
        &batch_id,
        std::path::Path::new(&file_path),
        &original_name,
        &settings,
    )
    .await
}

#[tauri::command]
pub async fn list_import_batches(
    state: State<'_, AppState>,
    page: i64,
    page_size: i64,
) -> Result<Vec<ImportBatch>, AppError> {
    state.session.require()?;
    import::list_batches(&state.pool, page, page_size).await
}

#[tauri::command]
pub async fn get_import_errors(
    state: State<'_, AppState>,
    file_id: String,
) -> Result<Vec<ImportError>, AppError> {
    state.session.require()?;
    import::get_errors(&state.pool, &file_id).await
}
