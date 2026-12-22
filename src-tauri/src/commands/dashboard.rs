use crate::error::AppError;
use crate::services::dashboard::{
    get_breakdowns, get_daily_chart_data, get_kpis,
    DailyChartRow, DashboardBreakdowns, DashboardFilter, DashboardKpis,
};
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

#[tauri::command]
pub async fn get_daily_chart(
    state: State<'_, AppState>,
    filter: DashboardFilter,
) -> Result<Vec<DailyChartRow>, AppError> {
    state.session.require()?;
    get_daily_chart_data(&state.pool, &filter).await
}

#[tauri::command]
pub async fn get_dashboard_breakdowns(
    state: State<'_, AppState>,
    filter: DashboardFilter,
) -> Result<DashboardBreakdowns, AppError> {
    state.session.require()?;
    get_breakdowns(&state.pool, &filter).await
}
