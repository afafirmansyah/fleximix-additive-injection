# FlexiMix Additive Dosing – Transaction Management & Reporting System

Offline Windows desktop app. Imports transaction and alarm files (CSV/XLSX) copied from FlexiMix devices via USB, stores them in SQLite, and produces dashboards and PDF/XLSX/CSV reports.

## Stack
Tauri 2, Rust, React + TypeScript, Tailwind CSS v4, HeroUI v3, Lucide, Recharts, Zod, Day.js, SQLite + SQLx.
Rust crates: calamine (read Excel), csv, rust_xlsxwriter, rust_decimal, chrono, argon2, uuid, thiserror.
Note: shadcn/ui has been replaced by HeroUI v3. Use only free HeroUI components. No CDN or remote fonts.

## Read before working (only what the task needs)
- [Product and modules](docs/01-product.md)
- [Architecture and folders](docs/02-architecture.md)
- [Source data and calculation rules](docs/03-data-rules.md)
- [Database](docs/04-database.md)
- [Import engine](docs/05-import.md)
- [Reports and dashboard](docs/06-reports.md)
- [UI, security, backup](docs/07-ui-security.md)
- [Testing and deployment](docs/08-testing-deploy.md)
- [Open questions](docs/OPEN_QUESTIONS.md) and [Progress](docs/PROGRESS.md)

## Non-negotiable rules
1. Never invent FlexiMix specifications. If a meaning or unit is unconfirmed, keep it configurable, label it "unconfirmed", and add it to OPEN_QUESTIONS.md.
2. Never modify or discard original source values. Keep raw rows; rejected rows are stored with reasons.
3. No floating point for quantities. Store INTEGER scaled by 1000 (`*_milli`); use rust_decimal for ratios.
4. React never touches the database or parses files. It calls typed Tauri commands only.
5. Every command that reads or writes data checks the session permission in Rust. Hiding a button is not security.
6. SQL uses bound parameters only. Multi-row writes run inside one DB transaction.
7. Never edit an applied migration; add a new one.
8. No network calls, CDNs, remote fonts or telemetry at runtime.
9. No `unwrap()` outside tests. Errors are typed and shown to the user in clear language.
10. Small files and components; one responsibility each.

## Way of working
- Work on ONE phase at a time. List the plan and files to change, then wait for approval.
- Before using a library API or installing a package, check its current official documentation; pin versions and commit lockfiles.
- Done means: `cargo fmt --check`, `cargo clippy --all-targets -- -D warnings`, `cargo test`, `npm run build` all pass, and the app was run manually.
- Report honestly what was not tested. Then update docs/PROGRESS.md and suggest a commit message.
