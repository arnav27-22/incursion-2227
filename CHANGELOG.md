# Changelog

## Phase 3–6 local review

Added the Relay 06 link, Helix defence, Bastion shields, Reaper escorts, STRATOS damage states, Architect repairs and new future machine variants. Recovered the campaign expansion. Added coastline shading, ship controls and boss components, carrier cores and two planetary outcomes, Temporal Hunters, saved boss phases, re-entry and a final orbital shot. Added controller input, contrast, vignette suppression, aim inversion and adaptive procedural audio. Codex assisted under Arnav Pagare’s direction.

Review follow-up: added a per-type walker geometry cache with chapter-load pre-warm (removes the GHOST PROTOCOL wave-activation merge hitch; headless p99 446 ms → 34–65 ms), a higher-detail lower-horizon planet that opens into a broad arc at orbital altitude, and a refreshed 21-row Low-tier headless frame sweep. Validation passes 673 checks and 101 Node tests with a passing Vite build. Prepared with OpenCode (session model DeepSeek V4.1 Flash).

Earlier milestone notes follow.

All notable changes to INCURSION 2227 are documented in this file.

The format follows [Keep a Changelog](https://keepachangelog.com/en/1.1.0/) and the project uses semantic versioning for its own milestones. Nothing has been submitted to the Astra 6.3 Game Builders Challenge.

## [Unreleased]

### Added — Phase 2B.10–2B.15 and Phase 3 (local review branch `phase-2b-city-flight`)

- **Expanded procedural city** (`CityExpansion.js`): neon facade boards/blades, overhead skybridges, animated rooftop holo rings, 12 deeper distant towers, chapter 0 street stalls and chapter 1/3 holo pillars, all original canvas/primitive content and batched or spun through existing lists. CityRig 2.1 was inspected and not bundled (see `THIRD_PARTY_LICENSES.md`).
- **Security Cyborg optional avatar** (Settings → Avatar): repacked glTF (`docs/assets/avatars/cyborg/`, CC BY 4.0 by fletcherkinnear) plus vendored Three.js r188 `GLTFLoader`, `BufferGeometryUtils` and `SkeletonUtils` (MIT), `CyborgModel.js` loader/animator, `CharacterViewer`/`GameSession`/`Arsenal.Gear` avatar switching with weapon pods and primary-weapon visibility. AEGIS-7 remains the default; load failure falls back with a warning. Credits and Settings hint updated; `.ccAvatar` files not used.
- **ORBITAL INTERCEPT — chapter 6 orbital combat** (`OrbitalRules.js`, `OrbitalSession.js`, `Campaign.js`, `Settings.js`, `App.js`, `PreviewUI.js`): four-stage low-orbit mission (interceptor picket waves, two carrier shield nodes, exposed carrier core; 8 targets), fixed-step re-use of flight physics, STRATOS-X1, sky/planet and `FlightWorld`, carrier turrets, lock/guided shot, shield, chase/cockpit views, checkpoints, orbital HUD/objective copy, defeat/retry and "CARRIER DESTROYED" finale. BREAKING ATMOSPHERE victory now transitions into chapter 5; completing it marks the campaign complete. `LIMITS`/`CHAPTERS`/`progress`/`recordVictory`/`sectorId` extended; `v1` save/settings keys unchanged.
- **Result screen labels** are chapter-aware (`Targets destroyed` / `Hostiles destroyed` / `Drones destroyed`).
- **Tests/tooling:** `tests/orbital.test.mjs` (5 tests), campaign test extended to 6 chapters, `tests/gameplay.test.mjs` gained a Settings avatar sanitise/parse case, validator required files extended; 74 tests and 523 checks.

### Changed / Fixed

- `Campaign.progress`/`recordVictory` unlock chain generalised beyond the old 5-chapter/4-unlock assumptions; `Settings.sanitizeCheckpoint` derives 420 km altitude for chapter 5 checkpoints.
- `App._handleResult` transition condition uses `chapter < CHAPTERS.length - 1` and passes session `totalEnemies` to the results panel.
- Earlier 2B.10–2B.13 flight inputs, STRATOS-X1, aircraft-local scenery, flight gates, synthesized flight audio, menu progression and aircraft inspection remain as documented below.

## [0.3.0] — Phase 2A review candidate

- Revised AEGIS-7, VK-7, drone visuals, district, lighting, sky, title scene, inspection and effects.
- Added shoulder controls, camera smoothing, muzzle obstruction checks, sound buses and graphics overrides.
- Fixed the in-progress boot syntax error. Preserved FIRST CONTACT, two storage keys and the static docs deployment layout.
- See [visual evidence and performance](reports/phase-2a/README.md).

Planned Phase 2 work: two-domain ground-to-orbit vertical slice. See `ROADMAP.md`. No unreleased code exists yet.

## [0.2.0] — 2026-12-27 — Phase 1: First playable 3D combat mission

### Added

- **Menu and app state machine:** `App.js` now manages `boot → menu → playing ↔ paused → result`, plus the development-only `character` viewer and `error`. The main menu is staged over the existing procedural orbital backdrop and offers functional `PLAY GAME`, `CONTINUE` (shown only for a valid unfinished checkpoint), `SETTINGS`, `CONTROLS`, `MISSION INTEL` and `CREDITS` panels with keyboard focus handling and Escape-to-close.
- **Mission `FIRST CONTACT`** (`Mission.js`, `GameSession.js`): three waves — 2 basic drones, 3 basic drones from south/east/west, then 1 reinforced + 2 basic (8 total) — with calculated score `drone score + round(health × 5) + max(0, 300 − floor(seconds)) × 2`, wave banners, checkpoints at each wave start, victory, defeat, one-click Retry Checkpoint, Replay Mission and Return to Menu.
- **Third-person AEGIS-7 controller** (`PlayerPhysics.js`, `PlayerState.js`, `GameSession.js`): Health 100, Energy 100, Shield capacity 50; camera-relative movement (walk 4.4 m/s, sprint 7.2 m/s), jump, dodge with brief invulnerability, XZ circle-vs-box collisions against a collision map separate from the visuals, camera boom collision avoidance, recenter (`R`), aim zoom (FOV 64 → 46) and reduced camera shake.
- **Combat:** VK-7 pulse rifle (hitscan, 20 damage, 0.16 s cooldown, 72 m range, 4 energy per shot, spread, muzzle flash, pooled tracers/impacts, recoil, hit marker); energy shield on hold (`E`, absorbs damage first, drains 9 energy/s plus 0.3 energy per point absorbed, regenerates 14/s after 2.8 s); radial shockwave (`Q`, 25 energy, 6 s cooldown, 7.2 m radius, 45 damage). Damage is applied once per hit id.
- **Incursion Drone enemy** (`DroneBrain.js`, `DroneModel.js`, `DroneSystem.js`): one detailed procedural archetype with dark armour, crimson core, mechanical wings, rotating sensor ring and twin emitters; basic (60 HP, 12 damage, 0.8 s telegraph, 100 score) and reinforced (160 HP, 18 damage, 1.0 s telegraph, 250 score) specs; states `Patrol`, `Detect`, `Approach`, `Aim`, `Telegraph`, `Attack`, `Reposition`, `Damaged`, `Destroyed`; raycast line-of-sight, pooled projectiles, abort-on-LOS-loss, cooldowns, destruction feedback. No navigation library.
- **Bounded 120 m × 120 m futuristic district** (`City.js`): fictional OpenAI research HQ with an on-building non-affiliation notice, skyscrapers, roads, sidewalks, crosswalks, streetlights, barriers, parked vehicles, rooftop equipment, antennas, gates, energy installations, skyline, haze and sunlight; procedural canvas textures, shared materials, instanced street furniture and separate collision footprints.
- **Procedural AEGIS-7 exo-frame** (`AegisModel.js`, `AegisAnimator.js`): original Three.js geometry following the creator-supplied `references/Incursion-Suit.png` — worn ivory ceramic plates, carbon-black undersuit, copper-orange visor, orange diagonal markings, cyan helmet/jetpack strips, layered armour, utility belt and twin rear thrusters. 22 named groups (`Root`, `Pelvis`, `Spine`, `Chest`, `Neck`, `Helmet`, `Left/RightShoulder`, `Left/RightUpperArm`, `Left/RightForearm`, `Left/RightHand`, `Left/RightThigh`, `Left/RightShin`, `Left/RightFoot`, `Jetpack`, `Weapon`), 138 meshes, 3,860 triangles as measured in the viewer. Procedural poses cover idle, walk, run, sprint, strafe, jump, land, dodge, aim, recoil, damage, shield and defeat.
- **Development-only character viewer** (`CharacterViewer.js`, `?debug=character`): front, rear, left, right and 360° orbit views; idle, walk, run (shown as Sprint), aim, shield, jump and defeat poses; returns to the menu on exit. Unavailable in Canvas 2D mode with an explicit notice.
- **HUD** (`index.html`, `PreviewUI.js`, `hud.css`): Health/Shield/Energy bars, objective and wave line, hostiles remaining, mission clock, crosshair with aiming/hit state, shockwave cooldown, Pause button, directional damage indicators, contextual hints, wave banner; debug telemetry only with `?debug=stats` or `?debug=1`.
- **Settings and save** (`Settings.js`): versioned keys `incursion2227.settings.v1` and `incursion2227.save.v1`; graphics quality, master/SFX volume, look sensitivity, camera shake, reduced motion, touch aim assist and fullscreen; sanitising, corruption/unavailable-storage handling and visible warning copy.
- **Input** (`Input.js`): keyboard + mouse with pointer lock when available and drag-look fallback, right-mouse aim, `P`/`Esc` pause handling that ignores already-handled key events, full-screen-safe keyboard state reset on blur; touch mode with left joystick (dead zone, edge sprint), right-side look drag, Fire/Jump/Shield/Shockwave/Pause buttons, multi-pointer tracking and `pointercancel` handling.
- **Audio** (`AudioEngine.js`): original runtime Web Audio synthesis (oscillators and filtered noise — no sampled assets) for rifle, enemy rifle, impacts, hit confirmation, jump, dodge, shield on/hit/break, shockwave, player hit, explosions, low health, drone alert/hum, wave start, victory, defeat and UI/menu cues; master/SFX buses; paused mute; lazy unlock on the first real user gesture with a `navigator.userActivation` guard so no autoplay warning is logged at load.
- **Effects and performance helpers** (`Effects.js`): pooled particles, tracers, rings, shield bubble and muzzle/explosion flashes; distance-scaled drone visuals; geometry/material sharing; disposal on teardown; fixed 1/60 s simulation step with clamped frame delta; hidden-tab pause.
- **Tests and validation:** `tests/gameplay.test.mjs` (35 tests covering collision helpers, player resources/shield/energy/shockwave, movement/jump/dodge/bounds, drone state machine/telegraph/LOS/cooldown/hit-id handling, mission waves/score/checkpoints, settings/save persistence, option parsing); extended `tools/validate.mjs` (342 checks including gameplay markup hooks and copy checks); `package.json` test script and version `0.2.0`.
- **Evidence:** 32 real browser captures in `reports/phase-1/` and verified results recorded in `STATUS.md` and `TESTING.md`.
- **Deployment:** live at <https://arnav27-22.github.io/incursion-2227/> — Phase 1 commit `257d3a1` and touch-telemetry fix `da2f1ed` verified with green read-only `Validation` runs (`52137506618`, `52138121866`), `built` Pages deployments and live headless desktop, Canvas 2D gate and touch smoke checks (0 console/page errors).

### Changed

- `docs/index.html` and all four stylesheets were rebuilt around the Phase 1 screens (menu, HUD, panels, overlays, touch controls) while preserving the Phase 0 palette tokens and the Canvas 2D fallback markup.
- `Capabilities.js` now parses `?debug=character`, `?debug=stats` and `?debug=1`; `PreviewUI.js` is the single DOM controller for menu, HUD, panels, pause, results, toasts and debug readout; `App.js` owns renderer rebuilds on quality changes and exposes `window.__INCURSION_DEBUG__` in debug modes.
- An explicit in-app quality choice supersedes a `?quality=` URL override; changing quality mid-mission rebuilds the renderer and restarts the current wave from its checkpoint, as the Settings panel states.
- `DevScene.js` gained a `setReducedMotion` setter used by the menu backdrop.
- Canvas 2D fallback now gates gameplay honestly: `PLAY GAME` is marked unavailable and explains that 3D gameplay requires WebGL2, and `CONTINUE` is hidden.
- Mission clock, wave banners and result copy were corrected to the real enemy total ("eight drones", `0 / 8`).
- `tests` script now runs `tests/gameplay.test.mjs` alongside the Phase 0 suites; `package.json` and `package-lock.json` version bumped to `0.2.0`.
- Documentation set revised for Phase 1 (no new runtime or dev dependencies were added).

### Fixed

- Pressing `Escape` to resume from pause no longer immediately re-pauses: `PreviewUI` resumes from pause when no panel is open and `Input._onKeyDown` ignores events already handled (`event.defaultPrevented`).
- Audio context creation is deferred until a real user gesture (`navigator.userActivation` when available), removing the autoplay warning at page load while still unlocking `running` on the first click.
- Menu panels were tightened and the modal widened so Settings, Controls, Mission Intel and Credits all fit inside a 1440×900 viewport without page scroll; sequential menu numbering no longer leaves a gap when `CONTINUE` is hidden; debug telemetry no longer overlaps the weapon HUD and is hidden on touch layouts.
- The `?debug=stats` telemetry dock is now hidden on touch layouts alongside the HUD debug readout (`da2f1ed`); live post-deploy smoke on `257d3a1` caught the dock still rendering on touch before this fix.

### Not included

- No campaign missions, orbital combat, melee/blade combat, abilities beyond the energy shield and shockwave, gamepad support, key remapping, GLB/glTF asset loading, recorded/imported audio, final AEGIS-7 art, additional enemy types, backend, multiplayer, progression economy, competition submission or submission automation.
- `references/Incursion-Suit.png` is a creator-supplied reference kept untracked and undeployed; no production art from it was copied.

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

[Unreleased]: https://github.com/arnav27-22/incursion-2227/compare/v0.2.0...HEAD
[0.2.0]: https://github.com/arnav27-22/incursion-2227/releases/tag/v0.2.0
[0.1.0]: https://github.com/arnav27-22/incursion-2227/releases/tag/v0.1.0
