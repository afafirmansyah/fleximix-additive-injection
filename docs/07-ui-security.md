# UI, security, backup

## UI
Industrial look, sidebar, KPI cards, dense tables, persistent filter bar, light and dark theme. Every screen has loading, empty and error states. Minimum window 1280x720. Red critical, amber warning, green normal, always with icon or label. Fonts and icons bundled.

```
+----------+---------------------------------------+
| Sidebar  | Title          [date][site][bay][dev] |
|          | [KPI] [KPI] [KPI] [KPI]               |
|          | [ trend chart     ] [ by site       ] |
|          | [ table / list                      ] |
+----------+---------------------------------------+
```

## Security
- Argon2id. No default password: first run creates the Super Admin and shows a one-time recovery code (store only its hash).
- Lock 5 minutes after 5 failures; idle logout; session held in Rust memory.
- Minimum Tauri capabilities and a restrictive CSP.
- Audit: login, logout, failures, imports, master data, mappings, users, settings, exports, backup, restore.
- The SQLite file is not encrypted; use Windows accounts and BitLocker unless encryption is required.

## Backup
- Never copy a live WAL database file. Use `VACUUM INTO`.
- Verify the copy with `PRAGMA integrity_check` and `foreign_key_check`; record SHA-256.
- Backup = database + imported originals. Back up automatically before migrations and restores; remind weekly; advise a second drive.
- Restore: Super Admin only; verify, back up current, close pool, replace, remove old -wal/-shm, restart.
- Run `quick_check` at startup; WAL and per-file transactions cover crashes.
