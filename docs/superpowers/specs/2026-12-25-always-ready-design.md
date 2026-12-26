# v2.6.0 — Always Ready: design

**Why.** PowerTools should be something you leave running and rely on. Today, closing the window
quits the app, so automation rules, schedules, alerts and update checks stop without saying so.

## Goals
- Tray icon: Open, Pause/Resume Automation, Quiet Mode, Check for Updates, Quit.
- First close asks "keep running in the tray" or "quit" and remembers. Changeable in Settings.
- Start with Windows: off by default, optional hidden start. Installed version only.
- Live readings pause while the window is hidden or minimized. Automation keeps running.
- Update checks follow the chosen schedule while the app stays open.
- Interface and sampling settings save as they change.
- Clear Activity clears the session's activity list (never the Change Journal).
- Process list: sortable column headers, holds still during use, says when it is cut short.

## Non-goals
Visual redesign, AI changes, release signing changes, automatic download or install of updates.

## Anti-goals
- An app that cannot be quit. No tray icon means closing always quits.
- A hidden window that pops open by itself at sign-in.
- A leftover startup entry after uninstall.

## Approaches
1. **Tray in the existing process (picked).** Hide the window rather than closing it. The automation
   engine already lives in the main process, so it keeps working unchanged.
2. Destroy the window and recreate it on open. Frees more memory, but loses session-only state
   (unsent prompts, notification history) and slows reopening.
3. A separate background service. Needs elevation, a second process and new installer work.

## Builder's calls
- Decisions live in `src/background-mode.js`, free of Electron so they can be tested.
- Hidden start defaults to on once "Start with Windows" is enabled.
- The 6h/12h/daily/weekly policies are re-evaluated every 30 minutes; "startup" stays launch-only.
- Time spent hidden appears as a gap (zeros) in the 60-second charts.
- Clicking a sorted column again returns to the default order.
