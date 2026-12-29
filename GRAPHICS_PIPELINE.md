# Graphics Pipeline

## Phase 3–6 local review

Earth combines a local land mask, procedural terrain colour, drifting clouds, reflected sunlight, city lights and a limb glow. FlightWorld shares the coastline texture between planets. The horizon globe below the aircraft uses its own 96 × 64 sphere and ramps down and wider with altitude so its limb stays below the aircraft and opens into a broad arc at orbital altitude; a per-material `dim` uniform (0.8 on the horizon globe) keeps the cloud deck from washing out the lower HUD. ECLIPSE uses instanced armour. Descent renders the existing district and aircraft in real time. Planet positions and timing are cinematic approximations.

Earlier milestone notes follow.

## 0.3.0 graphics changes

The title and mission use buildSkyAndLights with procedural cloud noise, analytic planet shading and a generated reflection probe. The title uses two spheres and a separate lightweight skyline. The mission uses one incurring world behind the district. Low uses projected contact shading. Medium and High enable directional shadow maps by default. The renderer uses ACES and sRGB. No bloom pass is active.

AEGIS-7 uses local joint batches with linear colour and surface coefficients. The visor remains separate. Each animated pivot updates independently. The optical shield uses a view-angle shader and animated bands. There is no screen-space refraction. The sections below describe the previous version.

---

This document covers the visual identity and the implemented rendering pipeline — the retained Phase 0 orbital foundation and the Phase 1 gameplay/HUD layer — plus planned future stages. Everything marked implemented exists in `docs/`; everything else is a plan.

## 1. Visual identity

INCURSION 2227 uses a cinematic deep-space palette with warm human accents and cool energy accents.

| Token | Hex | Role |
| --- | --- | --- |
| `--navy-950` | `#02060f` | Deepest background, vignette, selection text |
| `--navy-900` | `#030812` | Page background, renderer clear colour |
| `--navy-800` | `#061221` | Elevated navy surfaces |
| `--navy-700` | `#0a2138` | Secondary navy accent |
| `--ivory` | `#f3ead8` | Primary text, hero "INCURSION" title, moon, ceramic armor |
| `--ivory-dim` | `#c4bba9` | Secondary copy, footer links |
| `--orange` | `#ff7a1a` | Signal orange: year "2227", phase dot, orbit ring, warning accents |
| `--orange-soft` | `#ffab6d` | Warm gradient highlights, error kicker |
| `--cyan` | `#39e6ff` | Energy cyan: telemetry accent, atmosphere, player energy motif |
| `--cyan-soft` | `#9cefff` | Eyebrows, telemetry title, gradient highlight |

Typography uses system font stacks only: display `Bahnschrift / DIN Alternate / Franklin Gothic Medium / Trebuchet MS / Segoe UI`; body `Segoe UI / Helvetica Neue / Noto Sans / Arial`; mono `Cascadia Mono / SFMono-Regular / Consolas / Liberation Mono / Menlo`. No font files are downloaded.

Design direction:

- Left-weighted hero over a dark legibility veil; planet and orbit system to the right on desktop, centered below the hero on portrait.
- Thin, technical lines and mono micro-labels on the left-aligned composition; large, tightly tracked display title; orange year gradient (with solid orange fallback where background-clip text is unsupported).
- No fake game buttons, fake XP bars, fake countdowns or decorative telemetry. Every Phase 1 menu button opens a real panel or changes real state; the fatal error panel keeps its working "Reload preview" button.
- Phase 1 UI follows the same language: squared graphite panels with thin cyan/orange rules, mono uppercase micro-labels, ivory headings, orange for primary action and danger accents, cyan for player energy/shield. No glassmorphism decoration, emoji or invented telemetry.

## 2. Rendering stack — retained Phase 0 foundation (menu backdrop and fallback)

| Stage | Implementation |
| --- | --- |
| Canvas | `<canvas id="viewport">` for WebGL2; `<canvas id="fallback-canvas">` for Canvas 2D; both sized 100% of the fixed viewport with pointer events disabled. |
| Renderer | Three.js r188 `WebGLRenderer` via `Renderer.js`; antialias follows tier; stencil off; no premultiplied alpha; no drawing-buffer preservation; no shadows. |
| Colour management | `renderer.outputColorSpace = SRGBColorSpace`; `toneMapping = ACESFilmicToneMapping`; exposure 1.12; clear colour `#030812`. Procedural albedo/emissive maps set `colorSpace = SRGBColorSpace`. |
| Camera | Perspective, FOV 36°, near 0.1, far 140, base position `(0, 0.45, 9.6)`, look target `(0, -0.04, 0)`. |
| Lighting | Hemisphere (`#7db7ff` / `#02050c`, 0.62); warm key directional (`#ffe2bd`, 2.65) from `(5.2, 4.1, 6.2)`; cyan rim directional (`#39e6ff`, 1.35) from `(-5.0, 1.2, -3.8)`. |
| Backdrop | Custom full-screen `ShaderMaterial` plane, procedural navy/aurora/orange glow drift; no depth test/write; tone mapping off. |
| Starfield | `Points` with 64×64 radial-gradient canvas sprite, additive blending, vertex colours, seed 2227, tier-dependent count. |
| Planet | Sphere radius 2.0, tier-dependent segments, `MeshStandardMaterial` (roughness 0.89, metalness 0.04, emissive intensity 1.45, bump from albedo at 0.032). |
| Planet maps | CPU-generated 2D canvas albedo + emissive city-light maps from 3D value-noise fBm with domain warp, polar ice caps, bronze highlands, cloud veil; deterministically seeded (2227). |
| Atmosphere | Back-side sphere radius 2.13 with custom additive shader; cyan-to-warm rim based on key-light direction; subtle intensity pulse; tone mapping off. |
| Rings | Three additive `RingGeometry` bands (2.62–2.70 orange, 2.82–2.855 faded orange, 2.95–3.00 cyan), double-sided, no depth write, renderOrder 1–2. |
| Markers/moon | Two additive glowing markers orbit the ring plane; ivory moon radius 0.185 orbits in a separately inclined plane scaled down in portrait. |
| Motion | Planet/moon rotation, marker orbit, slow starfield drift, backdrop shader time, subtle atmosphere pulse, pointer camera parallax. Reduced-motion scales motion to 25% and disables parallax. |
| Post-processing | **None.** No bloom pass, SSAO, depth-of-field or FXAA in any phase so far. Glow is achieved with additive geometry/sprites and gradients. |
| 2D fallback | Procedural gradient planet, clipped continents, cloud bands, terminator, rim arcs, elliptical orbit rings with depth-ordered moon/markers, twinkling stars, warm upper-right glow. |

## 3. Frame flow (WebGL2)

1. `GameLoop._tick` computes `dt = clamp((now - last) / 1000, 0, 0.1)` and invokes `App._onFrame`.
2. `App` accumulates elapsed time and calls `DevScene.update(dt, elapsed)`:
   - updates rotations and shader uniforms scaled by reduced-motion factor;
   - exponentially smooths pointer coordinates; disabled under reduced motion;
   - repositions camera with small pointer offsets and looks at target.
3. `QualityManager.recordFrame(dt)` updates its 1-second window; if scale changed, `App` calls `applyRendererResolution` to reset pixel ratio and canvas backing size while CSS size stays fixed.
4. `DevScene.render(renderer)` calls `renderer.render(scene, camera)`.
5. `App` updates fps/telemetry counters; FPS is displayed after the first 0.5 s window and refreshed roughly each 0.55 s.

The synchronous first frame runs before the loader hides, so the first visible frame is already rendered.

In Phase 1 this exact backdrop (`DevScene`) is the main menu background when WebGL2 is available. During `playing`, `paused` and `result`, `App._onFrame` instead routes the frame to `GameSession`, which renders the mission scene with the same WebGL renderer and quality/adaptive-resolution settings.

### 3.1 Phase 1 mission rendering (implemented)

| Stage | Implementation |
| --- | --- |
| Renderer | Same `WebGLRenderer`, colour pipeline, quality tier and adaptive scale as the backdrop. No shadows, no post-processing. One renderer for the whole app. |
| Cameras | Third-person boom camera for AEGIS-7 (FOV 64 hip, 46 aiming; pitch clamp −0.32…1.02; boom shortened by `Collision.cameraBoomFraction` when blocked). No camera handed off to a second engine. |
| Lighting | `City.js` adds one hemisphere light plus a warm sun directional and a cool cyan rim directional — 2 non-ambient direct lights in the mission scene. |
| District | `City.js`: 120 m × 120 m ground, roads/sidewalks/crosswalks, skyline towers with procedural canvas facade textures, a landmark research HQ with an on-building "FICTIONAL DEPICTION — NOT AFFILIATED WITH OPENAI" sign, streetlights, barriers, parked vehicles, rooftop units, antennas, gates and energy installations; shared materials and instanced street furniture. Facilities are separate simple collision footprints, not render meshes. |
| AEGIS-7 | `AegisModel.js`: original chamfered/tapered `BufferGeometry` shells with worn ivory ceramic plates, carbon-black undersuit, copper visor and diagonal markings and cyan helmet/jetpack strips; 22 named groups, measured 138 meshes / 3,860 triangles in the viewer. `AegisAnimator.js` poses and blends procedural transforms (no skinning). |
| Incursion Drone | `DroneModel.js`: dark metallic armour, crimson emissive core, mechanical wings, rotating sensor ring, twin emitters, thruster glow; geometry and base materials shared, emissive state materials cloned per drone so telegraphs pulse independently. |
| Combat VFX | `Effects.js`: pooled additive sprites/meshes for tracers, muzzle flash, impacts, explosions, shockwave ring and shield bubble; drone telegraph beams. No second VFX runtime. |
| Camera/feedback | Recoil kick, hit marker on the HUD, directional damage indicators, shield flash, damage vignette; camera shake reduced or disabled by Settings/reduced motion. |
| HUD | DOM/CSS HUD in `docs/index.html` + `hud.css` driven from the real HUD snapshot (`PreviewUI.updateHud`): Health/Shield/Energy bars, objective/wave line, hostiles, clock, crosshair state, shockwave cooldown, Pause, damage indicators. |
| Debug telemetry | Only with `?debug=stats`/`?debug=1`: renderer, tier, internal frame, fps, draw calls, triangles, geometries, textures, live state and frame timing; hidden on touch. |

## 4. Layout behavior

- **Wide (`aspect >= 1.45`):** system offset right `(1.55, 0.02)`, scale 0.96; copy occupies left side behind the horizontal shade.
- **Medium (`0.9 <= aspect < 1.45`):** system offset right `clamp(0.8..1.3)`, scale 0.82; useful for portrait tablets/small windows.
- **Portrait (`aspect < 0.9`):** system centered at `(0, -0.72)`, scale 0.54; moon plane 0.64; copy sits above with a top-to-bottom shade so the planet appears in the band between hero copy and telemetry.
- **Canvas fallback:** planet center `(0.5w, 0.61h)` in portrait, `(0.69w, 0.52h)` in medium, `(0.665w, 0.52h)` in wide; DPR capped at 1.5.
- Breakpoints at 1120, 860, 640, 380 px width, plus short-height rules (`max-height: 700px`) for compact laptops and landscape phones. On short mobile landscape the eyebrow and hero facts are hidden to protect the title, note and telemetry.

## 5. Renderer quality tiers

Tier settings are defined in `docs/js/core/QualityManager.js`; see `PERFORMANCE_BUDGET.md` for the full table. Summary:

- **Low:** 30 fps target, 540 px internal height cap, DPR cap 1, no MSAA, 420 stars, 96 ring segments, 48×32 planet, 512×256 maps.
- **Medium:** 45 fps target, 720 px cap, DPR cap 1.25, no MSAA, 860 stars, 128 segments, 56×38 planet, 768×384 maps.
- **High:** 60 fps target, 1080 px cap, DPR cap 2, MSAA on, 1,400 stars, 160 segments, 72×48 planet, 1024×512 maps.

Adaptive scale lowers pixel ratio only, never CSS layout size. Query overrides exist for testing and diagnostics.

## 6. Colour, accessibility and motion

- Text colors were chosen for contrast on dark navy: ivory on `#030812`; muted copy kept for secondary information; orange used for large title/accents, not small body copy. Buttons use dark text on orange.
- Telegraphs pair colour with shape, motion and audio: drones show converging amber/red beam lines and a pulsing crimson core during `Telegraph`, a short rising alert cue plays, and the plasma bolt is visible in flight. Colour is never the only cue. (A dedicated colour-blind/grayscale verification pass is still outstanding — see `KNOWN_ISSUES.md`.)
- `:focus-visible` uses a 2 px cyan outline with 4 px offset.
- Reduced motion: CSS animations/transitions reduced to 0.01 ms and single iteration; loader orbit becomes static; hero entrance disabled; WebGL orbit motion slowed to 25%, no pointer parallax, no atmosphere pulse variation; Canvas fallback motion/shimmer slowed and twinkle held constant. The Settings "Reduced motion" toggle adds `is-reduced-motion` on the app root and sets the backdrop's reduced-motion flag; camera shake is separately controlled by the Camera shake setting.
- During loading, the loader blocks interaction and announces status via `role="status" aria-live="polite"`; ready sets `aria-busy="false"` and hides the loader after the fade. Errors use `role="alert"` and focus the reload button.
- No rapid strobing. Phase 1 audio is synthesized Web Audio (no audio files); Phase 0 had no audio.

## 7. Error, fallback and context-loss visuals

- **WebGL2 unavailable/fails:** page switches `.is-fallback`, hides `#viewport`, shows `#fallback-canvas`, updates eyebrow to "Compatibility mode · Canvas 2D" and the note to explain the requested fallback reason. Screen shade adjusts for readability. In Phase 1 the Canvas 2D menu stays usable for panels/credits, but `PLAY GAME` is marked unavailable with a notice that the 3D mission needs WebGL2, and `CONTINUE` is hidden. `?renderer=2d&debug=character` shows a "needs WebGL2" notice instead of the viewer.
- **Fatal error:** full-screen navy radial error panel replaces the preview, with a short explanation and one working "Reload preview" button.
- **Context loss (Phase 1):** `webglcontextlost` pauses an active mission with the pause copy "The graphics context was interrupted. Resume once rendering has recovered." and a toast "Graphics context interrupted. Waiting for the browser to restore rendering…"; the loop stops until restore. On `webglcontextrestored` a confirmation toast "Graphics context restored." appears and the player resumes from the pause menu into the current wave. Verified in headless Chrome (see `TESTING.md`).
- **No JavaScript:** `<noscript>` panel explains JavaScript is required.

## 8. Planned future graphics stages

Implemented in Phase 1 (kept here for traceability): pooled combat VFX (muzzle flashes, pulse bolts/tracers, impacts, hit sparks, shield bubble, shockwave ring); procedural district with emissive windows, haze/fog and skyline; DOM HUD driven by real game state; debug telemetry with `renderer.info` draw calls/triangles/geometries/textures.

Still not implemented:

- **GLB/glTF assets** with `AnimationMixer`, LOD selection by tier/camera distance, and shared material atlases (`ASSET_PIPELINE.md`, `CHARACTER_DESIGN.md`).
- **Blade trails, richer engine exhaust and authored VFX:** only procedural pooled effects exist now; no second VFX runtime unless justified.
- **Authored environment kit:** the district is procedural code with canvas facade textures; external textures/atlases and LOD meshes are not present.
- **Orbital mode:** bounded arena with planet backdrop reusing procedural/planet texture assets and starfield; readable movement markers.
- **Post-processing decision:** evaluate only if a simple bloom or vignette materially improves the look within Low-tier budgets. Any effect must be optional/disabled on Low and must not use an EffectComposer if a cheaper custom solution suffices.
- **HUD accessibility:** scalable HUD, colour-blind-verified telegraphs, captions for radio lines.
- **Extended performance instrumentation:** frame-time percentiles and asset memory in the debug overlay; currently the overlay reports instantaneous/damped fps plus `renderer.info` counters.

## 9. Review checklist for visual changes

- [ ] Matches navy / ivory / orange / cyan identity tokens and typography scale.
- [ ] Looks intentional at 1440×900, 1280×800, 390×844 and short landscape; no overflow/overlap.
- [ ] Low tier is tested or at least reasoned about; no accidental 4K textures, shadow maps or heavy shaders.
- [ ] Reduced-motion path works and no rapid flashing is introduced.
- [ ] Canvas fallback still works and is not visually misleading.
- [ ] No fake UI, placeholder counters, unlabeled non-functional buttons or invented telemetry.
- [ ] WebGL resources are disposed in teardown.
- [ ] Real screenshots captured after final changes; README/report images are actual outputs, not mockups.

## Orbital review follow-up

Helix shares three geometry batches. Stratos cycles two doors while firing, shows a scorched panel below 55 hull and loses exhaust symmetry below 28. FlightWorld adds a directional-lit moon. Reaper launches the existing two Viper slots from its bays in the convoy encounter. Bastion barriers weaken under fire and drop during the last second before a volley.
