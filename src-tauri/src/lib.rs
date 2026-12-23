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
            // In debug builds use a separate directory so dev data never
            // pollutes the production database.
            let app_data = if cfg!(debug_assertions) {
                app_data.join("dev")
            } else {
                app_data
            };
            std::fs::create_dir_all(&app_data).expect("Cannot create app data directory");
            let db_path = app_data.join("fleximix.db");

            let pool = tauri::async_runtime::block_on(db::create_pool(&db_path))
                .expect("Cannot open database");

            // Seed default company + super admin if not present
            tauri::async_runtime::block_on(services::master_data::seed_default_company(&pool))
                .expect("Cannot seed default company");
            tauri::async_runtime::block_on(services::auth::seed_default_user(&pool))
                .expect("Cannot seed default user");
            tauri::async_runtime::block_on(services::license::seed_license(&pool))
                .expect("Cannot seed license");

            app.manage(AppState {
                pool,
                session: SessionStore::new(),
                calc_config: CalcConfig::default(),
            });
            Ok(())
        })
        .invoke_handler(tauri::generate_handler![
            // Auth
            commands::auth::get_session,
            commands::auth::login,
            commands::auth::logout,
            commands::auth::change_password,
            commands::auth::list_users,
            commands::auth::create_user,
            commands::auth::update_user,
            commands::auth::admin_reset_password,
            commands::auth::set_user_active,
            commands::auth::unlock_user,
            // Master data
            commands::master_data::list_sites,
            commands::master_data::create_site,
            commands::master_data::update_site,
            commands::master_data::deactivate_site,
            commands::master_data::reactivate_site,
            commands::master_data::delete_site,
            commands::master_data::list_bays,
            commands::master_data::create_bay,
            commands::master_data::update_bay,
            commands::master_data::deactivate_bay,
            commands::master_data::reactivate_bay,
            commands::master_data::delete_bay,
            commands::master_data::list_products,
            commands::master_data::list_devices,
            commands::master_data::create_device,
            commands::master_data::update_device,
            commands::master_data::set_device_product,
            commands::master_data::deactivate_device,
            commands::master_data::reactivate_device,
            commands::master_data::delete_device,
            commands::master_data::assign_device,
            commands::master_data::list_unmapped_devices,
            commands::master_data::list_assignment_history,
            commands::master_data::get_app_settings,
            commands::master_data::set_app_setting,
            // Import
            commands::import::import_file,
            commands::import::list_import_batches,
            commands::import::get_import_errors,
            // Transactions
            commands::transactions::get_transactions,
            commands::transactions::get_transaction_detail,
            // Remap
            commands::remap::remap_transactions,
            // Alarms
            commands::alarms::get_alarms,
            commands::alarms::get_alarm_severity_map,
            commands::alarms::set_alarm_severity,
            // Dashboard
            commands::dashboard::get_dashboard_kpis,
            commands::dashboard::get_daily_chart,
            commands::dashboard::get_dashboard_breakdowns,
            // Reports
            commands::reports::export_csv,
            // Backup
            commands::backup::create_backup,
            // Audit
            commands::audit::get_audit_logs,
            // License
            commands::license::get_license_status,
            commands::license::get_hardware_id,
            commands::license::activate_license,
        ])
        .run(tauri::generate_context!())
        .expect("error while running tauri application");
}
