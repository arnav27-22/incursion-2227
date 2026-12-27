# Architecture

This document describes what actually exists in Phase 0 and the boundaries future phases should respect. Planned modules are labelled **planned**.

## 1. Architectural goals

- **Static-first:** the publishable artifact is plain HTML, CSS and ES modules in `docs/`. GitHub Pages serves it directly with no server runtime.
- **Relative-path safe:** every local URL works under `/incursion-2227/` on GitHub Pages as well as at a domain root.
- **Lightweight runtime:** one vendored runtime library (Three.js r188); no framework, bundler runtime or network dependency at page load.
- **Graceful degradation:** no WebGL2 means a clear Canvas 2D compatibility preview; unrecoverable errors produce an honest error panel with reload.
- **Testable logic:** quality and noise logic are pure ES modules importable by Node tests without a browser.
- **Bounded scope:** Phase 0 is a rendering bootstrap, not a game engine. Phase 1 adds gameplay in explicit modules behind stable boundaries.

## 2. System context

```text
Browser (desktop / mobile)
  ├─ docs/index.html + 4 stylesheets + favicon
  ├─ docs/js/main.js  (ES module entry, relative imports)
  │    └─ core/App.js  (lifecycle orchestrator)
  │         ├─ core/Capabilities.js     read-only browser probes
  │         ├─ core/QualityManager.js   tiers, caps, adaptive scale
  │         ├─ core/GameLoop.js         rAF loop, clamped dt
  │         ├─ ui/PreviewUI.js          DOM text/visibility/errors
  │         ├─ rendering/Renderer.js    Three.js WebGL2 bootstrap
  │         │    └─ vendor/three/three.module.min.js (r188)
  │         ├─ rendering/DevScene.js    orbital preview scene
  │         │    ├─ rendering/PlanetTexture.js + utilities/noise.js
  │         │    └─ shaders/{backdrop,atmosphere}.glsl.js
  │         └─ fallback/CanvasFallback.js  Canvas 2D compatibility preview
  └─ No network calls, cookies, localStorage or backend in Phase 0

Developer / CI
  ├─ Vite 8.4.6 dev server + build sanity check (Node >=22.12)
  ├─ tools/validate.mjs  (structure, pins, syntax, references, secrets)
  ├─ tests/*.test.mjs    (node --test, 13 tests)
  └─ .github/workflows/validation.yml  (validate + test + build)
```

Deployment target: `main` branch, `/docs` folder, native GitHub Pages build. The Vite `dist/` output is a verification artifact only.

## 3. Directory responsibilities

| Path | Responsibility |
| --- | --- |
| `docs/index.html` | Semantic page shell, canvas layers, masthead, hero, telemetry, loader, toast, error panel, `<noscript>`. |
| `docs/css/main.css` | Palette/typography tokens, reset, full-viewport layers, shade overlays, visibility helper. |
| `docs/css/menu.css` | Masthead, hero title, facts, footer, fatal error panel and entry animations. |
| `docs/css/hud.css` | Telemetry dock, loading overlay, toast, no-script panel. |
| `docs/css/responsive.css` | Breakpoint, short-landscape, touch and reduced-motion rules. |
| `docs/js/core/Capabilities.js` | URL option parsing and read-only probes (WebGL2, max texture size, Canvas 2D, memory/cores hints, pointer, reduced motion, Save-Data). |
| `docs/js/core/QualityManager.js` | Tier profiles, conservative tier selection, resolution math, adaptive scale controller. |
| `docs/js/core/GameLoop.js` | `requestAnimationFrame` loop with start/stop and delta clamped to 0.1 s. |
| `docs/js/core/App.js` | Boot orchestration, renderer/fallback selection, resize, visibility, context-loss, telemetry, error handling. |
| `docs/js/core/PreviewUI.js` | All DOM reads/writes for preview UI state and telemetry. |
| `docs/js/rendering/Renderer.js` | `createRenderer` and `applyRendererResolution`; wraps Three.js `WebGLRenderer`. |
| `docs/js/rendering/DevScene.js` | Development orbital scene: camera, lights, backdrop, starfield, planet, atmosphere, rings, markers, moon, pointer parallax, disposal. |
| `docs/js/rendering/PlanetTexture.js` | Deterministic CPU generation of 2D canvas albedo and emissive maps, uploaded as `CanvasTexture`. |
| `docs/js/fallback/CanvasFallback.js` | 2D canvas compatibility vista: gradients, planet, rings, moon, markers, stars, twinkle, layout. |
| `docs/js/ui/PreviewUI.js` | Loader, telemetry, notices, error panel, renderer-mode copy. |
| `docs/js/utilities/noise.js` | Seedable RNG, 2D hash, 3D value noise, fBm, clamp/lerp/smoothstep. |
| `docs/shaders/backdrop.glsl.js` | Vertex/fragment GLSL strings for the full-screen space backdrop. |
| `docs/shaders/atmosphere.glsl.js` | Vertex/fragment GLSL strings for the additive atmosphere rim shell. |
| `docs/vendor/three/` | Vendored Three.js r188 ES module + MIT licence. |
| `docs/assets/*` | Reserved empty asset categories (`.gitkeep` only in Phase 0). |
| `tools/validate.mjs` | Zero-dependency validator. |
| `tests/` | Node built-in unit tests for quality/noise logic. |
| `reports/phase-0/` | Real screenshots of the Phase 0 preview. |
| `references/`, `reports/` | Reserved locations (references currently empty). |

## 4. Boot sequence

1. `docs/js/main.js` imports `App` and calls `new App(document).init()`.
2. `App` parses URL options through `parseOptions(window.location.search)`:
   - `quality`: `low`, `medium` or `high` (anything else ignores the override),
   - `renderer`: `'2d'` only when `renderer=2d`, otherwise `'auto'`,
   - `adaptive`: `false` only when `adaptive=0`.
3. `PreviewUI` binds the error-panel reload button and shows "Checking browser graphics capabilities".
4. After one animation frame (so the loader can paint), `detectCapabilities()` runs read-only probes. The temporary WebGL2 probe context is released with `WEBGL_lose_context`.
5. `resolveQualityTier(...)` picks a tier: URL override → Save-Data → constrained hardware (memory ≤ 4 GB, cores ≤ 2, or max texture < 4096) → high-end (≥ 8 GB, ≥ 8 cores, ≥ 8192 texture, fine pointer) → otherwise medium.
6. A `QualityManager` holds the profile and adaptive scale.
7. Renderer selection:
   - If `renderer=2d` or WebGL2 is unavailable, start `CanvasFallback`.
   - Otherwise try `createRenderer` and `DevScene`; on any startup error, dispose partial WebGL resources and try `CanvasFallback` if Canvas 2D exists, otherwise rethrow.
8. Lifecycle handlers are attached, the initial synchronous frame is drawn, `PreviewUI.markReady()` transitions `#app[data-state="ready"]`, the loader fades out and the `GameLoop` starts.
9. Any uncaught boot/frame error goes to `App._fail`, stops the loop, logs the technical error to the console and shows a friendly error panel with a reload button.

## 5. Rendering architecture

### 5.1 WebGL2 path

- `createRenderer(canvas, profile)` constructs `THREE.WebGLRenderer` with `antialias: profile.antialias`, no stencil, no premultiplied alpha and no preserved drawing buffer. Low tier uses `powerPreference: 'default'`; other tiers use `'high-performance'`.
- Colour pipeline: `outputColorSpace = SRGBColorSpace`, `toneMapping = ACESFilmicToneMapping`, exposure `1.12`; clear colour is `#030812`.
- Shadows are disabled. WebGPU is not initialised.
- `applyRendererResolution` calls `renderer.setPixelRatio(pixelRatio)` and `renderer.setSize(cssWidth, cssHeight, false)`. CSS controls the canvas display size, so resolution changes do not alter layout.
- `DevScene` owns all scene objects and resources. It has no DOM access except creating 2D canvases for procedural maps/sprites through `document.createElement('canvas')`.

Scene contents:

| Object | Geometry / material | Notes |
| --- | --- | --- |
| Backdrop | Plane 2×2, custom ShaderMaterial | Full-screen procedural space gradient; `depthTest`/`depthWrite` off; follows no camera explicitly but drawn at far depth with renderOrder -10. |
| Hemisphere light | Cool fill `#7db7ff` / dark ground, 0.62 | Soft ambient separation. |
| Key + rim lights | Warm directional `#ffe2bd` 2.65; cyan directional `#39e6ff` 1.35 | No shadows. |
| Starfield | `Points`, count from tier, seeded distribution, additive sprite material, vertex colours | Seed 2227; frustum culling off. |
| Planet | Sphere radius 2.0, geometry from tier; `MeshStandardMaterial` with albedo, emissive, bump-from-albedo | Maps generated deterministically by `createPlanetTextures(renderer, w, h, 2227)`. |
| Atmosphere | Back-side sphere radius 2.13, additive custom shader | Rim colour blends cyan/warm based on light direction; slight intensity pulse. |
| Rings | Three flat additive `RingGeometry` bands in `ringPlane` | Orange and cyan accents; `ringSegments` from tier. |
| Orbital markers | Two small emissive spheres orbiting ring plane | Orange and cyan. |
| Moon | Sphere radius 0.185, geometry from tier, ivory standard material | Orbits in an inclined plane; scaled down in portrait to stay in frame. |

Camera and layout:

- Perspective camera, vertical FOV 36°, near 0.1, far 140, base position `(0, 0.45, 9.6)`, looking near origin.
- `resize(width, height)` sets aspect and repositions/scales the orbital system by aspect: portrait (`< 0.9`) centers it lower and smaller; mid aspect (`< 1.45`) shifts right moderately; wide aspect shifts right `(1.55, 0.02)`.
- Pointer movement sets a normalized target in `[-1, 1]`; camera offset is smoothed exponentially (`1 - exp(-dt * 2.6)`) with amplitudes 0.38 x and 0.22 y. Disabled when `prefers-reduced-motion` is set.
- Reduced motion scales orbital rotation/shader time to 25% in WebGL and 30% in Canvas fallback.

### 5.2 Canvas 2D path

`CanvasFallback` owns the hidden `#fallback-canvas`; `PreviewUI.setRendererMode` hides `#viewport`, shows the fallback canvas and updates the eyebrow/note/telemetry copy. It draws an original stylised planet with gradients, clipped continent shapes, cloud strokes, terminator shading, rim arcs, three elliptical orbit rings with front/back depth ordering, a moon, two orbiting markers, and seeded twinkling stars. Internal DPR is capped at 1.5. It is a compatibility preview only, not the 3D pipeline.

### 5.3 Disposal

- `DevScene.dispose()` traverses the scene, collects geometry, materials and textures, disposes each and clears the scene.
- `App._disposeWebGL()` detaches context listeners, disposes the scene, disposes the renderer and calls `forceContextLoss()` in a try/catch.
- `CanvasFallback.dispose()` resets the transform and clears its canvas. Note: the fallback instance is only created when selected; teardown is provided for future state transitions.

## 6. Quality and adaptive resolution

Profiles are defined in `QualityManager.js` and documented in `PERFORMANCE_BUDGET.md`. Key rules:

- `computeEffectivePixelRatio` = `min(devicePixelRatio, maxPixelRatio, maxInternalHeight / viewportHeight) * renderScale`, floored at 0.35, with `renderScale` clamped to `[minRenderScale, 1]`.
- Internal frame is `round(cssWidth * pixelRatio) × round(cssHeight * pixelRatio)`.
- Adaptive controller uses 1-second windows. It ignores the first two warm-up windows, ignores frames with `dt <= 0`, non-finite `dt` or `dt > 0.25`, drops scale by 0.10 when measured fps is below 86% of target (down to `minRenderScale`), and raises scale by 0.05 after four consecutive windows above 115% of target.
- `App` receives `true` from `quality.recordFrame(dt)` only when scale changed, then reapplies pixel ratio. Viewport/CSS size is untouched.

## 7. Lifecycle and failure handling

| Event | Behaviour |
| --- | --- |
| Window resize / orientationchange | rAF-debounced `_resizeNow()`; resets FPS counters and refreshes telemetry. |
| `visibilitychange` hidden | Stops the rAF loop. |
| `visibilitychange` visible | If running and context not lost, resizes, resets counters, restarts loop. |
| `webglcontextlost` | `preventDefault()`, sets `contextLost`, stops loop, shows non-blocking notice waiting for restore. |
| `webglcontextrestored` | Clears flag, shows brief "restored" notice, resizes and restarts loop if state is running and tab visible. |
| Frame/update exception | Caught in `_onFrame`, `_fail` stops loop and shows error overlay. |
| WebGL2 renderer startup failure | Disposes partial WebGL state, tries Canvas 2D fallback; error overlay only if both fail. |
| `CanvasFallback` ctor failure | Propagates to `_fail`; error overlay with reload. |

FPS telemetry is informational: frames/dt over a 0.5 s window, refreshed on screen roughly every 0.55 s. It reports actual observed frame rate, not a target.

## 8. Data, state and persistence

- Phase 0 keeps all state in memory. No cookies, `localStorage`, IndexedDB, network requests or analytics exist.
- URL parameters are the only input.
- Future save data (planned): separate namespaced, versioned keys such as `incursion2227.settings.v1` and `incursion2227.save.v1`, with validation and fallback on parse errors. Any schema change requires migration and tests.

## 9. Build and tooling architecture

- `vite.config.js` sets `root: 'docs'`, `base: './'`, `publicDir: false`, development host `127.0.0.1:5173`, preview host `127.0.0.1:4173`, build `outDir: '../dist'`, target `es2022`, no source maps.
- Vite dev serves `docs/` directly. The build bundles the app into self-contained JS/CSS under `dist/` (observed ~579 KB JS / ~146 KB gzip, mostly Three.js) as a sanity check. `dist/` is neither required for nor used by GitHub Pages.
- Three.js is vendored by bundling `node_modules/three/build/three.module.js` with Rolldown into one minified ES module, keeping a licence banner. See `DEVELOPMENT.md` for the exact command and SHA-256.
- `tools/validate.mjs` is zero-dependency and enforces required files, exact dependency pins, Node engine requirement, JS syntax via `node --check`, local HTML/CSS/module references, index markup hooks, Pages readiness, workflow contents, relative base config and a basic secret-pattern scan.
- Unit tests run with `node --test`; pure modules must not import DOM-dependent code.

## 10. Planned Phase 1 module boundaries

Keep additions small and separated; do not turn `App.js` into a monolith.

```text
docs/js/
  core/App.js              lifecycle only
  core/GameLoop.js         existing fixed/clamped loop (reuse)
  game/Game.js             planned: title/play/pause/result state machine
  game/World.js            planned: mission entities, update(dt), render hooks
  game/PlayerController.js planned: movement intent + physics/collision
  game/Combat.js           planned: attacks, health, cooldowns, damage events
  game/Enemies.js          planned: state machines (Drone first)
  input/InputManager.js    planned: keyboard/mouse/touch/gamepad normalisation
  audio/AudioManager.js    planned: Web Audio graph, unlock, buses, cues
  save/SaveManager.js      planned: versioned localStorage, migration, validation
  ui/GameUI.js             planned: title, pause, HUD, result (real actions only)
  assets/AssetLoader.js    planned: GLB/texture/text loading, cache, fallback
```

Rules for Phase 1+:

- Simulation/combat/state modules stay free of DOM and Three.js imports where possible so they can be unit-tested in Node.
- One-way dependencies: `core → game/input/audio/save → rendering/ui`; avoid circular imports.
- `PreviewUI` remains responsible for preview boot/fallback; game UI uses its own module and replaces the preview chrome only after the game starts.
- Canvas 2D fallback should clearly state that 3D gameplay needs WebGL2; do not fake playable 3D gameplay in 2D.
- Every browser-held resource (textures, buffers, audio nodes, event listeners) needs an explicit teardown path.
