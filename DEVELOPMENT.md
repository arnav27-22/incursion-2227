# Development

## 1. Prerequisites

- **Node.js `>=22.12.0`** (baseline: `24.18.0`; CI: Node 24). Required by Vite 8.4.6.
- **npm** (baseline `11.17.0`) with the committed `package-lock.json`.
- A modern browser with WebGL2 for the main preview (baseline: Chrome and Edge installed).
- Git. GitHub CLI is **not** installed on the baseline machine and is not required.

No global npm packages, Python environment, database, Docker or background service is needed.

## 2. First-time setup

```bash
git clone https://github.com/arnav27-22/incursion-2227.git
cd incursion-2227
npm ci
npm run dev
```

Open <http://127.0.0.1:5173/>. The dev port is strict (`strictPort: true`); stop any process already using 5173 before starting.

## 3. Scripts

| Script | Command | What it does |
| --- | --- | --- |
| `npm run dev` | `vite` | Serves `docs/` at `http://127.0.0.1:5173/` with native ES modules and on-demand transforms. |
| `npm run build` | `vite build` | Sanity-bundles `docs/` into `dist/` (ignored, not deployed). |
| `npm run preview` | `vite preview` | Serves the `dist/` build at `http://127.0.0.1:4173/` after a build. |
| `npm run validate` | `node tools/validate.mjs` | Structure, pins, syntax, local references, gameplay markup hooks/copy, Pages readiness and secret-pattern checks (342 checks in Phase 1). |
| `npm test` | `node --test tests/quality.test.mjs tests/noise.test.mjs tests/gameplay.test.mjs` | 48 unit tests with Node's built-in runner (9 quality, 4 noise, 35 gameplay). |
| `npm run check` | `npm run validate && npm test` | Required pre-commit gate. |

`npm run build` warning: Rolldown/Vite may warn that the main JS chunk exceeds 500 kB because the Three.js runtime is bundled into it. That is expected for a single-chunk sanity build; the deployed `docs/` site uses the vendored ES module directly. Do not treat the warning as a deployment failure, and do not add code-splitting just to silence it without a real loading benefit.

## 4. Preview diagnostics

Append query parameters to the dev URL (they also work on the Pages URL):

| URL | Effect |
| --- | --- |
| `/?quality=low` | Force Low tier: 30 fps target, 540 px internal height cap, no MSAA, smaller geometry/textures. |
| `/?quality=medium` | Force Medium tier: 45 fps target, 720 px cap. |
| `/?quality=high` | Force High tier: 60 fps target, 1080 px cap, MSAA. |
| `/?renderer=2d` | Force the Canvas 2D compatibility preview and hide the WebGL canvas. |
| `/?adaptive=0` | Disable adaptive render-scale changes; works best with a forced quality tier. |
| `/?quality=low&adaptive=0&renderer=2d` | Combine options freely. |
| `/?debug=character` | Development-only AEGIS-7 viewer (front, rear, left, right, 360° orbit; idle, walk/run-sprint, aim, shield, jump, defeat poses). Needs WebGL2; in Canvas 2D mode it stays on the menu with a needs-WebGL2 notice. |
| `/?debug=stats` or `/?debug=1` | Show the debug telemetry readout (renderer, tier, internal frame, fps, draw calls, triangles, geometries, textures, live mission state, frame timing) and expose `window.__INCURSION_DEBUG__`. Hidden on touch layouts. |

An explicit quality choice made in the Settings panel supersedes a `?quality=` URL override. Telemetry in the debug readout shows real state, not decorative values; it is off by default and on touch. `window.__INCURSION_DEBUG__` is exposed only when a debug option is present; `?debug=stats`/`?debug=1` adds the telemetry and `is-debug` layout.

## 4.1 Browser performance probe tips

- Use `?debug=stats&quality=low&adaptive=0` (or `medium`/`high`) for repeatable tier runs. The debug readout exposes `renderer.info` counters and `window.__INCURSION_DEBUG__.game` exposes live state (`player`, `physics`, `drones`, `mission`, `input`, `waveActive`, `finished`, `paused`, `camYaw`, `camPitch`).
- Headless Chrome (used for Phase 1 evidence) is **smoke tooling**: it never granted pointer lock or fullscreen and its frame pacing is noisy. Report headless numbers as smoke measurements with that caveat; use a real visible browser for GPU benchmarks.

## 5. Everyday workflow

1. Read `AGENTS.md`, `STATUS.md` and the owning document for the area.
2. Create a short-lived branch from `main` (for example `phase-2/orbital-slice`) when work is non-trivial.
3. Make focused changes. Keep `docs/` self-contained and relative-path safe.
4. Run `npm run check` and `npm run build`.
5. If you changed the UI, renderer or gameplay, run browser checks (see below) and record actual observations in `TESTING.md` / `STATUS.md`.
6. Update `CHANGELOG.md` under `[Unreleased]` or the current version, and any affected docs or diagrams.
7. Commit with a concise imperative summary, push the branch, and open a pull request or fast-forward `main` when the creator approves.

## 6. Code guidelines

### Modules and imports

- Native ES modules only in `docs/`; always use relative specifiers with `.js` extensions (`../core/QualityManager.js`).
- Never import `three` as a bare specifier in `docs/`; import from the vendored path (`../../vendor/three/three.module.min.js`).
- Avoid circular imports. See `ARCHITECTURE.md` §3 and §10 for the actual Phase 1 modules and Phase 2 boundaries.
- Keep pure logic (`QualityManager` math, noise, `Collision`, `PlayerState`, `PlayerPhysics`, `Mission`, `DroneBrain`, `Settings`) free of DOM/Three.js so Node tests can import it. Add new combat/mission/save rules to pure modules rather than `GameSession.js` where practical.
- New gameplay code belongs in `docs/js/game/`; DOM reads/writes stay in `PreviewUI.js`, and `App.js` owns screen transitions, the renderer and save/audio wiring.

### Rendering

- Reuse `GameLoop` for animation; expect `dt` already clamped to 0.1 s and clamp again inside systems that may be called from tests.
- Dispose every geometry, material, texture, render target and event listener you create; add it to the owning scene/manager's `dispose()`.
- Avoid per-frame object/vector creation in loops. Reuse scratch objects or update existing vectors.
- Three.js r188 colour rules: colour textures use `SRGBColorSpace`; non-colour data remains linear. The renderer uses `SRGBColorSpace` output and ACES tone mapping.
- Do not enable shadows, post-processing or WebGPU by default without a measured reason and a Low-tier path.
- Keep the Canvas 2D fallback dependency-free and honest; it is a compatibility preview, not a second game engine.

### UI and accessibility

- All UI copy lives in `docs/index.html` or `PreviewUI.js`; no untrusted HTML injection. Put dynamic text in `textContent`.
- Never add a menu item, HUD field or result value that is not driven by real state. Wave/enemy counts and score breakdown copy must match `Mission.js`/`GameSession.js`; the validator checks key copy hooks.
- Keep `[hidden]` semantics; use `hidden` rather than CSS-only hiding for panels toggled by the controller.
- Maintain keyboard focus visibility, error-panel focus on failure, semantic headings, `aria-live` status updates and sufficient contrast.
- Add motion behind `prefers-reduced-motion` checks. Avoid flashes above three per second.
- Never add a button, menu item or telemetry row that is not backed by real behaviour.

### CSS

- Four stylesheets have distinct ownership: tokens/reset/layers/buttons/toast/debug readout (`main.css`), main menu/panels/character viewer (`menu.css`), HUD/pause/results/wave banner (`hud.css`), breakpoints/touch controls/safe areas/reduced motion (`responsive.css`).
- Use existing custom properties from `:root`; do not scatter new hard-coded brand colours.
- Check 390×844 portrait, short landscape (e.g. 844×390 or 1366×650), 1440×900 and narrow 320–380 px widths for clipping/overflow.
- The preview is intentionally a fixed, non-scrolling full-viewport experience; keep content inside safe areas and avoid horizontal overflow.

## 7. Vendoring Three.js (only when upgrading the pin)

The deployable site must not depend on a CDN or import map. Three.js is installed as a dev/runtime dependency to obtain its source and bundled into a single minified ES module committed under `docs/vendor/three/`.

Current pin: `three@0.188.0` (r188).

From the repository root, after `npm ci`:

```bash
npx rolldown node_modules/three/build/three.module.js \
  --format esm --platform browser --minify \
  --banner "/*! three.js r188 | MIT License | Copyright 2010-2026 Three.js Authors | https://threejs.org */" \
  --file docs/vendor/three/three.module.min.js
```

Then copy `node_modules/three/LICENSE` to `docs/vendor/three/LICENSE.three.txt`.

Verified output for r188:

- Size: `758,415` bytes (~741 KiB; ~188 KB gzip)
- SHA-256: `d2c757ea8c97233b3d6cdc752223541e10058fc7e87cbc56e6449716fdeb6af1`
- Banner starts with `/*! three.js r188 | MIT License | ... */`
- Build tool used: Rolldown `1.6.0`, installed transitively by Vite. `npx rolldown` resolves the local binary; no global install is needed.

After regenerating:

1. Update the banner year/version text and this section with the new size/SHA-256.
2. Update `package.json`, `package-lock.json`, `DEPENDENCY_PLAN.md`, `THIRD_PARTY_LICENSES.md` and any changed API usage in `DevScene.js`, `PlanetTexture.js`, `Renderer.js`.
3. Run `npm run check`, `npm run build` and browser checks.

Do not hand-edit the vendor file. Never append app code to it.

## 8. Adding a dependency

1. Confirm it is necessary and cannot be reasonably implemented in project code.
2. Check licence (SPDX), maintenance activity, release version, install/unpacked size, browser bundle cost and low-end performance impact.
3. Prefer exact pins. Update `DEPENDENCY_PLAN.md`, `THIRD_PARTY_LICENSES.md` and `CREDITS.md`.
4. Runtime libraries in `docs/` must be vendored as relative ES modules with licence notice, or loaded as lazy original-format assets (for example GLB decoders) with an honest error path.
5. Run `npm run validate`; it fails if declared dependencies are not exact-pinned or lockfile versions drift.

## 9. Browser verification

Minimum manual smoke matrix after UI, renderer or gameplay changes (run `npm run dev` and open `http://127.0.0.1:5173/`):

1. **Desktop menu and panels:** at 1440×900 in Chrome or Edge, confirm the loader disappears, the menu appears over the animated orbital backdrop with no console errors and no horizontal overflow. Open `MISSION INTEL`, `SETTINGS`, `CONTROLS`, `CREDITS`; each must contain real, accurate copy and fit the viewport. On constrained hardware auto selects Low; verify the debug readout with `?debug=stats`.
2. **Play loop:** `PLAY GAME` → Wave 1 banner → move with `W A S D`, look with drag/pointer lock, fire with left mouse, aim with right mouse, sprint, jump, dodge, raise shield (`E` hold), shockwave (`Q`), pause (`P`/`Esc`) and resume, Return to Menu. Confirm HUD values change with real state and there are no console errors.
3. **Mission outcomes:** complete all three waves (or a shortened developer check) to confirm the victory screen, score breakdown, save note and Replay Mission; take real damage to zero health to confirm Mission Failed, Retry Checkpoint from the saved wave and kept checkpoints; reload and confirm CONTINUE appears only for an unfinished checkpoint and resumes the saved wave.
4. **Character viewer:** open `/?debug=character`; confirm all 22 named groups, the five views (front, rear, left, right, 360° orbit) and the seven viewer poses render with no errors, and Exit returns to the menu.
5. **Touch:** open at 390×844 DPR 2 with touch emulation, then rotate to 844×390. Confirm no overflow, telemetry hidden, joystick movement (edge sprint), multi-touch fire + look, shield hold, jump, shockwave cooldown, pause/resume and pause → menu.
6. **Settings and persistence:** toggle volumes/sensitivity/camera shake/reduced motion/touch aim assist and confirm the stored `incursion2227.settings.v1` values; change quality from pause and confirm the canvas is rebuilt and the current wave restarts from checkpoint with the toast; reload without debug flags and confirm settings persist and telemetry is hidden; corrupt both storage keys and confirm defaults plus warnings.
7. **Fallback:** open `/?renderer=2d`; confirm Canvas 2D active, WebGL canvas hidden, honest note, `PLAY GAME` marked unavailable with a notice and `CONTINUE` hidden. Repeat with `/?renderer=2d&debug=character` (needs-WebGL2 notice) and with WebGL disabled by browser flags (automatic fallback). In a WebGL2 browser, also check `PLAY GAME` works normally at a narrow desktop width.
8. **Lifecycle:** resize the window; hide the tab while playing (pauses with honest copy and frozen timer); use a context-loss test path (e.g. DevTools `WEBGL_lose_context`) to confirm pause copy, toast, restoration toast and resume. Check the console for errors throughout.
9. Update `TESTING.md`, `STATUS.md` and `KNOWN_ISSUES.md` with only what you observed.

Phase 1 browser evidence was captured with temporary headless-Chrome CDP scripts kept **outside** the repository (system temp directory), not committed. Results and limitations are recorded in `TESTING.md`; 32 screenshots are in `reports/phase-1/`. Headless Chrome did not grant pointer lock or fullscreen — verify those in a real visible browser and state honestly what was checked.

## 10. Validator details (`tools/validate.mjs`)

`npm run validate` performs 342 assertions in Phase 1 and exits non-zero with a list of failures. It checks:

- all required docs, config, source, test and placeholder files (including the Phase 1 `docs/js/game/*.js` modules and `tests/gameplay.test.mjs`);
- reserved `docs/assets/*` folders and `references/` / `reports/` placeholders;
- `package.json` / `package-lock.json` validity, exact pins, private flag, ESM type and Node engine containing `22.12`;
- `node --check` syntax for Vite config, `docs/js` (including `game/`), `docs/shaders`, `tools/` and `tests/` JS/MJS files;
- relative HTML `src`/`href` references exist and are not root-absolute; relative CSS `url()` references exist; JS module imports are relative and resolve to files;
- required `index.html` ids, module entry, viewport meta and stylesheet links, plus Phase 1 menu/HUD/panel/touch/result/character-viewer markup hooks;
- Phase 1 honesty-copy checks (fictional HQ non-affiliation notice, "Gamepads are not supported in Phase 1" note, HUD hidden by default, telemetry debug-only, AEGIS-7 viewer hidden by default);
- `.nojekyll`, absence of `localhost`/`127.0.0.1`/`0.0.0.0` in published docs, absence of `node_modules` references in published docs;
- vendored Three banner/licence presence; read-only CI workflow commands (validate, test, build); Vite relative `base`;
- basic secret patterns (GitHub tokens, `github_pat_...`, AWS access key IDs, private-key headers) across project text files.

When adding required source files, add them to the validator's required list if they are part of the baseline contract. Keep the validator dependency-free.

## 11. Git, GitHub and credentials

- Repository-local author is already configured:

  ```text
  ARNAV PAGARE <238826954+arnav27-22@users.noreply.github.com>
  ```

- `core.autocrlf` is `false` in this repo; `.gitattributes` normalizes text to LF and marks binaries/vendor assets.
- Authenticated GitHub account for this workspace: `arnav27-22`. Git Credential Manager holds the credential; do not store tokens in files, remotes or scripts.
- In non-interactive shells set `GCM_INTERACTIVE=Never` for git/credential calls and never print credentials. Example safe push:

  ```powershell
  $env:GCM_INTERACTIVE = 'Never'
  git push -u origin main
  ```

- Do not commit `dist/`, `node_modules/`, screenshots outside `reports/`, `.env` files, `.npmrc`, tokens or private notes (`NOTES.local.md`, `PRIVATE/` are ignored).
- GitHub Actions workflow `.github/workflows/validation.yml` uses `contents: read`; keep permissions minimal.

## 12. Common issues

| Symptom | Likely cause / fix |
| --- | --- |
| `Port 5173 is already in use` | Another dev server is running; stop it or use the existing server. Vite strict port is intentional. |
| `Failed to resolve import ...three.module.min.js` | Wrong relative depth or missing vendor file; run `npm run validate` to see the broken reference. |
| Preview shows Canvas 2D unexpectedly | WebGL2 disabled/unavailable or renderer startup failed; check browser hardware acceleration and console warning. Use `?quality=low` to reduce load. |
| `npm run build` warns about chunk size | Expected single-chunk bundle includes Three.js (Phase 1: 765.64 kB / 198.28 kB gzip); not a failure. |
| `PLAY GAME` shows a "requires WebGL2" notice | The page is in Canvas 2D compatibility mode (`?renderer=2d`, WebGL disabled, or WebGL2 startup failed). Use a WebGL2 browser for gameplay. |
| `CONTINUE` not shown after returning to the menu | Check the wave checkpoint was written (`incursion2227.save.v1` has `completed:false` and a valid `checkpoint`); victory clears the checkpoint, and corrupt storage is ignored with a warning. |
| Audio is silent | Web Audio only unlocks after a real click/tap; check Master/SFX volume and that the tab is not muted. |
| Gameplay fps drops on Low | Check the debug readout draw calls/triangles; the Phase 1 district measured 249 draw calls on Low (see `PERFORMANCE_BUDGET.md`). Try `?quality=low&adaptive=0` and close other tabs; do not assume a real-GPU benchmark from headless runs. |
| PowerShell treats native stderr as an error | Set `$ErrorActionPreference = 'Continue'` around native commands or inspect `$LASTEXITCODE`. |
| Validator fails on docs | Ensure local links in HTML/CSS/JS are relative and every imported file exists; test fixtures must also pass syntax checks. |
