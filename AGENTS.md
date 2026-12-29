# AGENTS.md

## Phase 3–6 local review

Use MASTER_PROGRESS.md and CONTINUE_HERE.md for current work. The creator approved Phase 3–6 implementation and, on 2026-12-29, directed promotion of the thirteen-chapter build to `main`; GitHub Pages successfully deployed it at <https://arnav27-22.github.io/incursion-2227/>. Retain the privacy, licensing, testing and deployment rules below. Earlier phase gates and counts describe past milestones.

Earlier milestone notes follow.

## Phase 2B.14–2B.15 / Phase 3 · local review branch (`phase-2b-city-flight`)

Promoted from the local review branch to `main` on 2026-12-29 at the creator's direction; not submitted to the competition. It carries six chapters from Phase 2B.14–2B.15 / Phase 3 — FIRST CONTACT, BLACKOUT, FALLEN DISTRICT, LAST LAUNCH, BREAKING ATMOSPHERE and ORBITAL INTERCEPT — plus the procedural city expansion (`CityExpansion.js`) and the optional Security Cyborg glTF avatar with vendored Three.js addons; later work added the remaining chapters (see STATUS.md). Final art remains out of scope for this note. `STATUS.md`, `reports/phase-2b/README.md` and `reports/phase-3/README.md` hold the verified results and caveats. Prior phase sections are historical.

Operating instructions for AI coding agents and automation working on **INCURSION 2227**.

## Phase 2A review branch

The creator approved 0.3.0 graphics and game feel changes to FIRST CONTACT. Use STATUS.md and reports/phase-2a/README.md for this branch. The original Phase 1 scope and counts below describe main before promotion. Preserve the private suit reference exclusion. Do not publish this replacement before visual review. The ground-to-orbit milestone remains gated. Phase 2A includes Codex assistance.

## Project identity

- **Game:** INCURSION 2227 — a cinematic, third-person, browser-based 3D sci-fi action game.
- **Creator:** Arnav Pagare.
- **Target competition:** Astra 6.3 Game Builders Challenge. Registration, eligibility, deadlines and submission are the creator's responsibility.
- **Current status:** Local review branch `phase-2b-city-flight` — six-chapter campaign (FIRST CONTACT → ORBITAL INTERCEPT) with enemy roster, weapons, ATLAS-9 boss, STRATOS-X1 atmospheric flight, orbital combat, optional Security Cyborg avatar and expanded procedural city. `main` / GitHub Pages still reflect the earlier release. There is **no planetary collision, melee, backend or multiplayer** and **no competition submission** yet.
- **Source repository:** <https://github.com/arnav27-22/incursion-2227>
- **Published preview:** <https://arnav27-22.github.io/incursion-2227/> (served from `main` → `/docs`).

## Read before changing anything

1. `STATUS.md` — what actually exists, what was verified, and what is next.
2. `ROADMAP.md` — current phase, exit criteria and scope boundaries.
3. The document that owns the area you are touching: `ARCHITECTURE.md`, `GAME_DESIGN.md`, `GRAPHICS_PIPELINE.md`, `ASSET_PIPELINE.md`, `PERFORMANCE_BUDGET.md`, `DEPENDENCY_PLAN.md`, `TESTING.md` or `DEPLOYMENT.md`.
4. `CHANGELOG.md` and recent commits for work in progress.

## Non-negotiable rules

1. **Tell the truth in code, docs and UI.**
   - Never claim gameplay, assets, tests, deployments or performance results that do not exist.
   - No fake buttons, fake menus, fake progress bars, fake telemetry or invented test output.
   - Distinguish **targets** from **measurements** and **plans** from **implemented features**.
   - Attribute creator, tools and AI assistance accurately. Never impersonate a model, person or organisation.
2. **Respect phase gates.**
   - Phase 1 is one ground combat mission (*FIRST CONTACT*). Phase 2 (two-domain ground-to-orbit slice, final GLB integration, visible-browser performance pass) is **not started**. Do not add campaign missions, orbital combat, story cinematics or submission automation without the creator's approval and a roadmap/status update.
   - Do not submit to the Astra 6.3 Game Builders Challenge from an agent session. Leave submission to the creator.
3. **Keep it lightweight.**
   - The baseline machine has 2 cores, about 6 GB RAM and integrated graphics. Optimise for low-end hardware and mobile browsers.
   - No heavy frameworks, background services, global npm packages or unnecessary runtime dependencies.
   - Any new dependency needs a licence check, size check and an update to `DEPENDENCY_PLAN.md` and `THIRD_PARTY_LICENSES.md`.
4. **Use the pinned stack.**
   - Runtime: browser ES modules, HTML, CSS, Three.js `0.188.0` (r188), Web Audio (synthesized SFX in `AudioEngine.js`), versioned `localStorage` (`incursion2227.settings.v1`, `incursion2227.save.v1`). GLB/glTF is not used yet; vendor addons and licence notices before adding it.
   - Tooling: Node.js `>=22.12.0` (CI uses Node 24) and Vite `8.4.6` as a dev/build tool only.
   - Dependencies are pinned to exact versions. Do not widen version ranges.
5. **Keep the published site self-contained.**
   - `docs/` is the deployable site and is served from a repository subpath on GitHub Pages.
   - Use **relative** URLs (`./`, `../`) for every local asset, stylesheet, module and vendored library. Never use root-absolute `/...` paths, bare module specifiers or CDNs in `docs/`.
   - Runtime Three.js lives at `docs/vendor/three/three.module.min.js`. If it must be regenerated, follow `DEVELOPMENT.md` and keep the licence banner and `LICENSE.three.txt`.
6. **Do not execute or vendor unreviewed third-party scripts.** Research repositories listed in `DEPENDENCY_PLAN.md` were inspected as reference only. None of their code is part of this project.
7. **Protect credentials and user data.**
   - Never commit tokens, `.env` files, credential caches, private keys or personal data.
   - Browser capability hints stay in memory. The only persisted data is settings and mission checkpoint/completion under the two versioned `localStorage` keys; nothing is sent to a server and no analytics or cookies exist.
   - Do not print access tokens. Prefer Git Credential Manager or the host's authenticated session for GitHub operations.
8. **Respect licensing.**
   - Original project code is currently `UNLICENSED` (`package.json`). Public visibility does not grant an open-source licence.
   - Third-party code keeps its own licence. Do not copy assets or code with unclear provenance.
   - The creator-supplied `references/Incursion-Suit.png` is visual guidance only; it is kept untracked and must not be copied into `docs/` or redistributed. Do not claim the procedural model is final or reference-accurate.

## Commands

Run all commands from the repository root in PowerShell, Bash or equivalent.

| Command | Purpose |
| --- | --- |
| `npm install` | Install the two pinned dependencies from `package-lock.json` (use `npm ci` for clean installs). |
| `npm run dev` | Start Vite on `http://127.0.0.1:5173` with `docs/` as root. |
| `npm run validate` | Run `tools/validate.mjs`: required files, pins, JS syntax, local references, gameplay markup hooks/copy, Pages readiness, secret-pattern scan (523 checks). |
| `npm test` | Run Node's built-in test runner on `tests/quality.test.mjs`, `tests/noise.test.mjs`, `tests/gameplay.test.mjs`, `tests/combat-art.test.mjs`, `tests/phase2a.test.mjs`, `tests/campaign.test.mjs`, `tests/flight.test.mjs` and `tests/orbital.test.mjs` (74 tests). |
| `npm run check` | `validate` followed by `test`. |
| `npm run build` | Vite production sanity build into `dist/` (ignored, not deployed). |
| `npm run preview` | Serve the `dist/` build locally on `http://127.0.0.1:4173` after `npm run build`. |

Preview diagnostics (query string):

- `?quality=low|medium|high` — force a quality tier (an explicit Settings choice supersedes the URL override).
- `?renderer=2d` — force the Canvas 2D compatibility preview (3D gameplay is gated).
- `?adaptive=0` — disable adaptive render-scale changes.
- `?debug=stats` or `?debug=1` — show debug telemetry, expose `window.__INCURSION_DEBUG__`, enable the `is-debug` layout.
- `?debug=character` — development-only AEGIS-7 viewer (needs WebGL2); exposes `window.__INCURSION_DEBUG__`.

## Code conventions

- Use modern ES modules with JSDoc-style comments for non-obvious logic. Keep imports relative and include the `.js` extension.
- Source lives in `docs/js/` with lower-case kebab/PascalCase filenames matching the existing layout: `core/`, `rendering/`, `fallback/`, `game/`, `ui/`, `utilities/`; shaders in `docs/shaders/`; styles in `docs/css/`.
- Keep DOM access inside `PreviewUI`/`App`, not inside renderer, fallback or `game/` classes. Keep pure rules (collision, player resources/physics, mission, drone brain, settings/save) free of DOM and Three.js imports so Node tests can import them.
- Keep `GameSession`, `City`, `AegisModel`, `DroneSystem`, `Effects` and `CharacterViewer` disposing every geometry, material, texture, listener and Web Audio resource they own.
- Never add a button, menu item or HUD readout that is not backed by real state. Keep result copy, wave counts and score arithmetic tied to `Mission.js`/`GameSession.js`.
- Dispose Three.js geometries, materials, textures and renderers when tearing down. Clamp frame deltas and avoid per-frame allocations in hot paths.
- Preserve the palette tokens in `docs/css/main.css` (deep navy, ivory, signal orange, energy cyan). Follow `GRAPHICS_PIPELINE.md`.
- Respect `prefers-reduced-motion` and the reduced-motion path in both renderers.
- No inline event handlers, no `eval`, no untrusted HTML injection. Put text in `textContent`.
- Do not edit `docs/vendor/three/three.module.min.js` by hand, and do not commit `dist/` or `node_modules/`.

## Verification checklist

Before committing:

1. `npm run check` passes.
2. `npm run build` passes.
3. If renderer, CSS, UI or gameplay changed, load the preview with `npm run dev` and check:
   - normal WebGL2 start on desktop width: menu, panels, `PLAY GAME`, HUD, pause/resume, return to menu,
   - combat/loop changes: fire, take damage, shield, shockwave, wave progression, victory, defeat, Retry Checkpoint, Replay Mission, reload + `CONTINUE`,
   - `?debug=character` when the AEGIS-7 model/poses change,
   - narrow/mobile width with touch-style dimensions (joystick, multi-touch fire/look, shield, jump, shockwave, pause, landscape),
   - `?renderer=2d` and WebGL unavailable/disabled (automatic Canvas 2D fallback with the honest WebGL2 gate),
   - settings/quality rebuild, reload persistence, corrupt `localStorage` recovery,
   - no console errors, no horizontal overflow, no untruthful copy.
   > Pointer lock, fullscreen and real visible-window GPU performance have **not** been verified in headless Chrome; check them in a real browser when touching those paths and report honestly.
4. Update `STATUS.md`, `CHANGELOG.md`, `TESTING.md` and any affected docs with **actual** results.
5. Regenerate the Three.js vendor bundle only if the Three version changed, and record its SHA-256 in `DEVELOPMENT.md`.
6. Review `git diff` and `git status` for accidental files or secrets.

## Git and GitHub

- Default branch: `main`. Commit messages use short imperative summaries, e.g. `feat: add third-person camera controller` or `docs: record phase 1 test results`.
- Repository-local Git author is `ARNAV PAGARE <238826954+arnav27-22@users.noreply.github.com>`. Keep the creator's identity as author; do not impersonate another person or model in commit metadata.
- GitHub CLI (`gh`) is not installed on the baseline machine. GitHub operations can use Git Credential Manager, the REST API with an existing authenticated session, or the GitHub web UI.
- Non-interactive shells: set `GCM_INTERACTIVE=Never` before credential operations and never echo a token.
- GitHub Actions workflow `.github/workflows/validation.yml` is read-only (`contents: read`) and runs validation, tests and a Vite build. Do not add deployment secrets or write permissions without a clear need.
- GitHub Pages is configured natively from `main` / `docs`; the `Validation` workflow does not deploy.

## Environment notes (baseline machine, 2026-12-27)

- Windows 11, PowerShell 5.1 shell, AMD Athlon Silver 3050U (2 cores), ~5.9 GB RAM, AMD Radeon integrated graphics.
- Node `24.18.0`, npm `11.17.0`, Git `2.56.0.windows.4`, Python `3.12.10`, Chrome and Edge installed.
- In Windows PowerShell, stderr from native tools can become a terminating error under `$ErrorActionPreference = 'Stop'`; set `Continue` when probing commands or check exit codes explicitly.

## Where to start next

Phase 1 is complete and documented. **Phase 2 — two-domain vertical slice — is next and has not started.** Read `ROADMAP.md`, `STATUS.md` and `KNOWN_ISSUES.md` for the proposed scope and the Phase 1 carry-over items (visible-browser Low-tier benchmark, pointer-lock/fullscreen verification, district draw-call reduction, GLB path proof, melee decision). Do not start Phase 2 work until the creator has approved that scope.

Phase 0 and Phase 1 implementation and documentation were prepared with AI coding-agent assistance through OpenCode (session model: DeepSeek V4.1 Flash) under the creator's direction. Credit AI assistance accurately in any new work; ChatGPT GPT-6.3 Astra did not contribute to this repository.
