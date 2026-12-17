---
name: phase-10-reports
description: Phase 10 of the FlexiMix build - Reporting engine with PDF, XLSX and CSV. Run only when the user asks for it.
disable-model-invocation: true
---
# Phase 10: Reporting engine with PDF, XLSX and CSV

Read `AGENTS.md`, `docs/PROGRESS.md`, `docs/OPEN_QUESTIONS.md` and `docs/06-reports.md`.

## Steps
1. Check that earlier phases are complete. If not, stop and tell me.
2. Present a short plan (files, commands, tests) and wait for my approval.
3. Implement in small steps, running checks after each.

## Scope
Do the Typst sidecar spike first and show me the result. Then one report data model shared by all exporters; build report A, get my approval, then B to F.

## Done when
Totals reconcile across formats; multi-page PDF repeats table headers.

## Troubleshooting
Sidecar binary names need the target triple; check Tauri docs.

## Finish
Show how I can test it manually, update docs/PROGRESS.md and suggest a commit message. Explain to me in Indonesian.
