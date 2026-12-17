use crate::error::AppError;
use crate::services::dashboard::{get_kpis, DashboardFilter, DashboardKpis};
use crate::AppState;
use tauri::State;

#[tauri::command]
pub async fn get_dashboard_kpis(
    state: State<'_, AppState>,
    filter: DashboardFilter,
) -> Result<DashboardKpis, AppError> {
    state.session.require()?;
    get_kpis(&state.pool, &filter).await
}
