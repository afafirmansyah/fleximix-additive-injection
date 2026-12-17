---
name: phase-05-master-data
description: Phase 05 of the FlexiMix build - Sites, bays, devices and assignment history. Run only when the user asks for it.
disable-model-invocation: true
---
# Phase 05: Sites, bays, devices and assignment history

Read `AGENTS.md`, `docs/PROGRESS.md`, `docs/OPEN_QUESTIONS.md` and `docs/04-database.md`.

## Steps
1. Check that earlier phases are complete. If not, stop and tell me.
2. Present a short plan (files, commands, tests) and wait for my approval.
3. Implement in small steps, running checks after each.

## Scope
CRUD with deactivate, device registration, relocation (close old assignment, open new), unmapped devices screen with audited backfill.

## Done when
Tests: one open assignment per device, no overlap, old records keep the old bay.

## Troubleshooting
Normalise MAC before comparing.

## Finish
Show how I can test it manually, update docs/PROGRESS.md and suggest a commit message. Explain to me in Indonesian.
