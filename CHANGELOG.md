# Changelog

All notable changes to INCURSION 2227 are documented in this file.

The format follows [Keep a Changelog](https://keepachangelog.com/en/1.1.0/) and the project uses semantic versioning for its own milestones. Nothing has been submitted to the Astra 6.3 Game Builders Challenge.

## [Unreleased]

Planned Phase 1 work: playable third-person combat vertical slice. See `ROADMAP.md`. No unreleased gameplay code exists yet.

## [0.1.0] — 2026-12-27 — Phase 0: Foundation preview

### Added

- Static publishable site in `docs/` with `.nojekyll`, semantic Phase 0 page, loading state, error panel, toast notice and `<noscript>` fallback.
- Original visual identity: deep navy, ivory, signal orange and energy cyan design tokens; responsive masthead, hero title, telemetry dock, footer and four stylesheets (`main.css`, `menu.css`, `hud.css`, `responsive.css`).
- Browser capability diagnostics and read-only quality detection (`docs/js/core/Capabilities.js`, `docs/js/core/QualityManager.js`).
- Low / Medium / High quality profiles with internal-height caps, DPR caps, geometry/texture/star/ring counts and adaptive render scaling.
- Vendored Three.js `0.188.0` (r188) ES module at `docs/vendor/three/three.module.min.js` with licence banner and `LICENSE.three.txt`; no CDN or import map.
- WebGL2 renderer bootstrap (`Renderer.js`) with ACES tone mapping, sRGB output and disabled shadow maps.
- Procedural orbital development scene (`DevScene.js`, `PlanetTexture.js`, `docs/shaders/`): planet, atmosphere rim, tilted orbit rings, orbital markers, orbiting moon, starfield, lights, pointer parallax and reduced-motion handling.
- Canvas 2D compatibility fallback (`CanvasFallback.js`) for missing or failed WebGL2, with automatic fallback and `?renderer=2d` override.
- Lifecycle handling in `App.js` and `GameLoop.js`: clamped frame deltas, resize/orientation response, tab-visibility suspension, WebGL context-loss notice and restoration, fatal error recovery.
- Preview UI controller (`PreviewUI.js`) with honest Phase 0 messaging and live telemetry (renderer, quality, internal resolution, measured fps).
- Debug query options: `?quality=low|medium|high`, `?renderer=2d`, `?adaptive=0`.
- Zero-dependency validator `tools/validate.mjs` checking required files, exact pins, syntax, relative local references, Pages readiness and obvious credential patterns.
- Unit tests in `tests/quality.test.mjs` and `tests/noise.test.mjs` using Node's built-in test runner (13 tests).
- GitHub Actions workflow `.github/workflows/validation.yml` with read-only permissions running `npm ci`, validation, tests and a Vite build.
- Vite `8.4.6` dev server and build sanity configuration, pinned `three@0.188.0`, `package-lock.json` and Node engine requirement `>=22.12.0`.
- Phase 0 documentation set: `AGENTS.md`, `STATUS.md`, `CREDITS.md`, `README.md`, `ROADMAP.md`, `GAME_DESIGN.md`, `STORY.md`, `ARCHITECTURE.md`, `DEVELOPMENT.md`, `PERFORMANCE_BUDGET.md`, `DEPENDENCY_PLAN.md`, `ASSET_PIPELINE.md`, `GRAPHICS_PIPELINE.md`, `CHARACTER_DESIGN.md`, `TESTING.md`, `DEPLOYMENT.md`, `KNOWN_ISSUES.md`, `THIRD_PARTY_LICENSES.md` and `CONTRIBUTING.md`.
- Real Phase 0 preview captures under `reports/phase-0/`.
- Public GitHub repository and native GitHub Pages deployment from `main` → `/docs` at <https://arnav27-22.github.io/incursion-2227/>; foundation commit `baf8e1a` verified with a successful read-only `Validation` workflow run (`52122581548`), a `built` Pages deployment, HTTPS 200 responses and headless Chrome smoke checks on the live URL.

### Changed

- Corrected telemetry to report the real Three.js drawing-buffer dimensions after fractional pixel-ratio floor rounding (for example 249×540 rather than 250×540 on 390×844 DPR 2).
- Adjusted portrait planet placement/scale in both WebGL and Canvas 2D fallback so orbit rings stay clear of the preview note on mobile widths.

### Fixed

- Corrected one-too-shallow vendored Three.js import paths in renderer modules so the preview loads through Vite and GitHub Pages.
- Aligned the adaptive-quality recovery unit test with the documented two-window warm-up and four-window recovery streak.

### Not included

- No campaign gameplay, player controller, combat, enemies, missions, narrative scenes, character model, audio, save system, menus with game actions, competition build or competition submission. This is a foundation preview only.

[Unreleased]: https://github.com/arnav27-22/incursion-2227/compare/v0.1.0...HEAD
[0.1.0]: https://github.com/arnav27-22/incursion-2227/releases/tag/v0.1.0
