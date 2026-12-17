# Testing and deployment

## Tests
- Unit (core): parsing, dates, scientific notation, MAC, formulas (vectors in 03), fingerprint, correlation.
- Integration (temp SQLite): migrations, constraints, import twice adds nothing, rollback, relocation keeps history, permissions per role.
- Reconciliation: report totals = SQL totals = XLSX totals.
- Performance targets (adjust to real volume): import 100,000 rows under 60 s; filtered page under 1 s.
- Manual: network off; clean Windows VM; kill the app mid-import.

## Release checklist
- [ ] All checks in AGENTS.md pass
- [ ] Units and formulas confirmed and signed off by the customer
- [ ] Same version in package.json, Cargo.toml, tauri.conf.json
- [ ] `npm run tauri build` produces NSIS and MSI
- [ ] WebView2 install mode set to offline installer (check current Tauri docs)
- [ ] Install, upgrade and uninstall tested; user data survives
- [ ] Backup and restore tested on a second PC
- [ ] User guide: install, import, backup, recovery

Updates are offline: deliver a new installer; the app backs up before migrating. Without code signing, SmartScreen will warn. MSI builds need the Windows VBSCRIPT optional feature.

## Official references
- https://v2.tauri.app/start/prerequisites/
- https://v2.tauri.app/start/create-project/
- https://v2.tauri.app/distribute/windows-installer/
- https://docs.rs/sqlx
- https://ui.shadcn.com/docs
- https://tailwindcss.com/docs

## Glossary
FID: device identifier (MAC). Totaliser: cumulative counter. Preset: target quantity. WAL: SQLite write-ahead log. IPC: UI-to-Rust calls. Fingerprint: values that identify a duplicate.
