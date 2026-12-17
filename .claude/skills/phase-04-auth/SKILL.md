---
name: phase-04-auth
description: Phase 04 of the FlexiMix build - Authentication, roles and user management. Run only when the user asks for it.
disable-model-invocation: true
---
# Phase 04: Authentication, roles and user management

Read `AGENTS.md`, `docs/PROGRESS.md`, `docs/OPEN_QUESTIONS.md` and `docs/01-product.md`.

## Steps
1. Check that earlier phases are complete. If not, stop and tell me.
2. Present a short plan (files, commands, tests) and wait for my approval.
3. Implement in small steps, running checks after each.

## Scope
First-run Super Admin setup, Argon2id, sessions in Rust, permission guard on every command, lockout, recovery code, user screens, audit service. Also follow docs/07-ui-security.md.

## Done when
Tests prove each role is denied what the matrix forbids; no plaintext password in DB or logs.

## Troubleshooting
Never trust a role sent by the frontend.

## Finish
Show how I can test it manually, update docs/PROGRESS.md and suggest a commit message. Explain to me in Indonesian.
