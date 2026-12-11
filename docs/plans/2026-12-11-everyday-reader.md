# HWP Everyday Reader Implementation Plan

> **For Hermes:** Use the subagent-driven-development skill to implement this plan task-by-task.

**Goal:** Add zoom and page navigation to the existing read-only HWP/HWPX viewer.

**Architecture:** Retain server SVG rendering and the client DocumentFrame. First verify the actual frame sandbox and script policy in an isolated development installation; use an in-frame toolbar only if supported. Do not weaken the frame's security; pause for user approval if a different design is necessary.

**Tech Stack:** Paseo 0.18.x plugin SDK, React/TypeScript, rhwp WebAssembly, SVG; browser-level tests with agent-browser and deterministic fixtures.

**Approved spec:** `docs/2026-12-11-everyday-reader-specs.md`. Work on branch `feature/hwp-everyday-reader`. The currently running plugin points directly at this checkout, so use a separate checkout and isolated dev instance for all implementation and live testing; do not reload or replace the user's running plugin before rollout approval.

## 1. Establish a safe baseline and sandbox capability

- Record `git status --short --branch`, `paseo plugin ls --json`, `npm run typecheck`, Node/npm versions. Confirm the plugin is directory-installed and preserve all work.
- Inspect the actual Paseo DocumentFrame implementation/sandbox and CSP, not only SDK types. In an isolated development instance, test a static frame with an accessible control, script and scrollable content. Confirm whether script runs, resizing is observable, and scrolling can update a page indicator.
- If blocked, stop and propose a secure alternative; do not enable script privileges or modify host security policy without approval. Record evidence and commands.

## 2. Create deterministic tests before behavior

- Add a test runner only if needed, pin it and update `package.json` and `package-lock.json`. Define an actual repeatable `npm test` command.
- Create `tests/viewer.test.*` with cases for zoom bounds and steps, fit calculation, manual zoom mode, invalid page values, page boundaries and switching documents. Run the focused command and record failing output before implementing each behavior.
- Create browser tests `tests/viewer.e2e.*` for real page geometry, not only mocked helpers. Cover panel resizing, scroll-driven current-page updates, navigation, and reload/new document cleanup. Test responsive/narrow panes and keyboard/focus/accessible control names.

## 3. Build the viewer in small red-green increments

- Extract HTML generation from `client/hwp-panel.tsx` into a testable module, e.g. `client/viewer-html.ts`, preserving safe isolation of renderer output; never add arbitrary document-supplied script execution.
- Add the toolbar and 100%/fit/zoom controls with finite min/max bounds. Fit-width responds to container size; manual zoom survives resizes until fit is selected. Ensure actual page layout grows with zoom so scrolling and page hit-testing remain correct.
- Add current/total page display; previous/next and direct numeric page entry. Clamp or reject invalid input consistently; disable unavailable navigation. Use scroll observation so current-page display follows reading position.
- Avoid repeated render RPCs for view changes. Manage subscriptions, observers and object URLs across document changes and unmount; avoid stale frames and late async results. Preserve loading, errors and native fallback.
- For each increment: add a failing focused test, run it and inspect failure, implement minimally, rerun to green, then commit only task-specific files.

## 4. Real integration verification

- Run `npm test` and `npm run typecheck`, plus browser tests in an isolated development instance; record output.
- Exercise actual `.hwp` and `.hwpx` documents, including multi-page files, at narrow and wide widths; verify zoom, fit resize, scroll tracking, page jumps, switching documents and error handling. Confirm no unexpected render RPC requests during zoom/navigation.
- Use the real Paseo desktop/web document frame and inspect runtime errors, not just an unsandboxed browser mock. If an actual native desktop/web path cannot be tested, report exactly what was not verified.
- Independently review specification compliance and code quality; address findings and rerun affected checks.

## 5. Documentation and release preparation

- Update `README.md` and `OVERVIEW.md` for features, supported platforms, limits, and accurate commands; update `AGENTS.md` only if it exists and requires changes. Keep version and lockfile consistent when bumping `package.json` from 0.1.0 to the chosen next version.
- Commit the approved spec, plan and tested changes on the feature branch; inspect `git diff` and package contents (`npm pack --dry-run`) before release.
- The installed plugin uses this same directory, while published users install from `git:tmdqja75/paseo-hwp-viewer`. Treat local reload, GitHub publication/merge, and any registry update as distinct rollout targets. Verify what each target requires and request separate approval before production rollout. After any rollout, read back the exact installed revision/version and run the real viewer smoke test. Do not claim a public release or rollout without that evidence.
