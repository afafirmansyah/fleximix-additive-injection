use crate::error::AppError;
use crate::services::auth::{self as auth_svc, UserRow};
use crate::session::Session;
use crate::AppState;
use tauri::State;

#[tauri::command]
pub async fn get_session(state: State<'_, AppState>) -> Result<Option<Session>, AppError> {
    Ok(state.session.get())
}

#[tauri::command]
pub async fn login(
    state: State<'_, AppState>,
    username: String,
    password: String,
) -> Result<Session, AppError> {
    let session = auth_svc::login(&state.pool, &username, &password).await?;
    state.session.set(session.clone());
    Ok(session)
}

#[tauri::command]
pub async fn logout(state: State<'_, AppState>) -> Result<(), AppError> {
    if let Some(s) = state.session.get() {
        crate::services::audit::log(
            &state.pool,
            Some(&s.user_id),
            "logout",
            None,
            None,
            None,
            None,
        )
        .await?;
    }
    state.session.clear();
    Ok(())
}

#[tauri::command]
pub async fn change_password(
    state: State<'_, AppState>,
    current_password: String,
    new_password: String,
) -> Result<(), AppError> {
    let s = state.session.require()?;
    auth_svc::change_password(&state.pool, &s.user_id, &current_password, &new_password).await?;
    // Refresh session to clear must_change_password flag
    let new_session = auth_svc::login(&state.pool, &s.username, &new_password).await?;
    state.session.set(new_session);
    Ok(())
}

#[tauri::command]
pub async fn update_user(
    state: State<'_, AppState>,
    target_user_id: String,
    full_name: String,
    role_id: String,
) -> Result<(), AppError> {
    let s = state.session.require_role(&["super_admin", "admin"])?;
    auth_svc::update_user(&state.pool, &s.user_id, &s.role, &target_user_id, &full_name, &role_id).await
}

#[tauri::command]
pub async fn list_users(state: State<'_, AppState>) -> Result<Vec<UserRow>, AppError> {
    let s = state.session.require_role(&["super_admin", "admin"])?;
    auth_svc::list_users(&state.pool, &s.role).await
}

#[tauri::command]
pub async fn create_user(
    state: State<'_, AppState>,
    username: String,
    full_name: String,
    password: String,
    role_id: String,
) -> Result<UserRow, AppError> {
    let s = state.session.require_role(&["super_admin", "admin"])?;
    auth_svc::create_user(
        &state.pool,
        &s.user_id,
        &s.role,
        &username,
        &full_name,
        &password,
        &role_id,
    )
    .await
}

#[tauri::command]
pub async fn admin_reset_password(
    state: State<'_, AppState>,
    target_user_id: String,
    new_password: String,
) -> Result<(), AppError> {
    let s = state.session.require_role(&["super_admin", "admin"])?;
    auth_svc::admin_reset_password(
        &state.pool,
        &s.user_id,
        &s.role,
        &target_user_id,
        &new_password,
    )
    .await
}

#[tauri::command]
pub async fn set_user_active(
    state: State<'_, AppState>,
    target_user_id: String,
    active: bool,
) -> Result<(), AppError> {
    let s = state.session.require_role(&["super_admin", "admin"])?;
    auth_svc::set_user_active(&state.pool, &s.user_id, &s.role, &target_user_id, active).await
}

#[tauri::command]
pub async fn unlock_user(
    state: State<'_, AppState>,
    target_user_id: String,
) -> Result<(), AppError> {
    let s = state.session.require_role(&["super_admin", "admin"])?;
    auth_svc::unlock_user(&state.pool, &s.user_id, &s.role, &target_user_id).await
}
