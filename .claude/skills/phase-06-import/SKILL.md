---
name: phase-06-import
description: Phase 06 of the FlexiMix build - File import engine and wizard. Run only when the user asks for it.
disable-model-invocation: true
---
# Phase 06: File import engine and wizard

Read `AGENTS.md`, `docs/PROGRESS.md`, `docs/OPEN_QUESTIONS.md` and `docs/05-import.md`.

## Steps
1. Check that earlier phases are complete. If not, stop and tell me.
2. Present a short plan (files, commands, tests) and wait for my approval.
3. Implement in small steps, running checks after each.

## Scope
Start in the core crate with tests against samples/, then services, then the wizard UI. Follow docs/03-data-rules.md and docs/05-import.md. Ask me for a real device export first.

## Done when
Importing the samples matches samples/EXPECTED.md; importing again adds nothing.

## Troubleshooting
Swapped dates: check the date-order setting; never patch data.

## Finish
Show how I can test it manually, update docs/PROGRESS.md and suggest a commit message. Explain to me in Indonesian.
