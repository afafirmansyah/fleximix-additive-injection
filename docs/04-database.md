# Database

Source of truth: [0001_init.sql](../src-tauri/migrations/0001_init.sql).

```mermaid
erDiagram
  users ||--o{ user_roles : has
  roles ||--o{ user_roles : grants
  companies ||--o{ sites : owns
  sites ||--o{ bays : has
  devices ||--o{ device_assignment_history : moves
  bays ||--o{ device_assignment_history : hosts
  products |o--o{ devices : used_by
  import_batches ||--o{ import_batch_files : contains
  import_batch_files ||--o{ import_errors : reports
  import_batch_files ||--o{ transactions : creates
  import_batch_files ||--o{ alarms : creates
  devices ||--o{ transactions : records
  devices ||--o{ alarms : raises
  alarms ||--o{ alarm_transaction_links : links
  transactions ||--o{ alarm_transaction_links : links
  users |o--o{ audit_logs : performs
```

## Rules
- SQLx pool with `foreign_keys=ON`, `journal_mode=WAL`, `busy_timeout`; migrations run at startup via `sqlx::migrate!`.
- `site_id` and `bay_id` are a snapshot of the assignment valid at the EVENT time, not the import time. Relocation never rewrites history.
- Unmapped: the device row is created, site and bay stay NULL. After mapping, an explicit audited "apply to unmapped records" action fills only NULLs for the chosen period.
- Overlapping assignment periods are rejected in the service layer.
- No `transaction_details` table: raw_row preserves the source.
- Calculated values are not stored; compute them from versioned rules.
- PostgreSQL later: UUIDs, ISO dates and a repository layer help, but SQL still needs porting.
