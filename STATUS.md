# STATUS.md

**Last verified:** 2026-12-27
**Current phase:** Phase 0 — Foundation preview — **COMPLETE**
**Competition status:** Not submitted. This is **not** the competition build. No campaign gameplay exists.

## Summary

INCURSION 2227 now has a working, documented, lightweight browser rendering foundation published from `docs/` on GitHub Pages:

- A Three.js `0.188.0` (r188) WebGL2 preview with an original procedural orbital scene (planet, atmosphere rim, rings, markers, moon, starfield, lighting, subtle parallax).
- Automatic Canvas 2D compatibility fallback when WebGL2 is missing or fails, plus forced `?renderer=2d`.
- Low / Medium / High quality tiers, internal-resolution caps and adaptive render scaling.
- Honest Phase 0 UI: preview note, live telemetry, loading, context-loss notice, fatal error panel and `<noscript>` state. No fake game buttons.
- Pinned dependencies (`three@0.188.0`, `vite@8.4.6`), vendor bundle, validator, 13 unit tests, read-only GitHub Actions validation workflow and full documentation.

## Verification snapshot

| Check | Result | Evidence |
| --- | --- | --- |
| `npm run validate` | **Passed — 170 checks** | `tools/validate.mjs` — structure, exact pins, syntax, relative references, Pages readiness, secret-pattern scan; 0 failures. |
| `npm test` | **13 passed / 0 failed** | `tests/quality.test.mjs` (9), `tests/noise.test.mjs` (4); Node 24 built-in runner; ~0.69 s in final run. |
| `npm run build` | **Passed** | 21 modules; JS 578.62 kB (145.90 kB gzip), CSS 15.21 kB (4.33 kB gzip), HTML 5.67 kB; expected chunk-size warning. |
| Browser smoke (headless Chrome) | **Passed** | Desktop 1440×900 High (60 fps, 1440×900 internal), desktop auto Low (60 fps, 864×540), mobile 390×844 DPR2 WebGL Low (60 fps, 249×540), mobile forced 2D (60 fps, 585×1266), short 360×640 WebGL/2D (60 fps, 303×540 / 540×960), WebGL-disabled auto fallback 1280×800 (16 fps; 19 fps earlier run). No console errors, no horizontal overflow. |
| Evidence screenshots | **Captured** | `reports/phase-0/{desktop-webgl,mobile-webgl,mobile-fallback,desktop-fallback-auto}.png` |
| Git repository | **Committed & pushed** | `main` at foundation commit `baf8e1afc86bf01d56beff75e9999eec0eb72285` (`baf8e1a`), 70 files, 7,277 insertions; author `ARNAV PAGARE <238826954+arnav27-22@users.noreply.github.com>`; `origin` set to GitHub; ahead/behind 0 after push. |
| Remote repository | **Public and reachable** | <https://github.com/arnav27-22/incursion-2227> — public, default branch `main`, issues enabled, homepage set to the Pages URL. |
| GitHub Actions `Validation` | **Passed** | Run [`52122581548`](https://github.com/arnav27-22/incursion-2227/actions/runs/52122581548) on `baf8e1a`: all steps green (checkout, Node 24, npm ci, validate, tests, Vite build). Read-only workflow (`contents: read`). A docs/status follow-up commit triggers its own run after this file is updated. |
| GitHub Pages | **Live and verified** | <https://arnav27-22.github.io/incursion-2227/> — source `main` → `/docs`, build `built` for `baf8e1a` (completed 2026-12-27T14:27:19Z, ~42.9 s). HTTPS 200, title match, CSS/JS/vendor assets 200 with correct MIME types. |
| Live-site browser smoke | **Passed** | Headless Chrome against the Pages URL: desktop 1440×900 DPR 1 auto → ready, WebGL2 / Low, 864×540, 60 fps, no console errors, no overflow; mobile 390×844 DPR 2 touch `?renderer=2d` → ready, Canvas 2D / Compatibility, 585×1266, 60 fps, no console errors, no overflow. |

> Headless Chromium figures are smoke evidence, not real-GPU benchmarks. See `PERFORMANCE_BUDGET.md` and `TESTING.md` for environment and caveats.

## Deployment details

- **Pages URL:** <https://arnav27-22.github.io/incursion-2227/>
- **Source:** `main` branch, `/docs` folder, native GitHub Pages build (`build_type: legacy`), `.nojekyll`, no custom domain.
- **Pages build for foundation commit:** `built`; commit `baf8e1afc86bf01d56beff75e9999eec0eb72285`; updated `2026-12-27T14:27:19Z`; duration 42,869 ms.
- **Live asset spot checks:** `/` 200 `text/html`; CSS 200 `text/css`; `js/main.js`, `js/core/App.js`, `js/rendering/Renderer.js`, `vendor/three/three.module.min.js` 200 `application/javascript`; `LICENSE.three.txt` 200 `text/plain`; favicon 200 `image/svg+xml`; unknown path 404.
- **Follow-up docs commit:** status/testing/deployment updates after verification are docs-only and are pushed to `main`; Pages rebuilds automatically from `/docs`.

## Environment and hardware summary

- Windows 11 Home Single Language 10.0.26300 (PowerShell 5.1 shell)
- AMD Athlon Silver 3050U — 2 cores / 2 threads
- 5.9 GB RAM total (~1.4 GB available at audit)
- AMD Radeon Graphics (integrated)
- C: 20.6 GB free of 188 GB
- Git `2.56.0.windows.4`, Node `24.18.0`, npm `11.17.0`, Python `3.12.10`; Chrome and Edge installed; GitHub CLI (`gh`) absent (Git Credential Manager and REST API used)
- Authenticated GitHub account: `arnav27-22` (ID `238826954`)

## Dependencies and footprint

- Runtime dependency: `three@0.188.0` (MIT), vendored to `docs/vendor/three/three.module.min.js` — 758,415 bytes raw / 188,016 bytes gzip, SHA-256 `d2c757ea8c97233b3d6cdc752223541e10058fc7e87cbc56e6449716fdeb6af1`, licence banner retained, `LICENSE.three.txt` copied.
- Dev dependency: `vite@8.4.6` (MIT), Node `>=22.12.0`; used only for dev server and local build sanity.
- Install footprint: 17 installed packages, `node_modules/` ~59.9 MB. Lockfile committed; exact pins.
- Total `docs/` static payload: ~852 KB raw before report screenshots. No external network requests at runtime.
- Research-only repositories and decisions: see `DEPENDENCY_PLAN.md`.

## Preview links and diagnostics

- Local dev: `npm run dev` → <http://127.0.0.1:5173/>
- Live Pages (verified 2026-12-27): <https://arnav27-22.github.io/incursion-2227/>
- `?quality=low|medium|high` — force quality tier.
- `?renderer=2d` — force Canvas 2D compatibility preview.
- `?adaptive=0` — disable adaptive render scale.

## Files and deliverables

- Root docs (20): `AGENTS.md`, `STATUS.md`, `CREDITS.md`, `README.md`, `ROADMAP.md`, `CHANGELOG.md`, `GAME_DESIGN.md`, `STORY.md`, `ARCHITECTURE.md`, `DEVELOPMENT.md`, `PERFORMANCE_BUDGET.md`, `DEPENDENCY_PLAN.md`, `ASSET_PIPELINE.md`, `GRAPHICS_PIPELINE.md`, `CHARACTER_DESIGN.md`, `TESTING.md`, `DEPLOYMENT.md`, `KNOWN_ISSUES.md`, `THIRD_PARTY_LICENSES.md`, `CONTRIBUTING.md`.
- Config/tooling: `package.json`, `package-lock.json`, `vite.config.js`, `.gitignore`, `.gitattributes`, `.editorconfig`, `.github/workflows/validation.yml`, `tools/validate.mjs`, `tests/quality.test.mjs`, `tests/noise.test.mjs`.
- Preview site: `docs/index.html`, `docs/.nojekyll`, `docs/favicon.svg`, four CSS files, `docs/js/{main,core/*,rendering/*,fallback/*,ui/*,utilities/*}`, two shader modules, vendored Three + licence, reserved `docs/assets/*` folders.
- Evidence: `reports/phase-0/*.png`; `references/` reserved and empty (`.gitkeep`).

## Blockers

- **Phase 0 blockers:** none. Repository, CI, Pages deployment and live-site smoke checks are verified; no credentials are stored in the repository.
- **Not yet available for Phase 1+:** creator reference images, final AEGIS-7 rig/model, audio assets, confirmed Phase 1 scope approval, and confirmation of current official Astra 6.3 Game Builders Challenge rules/deadlines. These do not block Phase 0 completion but must be resolved or planned around before their phases.

## Next milestone: Phase 1 — Playable combat vertical slice

See `ROADMAP.md` for the full proposed scope and exit criteria. In short: application state machine, keyboard/mouse + touch input, third-person AEGIS-7 blockout controller, light melee + pulse attack, one Incursion Drone enemy, real HUD, Web Audio foundation, settings persistence with versioned `localStorage`, one GLB loading proof, and real-hardware verification.

A copy-ready handoff prompt for ChatGPT GPT-6.3 Astra is provided with the final Phase 0 report message. Phase 1 must not start until the creator approves that scope; an agent must never submit to the competition.
