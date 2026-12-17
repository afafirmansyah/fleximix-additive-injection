use crate::error::AppError;
use crate::services::auth as auth_svc;
use crate::session::Session;
use crate::AppState;
use tauri::State;

#[tauri::command]
pub async fn get_session(state: State<'_, AppState>) -> Result<Option<Session>, AppError> {
    Ok(state.session.get())
}

#[tauri::command]
pub async fn is_first_run(state: State<'_, AppState>) -> Result<bool, AppError> {
    auth_svc::is_first_run(&state.pool).await
}

#[tauri::command]
pub async fn first_run_setup(
    state: State<'_, AppState>,
    username: String,
    full_name: String,
    password: String,
) -> Result<String, AppError> {
    auth_svc::first_run_setup(&state.pool, &username, &full_name, &password).await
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
