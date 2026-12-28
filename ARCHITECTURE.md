# Architecture

## Phase 3–6 local review

App selects GameSession, FlightSession, OrbitalSession, SpaceSession or StabiliseSession from Campaign metadata. The v1 store validates chapter-specific part, nexusPhase, seconds and absorbed fields. Restore rebuilds entities from the stage. Shared sky textures belong to City or the flight sky. DevScene owns a parked Stratos with its own disposal path.

Earlier milestone notes follow.

## 0.3.0 additions

DevScene owns the deck, character and reflection probe. CharacterViewer and City borrow the probe. City owns the gameplay sky and district. App releases and regenerates the shared probe on context loss and restoration. App resets renderer statistics once per frame. GameSession traces from the camera to select a point, then checks the player-to-muzzle and muzzle-to-target segments against cover. The two v1 storage keys are unchanged. The remainder documents Phase 1.

---

This document describes what actually exists after Phase 1 and the boundaries future phases must respect. Items for later phases are labelled **planned**.

## 1. Architectural goals

- **Static-first:** the publishable artifact is plain HTML, CSS and ES modules in `docs/`. GitHub Pages serves it directly with no server runtime.
- **Relative-path safe:** every local URL works under `/incursion-2227/` on GitHub Pages as well as at a domain root.
- **Lightweight runtime:** one vendored runtime library (Three.js r188); no framework, bundler runtime or network dependency at page load.
- **Graceful degradation:** no WebGL2 means a clear Canvas 2D compatibility preview with an honest "3D gameplay needs WebGL2" gate; unrecoverable errors produce an error panel with reload.
- **Testable logic:** quality, noise, collision, player resources, drone brain and mission rules are pure ES modules importable by Node tests without a browser.
- **One renderer, explicit states:** `App` owns the single WebGL renderer (or the Canvas 2D fallback) and an explicit screen state machine. The menu backdrop and the playable mission share the renderer; a quality change rebuilds it cleanly.
- **Bounded scope:** Phase 1 is one playable mission (`FIRST CONTACT`), not a campaign. Phase 2 additions must stay inside the approved roadmap.

## 2. System context

```text
Browser (desktop / mobile / touch)
  ├─ docs/index.html + 4 stylesheets + favicon + inline SVG UI
  ├─ docs/js/main.js  (ES module entry, relative imports)
  │    └─ core/App.js  (lifecycle + screen state machine: boot | menu | playing | paused | result | character | error)
  │         ├─ core/Capabilities.js     read-only browser probes + URL options
  │         ├─ core/QualityManager.js   tiers, caps, adaptive scale
  │         ├─ core/GameLoop.js         rAF loop, clamped dt
  │         ├─ ui/PreviewUI.js          DOM for loader, menu, panels, HUD, pause, results, toasts, debug readout
  │         ├─ rendering/Renderer.js    Three.js WebGL2 bootstrap
  │         │    └─ vendor/three/three.module.min.js (r188)
  │         ├─ rendering/DevScene.js    orbital menu backdrop (Phase 0 scene, retained)
  │         │    ├─ rendering/PlanetTexture.js + utilities/noise.js
  │         │    └─ shaders/{backdrop,atmosphere}.glsl.js
  │         ├─ fallback/CanvasFallback.js  Canvas 2D compatibility backdrop
  │         ├─ game/AudioEngine.js      synthesized Web Audio SFX, lazy unlock
  │         ├─ game/CharacterViewer.js  dev-only AEGIS-7 inspector (?debug=character)
  │         └─ game/GameSession.js      created lazily per mission and disposed on exit
  │              ├─ game/City.js            procedural 120 m district + collision footprints
  │              ├─ game/AegisModel.js      procedural AEGIS-7 hierarchy (22 named groups)
  │              ├─ game/AegisAnimator.js   procedural poses and blending
  │              ├─ game/PlayerState.js     health / energy / shield / shockwave rules (pure)
  │              ├─ game/PlayerPhysics.js   movement, jump, dodge, bounds (pure)
  │              ├─ game/Collision.js       circle-vs-AABB, ray/AABB, LOS, camera boom (pure)
  │              ├─ game/Mission.js         waves, score, checkpoint, results (pure)
  │              ├─ game/DroneBrain.js      drone state machine / LOS / cooldown (pure)
  │              ├─ game/DroneModel.js      drone geometry + shared assets
  │              ├─ game/DroneSystem.js     drone entities + pooled enemy projectiles
  │              ├─ game/Effects.js         pooled particles, tracers, rings, shield bubble
  │              ├─ game/Input.js           keyboard/mouse/pointer-lock/touch normalisation
  │              └─ game/Settings.js        settings + save stores (versioned localStorage)
  └─ Runtime persistence: localStorage keys incursion2227.settings.v1 and incursion2227.save.v1 only

Developer / CI
  ├─ Vite 8.4.6 dev server + build sanity check (Node >=22.12)
  ├─ tools/validate.mjs  (structure, pins, syntax, references, gameplay hooks, copy, secrets)
  ├─ tests/*.test.mjs    (node --test, 48 tests: quality 9, noise 4, gameplay 35)
  └─ .github/workflows/validation.yml  (validate + test + build; read-only)
```

Deployment target: `main` branch, `/docs` folder, native GitHub Pages build. The Vite `dist/` output is a verification artifact only.

## 3. Directory responsibilities

| Path | Responsibility |
| --- | --- |
| `docs/index.html` | Page shell, canvas layers, main menu, modal panels (Settings, Controls, Mission Intel, Credits), HUD, pause menu, results overlay, touch controls, character viewer, debug readout, loader, toast, error panel, `<noscript>`. |
| `docs/css/main.css` | Palette/typography tokens, reset, layers, buttons, toast, debug readout, visibility helpers. |
| `docs/css/menu.css` | Main menu, title lockup, modal panels, settings rows, character viewer panel. |
| `docs/css/hud.css` | Gameplay HUD (vitals, objective, hostiles, crosshair, cooldown chip, damage indicators, wave banner), pause menu and results overlay. |
| `docs/css/responsive.css` | Breakpoints, short-landscape rules, touch control layout and safe-area insets, debug/touch visibility, reduced-motion rules. |
| `docs/js/core/Capabilities.js` | URL option parsing (`quality`, `renderer`, `adaptive`, `debug`) and read-only probes (WebGL2, max texture size, Canvas 2D, memory/cores hints, pointer, reduced motion, Save-Data). |
| `docs/js/core/QualityManager.js` | Tier profiles, conservative tier selection, resolution math, adaptive scale controller. |
| `docs/js/core/GameLoop.js` | `requestAnimationFrame` loop with start/stop and delta clamped to 0.1 s. |
| `docs/js/core/App.js` | Boot orchestration, screen state machine, renderer/fallback selection and quality rebuild, mission lifecycle, save/continue wiring, pause/resume/result handling, fullscreen and context-loss handling, audio unlock, telemetry, error handling; exposes `window.__INCURSION_DEBUG__` in debug modes. |
| `docs/js/ui/PreviewUI.js` | All DOM reads/writes for loader, menu, panels, HUD snapshot, pause, results, toasts, touch-mode chrome, character viewer chrome and debug readout. No Three.js access. |
| `docs/js/rendering/Renderer.js` | `createRenderer` and `applyRendererResolution`; wraps Three.js `WebGLRenderer`. |
| `docs/js/rendering/DevScene.js` | Orbital menu backdrop: camera, lights, backdrop, starfield, planet, atmosphere, rings, markers, moon, pointer parallax, `setReducedMotion`, disposal. |
| `docs/js/rendering/PlanetTexture.js` | Deterministic CPU generation of 2D canvas albedo and emissive maps, uploaded as `CanvasTexture`. |
| `docs/js/fallback/CanvasFallback.js` | 2D canvas compatibility vista: gradients, planet, rings, moon, markers, stars, twinkle, layout. |
| `docs/js/utilities/noise.js` | Seedable RNG, 2D hash, 3D value noise, fBm, clamp/lerp/smoothstep. |
| `docs/js/game/GameSession.js` | Mission session: owns City, AEGIS-7, animator, camera, mission, drones, effects, input bridge and frame loop integration. Fixed-step simulation (`FIXED_STEP = 1/60`); presentation (camera, animation, particles) updated once per frame. Produces the HUD snapshot and debug info. Handles hitscan rifle, aim zoom, shield, shockwave, incoming hits, checkpoints, retry, restart, pause and disposal. |
| `docs/js/game/City.js` | 120 m × 120 m district, procedural canvas facade/ground/sign textures, shared materials, instanced street furniture, collision footprints kept separate from visual meshes. |
| `docs/js/game/AegisModel.js` | Procedural AEGIS-7 geometry and hierarchy; exports `AEGIS_GROUP_NAMES` (22 groups) and geometry helpers shared with the drone. |
| `docs/js/game/AegisAnimator.js` | Procedural pose set and blending for idle, walk, run, sprint, strafe, jump, land, dodge, aim, recoil, damage, shield and defeat. |
| `docs/js/game/PlayerState.js` | Pure player resource rules: `PLAYER_STATS`, health/energy/shield, shield absorption, regeneration, weapon energy, shockwave cost/cooldown, damage application. |
| `docs/js/game/PlayerPhysics.js` | Pure movement physics: acceleration/deceleration, sprint, jump/gravity, dodge burst with invulnerability window, arena bounds, collision resolution. |
| `docs/js/game/Collision.js` | Pure collision helpers: clamp, circle-vs-AABB resolution, ray/AABB, line-of-sight, camera-boom fraction, sphere hits. |
| `docs/js/game/Mission.js` | Pure mission rules: wave definitions, enemy spawn specs, score formula, checkpoint creation/restore, clock formatting, victory/defeat state. |
| `docs/js/game/DroneBrain.js` | Pure drone state machine (`patrol`, `detect`, `approach`, `aim`, `telegraph`, `attack`, `reposition`, `damaged`, `destroyed`), spec values, LOS checks, cooldowns, hit-id deduplication. |
| `docs/js/game/DroneModel.js` | Procedural drone geometry, shared geometry/materials, per-drone emissive materials. |
| `docs/js/game/DroneSystem.js` | Drone instances, pooled enemy plasma projectiles, telegraphs, destruction feedback and resource disposal. |
| `docs/js/game/Effects.js` | Pooled particles, tracers, impact flashes, shockwave ring, shield bubble, muzzle/explosion effects. |
| `docs/js/game/AudioEngine.js` | Original synthesized Web Audio SFX, master/SFX buses, pause mute, lazy unlock on first real user gesture. |
| `docs/js/game/Input.js` | Keyboard/mouse/pointer-lock and touch input, sensitivity, fire/aim/shield/jump/dodge/shockwave/recenter/pause presses, multi-pointer touch tracking, `pointercancel`/blur reset. |
| `docs/js/game/Settings.js` | Versioned settings and save stores (`incursion2227.settings.v1`, `incursion2227.save.v1`), sanitising, corruption/unavailable-storage fallback, CONTINUE eligibility. |
| `docs/js/game/CharacterViewer.js` | Development-only AEGIS-7 inspector scene: views, orbit, pose switching, stats, disposal. |
| `docs/shaders/backdrop.glsl.js` | Vertex/fragment GLSL strings for the full-screen space backdrop. |
| `docs/shaders/atmosphere.glsl.js` | Vertex/fragment GLSL strings for the additive atmosphere rim shell. |
| `docs/vendor/three/` | Vendored Three.js r188 ES module + MIT licence. |
| `docs/assets/*` | Reserved empty asset categories (`.gitkeep` only; no production assets yet). |
| `tools/validate.mjs` | Zero-dependency validator (342 checks). |
| `tests/` | Node built-in unit tests: `quality.test.mjs`, `noise.test.mjs`, `gameplay.test.mjs`. |
| `reports/phase-0/`, `reports/phase-1/` | Real browser captures of each phase. |
| `references/` | Creator-only reference material (`Incursion-Suit.png`), untracked and not deployed. |

## 4. Boot sequence and screen state machine

1. `docs/js/main.js` imports `App` and calls `new App(document).init()`.
2. `App` parses URL options through `parseOptions(window.location.search)`:
   - `quality`: `low`, `medium` or `high`,
   - `renderer`: `'2d'` only when `renderer=2d`, otherwise `'auto'`,
   - `adaptive`: `false` only when `adaptive=0`,
   - `debug`: `'character'`, `'stats'` (also `debug=1`) or off.
3. `PreviewUI` binds DOM controls and shows real loader phases.
4. After one animation frame, `detectCapabilities()` runs read-only probes. The temporary WebGL2 probe context is released with `WEBGL_lose_context`.
5. `resolveQualityTier(...)` picks a tier: URL override → Save-Data → constrained hardware → high-end → otherwise Medium. A saved explicit Settings quality choice can supersede automatic selection; an explicit in-app choice clears the URL override.
6. A `QualityManager` holds the profile and adaptive scale.
7. Renderer selection:
   - If `renderer=2d` or WebGL2 is unavailable, start `CanvasFallback` and the menu in **fallback/gated** mode.
   - Otherwise create the `WebGLRenderer` and the menu backdrop (`DevScene`); try `CharacterViewer` instead when `?debug=character` and WebGL2 is available.
   - On startup error, dispose partial WebGL resources and try `CanvasFallback` if Canvas 2D exists, otherwise rethrow.
8. Settings and save stores are read (corrupt data falls back to defaults with a visible warning). `CONTINUE` is shown only when a valid unfinished checkpoint exists.
9. Lifecycle handlers are attached, the first frame is drawn, the loader fades out and the `GameLoop` starts. With `?debug=character` (and WebGL2) the character screen is entered directly.

Screen states (`App.screen`):

```text
boot ──▶ menu ──▶ character (dev viewer, exit returns to menu)
           │  ▲
           ▼  │ (return to menu keeps wave checkpoint)
        playing ⇄ paused ──▶ menu
           │  ▲
           ▼  │ (retry checkpoint / replay mission)
         result ──▶ menu
```

| Transition | Trigger | What happens |
| --- | --- | --- |
| `menu → playing` | `PLAY GAME` | Discards any old checkpoint, creates a fresh `GameSession` at Wave 1. |
| `menu → playing` | `CONTINUE` | Creates a `GameSession` restored from the saved wave checkpoint. |
| `playing ↔ paused` | `P` / `Esc` / HUD Pause / visibility hidden / context lost / blur | Simulation freezes, audio mutes, touch controls hide where appropriate. Resume restores play. |
| `playing → result` | Mission victory or defeat | Result overlay appears; save is written (victory: `completed: true`, checkpoint cleared, best score; defeat: checkpoint kept, `completed: false`). |
| `result → playing` | Retry Checkpoint / Replay Mission | New session from the saved checkpoint (defeat) or Wave 1 (replay). |
| `paused → result/playing` (quality change) | Settings quality change during pause | Renderer is rebuilt (new canvas) and the current wave restarts from its checkpoint, with a toast saying so. |
| `any → menu` | Return to Menu | Session is disposed; menu backdrop resumes; CONTINUE reflects the saved checkpoint. |
| `menu → character` | `?debug=character` | Dev-only inspector starts instead of the backdrop; exit disposes the viewer and returns to the menu. |
| `boot → error` | Uncaught boot/frame error | Loop stops, error panel with reload button is shown. |

## 5. Gameplay architecture (Phase 1)

### 5.1 Session and fixed-step simulation

- `GameSession` is created by `App._createGame(checkpoint)` with the active renderer, quality profile and callbacks (`onWaveStart`, `onWaveClear`, `onCheckpoint`, `onResult`, `onPlayerDamaged`, HUD/audio hooks).
- The simulation runs on a fixed `FIXED_STEP = 1/60` accumulator inside the session; frame delta is clamped. Presentation (camera follow, animation, particles) runs once per rendered frame.
- `App._onFrame` routes the frame to the active screen: menu backdrop, character viewer, or `GameSession`; pause freezes the session. When the tab is hidden the loop stops and a playing mission is paused.
- Player spawn: `(0, 0, -17)` facing the HQ plaza. Arena bound: ±59 m in X/Z.
- `GameSession.getDebugInfo()` exposes live state for verification via `window.__INCURSION_DEBUG__.game`; `window.__INCURSION_DEBUG__ = app` is exposed only when a debug option is present.

### 5.2 Pure logic modules (Node-testable)

`Collision`, `PlayerState`, `PlayerPhysics`, `Mission`, `DroneBrain` and `Settings` avoid DOM and Three.js imports. `tests/gameplay.test.mjs` (35 tests) covers them directly. `GameSession`, `City`, `Aegis*`, `DroneModel`, `DroneSystem`, `Effects`, `Input`, `AudioEngine` and `CharacterViewer` use Three.js or browser APIs and are covered by browser smoke runs and the validator.

### 5.3 Combat resolution

- **VK-7 pulse rifle:** hitscan ray from the camera through the reticle, 20 damage, 0.16 s cooldown, 72 m range, 4 energy per shot, slightly tighter spread while aiming. Recoil is animation + camera kick; tracers/impacts are pooled; the HUD crosshair shows hit confirmation.
- **Incoming fire:** drones fire pooled plasma projectiles; on hit, `GameSession._handlePlayerHit({ id, amount, sourcePosition, ... })` applies damage through `PlayerState`. Each hit id is applied once. If the shield is raised, damage is absorbed by shield capacity first and costs energy; otherwise health drops. Directional damage indicators are derived from the source relative to the camera.
- **Energy shield (`E` hold):** raises a shield bubble; drains energy over time and per point absorbed; collapses before energy reaches zero.
- **Shockwave (`Q`):** 25 energy, 6 s cooldown, 45 damage to drones within 7.2 m, expanding ring effect.
- **Drones:** one archetype in two specs (`basic`, `reinforced`) driven by `DroneBrain`; raycast line-of-sight against the same collision footprints the player uses; telegraph beams and pulsing cores precede attacks; hits abort if LOS is lost; destruction plays an explosion and credits mission score.
- **Mission:** `MissionState` tracks wave index, elapsed time, enemies defeated and defeated score; victory is resolved after the last wave with a short presentation delay; defeat resolves at zero health.

### 5.4 Rendering

- **WebGL2 path:** the Phase 0 renderer, quality tiers, ACES tone mapping, no shadows, no post-processing and adaptive resolution are retained. The menu uses `DevScene`; the mission uses `GameSession`'s own scene and cameras (third-person boom camera with pitch clamp `-0.32 … 1.02`, FOV 64 hip / 46 aim, boom collision via `Collision.cameraBoomFraction`).
- **District optimisation:** procedural canvas textures, shared materials, instanced street furniture, collision footprints separate from visuals, no navigation library.
- **Quality change:** `App` tears down the current renderer and backdrop/session, creates a new canvas in `#viewport`, and recreates the menu backdrop, character viewer or mission session at the new tier. A mission restarts its current wave from checkpoint.
- **Canvas 2D path:** unchanged orbital vista. In fallback mode the menu renders, `PLAY GAME` is marked unavailable and explains that 3D gameplay requires WebGL2, and `CONTINUE` is hidden. `?renderer=2d&debug=character` shows a needs-WebGL2 notice.
- **Disposal:** `GameSession.dispose()` releases the city, models, drone system, effects, audio and DOM listeners; `DevScene.dispose()`, `CharacterViewer.dispose()` and the renderer teardown follow the Phase 0 pattern.

## 6. Quality and adaptive resolution

Profiles are defined in `QualityManager.js` and documented in `PERFORMANCE_BUDGET.md`. Key rules are unchanged from Phase 0:

- `computeEffectivePixelRatio` = `min(devicePixelRatio, maxPixelRatio, maxInternalHeight / viewportHeight) * renderScale`, floored at 0.35, with `renderScale` clamped to `[minRenderScale, 1]`.
- Internal frame is `round(cssWidth * pixelRatio) × round(cssHeight * pixelRatio)`.
- Adaptive controller uses 1-second windows. It ignores the first two warm-up windows and frames with `dt <= 0`, non-finite `dt` or `dt > 0.25`, drops scale by 0.10 when measured fps is below 86% of target, and raises scale by 0.05 after four consecutive windows above 115% of target.
- `App` receives `true` from `quality.recordFrame(dt)` only when scale changed and reapplies pixel ratio. Viewport/CSS size is untouched.
- Settings quality options: `auto`, `low`, `medium`, `high`. Choosing a fixed tier replaces automatic selection; `auto` restores heuristic selection.

## 7. Lifecycle and failure handling

| Event | Behaviour |
| --- | --- |
| Window resize / orientationchange | rAF-debounced resize recomputes internal frame; HUD/touch layout follows CSS; no overflow in tested sizes. |
| `visibilitychange` hidden while playing | Loop stops and the mission pauses with honest copy ("AEGIS-7 is holding position…"); the mission timer stays frozen until the player resumes. |
| `webglcontextlost` | `preventDefault()`, stop loop, pause the mission with "The graphics context was interrupted. Resume once rendering has recovered." and a toast; the pause/resume button remains gated on restoration. |
| `webglcontextrestored` | Clear flag, show "Graphics context restored."; the player resumes from pause into the existing wave. |
| Pointer lock loss / window blur | Input state resets (held keys, look and touch pointers cleared); pointer lock loss pauses where applicable. |
| Frame/update exception | Caught in `_onFrame`, `_fail` stops loop and shows the error overlay. |
| WebGL2 startup failure | Dispose partial WebGL state, fall back to Canvas 2D; error overlay only if both fail. |
| Storage unavailable / corrupt | Stores fall back to in-memory defaults; `PreviewUI` shows a warning toast and the Settings panel shows the storage warning box. |

## 8. Data, state and persistence

- **Settings key:** `incursion2227.settings.v1` — schema `{ version: 1, quality: 'auto'|'low'|'medium'|'high', masterVolume, sfxVolume, mouseSensitivity (0.25–3), cameraShake, reducedMotion, touchAimAssist }`.
- **Save key:** `incursion2227.save.v1` — schema `{ version: 1, completed, checkpoint: { waveIndex, health, energy, shield, elapsed, enemiesDefeated, defeatedScore } | null, bestScore, lastResult }`.
- **Write points:** a checkpoint is saved at the start of each wave and kept on pause → Return to Menu and on defeat. Victory writes `completed: true`, clears `checkpoint`, updates `bestScore` and stores `lastResult`; a fresh `PLAY GAME` or `Replay Mission` starts from Wave 1 (a new checkpoint is written when Wave 1 starts).
- **Read/sanitise:** `Settings.js` validates versions, types, ranges and wave indices; future versions, invalid JSON or missing storage fall back safely without throwing. `CONTINUE` is offered only for a valid unfinished checkpoint.
- **No other storage:** no cookies, IndexedDB, network calls, analytics or accounts. Reference images and screenshots in the repo are not loaded by the site.

## 9. Build and tooling architecture

- `vite.config.js` sets `root: 'docs'`, `base: './'`, `publicDir: false`, dev host `127.0.0.1:5173`, preview host `127.0.0.1:4173`, build `outDir: '../dist'`, target `es2022`, no source maps.
- Vite dev serves `docs/` directly. The build bundles the app into `dist/` as a sanity check (Phase 1: 37 modules, JS 765.64 kB / 198.28 kB gzip, CSS 49.57 kB / 10.80 kB gzip, HTML 33.63 kB / 7.67 kB gzip; expected >500 kB chunk advisory from bundled Three.js). `dist/` is ignored and not deployed.
- Three.js is vendored by bundling `node_modules/three/build/three.module.js` with Rolldown into one minified ES module with its licence banner. See `DEVELOPMENT.md`.
- `tools/validate.mjs` is zero-dependency and enforces required files, exact pins, Node engine, JS syntax via `node --check`, local HTML/CSS/module references, gameplay markup hooks and honesty-copy checks, Pages readiness, workflow contents, relative base config and a basic secret-pattern scan (342 checks in Phase 1).
- Unit tests run with `node --test` across `quality`, `noise` and `gameplay` suites (48 tests).

## 10. Phase 2 boundaries (planned, not started)

Keep additions small and separated; do not turn `App.js` or `GameSession.js` into a monolith.

```text
docs/js/
  core/App.js              screen state machine (extend with new screens only when functional)
  game/GameSession.js      FIRST CONTACT ground mission (keep; extract helpers before growing)
  game/...                 existing pure modules (Collision, PlayerState, PlayerPhysics, Mission, DroneBrain, Settings)
  game/orbital/            planned: orbital flight physics, arena, lock-on combat (pure logic + view split)
  assets/AssetLoader.js    planned: GLB/texture/text loading, cache, disposal, real progress
  audio/                   existing AudioEngine.js can gain music layers and radio cues
```

Rules for Phase 2+:

- New simulation/combat/state modules stay free of DOM and Three.js imports where possible so they remain Node-testable.
- One-way dependencies: `core → game/input/audio/save → rendering/ui`; avoid circular imports.
- `PreviewUI` remains the single DOM controller; renderer/game modules never query the DOM.
- Canvas 2D fallback stays an honest compatibility preview; do not fake playable 3D gameplay in 2D.
- Every browser-held resource (geometry, materials, textures, render targets, audio nodes, event listeners) needs an explicit teardown path and should be exercised when its screen or session exits.
- Any save schema change needs a version bump, migration/fallback logic and tests.
