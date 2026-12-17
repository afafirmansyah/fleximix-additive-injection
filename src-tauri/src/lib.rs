mod commands;
mod db;
mod error;
mod services;
mod session;
#[cfg(test)]
mod tests;

use flexidose_core::calc::CalcConfig;
use session::SessionStore;
use sqlx::SqlitePool;
use tauri::Manager;

pub struct AppState {
    pub pool: SqlitePool,
    pub session: SessionStore,
    pub calc_config: CalcConfig,
}

#[cfg_attr(mobile, tauri::mobile_entry_point)]
pub fn run() {
    tauri::Builder::default()
        .plugin(tauri_plugin_opener::init())
        .plugin(tauri_plugin_dialog::init())
        .plugin(tauri_plugin_fs::init())
        .plugin(tauri_plugin_shell::init())
        .setup(|app| {
            let app_data = app
                .path()
                .app_data_dir()
                .expect("Cannot resolve app data directory");
            std::fs::create_dir_all(&app_data).expect("Cannot create app data directory");
            let db_path = app_data.join("flexidose.db");

            let pool = tauri::async_runtime::block_on(db::create_pool(&db_path))
                .expect("Cannot open database");

            app.manage(AppState {
                pool,
                session: SessionStore::new(),
                calc_config: CalcConfig::default(),
            });
            Ok(())
        })
        .invoke_handler(tauri::generate_handler![
            commands::auth::get_session,
            commands::auth::is_first_run,
            commands::auth::first_run_setup,
            commands::auth::login,
            commands::auth::logout,
            commands::master_data::list_sites,
            commands::master_data::create_site,
            commands::master_data::deactivate_site,
            commands::master_data::list_bays,
            commands::master_data::create_bay,
            commands::master_data::deactivate_bay,
            commands::master_data::list_devices,
            commands::master_data::deactivate_device,
            commands::master_data::assign_device,
            commands::master_data::list_unmapped_devices,
            commands::import::import_file,
            commands::transactions::get_transactions,
            commands::alarms::get_alarms,
            commands::dashboard::get_dashboard_kpis,
            commands::reports::export_csv,
            commands::backup::create_backup,
            commands::audit::get_audit_logs,
        ])
        .run(tauri::generate_context!())
        .expect("error while running tauri application");
}
