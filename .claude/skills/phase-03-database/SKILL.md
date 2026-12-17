---
name: phase-03-database
description: Phase 03 of the FlexiMix build - Connect SQLite with SQLx and migrations. Run only when the user asks for it.
disable-model-invocation: true
---
# Phase 03: Connect SQLite with SQLx and migrations

Read `AGENTS.md`, `docs/PROGRESS.md`, `docs/OPEN_QUESTIONS.md` and `docs/04-database.md`.

## Steps
1. Check that earlier phases are complete. If not, stop and tell me.
2. Present a short plan (files, commands, tests) and wait for my approval.
3. Implement in small steps, running checks after each.

## Scope
Create the core crate as a workspace member, the pool in the app data directory with the pragmas in 04, run the migrations, add error type, repository pattern and one tested CRUD (companies).

## Done when
`cargo test` passes on a temporary database; the DB file appears on first run.

## Troubleshooting
Query macros need a .sqlx offline cache; runtime queries are fine to start.

## Finish
Show how I can test it manually, update docs/PROGRESS.md and suggest a commit message. Explain to me in Indonesian.
