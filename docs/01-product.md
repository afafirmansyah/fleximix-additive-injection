# Product and modules

Hierarchy: Company > Site > Bay > Device (identified by FID = MAC address).

## Roles (enforced in Rust)
| Permission | Super Admin | Admin | Operator | Viewer |
|---|---|---|---|---|
| Dashboard, view data, run reports | yes | yes | yes | yes |
| Import files | yes | yes | yes | no |
| Map devices, manage sites/bays/devices | yes | yes | no | no |
| Manage users (Admin cannot manage Super Admin) | yes | yes | no | no |
| Settings, thresholds, severity map | yes | yes | no | no |
| Restore database, assign Super Admin | yes | no | no | no |

## Modules
1. Auth and users: login/logout, create/edit, password change and admin reset, active/inactive, activity log.
2. Dashboard: see 06-reports.md.
3. Transactions: server-side search, sort, pagination; filters date/site/bay/device. Columns: ID, Sno, site, bay, MAC, date, start, end, totaliser start/end, preset, TT Comp, PPM, issued, difference, duration, import source, import time. Detail view shows the raw row. Export selected or filtered.
4. Alarms: ID, source Transaction ID, time, site, bay, MAC, type, code, description, severity, source. History, frequency, repeated and critical, correlation, export.
5. File imports: guided wizard, multiple files, batch history. See 05-import.md.
6. Reports: six templates, PDF/XLSX/CSV.
7. Master data: create, edit, deactivate (never hard delete) sites, bays, devices; assignment history; unmapped-device screen.
8. Audit log and Settings (company name/logo, date format, units, thresholds, severity map, backup).

Navigation: Dashboard, Transactions, Alarms, Reports, File Imports, Sites, Bays, Devices, User Management, Audit Logs, Settings.

## Not now
PostgreSQL, central server, auto ingestion, device communication, APIs, custom customer templates. Only keep the data layer separate so these stay possible.
