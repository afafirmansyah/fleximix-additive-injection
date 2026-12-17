---
name: phase-11-backup
description: Phase 11 of the FlexiMix build - Audit viewer, backup and restore. Run only when the user asks for it.
disable-model-invocation: true
---
# Phase 11: Audit viewer, backup and restore

Read `AGENTS.md`, `docs/PROGRESS.md`, `docs/OPEN_QUESTIONS.md` and `docs/07-ui-security.md`.

## Steps
1. Check that earlier phases are complete. If not, stop and tell me.
2. Present a short plan (files, commands, tests) and wait for my approval.
3. Implement in small steps, running checks after each.

## Scope
Audit screen, VACUUM INTO backup with verification, safe restore, startup quick_check.

## Done when
Back up, change data, restore, original data returns.

## Troubleshooting
Close the pool before replacing files on Windows.

## Finish
Show how I can test it manually, update docs/PROGRESS.md and suggest a commit message. Explain to me in Indonesian.
