---
name: phase-01-setup
description: Phase 01 of the FlexiMix build - Set up and verify the Windows development environment. Run only when the user asks for it.
disable-model-invocation: true
---
# Phase 01: Set up and verify the Windows development environment

Read `AGENTS.md`, `docs/PROGRESS.md`, `docs/OPEN_QUESTIONS.md` and `docs/08-testing-deploy.md`.

## Steps
1. Check that earlier phases are complete. If not, stop and tell me.
2. Present a short plan (files, commands, tests) and wait for my approval.
3. Implement in small steps, running checks after each.

## Scope
On Windows 11, check each tool first and install only what is missing. Give me PowerShell commands and let me run installers myself: `winget install Git.Git`, `winget install OpenJS.NodeJS.LTS`, `winget install Rustlang.Rustup`, then `rustup default stable-msvc`. Install Microsoft C++ Build Tools with 'Desktop development with C++' including the Windows SDK. Confirm WebView2 is present. Recommend the extensions in .vscode/extensions.json.

## Done when
`git --version`, `node -v`, `npm -v`, `rustc -V`, `cargo -V` all print versions.

## Troubleshooting
'link.exe not found' means C++ tools are missing. Reopen the terminal after installing.

## Finish
Show how I can test it manually, update docs/PROGRESS.md and suggest a commit message. Explain to me in Indonesian.
