# AGENTS.md

Operating instructions for AI coding agents and automation working on **INCURSION 2227**.

## Project identity

- **Game:** INCURSION 2227 — a cinematic, third-person, browser-based 3D sci-fi action game.
- **Creator:** Arnav Pagare.
- **Target competition:** Astra 6.3 Game Builders Challenge. Registration, eligibility, deadlines and submission are the creator's responsibility.
- **Current status:** Phase 0 foundation preview only. There is **no campaign gameplay** and **no competition submission** yet.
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
   - Phase 0 is a rendering foundation. Do not add campaign gameplay, story cinematics or submission automation without the creator's approval and a roadmap/status update.
   - Do not submit to the Astra 6.3 Game Builders Challenge from an agent session. Leave submission to the creator.
3. **Keep it lightweight.**
   - The baseline machine has 2 cores, about 6 GB RAM and integrated graphics. Optimise for low-end hardware and mobile browsers.
   - No heavy frameworks, background services, global npm packages or unnecessary runtime dependencies.
   - Any new dependency needs a licence check, size check and an update to `DEPENDENCY_PLAN.md` and `THIRD_PARTY_LICENSES.md`.
4. **Use the pinned stack.**
   - Runtime: browser ES modules, HTML, CSS, Three.js `0.188.0` (r188), Web Audio (when added), versioned `localStorage` (when added), GLB/glTF (when added).
   - Tooling: Node.js `>=22.12.0` (CI uses Node 24) and Vite `8.4.6` as a dev/build tool only.
   - Dependencies are pinned to exact versions. Do not widen version ranges.
5. **Keep the published site self-contained.**
   - `docs/` is the deployable site and is served from a repository subpath on GitHub Pages.
   - Use **relative** URLs (`./`, `../`) for every local asset, stylesheet, module and vendored library. Never use root-absolute `/...` paths, bare module specifiers or CDNs in `docs/`.
   - Runtime Three.js lives at `docs/vendor/three/three.module.min.js`. If it must be regenerated, follow `DEVELOPMENT.md` and keep the licence banner and `LICENSE.three.txt`.
6. **Do not execute or vendor unreviewed third-party scripts.** Research repositories listed in `DEPENDENCY_PLAN.md` were inspected as reference only. None of their code is part of this project.
7. **Protect credentials and user data.**
   - Never commit tokens, `.env` files, credential caches, private keys or personal data.
   - The preview reads browser capability hints in memory only; it sends nothing to a server and stores nothing.
   - Do not print access tokens. Prefer Git Credential Manager or the host's authenticated session for GitHub operations.
8. **Respect licensing.**
   - Original project code is currently `UNLICENSED` (`package.json`). Public visibility does not grant an open-source licence.
   - Third-party code keeps its own licence. Do not copy assets or code with unclear provenance.
   - Reference images were not supplied for Phase 0; `references/` is reserved and empty.

## Commands

Run all commands from the repository root in PowerShell, Bash or equivalent.

| Command | Purpose |
| --- | --- |
| `npm install` | Install the two pinned dependencies from `package-lock.json` (use `npm ci` for clean installs). |
| `npm run dev` | Start Vite on `http://127.0.0.1:5173` with `docs/` as root. |
| `npm run validate` | Run `tools/validate.mjs`: required files, pins, JS syntax, local references, Pages readiness, secret-pattern scan. |
| `npm test` | Run Node's built-in test runner on `tests/quality.test.mjs` and `tests/noise.test.mjs`. |
| `npm run check` | `validate` followed by `test`. |
| `npm run build` | Vite production sanity build into `dist/` (ignored, not deployed). |
| `npm run preview` | Serve the `dist/` build locally on `http://127.0.0.1:4173` after `npm run build`. |

Preview diagnostics (query string):

- `?quality=low|medium|high` — force a quality tier.
- `?renderer=2d` — force the Canvas 2D compatibility preview.
- `?adaptive=0` — disable adaptive render-scale changes.

## Code conventions

- Use modern ES modules with JSDoc-style comments for non-obvious logic. Keep imports relative and include the `.js` extension.
- Source lives in `docs/js/` with lower-case kebab/PascalCase filenames matching the existing layout: `core/`, `rendering/`, `fallback/`, `ui/`, `utilities/`; shaders in `docs/shaders/`; styles in `docs/css/`.
- Keep DOM access inside UI/app modules, not inside renderer or fallback classes.
- Dispose Three.js geometries, materials, textures and renderers when tearing down. Clamp frame deltas and avoid per-frame allocations in hot paths.
- Preserve the palette tokens in `docs/css/main.css` (deep navy, ivory, signal orange, energy cyan). Follow `GRAPHICS_PIPELINE.md`.
- Respect `prefers-reduced-motion` and the reduced-motion path in both renderers.
- No inline event handlers, no `eval`, no untrusted HTML injection. Put text in `textContent`.
- Do not edit `docs/vendor/three/three.module.min.js` by hand, and do not commit `dist/` or `node_modules/`.

## Verification checklist

Before committing:

1. `npm run check` passes.
2. `npm run build` passes.
3. If renderer, CSS or UI changed, load the preview with `npm run dev` and check:
   - normal WebGL2 start on desktop width,
   - narrow/mobile width with touch-style dimensions,
   - `?renderer=2d`,
   - WebGL unavailable/disabled (automatic Canvas 2D fallback),
   - no console errors, no horizontal overflow, no untruthful copy.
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

Phase 1 is the next milestone. Read `ROADMAP.md` and `STATUS.md` for its proposed scope and exit criteria. Do not start Phase 1 work until the creator has approved that scope.
