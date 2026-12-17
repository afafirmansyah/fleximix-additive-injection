-- IDs are UUID text. Booleans are 0/1. Quantities are INTEGER scaled by 1000.
CREATE TABLE roles (id TEXT PRIMARY KEY, name TEXT NOT NULL UNIQUE);
CREATE TABLE users (
  id TEXT PRIMARY KEY, username TEXT NOT NULL UNIQUE COLLATE NOCASE, full_name TEXT NOT NULL,
  password_hash TEXT NOT NULL, recovery_hash TEXT,
  is_active INTEGER NOT NULL DEFAULT 1 CHECK (is_active IN (0,1)),
  failed_attempts INTEGER NOT NULL DEFAULT 0, locked_until TEXT,
  must_change_password INTEGER NOT NULL DEFAULT 1, created_at TEXT NOT NULL, updated_at TEXT NOT NULL);
CREATE TABLE user_roles (user_id TEXT NOT NULL REFERENCES users(id), role_id TEXT NOT NULL REFERENCES roles(id), PRIMARY KEY (user_id, role_id));
CREATE TABLE companies (id TEXT PRIMARY KEY, name TEXT NOT NULL UNIQUE);
CREATE TABLE sites (id TEXT PRIMARY KEY, company_id TEXT NOT NULL REFERENCES companies(id), name TEXT NOT NULL,
  is_active INTEGER NOT NULL DEFAULT 1, UNIQUE (company_id, name));
CREATE TABLE bays (id TEXT PRIMARY KEY, site_id TEXT NOT NULL REFERENCES sites(id), bay_number TEXT NOT NULL,
  is_active INTEGER NOT NULL DEFAULT 1, UNIQUE (site_id, bay_number));
CREATE TABLE products (id TEXT PRIMARY KEY, name TEXT NOT NULL UNIQUE, unit TEXT);
CREATE TABLE devices (id TEXT PRIMARY KEY, mac TEXT NOT NULL UNIQUE, name TEXT, product_id TEXT REFERENCES products(id),
  is_active INTEGER NOT NULL DEFAULT 1);
CREATE TABLE device_assignment_history (
  id TEXT PRIMARY KEY, device_id TEXT NOT NULL REFERENCES devices(id), bay_id TEXT NOT NULL REFERENCES bays(id),
  valid_from TEXT NOT NULL, valid_to TEXT, assigned_by TEXT REFERENCES users(id),
  CHECK (valid_to IS NULL OR valid_to > valid_from));
CREATE UNIQUE INDEX ux_assignment_open ON device_assignment_history(device_id) WHERE valid_to IS NULL;

CREATE TABLE import_batches (id TEXT PRIMARY KEY, created_by TEXT NOT NULL REFERENCES users(id), created_at TEXT NOT NULL);
CREATE TABLE import_batch_files (
  id TEXT PRIMARY KEY, import_batch_id TEXT NOT NULL REFERENCES import_batches(id),
  kind TEXT NOT NULL CHECK (kind IN ('transaction','alarm')), original_name TEXT NOT NULL,
  sha256 TEXT NOT NULL UNIQUE, stored_path TEXT NOT NULL, parser_settings TEXT NOT NULL,
  total_rows INTEGER NOT NULL, imported_rows INTEGER NOT NULL, duplicate_rows INTEGER NOT NULL,
  rejected_rows INTEGER NOT NULL, unmapped_rows INTEGER NOT NULL);
CREATE INDEX ix_file_batch ON import_batch_files(import_batch_id);
CREATE TABLE import_errors (
  id TEXT PRIMARY KEY, file_id TEXT NOT NULL REFERENCES import_batch_files(id), row_number INTEGER NOT NULL,
  severity TEXT NOT NULL CHECK (severity IN ('error','warning','duplicate','conflict')), column_name TEXT,
  message TEXT NOT NULL, raw_row TEXT NOT NULL);

CREATE TABLE transactions (
  id TEXT PRIMARY KEY, file_id TEXT NOT NULL REFERENCES import_batch_files(id), row_number INTEGER NOT NULL,
  raw_row TEXT NOT NULL, fingerprint TEXT NOT NULL UNIQUE,
  device_id TEXT NOT NULL REFERENCES devices(id), site_id TEXT REFERENCES sites(id), bay_id TEXT REFERENCES bays(id),
  transaction_no TEXT, transaction_date TEXT NOT NULL, start_at TEXT, end_at TEXT,
  start_epoch INTEGER, end_epoch INTEGER,
  totaliser_start_milli INTEGER, totaliser_end_milli INTEGER, preset_milli INTEGER,
  tt_comp_milli INTEGER, ppm_milli INTEGER);
CREATE INDEX ix_tx_date ON transactions(transaction_date);
CREATE INDEX ix_tx_device_date ON transactions(device_id, transaction_date);
CREATE INDEX ix_tx_site_date ON transactions(site_id, transaction_date);
CREATE INDEX ix_tx_bay_date ON transactions(bay_id, transaction_date);
CREATE INDEX ix_tx_no ON transactions(transaction_no);
CREATE INDEX ix_tx_file ON transactions(file_id);

CREATE TABLE alarm_severity_map (alarm_type TEXT NOT NULL, alarm_code TEXT NOT NULL,
  severity TEXT NOT NULL CHECK (severity IN ('info','warning','critical')), PRIMARY KEY (alarm_type, alarm_code));
CREATE TABLE alarms (
  id TEXT PRIMARY KEY, file_id TEXT NOT NULL REFERENCES import_batch_files(id), row_number INTEGER NOT NULL,
  raw_row TEXT NOT NULL, fingerprint TEXT NOT NULL UNIQUE,
  device_id TEXT NOT NULL REFERENCES devices(id), site_id TEXT REFERENCES sites(id), bay_id TEXT REFERENCES bays(id),
  source_transaction_id TEXT, alarm_at TEXT NOT NULL, alarm_type TEXT NOT NULL, alarm_code TEXT, description TEXT);
CREATE INDEX ix_alarm_at ON alarms(alarm_at);
CREATE INDEX ix_alarm_type ON alarms(alarm_type);
CREATE INDEX ix_alarm_device_at ON alarms(device_id, alarm_at);
CREATE INDEX ix_alarm_file ON alarms(file_id);
CREATE TABLE alarm_transaction_links (
  alarm_id TEXT NOT NULL REFERENCES alarms(id), transaction_id TEXT NOT NULL REFERENCES transactions(id),
  method TEXT NOT NULL CHECK (method IN ('source_id','time_window','manual')),
  confidence TEXT NOT NULL CHECK (confidence IN ('high','medium','low')),
  PRIMARY KEY (alarm_id, transaction_id));

CREATE TABLE audit_logs (id TEXT PRIMARY KEY, at TEXT NOT NULL, user_id TEXT REFERENCES users(id),
  action TEXT NOT NULL, entity TEXT, entity_id TEXT, before_json TEXT, after_json TEXT);
CREATE INDEX ix_audit_at ON audit_logs(at);
CREATE TABLE app_settings (key TEXT PRIMARY KEY, value TEXT NOT NULL);

INSERT INTO roles VALUES ('super_admin','Super Administrator'),('admin','Administrator'),('operator','Operator'),('viewer','Viewer');
