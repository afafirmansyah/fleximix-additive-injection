# FlexiMix Project Rules

Always read AGENTS.md and docs/PROGRESS.md before starting any work.

## Key Rules (from AGENTS.md)
- Never invent FlexiMix specs. Unconfirmed values stay configurable and labelled "unconfirmed".
- Never modify original source values. Raw rows kept; rejected rows stored with reasons.
- No floating point for quantities. Store INTEGER scaled by 1000 (`*_milli`); use rust_decimal for ratios.
- React never touches DB or parses files. Only typed Tauri commands.
- Every command checks session permission in Rust. Hiding a button is not security.
- SQL uses bound parameters only. Multi-row writes in one DB transaction.
- Never edit an applied migration; add a new one.
- No network calls, CDNs, remote fonts or telemetry at runtime.
- No `unwrap()` outside tests. Errors are typed and shown to user.
- Small files and components; one responsibility each.

## Stack
Tauri 2, Rust, React + TypeScript, Tailwind CSS, shadcn/ui, Lucide, Recharts, Zod, Day.js, SQLite + SQLx.
Rust crates: calamine, csv, rust_xlsxwriter, rust_decimal, chrono, argon2, uuid, thiserror.

## Done criteria
`cargo fmt --check`, `cargo clippy --all-targets -- -D warnings`, `cargo test`, `npm run build` all pass.

## Architecture
- src/ = React UI (features/<module>/, components/ui/, lib/)
- src-tauri/core/ = pure Rust crate: parse, normalize, calc, correlate
- src-tauri/src/commands/ = thin permission check + call service
- src-tauri/src/services/ = use cases, DB transactions
- src-tauri/src/repositories/ = SQL only
- src-tauri/migrations/ = never edit applied migrations
