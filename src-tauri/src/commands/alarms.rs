use crate::error::AppError;
use crate::services::alarms::{list_alarms, AlarmFilter, AlarmPage};
use crate::AppState;
use tauri::State;

#[tauri::command]
pub async fn get_alarms(
    state: State<'_, AppState>,
    filter: AlarmFilter,
) -> Result<AlarmPage, AppError> {
    state.session.require()?;
    list_alarms(&state.pool, &filter).await
}
