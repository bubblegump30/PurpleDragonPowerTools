# v2.6.0 Always Ready Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development or superpowers:executing-plans to implement this plan task-by-task.

**Goal:** Make PowerTools dependable as an always-running tray app and fix five daily annoyances.

**Architecture:** Pure decisions in `src/background-mode.js`; `src/main.js` owns the tray, window and
login item; `src/renderer.js` pauses sampling on `document.hidden`.

**Tech Stack:** Electron 44.2.0, plain JavaScript, Node `assert` test scripts. No new dependencies.

**Spec:** `docs/superpowers/specs/2026-12-25-always-ready-design.md`

## Global Constraints
- Every new IPC handler that changes state verifies the sender is the main window.
- Uninstalling removes the `PurpleDragonPowerTools` Run entry; upgrades keep it.
- Nothing is published; the v2.6.0 workflow stays manual-only.

## Review Focus
- Tray icon cannot be created: closing quits. (Task 1)
- Quit from the tray, an update install, or Windows shutdown: never intercepted. (Task 1)
- "Startup" update policy: never re-checks on the timer. (Task 2)
- Corrupt preference file: falls back to asking. (Task 1)
- A process ends while the list is held: its buttons are disabled. (Task 3)

### Task 1: Background mode
**Files:** create `src/background-mode.js`, `scripts/test-background-mode.js`; modify `src/main.js`, `src/preload.js`, `src/index.html`, `src/renderer.js`, `build/installer.nsh`.
**Produces:** `normalize(input)`, `closeDecision({closeAction,quitting,trayReady})`, `startupSupport({platform,packaged,portable})`, `loginArgs(startHidden)`, `startsHidden(argv)`, `menuTemplate(state,actions)`; IPC `background:get`, `background:save`, `background:changed`, `app:command`.
- [ ] Failing test, implement, wire, pass, commit.

### Task 2: Quiet when hidden, scheduled checks
**Files:** modify `src/update-release.js`, `src/main.js`, `src/renderer.js`; test `scripts/test-background-mode.js`.
**Produces:** `isUpdateCheckDue(settings, now, recurring)`; `shouldCheckRecurring()`.
- [ ] Failing test, implement, pass, commit.

### Task 3: Everyday fixes
**Files:** modify `src/workspace.js`, `src/renderer.js`, `src/index.html`, `src/styles.css`, `src/main.js`, `src/preload.js`; test `scripts/test-workspace.js`.
**Produces:** process sorts `io` and `pid`; `nextSort(current, column)`; IPC `activity:clear`.
- [ ] Failing test, implement, pass, commit.

### Task 4: Release preparation
**Files:** version strings, `CHANGELOG.md`, `README.md`, `docs/releases/RELEASE_NOTES_v2.6.0.md`, publisher workflow, readiness workflow, `scripts/test-release-publisher.js`.
- [ ] All test scripts pass, app exercised in real Electron, commit.
