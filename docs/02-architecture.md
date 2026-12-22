# Architecture

```mermaid
flowchart LR
  UI[React UI] -->|typed invoke| CMD[Tauri commands: auth + validation]
  CMD --> SVC[Services]
  SVC --> CORE[core crate: parsing and rules]
  SVC --> REPO[Repositories: SQLx]
  REPO --> DB[(SQLite WAL)]
  SVC --> OUT[PDF / XLSX / CSV]
```

## Data flow
```mermaid
flowchart TD
  USB[USB file] --> COPY[Hash and copy to app data]
  COPY --> PARSE[Parse as text] --> VAL[Validate and normalize]
  VAL --> STAGE[Preview: ok, warning, duplicate, rejected, unmapped]
  STAGE -->|user confirms| TX[One DB transaction]
  TX --> DB[(SQLite)] --> VIEWS[Tables, dashboard, reports]
```

## Folders
```
src/                      React
  app/                    router, layout, providers
  features/<module>/      components, hooks, api.ts, schema.ts (Zod)
  components/ui/          shadcn
  lib/                    invoke wrapper, formatters
src-tauri/
  core/                   pure Rust crate: parse, normalize, calc, correlate
  src/commands/           thin: permission check, call service
  src/services/           use cases, DB transactions
  src/repositories/       SQL only
  src/reports/
  migrations/
docs/  samples/
```
Database and imported file copies live in the Tauri app data directory, never the install folder.
IPC errors are `{ code, message, details? }`. Zod validates forms; Rust validates again.

## Why this stack
Tauri gives a small installer on the built-in WebView2 and a memory-safe backend; SQLite needs no server and works offline; React with HeroUI v3 (replacing shadcn/ui) suits data-heavy UI with enterprise industrial styling.

## Decisions to confirm in their phase
- PDF: spike the Typst CLI as a Tauri sidecar (good table pagination, offline). Test 10,000 rows before committing.
- Tables paginate in SQL; never load all rows.
