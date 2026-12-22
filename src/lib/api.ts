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
    invoke<UserRow>("create_user", { username: p.username, fullName: p.full_name, password: p.password, roleId: p.role_id }),
  adminResetPassword: (targetUserId: string, newPassword: string) =>
    invoke<void>("admin_reset_password", { targetUserId, newPassword }),
  updateUser: (targetUserId: string, fullName: string, roleId: string) =>
    invoke<void>("update_user", { targetUserId, fullName, roleId }),
  setUserActive: (targetUserId: string, active: boolean) =>
    invoke<void>("set_user_active", { targetUserId, active }),
  unlockUser: (targetUserId: string) => invoke<void>("unlock_user", { targetUserId }),

  // Master data
  listSites: () => invoke<Site[]>("list_sites"),
  createSite: (name: string) => invoke<Site>("create_site", { name }),
  updateSite: (siteId: string, name: string) => invoke<void>("update_site", { siteId, name }),
  deactivateSite: (siteId: string) => invoke<void>("deactivate_site", { siteId }),
  reactivateSite: (siteId: string) => invoke<void>("reactivate_site", { siteId }),
  deleteSite: (siteId: string) => invoke<void>("delete_site", { siteId }),
  listBays: (siteId?: string) => invoke<Bay[]>("list_bays", { siteId: siteId ?? null }),
  createBay: (siteId: string, bayNumber: string) => invoke<Bay>("create_bay", { siteId, bayNumber }),
  updateBay: (bayId: string, bayNumber: string) => invoke<void>("update_bay", { bayId, bayNumber }),
  deactivateBay: (bayId: string) => invoke<void>("deactivate_bay", { bayId }),
  reactivateBay: (bayId: string) => invoke<void>("reactivate_bay", { bayId }),
  deleteBay: (bayId: string) => invoke<void>("delete_bay", { bayId }),
  listDevices: () => invoke<Device[]>("list_devices"),
  createDevice: (mac: string, name?: string) => invoke<Device>("create_device", { mac, name: name ?? null }),
  updateDevice: (deviceId: string, name: string | null) => invoke<void>("update_device", { deviceId, name }),
  setDeviceProduct: (deviceId: string, productId: string | null) => invoke<void>("set_device_product", { deviceId, productId }),
  listProducts: () => invoke<Product[]>("list_products"),
  deactivateDevice: (deviceId: string) => invoke<void>("deactivate_device", { deviceId }),
  reactivateDevice: (deviceId: string) => invoke<void>("reactivate_device", { deviceId }),
  deleteDevice: (deviceId: string) => invoke<void>("delete_device", { deviceId }),
  assignDevice: (deviceId: string, bayId: string) => invoke<DeviceAssignment>("assign_device", { deviceId, bayId }),
  listUnmappedDevices: () => invoke<Device[]>("list_unmapped_devices"),
  listAssignmentHistory: (deviceId?: string) =>
    invoke<AssignmentHistoryRow[]>("list_assignment_history", { deviceId: deviceId ?? null }),
  getAppSettings: () => invoke<[string, string][]>("get_app_settings"),
  setAppSetting: (key: string, value: string) => invoke<void>("set_app_setting", { key, value }),

  // Import
  importFile: (filePath: string, originalName: string, settings: ParserSettings) =>
    invoke<ImportSummary>("import_file", { filePath, originalName, settings }),
  listImportBatches: (page: number, pageSize: number) =>
    invoke<ImportBatch[]>("list_import_batches", { page, pageSize }),
  getImportErrors: (fileId: string) => invoke<ImportError[]>("get_import_errors", { fileId }),

  // Transactions
  getTransactions: (filter: TransactionFilter) => invoke<TransactionPage>("get_transactions", { filter }),
  getTransactionDetail: (id: string) => invoke<TransactionRow>("get_transaction_detail", { id }),

  // Alarms
  getAlarms: (filter: AlarmFilter) => invoke<AlarmPage>("get_alarms", { filter }),
  getAlarmSeverityMap: () => invoke<SeverityMapRow[]>("get_alarm_severity_map"),
  setAlarmSeverity: (alarmType: string, alarmCode: string, severity: string) =>
    invoke<void>("set_alarm_severity", { alarmType, alarmCode, severity }),

  // Dashboard
  getDashboardKpis: (filter: DashboardFilter) => invoke<DashboardKpis>("get_dashboard_kpis", { filter }),
  getDailyChart: (filter: DashboardFilter) => invoke<DailyChartRow[]>("get_daily_chart", { filter }),
  getDashboardBreakdowns: (filter: DashboardFilter) => invoke<DashboardBreakdowns>("get_dashboard_breakdowns", { filter }),

  // Reports
  exportCsv: (filter: TransactionFilter) => invoke<string>("export_csv", { filter }),

  // Backup
  createBackup: (destPath: string) => invoke<string>("create_backup", { destPath }),

  // Audit
  getAuditLogs: (page: number, pageSize: number) =>
    invoke<AuditLogRow[]>("get_audit_logs", { page, pageSize }),
};

// ── Types (mirror Rust structs) ───────────────────────────────────────────────
export interface UserRow {
  id: string; username: string; full_name: string; role_id: string;
  is_active: boolean; must_change_password: boolean;
  failed_attempts: number; locked_until: string | null; created_at: string;
}
export interface Product { id: string; name: string; unit: string | null; }
export interface Site { id: string; company_id: string; name: string; is_active: boolean; }
export interface Bay { id: string; site_id: string; bay_number: string; is_active: boolean; }
export interface Device { id: string; mac: string; name: string | null; product_id: string | null; product_name: string | null; is_active: boolean; }
export interface DeviceAssignment { id: string; device_id: string; bay_id: string; valid_from: string; valid_to: string | null; }
export interface AssignmentHistoryRow {
  id: string; device_id: string; device_mac: string; bay_id: string;
  bay_number: string; site_name: string; valid_from: string; valid_to: string | null;
}
export interface ParserSettings { kind: "transaction" | "alarm"; }
export interface ImportSummary {
  file_id: string; batch_id: string; original_name: string;
  total_rows: number; imported_rows: number; duplicate_rows: number;
  rejected_rows: number; unmapped_rows: number; warning_rows: number;
}
export interface ImportBatch {
  id: string; created_by: string; created_by_name: string | null; created_at: string; file_count: number; total_imported: number;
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
  device_name: string | null;
  device_product: string | null;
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
  bay_ids?: string[] | null;
  device_ids?: string[] | null;
  severities?: string[] | null;
  page: number; page_size: number;
}
export interface AlarmRow {
  id: string; alarm_at: string; alarm_type: string; alarm_code: string | null;
  description: string | null; device_product: string | null; site_name: string | null;
  bay_number: string | null; severity: string | null; source_transaction_id: string | null;
}
export interface AlarmPage { rows: AlarmRow[]; total: number; page: number; page_size: number; }
export interface SeverityMapRow { alarm_type: string; alarm_code: string; severity: string; }
export interface DashboardFilter {
  date_from?: string | null; date_to?: string | null;
  site_ids?: string[] | null; bay_ids?: string[] | null; device_ids?: string[] | null;
}
export interface DashboardKpis {
  total_transactions: number; total_issued_milli: number; total_preset_milli: number;
  active_devices: number; active_sites: number; active_bays: number;
  total_alarms: number; critical_alarms: number; unmapped_devices: number; recent_imports: number;
}
export interface DailyChartRow { date: string; transaction_count: number; total_issued_milli: number; alarm_count: number; }
export interface BreakdownRow { label: string; transaction_count: number; total_issued_milli: number; total_preset_milli: number; alarm_count: number; }
export interface AlarmTypeRow { alarm_type: string; count: number; }
export interface DashboardBreakdowns { by_site: BreakdownRow[]; by_bay: BreakdownRow[]; by_product: BreakdownRow[]; alarm_types: AlarmTypeRow[]; }
export interface AuditLogRow { id: string; at: string; user_id: string | null; user_name: string | null; action: string; entity: string | null; entity_id: string | null; }
