import { invoke } from "@/lib/invoke";

// ── Auth ─────────────────────────────────────────────────────────────────────
export const api = {
  getSession: () => invoke<import("@/features/auth/useAuth").Session | null>("get_session"),
  login: (username: string, password: string) =>
    invoke<import("@/features/auth/useAuth").Session>("login", { username, password }),
  logout: () => invoke<void>("logout"),
  changePassword: (currentPassword: string, newPassword: string) =>
    invoke<void>("change_password", { currentPassword, newPassword }),
  listUsers: () => invoke<UserRow[]>("list_users"),
  createUser: (p: { username: string; full_name: string; password: string; role_id: string }) =>
    invoke<UserRow>("create_user", p),
  adminResetPassword: (target_user_id: string, new_password: string) =>
    invoke<void>("admin_reset_password", { target_user_id, new_password }),
  setUserActive: (target_user_id: string, active: boolean) =>
    invoke<void>("set_user_active", { target_user_id, active }),
  unlockUser: (target_user_id: string) => invoke<void>("unlock_user", { target_user_id }),

  // Master data
  listSites: () => invoke<Site[]>("list_sites"),
  createSite: (name: string) => invoke<Site>("create_site", { name }),
  updateSite: (site_id: string, name: string) => invoke<void>("update_site", { site_id, name }),
  deactivateSite: (site_id: string) => invoke<void>("deactivate_site", { site_id }),
  reactivateSite: (site_id: string) => invoke<void>("reactivate_site", { site_id }),
  deleteSite: (site_id: string) => invoke<void>("delete_site", { site_id }),
  listBays: (site_id?: string) => invoke<Bay[]>("list_bays", { site_id: site_id ?? null }),
  createBay: (site_id: string, bay_number: string) => invoke<Bay>("create_bay", { site_id, bay_number }),
  updateBay: (bay_id: string, bay_number: string) => invoke<void>("update_bay", { bay_id, bay_number }),
  deactivateBay: (bay_id: string) => invoke<void>("deactivate_bay", { bay_id }),
  reactivateBay: (bay_id: string) => invoke<void>("reactivate_bay", { bay_id }),
  deleteBay: (bay_id: string) => invoke<void>("delete_bay", { bay_id }),
  listDevices: () => invoke<Device[]>("list_devices"),
  createDevice: (mac: string, name?: string) => invoke<Device>("create_device", { mac, name: name ?? null }),
  updateDevice: (device_id: string, name: string | null) => invoke<void>("update_device", { device_id, name }),
  deactivateDevice: (device_id: string) => invoke<void>("deactivate_device", { device_id }),
  reactivateDevice: (device_id: string) => invoke<void>("reactivate_device", { device_id }),
  deleteDevice: (device_id: string) => invoke<void>("delete_device", { device_id }),
  assignDevice: (device_id: string, bay_id: string) => invoke<DeviceAssignment>("assign_device", { device_id, bay_id }),
  listUnmappedDevices: () => invoke<Device[]>("list_unmapped_devices"),
  listAssignmentHistory: (device_id?: string) =>
    invoke<AssignmentHistoryRow[]>("list_assignment_history", { device_id: device_id ?? null }),
  getAppSettings: () => invoke<[string, string][]>("get_app_settings"),
  setAppSetting: (key: string, value: string) => invoke<void>("set_app_setting", { key, value }),

  // Import
  importFile: (file_path: string, original_name: string, settings: ParserSettings) =>
    invoke<ImportSummary>("import_file", { file_path, original_name, settings }),
  listImportBatches: (page: number, page_size: number) =>
    invoke<ImportBatch[]>("list_import_batches", { page, page_size }),
  getImportErrors: (file_id: string) => invoke<ImportError[]>("get_import_errors", { file_id }),

  // Transactions
  getTransactions: (filter: TransactionFilter) => invoke<TransactionPage>("get_transactions", { filter }),
  getTransactionDetail: (id: string) => invoke<TransactionRow>("get_transaction_detail", { id }),

  // Alarms
  getAlarms: (filter: AlarmFilter) => invoke<AlarmPage>("get_alarms", { filter }),
  getAlarmSeverityMap: () => invoke<SeverityMapRow[]>("get_alarm_severity_map"),
  setAlarmSeverity: (alarm_type: string, alarm_code: string, severity: string) =>
    invoke<void>("set_alarm_severity", { alarm_type, alarm_code, severity }),

  // Dashboard
  getDashboardKpis: (filter: DashboardFilter) => invoke<DashboardKpis>("get_dashboard_kpis", { filter }),
  getDailyChart: (filter: DashboardFilter) => invoke<DailyChartRow[]>("get_daily_chart", { filter }),

  // Reports
  exportCsv: (filter: TransactionFilter) => invoke<string>("export_csv", { filter }),

  // Backup
  createBackup: (dest_path: string) => invoke<string>("create_backup", { dest_path }),

  // Audit
  getAuditLogs: (page: number, page_size: number) =>
    invoke<AuditLogRow[]>("get_audit_logs", { page, page_size }),
};

// ── Types (mirror Rust structs) ───────────────────────────────────────────────
export interface UserRow {
  id: string; username: string; full_name: string; role_id: string;
  is_active: boolean; must_change_password: boolean;
  failed_attempts: number; locked_until: string | null; created_at: string;
}
export interface Site { id: string; company_id: string; name: string; is_active: boolean; }
export interface Bay { id: string; site_id: string; bay_number: string; is_active: boolean; }
export interface Device { id: string; mac: string; name: string | null; product_id: string | null; is_active: boolean; }
export interface DeviceAssignment { id: string; device_id: string; bay_id: string; valid_from: string; valid_to: string | null; }
export interface AssignmentHistoryRow {
  id: string; device_id: string; device_mac: string; bay_id: string;
  bay_number: string; site_name: string; valid_from: string; valid_to: string | null;
}
export interface ParserSettings { date_order: "mdy" | "dmy"; kind: "transaction" | "alarm"; }
export interface ImportSummary {
  file_id: string; batch_id: string; original_name: string;
  total_rows: number; imported_rows: number; duplicate_rows: number;
  rejected_rows: number; unmapped_rows: number; warning_rows: number;
}
export interface ImportBatch {
  id: string; created_by: string; created_at: string; file_count: number; total_imported: number;
}
export interface ImportError {
  id: string; file_id: string; row_number: number; severity: string;
  column_name: string | null; message: string; raw_row: string;
}
export interface TransactionFilter {
  date_from?: string | null; date_to?: string | null;
  site_ids?: string[] | null;
  bay_ids?: string[] | null;
  device_ids?: string[] | null;
  page: number; page_size: number; sort_col?: string | null; sort_dir?: string | null;
}
export interface CalcResult {
  totaliser_delta_milli: number; issued_milli: number; difference_milli: number;
  deviation_pct: string | null; duration_s: number | null;
  is_abnormal_delta: boolean; is_abnormal_deviation: boolean; is_abnormal_duration: boolean;
}
export interface TransactionRow {
  id: string; transaction_no: string | null; transaction_date: string;
  start_at: string | null; end_at: string | null; device_mac: string;
  site_name: string | null; bay_number: string | null;
  totaliser_start_milli: number | null; totaliser_end_milli: number | null;
  preset_milli: number | null; tt_comp_milli: number | null; ppm_milli: number | null;
  start_epoch: number | null; end_epoch: number | null; raw_row: string;
  calc: CalcResult | null;
}
export interface TransactionPage { rows: TransactionRow[]; total: number; page: number; page_size: number; }
export interface AlarmFilter {
  date_from?: string | null; date_to?: string | null;
  site_ids?: string[] | null;
  device_ids?: string[] | null;
  severities?: string[] | null;
  page: number; page_size: number;
}
export interface AlarmRow {
  id: string; alarm_at: string; alarm_type: string; alarm_code: string | null;
  description: string | null; device_mac: string; site_name: string | null;
  bay_number: string | null; severity: string | null; source_transaction_id: string | null;
}
export interface AlarmPage { rows: AlarmRow[]; total: number; page: number; page_size: number; }
export interface SeverityMapRow { alarm_type: string; alarm_code: string; severity: string; }
export interface DashboardFilter {
  date_from?: string | null; date_to?: string | null;
  site_id?: string | null; bay_id?: string | null; device_id?: string | null;
}
export interface DashboardKpis {
  total_transactions: number; total_issued_milli: number; total_preset_milli: number;
  active_devices: number; active_sites: number; active_bays: number;
  total_alarms: number; critical_alarms: number; unmapped_devices: number; recent_imports: number;
}
export interface DailyChartRow { date: string; transaction_count: number; total_issued_milli: number; alarm_count: number; }
export interface AuditLogRow { id: string; at: string; user_id: string | null; action: string; entity: string | null; entity_id: string | null; }
