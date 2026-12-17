---
name: phase-02-scaffold
description: Phase 02 of the FlexiMix build - Create the Tauri 2 + React + TypeScript app. Run only when the user asks for it.
disable-model-invocation: true
---
# Phase 02: Create the Tauri 2 + React + TypeScript app

Read `AGENTS.md`, `docs/PROGRESS.md`, `docs/OPEN_QUESTIONS.md` and `docs/02-architecture.md`.

## Steps
1. Check that earlier phases are complete. If not, stop and tell me.
2. Present a short plan (files, commands, tests) and wait for my approval.
3. Implement in small steps, running checks after each.

## Scope
This folder is not empty: scaffold with `npm create tauri-app@latest` into a temporary subfolder (React, TypeScript, npm), then move files up without overwriting docs/, AGENTS.md, .claude/, .gitignore entries or src-tauri/migrations/. Add Tailwind and shadcn/ui following their current Vite guides. Create the folders, app shell with sidebar, routing and theme toggle.

## Done when
`npm run tauri dev` opens a window with the sidebar, `npm run build` passes, git repo initialised.

## Troubleshooting
Path alias errors: set the alias in both tsconfig and vite config.

## Finish
Show how I can test it manually, update docs/PROGRESS.md and suggest a commit message. Explain to me in Indonesian.
