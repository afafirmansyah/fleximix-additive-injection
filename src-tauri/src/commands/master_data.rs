use crate::error::AppError;
use crate::services::master_data::{
    self, AssignmentHistoryRow, Bay, Device, DeviceAssignment, Product, Site, DEFAULT_COMPANY_ID,
};
use crate::AppState;
use tauri::State;

#[tauri::command]
pub async fn list_sites(state: State<'_, AppState>) -> Result<Vec<Site>, AppError> {
    state.session.require()?;
    master_data::list_sites(&state.pool).await
}

#[tauri::command]
pub async fn create_site(state: State<'_, AppState>, name: String) -> Result<Site, AppError> {
    let s = state.session.require_role(&["super_admin", "admin"])?;
    master_data::create_site(&state.pool, &s.user_id, DEFAULT_COMPANY_ID, &name).await
}

#[tauri::command]
pub async fn update_site(
    state: State<'_, AppState>,
    site_id: String,
    name: String,
) -> Result<(), AppError> {
    let s = state.session.require_role(&["super_admin", "admin"])?;
    master_data::update_site(&state.pool, &s.user_id, &site_id, &name).await
}

#[tauri::command]
pub async fn deactivate_site(state: State<'_, AppState>, site_id: String) -> Result<(), AppError> {
    let s = state.session.require_role(&["super_admin", "admin"])?;
    master_data::deactivate_site(&state.pool, &s.user_id, &site_id).await
}

#[tauri::command]
pub async fn reactivate_site(state: State<'_, AppState>, site_id: String) -> Result<(), AppError> {
    let s = state.session.require_role(&["super_admin", "admin"])?;
    master_data::reactivate_site(&state.pool, &s.user_id, &site_id).await
}

#[tauri::command]
pub async fn delete_site(state: State<'_, AppState>, site_id: String) -> Result<(), AppError> {
    let s = state.session.require_role(&["super_admin", "admin"])?;
    master_data::delete_site(&state.pool, &s.user_id, &site_id).await
}

#[tauri::command]
pub async fn list_bays(
    state: State<'_, AppState>,
    site_id: Option<String>,
) -> Result<Vec<Bay>, AppError> {
    state.session.require()?;
    master_data::list_bays(&state.pool, site_id.as_deref()).await
}

#[tauri::command]
pub async fn create_bay(
    state: State<'_, AppState>,
    site_id: String,
    bay_number: String,
) -> Result<Bay, AppError> {
    let s = state.session.require_role(&["super_admin", "admin"])?;
    master_data::create_bay(&state.pool, &s.user_id, &site_id, &bay_number).await
}

#[tauri::command]
pub async fn update_bay(
    state: State<'_, AppState>,
    bay_id: String,
    bay_number: String,
) -> Result<(), AppError> {
    let s = state.session.require_role(&["super_admin", "admin"])?;
    master_data::update_bay(&state.pool, &s.user_id, &bay_id, &bay_number).await
}

#[tauri::command]
pub async fn deactivate_bay(state: State<'_, AppState>, bay_id: String) -> Result<(), AppError> {
    let s = state.session.require_role(&["super_admin", "admin"])?;
    master_data::deactivate_bay(&state.pool, &s.user_id, &bay_id).await
}

#[tauri::command]
pub async fn reactivate_bay(state: State<'_, AppState>, bay_id: String) -> Result<(), AppError> {
    let s = state.session.require_role(&["super_admin", "admin"])?;
    master_data::reactivate_bay(&state.pool, &s.user_id, &bay_id).await
}

#[tauri::command]
pub async fn delete_bay(state: State<'_, AppState>, bay_id: String) -> Result<(), AppError> {
    let s = state.session.require_role(&["super_admin", "admin"])?;
    master_data::delete_bay(&state.pool, &s.user_id, &bay_id).await
}

#[tauri::command]
pub async fn list_products(state: State<'_, AppState>) -> Result<Vec<Product>, AppError> {
    state.session.require()?;
    master_data::list_products(&state.pool).await
}

#[tauri::command]
pub async fn set_device_product(
    state: State<'_, AppState>,
    device_id: String,
    product_id: Option<String>,
) -> Result<(), AppError> {
    let s = state.session.require_role(&["super_admin", "admin"])?;
    master_data::set_device_product(&state.pool, &s.user_id, &device_id, product_id.as_deref()).await
}

#[tauri::command]
pub async fn list_devices(state: State<'_, AppState>) -> Result<Vec<Device>, AppError> {
    state.session.require()?;
    master_data::list_devices(&state.pool).await
}

#[tauri::command]
pub async fn create_device(
    state: State<'_, AppState>,
    mac: String,
    name: Option<String>,
) -> Result<Device, AppError> {
    let s = state.session.require_role(&["super_admin", "admin"])?;
    master_data::create_device(&state.pool, &s.user_id, &mac, name.as_deref()).await
}

#[tauri::command]
pub async fn update_device(
    state: State<'_, AppState>,
    device_id: String,
    name: Option<String>,
) -> Result<(), AppError> {
    let s = state.session.require_role(&["super_admin", "admin"])?;
    master_data::update_device(&state.pool, &s.user_id, &device_id, name.as_deref()).await
}

#[tauri::command]
pub async fn deactivate_device(
    state: State<'_, AppState>,
    device_id: String,
) -> Result<(), AppError> {
    let s = state.session.require_role(&["super_admin", "admin"])?;
    master_data::deactivate_device(&state.pool, &s.user_id, &device_id).await
}

#[tauri::command]
pub async fn reactivate_device(
    state: State<'_, AppState>,
    device_id: String,
) -> Result<(), AppError> {
    let s = state.session.require_role(&["super_admin", "admin"])?;
    master_data::reactivate_device(&state.pool, &s.user_id, &device_id).await
}

#[tauri::command]
pub async fn delete_device(state: State<'_, AppState>, device_id: String) -> Result<(), AppError> {
    let s = state.session.require_role(&["super_admin", "admin"])?;
    master_data::delete_device(&state.pool, &s.user_id, &device_id).await
}

#[tauri::command]
pub async fn assign_device(
    state: State<'_, AppState>,
    device_id: String,
    bay_id: String,
) -> Result<DeviceAssignment, AppError> {
    let s = state.session.require_role(&["super_admin", "admin"])?;
    master_data::assign_device(&state.pool, &s.user_id, &device_id, &bay_id).await
}

#[tauri::command]
pub async fn list_unmapped_devices(state: State<'_, AppState>) -> Result<Vec<Device>, AppError> {
    state.session.require()?;
    master_data::list_unmapped_devices(&state.pool).await
}

#[tauri::command]
pub async fn list_assignment_history(
    state: State<'_, AppState>,
    device_id: Option<String>,
) -> Result<Vec<AssignmentHistoryRow>, AppError> {
    state.session.require()?;
    master_data::list_assignment_history(&state.pool, device_id.as_deref()).await
}

#[tauri::command]
pub async fn get_app_settings(
    state: State<'_, AppState>,
) -> Result<Vec<(String, String)>, AppError> {
    state.session.require()?;
    master_data::get_app_settings(&state.pool).await
}

#[tauri::command]
pub async fn set_app_setting(
    state: State<'_, AppState>,
    key: String,
    value: String,
) -> Result<(), AppError> {
    let s = state.session.require_role(&["super_admin", "admin"])?;
    master_data::set_app_setting(&state.pool, &s.user_id, &key, &value).await
}
