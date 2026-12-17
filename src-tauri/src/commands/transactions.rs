use crate::error::AppError;
use crate::services::transactions::{list_transactions, TransactionFilter, TransactionPage};
use crate::AppState;
use tauri::State;

#[tauri::command]
pub async fn get_transactions(
    state: State<'_, AppState>,
    filter: TransactionFilter,
) -> Result<TransactionPage, AppError> {
    state.session.require()?;
    list_transactions(&state.pool, &filter, &state.calc_config).await
}
