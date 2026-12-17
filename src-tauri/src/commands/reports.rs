use crate::error::AppError;
use crate::services::reports::export_transactions_csv;
use crate::services::transactions::TransactionFilter;
use crate::AppState;
use tauri::State;

#[tauri::command]
pub async fn export_csv(
    state: State<'_, AppState>,
    filter: TransactionFilter,
) -> Result<String, AppError> {
    state.session.require()?;
    export_transactions_csv(&state.pool, &filter, &state.calc_config).await
}
