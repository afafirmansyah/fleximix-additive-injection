# FlexiMix Enterprise Suite

> Offline Windows desktop application for FlexiMix additive dosing — transaction management, alarm monitoring, and reporting.

Developed by **Hectronic India Pvt Ltd**.

---

## Overview

FlexiMix Enterprise Suite imports transaction and alarm files (CSV/XLSX) copied from FlexiMix dosing devices via USB, stores them in a local SQLite database, and produces dashboards, KPI cards, and exportable reports — all without any network connection.

```
Company → Site → Bay → Device (FID = MAC address)
```

---

## Key Features

| Module | Description |
|---|---|
| **Dashboard** | KPI cards, daily/monthly trend charts, consumption by site/bay/device, alarm summary |
| **Transactions** | Server-side search, sort, pagination; filters by date/site/bay/device; detail view with raw row |
| **Alarms** | History, frequency, critical/repeated detection, correlation to transactions, severity map |
| **File Imports** | Guided 9-step wizard; CSV/XLSX; duplicate detection via per-row fingerprint; batch history |
| **Reports** | 6 templates (Detailed, Daily Summary, Monthly Performance, Device, Alarm, Exceptions); PDF/XLSX/CSV |
| **Master Data** | Sites, bays, devices; assignment history; unmapped-device screen; soft deactivation only |
| **User Management** | 4 roles (Super Admin, Admin, Operator, Viewer); Argon2id passwords; activity log |
| **Audit & Backup** | Full audit trail; `VACUUM INTO` backup with integrity check; Super Admin restore |

---

## Tech Stack

| Layer | Technology |
|---|---|
| Frontend | React 18 + TypeScript, Tailwind CSS, shadcn/ui, Lucide, Recharts, Zod, Day.js |
| Backend | Rust (Tauri 2), SQLx, SQLite (WAL mode) |
| Parsing | calamine (Excel), csv, rust_decimal, chrono |
| Export | rust_xlsxwriter, PDF via Typst sidecar |
| Auth | argon2, uuid, thiserror |

---

## Architecture

```
React UI  ──typed invoke──▶  Tauri Commands  ──▶  Services  ──▶  Repositories (SQLx)  ──▶  SQLite
                                                       │
                                                  core crate
                                            (parse, normalize, calc)
                                                       │
                                               PDF / XLSX / CSV
```

**Data flow for imports:**
```
USB file  ──▶  Hash + copy  ──▶  Parse  ──▶  Validate  ──▶  Preview  ──▶  Single DB transaction
```

---

## Roles & Permissions

| Action | Super Admin | Admin | Operator | Viewer |
|---|:---:|:---:|:---:|:---:|
| Dashboard, view data, run reports | ✓ | ✓ | ✓ | ✓ |
| Import files | ✓ | ✓ | ✓ | — |
| Map devices, manage master data | ✓ | ✓ | — | — |
| Manage users | ✓ | ✓ | — | — |
| Settings, thresholds, severity map | ✓ | ✓ | — | — |
| Restore database | ✓ | — | — | — |

All permissions are enforced in Rust. UI visibility is not a security boundary.

---

## Project Structure

```
src/                        React UI
  app/                      Router, layout, providers
  features/<module>/        Components, hooks, api.ts, schema.ts (Zod)
  components/ui/            shadcn/ui components
  lib/                      Invoke wrapper, formatters, utils

src-tauri/
  core/                     Pure Rust crate: parse, normalize, calc, correlate
  src/commands/             Thin layer: permission check → call service
  src/services/             Use cases, DB transactions
  src/repositories/         SQL only
  src/reports/              PDF / XLSX / CSV generation
  migrations/               SQLx migrations (never edit applied)

docs/                       Specification documents
samples/                    Synthetic test data (2025, 2400 tx + 600 alarms)
```

---

## Getting Started

### Prerequisites

- Windows 10/11 (64-bit)
- [Rust](https://rustup.rs/) (stable)
- [Node.js](https://nodejs.org/) 18+
- [WebView2 Runtime](https://developer.microsoft.com/en-us/microsoft-edge/webview2/)
- Visual Studio C++ Build Tools

### Development

```bash
npm install
npm run tauri dev
```

### Build Installer

```bash
npm run tauri build
```

Produces NSIS (`.exe`) and MSI (`.msi`) installers in `src-tauri/target/release/bundle/`.

### Quality Checks

All four must pass before a release:

```bash
cargo fmt --check
cargo clippy --all-targets -- -D warnings
cargo test
npm run build
```

---

## Import File Format

| Field | Transaction | Alarm |
|---|---|---|
| Date format | `DD/MM/YYYY` | `DD/MM/YYYY HH:mm` |
| File types | `.csv`, `.xlsx`, `.xls` | `.csv`, `.xlsx`, `.xls` |
| Mandatory columns | FID, Date, Start time, Totaliser Start, Totaliser End, Preset Volume | Timestamp, Alarm_Type, Device_MAC |
| Deduplication | MAC + start datetime + end time + totaliser start/end | MAC + timestamp + type + code + source Transaction_ID |

Rows with invalid dates are rejected with a reason. Source values are never modified.

---

## Data Rules

- Quantities stored as `INTEGER` scaled by 1000 (`*_milli`). No floating point.
- Ratios use `rust_decimal`.
- All system timestamps use IST (`UTC+05:30`).
- Raw rows are always preserved. Rejected rows are stored with rejection reasons.
- SQL uses bound parameters only. Multi-row writes run in a single transaction.

---

## Security

- Argon2id password hashing. No default password — first run creates Super Admin with a one-time recovery code.
- Account locked for 5 minutes after 5 failed attempts.
- Idle session logout.
- Session held in Rust memory only.
- Restrictive Tauri capabilities and CSP. No network calls, CDNs, or telemetry at runtime.
- SQLite file is not encrypted; use Windows accounts and BitLocker for at-rest protection.

---

## Backup & Restore

- Backup uses `VACUUM INTO` (never copies a live WAL file).
- Integrity verified with `PRAGMA integrity_check` and `foreign_key_check`; SHA-256 recorded.
- Automatic backup before migrations and restores.
- Restore is Super Admin only: verifies backup, closes pool, replaces DB, removes stale WAL/SHM, restarts.

---

## Reports

| ID | Name | Format |
|---|---|---|
| A | Detailed Transaction | PDF / XLSX / CSV |
| B | Daily Summary | PDF / XLSX / CSV |
| C | Monthly Performance | PDF / XLSX / CSV |
| D | Device Performance | PDF / XLSX / CSV |
| E | Alarm Report | PDF / XLSX / CSV |
| F | Exceptions | PDF / XLSX / CSV |

Exception thresholds (configurable): deviation > 5%, zero issued with preset > 0, negative delta, missing totaliser, duration > 600 s, repeated alarm, linked critical alarm.

---

## Development Phases

| Phase | Description | Status |
|---|---|---|
| 01 | Environment setup | ✅ Done |
| 02 | App scaffold (Tauri + React) | ✅ Done |
| 03 | SQLite + SQLx + migrations | ✅ Done |
| 04 | Authentication & user management | ✅ Done |
| 05 | Master data (sites, bays, devices) | ✅ Done |
| 06 | File import engine & wizard | ✅ Done |
| 07 | Transaction list & calculations | ✅ Done |
| 08 | Alarm management & correlation | ✅ Done |
| 09 | Dashboard KPIs & charts | ✅ Done |
| 10 | Reporting engine (PDF/XLSX/CSV) | ✅ Done |
| 11 | Audit viewer, backup & restore | ✅ Done |
| 12 | Testing & QA | ✅ Done |
| 13 | Build installers & release | ✅ Done |

---

## Glossary

| Term | Meaning |
|---|---|
| FID | Device identifier (MAC address) |
| Totaliser | Cumulative additive counter on the device |
| Preset | Target quantity for a transaction |
| TT Comp | Totaliser compensation value (unit unconfirmed — see `docs/OPEN_QUESTIONS.md`) |
| WAL | SQLite Write-Ahead Log |
| IPC | UI-to-Rust calls via Tauri invoke |
| Fingerprint | Set of values used to identify a duplicate row |

---

## License

Proprietary — © 2025 Hectronic India Pvt Ltd. All rights reserved.
