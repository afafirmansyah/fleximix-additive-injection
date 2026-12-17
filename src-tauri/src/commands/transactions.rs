use crate::error::AppError;
use crate::services::transactions::{
    get_transaction_by_id, list_transactions, TransactionFilter, TransactionPage, TransactionRow,
};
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

#[tauri::command]
pub async fn get_transaction_detail(
    state: State<'_, AppState>,
    id: String,
) -> Result<TransactionRow, AppError> {
    state.session.require()?;
    get_transaction_by_id(&state.pool, &id, &state.calc_config).await
}
