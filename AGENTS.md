# GO KIDS HK — Engineering & QA Standing Rules

## 1. Mandatory Dual-Review Gate (Gilbert Standing Rule, 2026-12-25)
After **any major layout overhaul, redesign, or new feature addition** on GO KIDS HK:
1. Delegate a **UI / UX & Look-and-Feel Audit** to **GPT Codex** (`providerInstanceId: "codex"`, `model: "gpt-6.3-astra"`, `reasoningEffort: "xhigh"`).
2. Delegate a **Code Review** to **Claude Opus** (`providerInstanceId: "claudeAgent"`, `model: "claude-opus-5-6"`, `effort: "max"`).
3. **Supervisor (`GO KIDS｜主管`)** reviews both reports, lands all P0/P1/key fixes, validates (`node --check`, JSON/CSS parity), runs `node stamp-build.mjs`, commits ONLY exact touched files, pushes to `origin main`, and signs off to Gilbert with verbatim links to both review threads.
4. **Auto-Disband After Handover (Gilbert Standing Rule, 2026-12-26)**: Once any QA / UI-UX / Code Review / collector subagent or delegated child thread completes handover and supervisor sign-off, immediately disband & archive it (`manage_subagents("kill")` for native subagents + `t3_thread_organize(action: "archive")` for every finished/failed child thread) so the sidebar stays clean.

## 2. Core Data & Architecture Invariants
- **Strict Separation**: Never mix permanent fixed places (`places-data.json`, `gkplace:` prefixed in user bookmarks/plans) with temporary/ongoing events (`events-data.json`), home carousels, or `fairOrder()`.
- **Independent Park Full List**: On `#viewPlaces`, the full list below stays independent of map zoom/region focus (only filters on explicit toolbar filters, district dropdown, or GPS nearby).
- **CSP & Accessibility**: Never inject inline `onerror="..."` handlers (use delegated capture error listener in `app.js`). Always keep `[hidden] { display: none !important; }` in `styles.css`. Maintain ≥4.5:1 WCAG AA contrast and ≥36–44px touch targets on mobile.
- **Git & Deploy**: Always `git pull --ff-only origin main` before pushing, run `node stamp-build.mjs`, and stage ONLY exact modified files (never `git add -A`).
