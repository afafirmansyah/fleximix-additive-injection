use crate::error::AppError;
use crate::services::alarms::{self, AlarmFilter, AlarmPage, SeverityMapRow};
use crate::AppState;
use tauri::State;

#[tauri::command]
pub async fn get_alarms(
    state: State<'_, AppState>,
    filter: AlarmFilter,
) -> Result<AlarmPage, AppError> {
    state.session.require()?;
    alarms::list_alarms(&state.pool, &filter).await
}

#[tauri::command]
pub async fn get_alarm_severity_map(
    state: State<'_, AppState>,
) -> Result<Vec<SeverityMapRow>, AppError> {
    state.session.require()?;
    alarms::list_severity_map(&state.pool).await
}

#[tauri::command]
pub async fn set_alarm_severity(
    state: State<'_, AppState>,
    alarm_type: String,
    alarm_code: String,
    severity: String,
) -> Result<(), AppError> {
    let s = state.session.require_role(&["super_admin", "admin"])?;
    alarms::set_severity(&state.pool, &s.user_id, &alarm_type, &alarm_code, &severity).await
}
