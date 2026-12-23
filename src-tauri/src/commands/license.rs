use crate::error::AppError;
use crate::services::license as lic_svc;
use crate::AppState;
use flexidose_core::license::LicenseStatus;
use tauri::State;

#[tauri::command]
pub async fn get_license_status(state: State<'_, AppState>) -> Result<LicenseStatus, AppError> {
    lic_svc::get_status(&state.pool).await
}

#[tauri::command]
pub async fn get_hardware_id(state: State<'_, AppState>) -> Result<String, AppError> {
    state.session.require_role(&["super_admin"])?;
    Ok(lic_svc::hardware_id())
}

#[tauri::command]
pub async fn activate_license(
    state: State<'_, AppState>,
    key: String,
) -> Result<(), AppError> {
    let s = state.session.require_role(&["super_admin", "admin"])?;
    lic_svc::activate(&state.pool, &s.user_id, &key).await
}
