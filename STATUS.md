# STATUS.md

## Phase 3–6 local review

The relay, Helix escort, aircraft damage effects and additional future enemies are integrated. The thirteen-chapter build was promoted to `main` on 2026-12-29 at the creator's direction and is live at <https://arnav27-22.github.io/incursion-2227/> (Validation and Pages deployment succeeded for commit `b158c60`). Orbital modes, the staged ECLIPSE encounter, three-core incursion, scripted descent and NEXUS finale are implemented. The walker geometry cache removed the GHOST PROTOCOL wave-spawn hitch (headless p99 446 ms → 34–65 ms) and the lower planet horizon was revised into a broad arc verified in fresh headless ORBITAL INTERCEPT, ECLIPSE LINE and live-site captures. Validation passes 673 checks, 101 Node tests pass and the Vite build passes. Live headless verification passed menu, settings, pause/resume/Continue and all 13 chapters loading and advancing through the public site with no console or page errors. See [progress](MASTER_PROGRESS.md), [capture notes](reports/final/README.md) and [release gates](RELEASE_CHECKLIST.md). Uninterrupted manual play, visible-GPU performance acceptance and final release approval remain open.

Earlier milestone notes follow.

## Phase 3 · orbital combat, expanded city and Cyborg avatar (local review branch)

**Local review branch `phase-2b-city-flight` — not promoted to `main`, not submitted to the competition.** The campaign now runs six chapters: FIRST CONTACT → BLACKOUT → FALLEN DISTRICT → LAST LAUNCH → BREAKING ATMOSPHERE → **ORBITAL INTERCEPT** (Phase 3). There is still no planetary collision, story cinematic, backend or multiplayer, and the creator's real-browser review/submission decisions remain open. Prior phase sections below are historical.

- 2B.14 **Expanded procedural city** (`CityExpansion.js`, wired from `City.js` before quadrant batching): six neon facade boards, two vertical blade signs, two overhead skybridges, three animated rooftop holo rings, twelve deeper distant skyline towers and six collidable market stalls in the chapter 0 district; four holo-ad pillars in chapters 1 and 3. All original canvas/primitive content; the creator-supplied CityRig 2.1 archive was inspected and **not** bundled (Cinema 4D-only, GFX-HUB redistribution licence, no web-exportable mesh). See `THIRD_PARTY_LICENSES.md`, `CREDITS.md` and `reports/phase-2b/README.md`.
- 2B.15 **Security Cyborg avatar** (optional, Settings → Avatar; AEGIS-7 stays the default): repacked glTF (`docs/assets/avatars/cyborg/cyborg.gltf` + `cyborg.bin` + 13 WebP maps, ~2.9 MB) loaded on demand through newly vendored `GLTFLoader`/`BufferGeometryUtils`/`SkeletonUtils` from Three.js r188 (MIT), with `CyborgModel.js` procedural animation layered on the supplied Mixamo `Take 001` clip. Works in Settings, the Armour Inspection viewer and ground missions (weapon sockets, muzzle/gear/jetpack attach, primary weapon hide/show). Model by fletcherkinnear on Sketchfab, CC BY 4.0; the proprietary `.ccAvatar` files are unused. Headless check: 23 meshes / 53,995 tris / 65 bones, live switch both ways, 0 console/page errors.
- 3.0 **ORBITAL INTERCEPT — chapter 6 orbital combat** (`OrbitalRules.js`, `OrbitalSession.js`, `Campaign.js`, `Settings.js`, `App.js`, `PreviewUI.js`): four fixed-step stages in low orbit (420 km) flying STRATOS-X1 — two interceptor waves (2 then 5 cumulative kills), two carrier shield nodes, then the exposed carrier core; 8 targets total. Reuses flight physics, STRATOS-X1, sky/planet and `FlightWorld`; adds an incursion carrier with point-defence turrets, targeting/lock, Q guided missile, shield, chase/cockpit camera, stage banners/checkpoints, orbital HUD copy, defeat/retry and a final victory result ("CARRIER DESTROYED"). Saving a BREAKING ATMOSPHERE victory now hands off directly into ORBITAL INTERCEPT; completing ORBITAL INTERCEPT marks the campaign complete (`completed:true`, `unlocked:5`, scores length 6). Save/settings keys remain `incursion2227.save.v1` / `incursion2227.settings.v1`; the validator and tests were extended (523 checks, 74 tests).

**Latest local checks:** `npm run validate` — 523 checks passed; `npm test` — 74 passed / 0 failed (includes new `tests/orbital.test.mjs` and the Settings avatar sanitise/parse case in `tests/gameplay.test.mjs`); `npm run build` — passed (single JS chunk 999.89 kB / 270.62 kB gzip, advisory only). Browser smoke on the local dev server (headless Chrome, Low tier, 1440×900): orbital chapter (locked → unlocked menu, cockpit + chase, defeat + checkpoint retry, all four stages, victory, persisted save, 0 console/page errors); flight victory → orbital handoff from a stage-2 flight checkpoint; city shots for chapters 0–3 (draw calls 76 / 59 / 71 / 89, triangles 48,942 / 32,984 / 32,668 / 34,964); orbital draw calls 66–86, triangles 10.5k–12.2k; Cyborg avatar switch in viewer and mission. During the long single-session campaign script re-run, the headless browser reached BREAKING ATMOSPHERE stage 2 (cloud deck) and then timed out on the 32 km climb under software rendering; the handoff was verified separately instead (see `reports/phase-3/README.md`). Only headless smoke evidence exists — no visible-browser GPU benchmark, pointer-lock or real-device pass yet.

**Evidence:** `reports/phase-2b/` (58 PNGs incl. campaign, bestiary, aircraft, mobile, Cyborg avatar, expanded city) and `reports/phase-3/` (16 PNGs incl. menu locked/unlocked, orbital stages, defeat, victory, handoff). Reports: `reports/phase-2b/README.md`, `reports/phase-3/README.md`.

## Phase 2B · city and atmospheric flight (historical bullets 2B.1–2B.13)

Approved for local review. Extend FIRST CONTACT through BLACKOUT, FALLEN DISTRICT, LAST LAUNCH and BREAKING ATMOSPHERE. Full orbital combat and planetary collision remain out of scope. Prior phase sections are historical.

- 2B.1 Rechecked Phase 2A at 8d64db0. Validation 371, tests 56 and build passed. Low reference 54 FPS headless, 49.95 visible with outliers. Removed unused CPU texture generation from joint batching.

- 2B.2 Added v1-compatible campaign records, validated objective indices, per-mission personal bests and sequential unlocks. Previous victories unlock Blackout.

- 2B.3 Added one-sector-at-a-time market, transformer yard, broken elevated road with lower gallery, and runway geometry using shared materials and quadrant batching.

- 2B.4 Added five weapon mechanisms, heat and ammunition, field and overdrive resources, guard direction, movement actions and rig poses. Browser controls and balancing remain to verify.

- 2B.5 Added scout flanking, sentinel cover steering, hunter rushes and heavy ground units with collision and line-of-sight checks.

- 2B.6 Scripted three relay defences, two ambushes, the maintenance rescue and exits. Retry restores the previous terminal approach and entering a new encounter refills ammunition.

- 2B.7 ATLAS-9 has ray-tested armour, generators and core. Breaking both armour nodes calls two support scouts. Damage to closed components is rejected.

- 2B.8 Added battery interlocks, power, guardian, blast-door controls and boarding states with collision and skip support.

- 2B.9 Built the STRATOS-X1 lofted airframe, panelled wings, cockpit, movable canopy, retractable gear, nozzles and flight surfaces.

- 2B.10 Implemented fixed-step thrust, lift, drag, roll, altitude, shield, impact and gear state. Flight input and instrumentation share the main game loop.

- 2B.11 Wired thrust, engine ignition, takeoff, target tracking, energy fire, guided shots, incoming fire and boost to a fixed-step flight session.

- 2B.12 Added aircraft-local scenery with runway release, altitude-dependent sky, debris, stars, satellites and two rendered worlds. Flight gates require altitude and cumulative kills.

- 2B.13 Added launch, lock, weapon, terminal, hydraulic and altitude-sensitive wind and engine synthesis. Connected menu progression and aircraft inspection.

## Phase 2A · 0.3.0 review branch

**Final local checks passed.** 371 validator checks, 56 Node tests and a successful Vite production build. Vite warned about the 834.72 kB minified JavaScript chunk (220.70 kB gzip). Pages still serves docs directly. The static subpath test recorded 54.0 / 49.0 / 28.67 average headless FPS at Low / Medium / High. Focused visible Low averaged 49.95 FPS. See PERFORMANCE_BUDGET.md for frame-time spikes and measurement limits.

The creator approved the ground-mission graphics pass. The deployed 0.2.0 record below is historical. No orbital mission, submission or production deployment is part of this branch.

- A. Reviewed the 32 Phase 1 captures, private reference and recorded 1440 × 900 baseline. Reproduced a duplicate declaration blocking boot.
- B–C. Merged stationary joint surfaces and kept the animated hierarchy. Low, Medium and High use 17,944, 24,520 and 52,216 suit triangles.
- D–F. Added a shared sky design, sunset reflections, district detailing, revised HQ and moving procedural planets.
- G–H. Repaired boot and implemented shoulder transitions, muzzle obstruction tests, movement poses, drone articulation, pooled impacts and spatial sound.
- I–J. Integrated the launch deck, inspection UI, expanded settings and per-frame counters. Verified menu, inspection and mission startup in Chrome.
- K. Automated aim cleared all waves and eight enemies. Verified replay, defeat, retry, return to menu and Continue after reload. See the [review report](reports/phase-2a/README.md) for evidence and limitations.

## Phase 1 archive

---

**Last verified:** 2026-12-27
**Current phase:** Phase 1 — First playable 3D combat mission — **COMPLETE**
**Competition status:** Not submitted. This is **not** the competition build. The *FIRST CONTACT* mission is the only playable content; there is no campaign, orbital combat, melee, backend, multiplayer or submission automation.

## Summary

INCURSION 2227 is now a playable third-person sci-fi combat slice running on the Phase 0 foundation (still a single static site in `docs/`, served from GitHub Pages, with Three.js `0.188.0` vendored and Vite `8.4.6` used for development/build checks only).

- **Cinematic main menu** over the existing procedural orbital backdrop: `PLAY GAME`, `CONTINUE` (only when a valid unfinished checkpoint exists), `SETTINGS`, `CONTROLS`, `MISSION INTEL` and `CREDITS`; every entry opens a real panel or starts real state. Deep navy / graphite / ivory / signal orange / energy cyan palette retained.
- **Playable mission `FIRST CONTACT`**: 3 waves, 8 drones (2 → 3 → 1 reinforced + 2 basics), a bounded 120 m × 120 m futuristic district around a fictional OpenAI research HQ (non-affiliation notice printed in-world and in the UI), third-person AEGIS-7 controller, health/energy/shield, VK-7 pulse rifle, energy shield, shockwave, drone enemy archetype, HUD, pause, victory, defeat, checkpoint retry, replay and return to menu.
- **AEGIS-7 procedural exo-frame**: original Three.js geometry with 22 named groups (worn ivory ceramic plates, carbon-black undersuit, copper-orange visor and diagonal markings, cyan helmet/jetpack strips, layered plates, utility belt, twin rear thrusters) and a procedural animation set (idle, walk, run, sprint, strafe, jump, land, dodge, aim, recoil, damage, shield, defeat). Development-only inspector at `?debug=character`.
- **Incursion Drone**: one detailed archetype (basic 60 HP / reinforced 160 HP) with state machine `Patrol → Detect → Approach → Aim → Telegraph → Attack → Reposition` plus `Damaged` and `Destroyed`, raycast line-of-sight, pooled plasma projectiles and (for the reinforced variant) a visible shield arc — no navigation library.
- **Settings & save**: versioned `localStorage` keys `incursion2227.settings.v1` and `incursion2227.save.v1` with sanitising, corruption/unavailable handling and documented defaults. Checkpoints are written at the start of each wave; victory clears the checkpoint and stores `completed: true` + `bestScore`; defeat keeps the checkpoint for Retry.
- **Input & mobile**: keyboard + mouse (pointer lock when available, drag-look fallback, sensitivity, aim zoom, recenter, reduced shake), plus touch controls (left joystick with edge-sprint, right-side look drag, Fire / Jump / Shield / Shockwave / Pause, multi-touch, `pointercancel` handling, safe-area insets) verified in touch emulation at 390×844 portrait and 844×390 landscape.
- **Audio**: original runtime-synthesised Web Audio SFX (oscillators + filtered noise, no sample assets), unlocked on the first real user gesture; verified `ready: false` before any gesture → `ready: true`, `state: "running"` after a real click, with no autoplay warning in the console.
- **Honest Canvas 2D fallback**: when WebGL2 is missing or fails, the orbital 2D backdrop is shown with a clear note. `PLAY GAME` is marked unavailable and shows a notice instead of pretending to be playable. `?renderer=2d&debug=character` shows a "needs WebGL2" notice.
- **Verification**: 35 new unit tests (48 total), extended validator (342 checks), final Vite sanity build, and a full headless-Chrome smoke pass (desktop, character viewer, touch, fallback, natural combat, shield absorption, settings/persistence, context loss/restore). Evidence screenshots are in `reports/phase-1/`.

## Verification snapshot

| Check | Result | Evidence |
| --- | --- | --- |
| `npm run validate` | **Passed — 342 checks** | `tools/validate.mjs`: structure, exact pins, syntax, relative references, gameplay markup hooks, copy checks, Pages readiness, secret-pattern scan; 0 failures. |
| `npm test` | **48 passed / 0 failed** | `tests/gameplay.test.mjs` (35), `tests/quality.test.mjs` (9), `tests/noise.test.mjs` (4); Node 24 built-in runner; ~1 s. |
| `npm run check` | **Passed** | `validate` followed by `test`; exit 0 (re-run after the touch-telemetry fix). |
| `npm run build` | **Passed** | 37 modules transformed in 0.91 s; JS 765.64 kB (gzip 198.28 kB), CSS 49.57 kB (gzip 10.80 kB), HTML 33.63 kB (gzip 7.67 kB), favicon 0.61 kB (gzip 0.36 kB). Expected >500 kB chunk-size advisory because Three.js is bundled into the sanity build. |
| Browser smoke — desktop flow (headless Chrome, 1440×900) | **Passed** | Menu + four panels without overflow; PLAY → wave 1 banner → plaza → shield → fire → pause → Return to Menu; character viewer (`?debug=character`); full mission to victory in 14.9 s → 8/8, 100/100 HP, score 2022, save `completed: true`; Replay Mission; full page reload → CONTINUE shown ("Wave 1 of 3 · checkpoint") and resumes wave 1; wave 2 reached; defeat via the session's own hit handler → wave-2 checkpoint kept, Retry Checkpoint resumes wave 2 with 3 drones. 0 console errors, 0 page errors. |
| Browser smoke — natural combat & controls | **Passed** | Idle soak with real drones: states observed detect, approach, aim, telegraph, attack, reposition, patrol; 12-damage hits reduced health 100 → 76 → 52 …; natural defeat at 16.8 s ("AEGIS-7 SIGNAL LOST", 0/8, 0/100, score 568, Retry shown, Replay hidden, wave-1 checkpoint kept). Earlier natural soak run defeated the idle player at 28.75 s (score 544). Real `E` hold absorbed two 12-damage hits (HP 100→100, shield 50→38→26, energy −3.6 per hit). Right-mouse aim FOV 64→46; sprint 7.2 m/s vs walk 4.4 m/s; dodge `F` moved 0.96→6.73 m in 140 ms; mouse drag look and `R` recenter; hidden-tab simulation pauses with honest copy; resize 1024×640 kept internal 864×540, no overflow. |
| Browser smoke — settings, save, panels, Escape | **Passed** | Toggles persisted under `incursion2227.settings.v1`; quality change from pause rebuilt the renderer (canvas replaced) and restarted the wave from its checkpoint; corrupted storage reset to defaults with warning text; reload without debug flags restored saved settings; panels fit at 1440×900 (settings 646 px, controls 603 px, intel 646 px, credits 500 px) with internal scrolling only; Escape closes panels, pauses and resumes once (P toggles pause only while playing). |
| Browser smoke — touch (390×844 DPR 2, 844×390) | **Passed** | Multi-touch joystick + Fire + look drag simultaneously (player moved, energy drained, camera rotated); release resets held input; Shield hold raises/drains/releases; Jump lifted the player (peak 0.91 m); Shockwave started cooldown (5.7 s shown) and spent energy; Pause/Resume and pause→menu work in portrait and landscape; debug telemetry hidden on touch even with `?debug=stats`; no horizontal overflow; 0 console/page errors. |
| Browser smoke — Canvas 2D fallback | **Passed** | `?renderer=2d` desktop and mobile: Canvas 2D / Compatibility, PLAY marked unavailable and notice shown when clicked, CONTINUE hidden, no overflow. WebGL disabled via flags → automatic Canvas 2D fallback with honest "WebGL2 is not available" note. `?renderer=2d&debug=character` shows the needs-WebGL2 notice. |
| Browser smoke — context loss/restore | **Passed** | `WEBGL_lose_context.loseContext()` while playing paused the mission with pause copy "The graphics context was interrupted. Resume once rendering has recovered." and a toast; `restoreContext()` fired `webglcontextrestored`, cleared the flag, showed "Graphics context restored.", and Resume returned to wave 1 with 2 drones and working keyboard movement; 0 console/page errors. |
| Performance smoke (headless Chrome, see caveat) | **Measured** | 1440×900, `?debug=stats&quality=<tier>&adaptive=0`: Low (864×540) gameplay average 47.6 fps (min 27.9, median 52.5); Medium (1152×720) average 51.5 (min 26.6, median 54.3); High (1440×900) average 40.0 (min 24.0, median 41.1). Low-tier scene: 249 draw calls, 8,312 triangles, 256 geometries, 16 textures. Adaptive run at High stepped render scale 1.0 → 0.9 → 0.8 → 0.75. Zero console/page errors in every tier. |
| Evidence screenshots | **Captured (32 PNGs)** | `reports/phase-1/01-main-menu.png` … `30-defeat-natural.png` plus `12b-pause-context-held.png`; listed in `TESTING.md`. |
| Git repository | **Committed & pushed** | `main` pushed without force: Phase 1 feature commit `257d3a1776e0bebd1528deb76233d35334a633c0` (`feat: implement first playable third-person combat mission`) followed by touch-telemetry fix `da2f1ed89c85aa3d6e6433b01e21e86cad7b3b7a` (`fix: hide debug telemetry dock on touch layouts`), plus the documentation follow-up. Author `ARNAV PAGARE <238826954+arnav27-22@users.noreply.github.com>`. |
| Remote repository | **Verified** | <https://github.com/arnav27-22/incursion-2227> — remote `main` resolved to `257d3a1…` and then `da2f1ed…` via the GitHub REST API. |
| GitHub Actions `Validation` | **Passed** | Run [`52137506618`](https://github.com/arnav27-22/incursion-2227/actions/runs/52137506618) for `257d3a1`: `completed` / `success`. Run [`52138121866`](https://github.com/arnav27-22/incursion-2227/actions/runs/52138121866) for `da2f1ed`: `completed` / `success`; all steps passed (install, validate 342 checks, 48 unit tests, Vite build). Read-only `contents: read` retained. |
| GitHub Pages | **Live & verified** | Pages build for `da2f1ed` reported `built` at `2026-12-27T16:32:18Z` (33.6 s). Live URL HTTPS 200 (`index.html` 33,729 bytes, title and Phase 1 menu copy present); all 50 published files returned 200 with correct MIME types for content files. Live headless smoke on `da2f1ed`: desktop menu → PLAY → move/fire → pause/resume → menu with CONTINUE → reload → CONTINUE resumes; Canvas 2D gate; 390×844 touch → landscape with hidden telemetry; 0 console/page errors, no overflow. Details in `TESTING.md` §7.1 and `DEPLOYMENT.md` §6.2. |

> Headless Chromium figures are smoke evidence from a single laptop session, not a real-GPU benchmark or a cross-browser guarantee. The performance runs used headless Chrome 159 on the baseline machine with an ANGLE D3D11 AMD Radeon adapter string; a visible-window GPU benchmark has not been performed. See `PERFORMANCE_BUDGET.md` and `TESTING.md` for environment, raw numbers and caveats.

## Phase 1 feature map

| Area | Implemented in Phase 1 |
| --- | --- |
| App shell | `App.js` state machine `boot → menu → playing ↔ paused → result`, plus `character` (dev viewer) and `error`; one WebGL renderer; menu backdrop is the retained `DevScene`; `GameSession` is created lazily per mission and disposed on exit. |
| Menu | `PLAY GAME`, `CONTINUE` (conditional), `SETTINGS`, `CONTROLS`, `MISSION INTEL`, `CREDITS`; all functional, keyboard-focusable and Escape-closable. No fake buttons, loading bars or placeholder telemetry. |
| District | `City.js`: 120 m × 120 m district; fictional OpenAI research HQ with on-building "FICTIONAL DEPICTION — NOT AFFILIATED WITH OPENAI" sign; skyscrapers, roads, sidewalks, crosswalks, streetlights, barriers, parked vehicles, rooftop equipment, antennas, gates, energy pylons, skyline, haze and sunlight; procedural canvas textures, shared materials, instanced street furniture; collision footprints stored separately from visuals. |
| Player | Health 100, Energy 100, Shield capacity 50; walk 4.4 m/s, sprint 7.2 m/s, jump 7.4 m/s (gravity 21 m/s²), dodge `F` (12.5 m/s, 0.22 s, 0.85 s cooldown, 0.34 s invulnerability). Bounded to ±59 m. |
| Weapon | VK-7 Pulse Rifle: hitscan, 20 damage, 0.16 s cooldown, 72 m range, 4 energy per shot, tighter spread while aiming (FOV 64 → 46), recoil animation, muzzle flash, pooled tracers/impacts, hit marker, cooldown/energy feedback. |
| Shield | Hold `E` / touch SHIELD: absorbs damage before health, drains 9 energy/s while raised and 0.3 energy per point absorbed; shield capacity regenerates 14/s after 2.8 s without damage; cannot regenerate while raised; collapses cleanly when shield or energy reaches zero. |
| Shockwave | `Q` / touch SHOCK: 25 energy, 6 s cooldown, 7.2 m radius, 45 damage to drones in range, expanded ring effect. |
| Drones | One archetype, two specs: basic (60 HP, 4.4 m/s, 12 damage, 1.95 s cooldown, 0.8 s telegraph, 22 m/s projectile, 100 score) and reinforced (160 HP, 3.3 m/s, 18 damage, 2.25 s cooldown, 1.0 s telegraph, 26 m/s projectile, 250 score). Nine states, LOS checks, damage applied once per hit id, death explosion and score credit. |
| Mission `FIRST CONTACT` | Wave 1: 2 basic; Wave 2: 3 basic from south/east/west; Wave 3: 1 reinforced + 2 basic. Total 8. Score = drone score + `round(health × 5)` + `max(0, 300 − floor(seconds)) × 2`. Victory screen shows mission time, enemies defeated, remaining health, score with breakdown, save note and best score, Replay Mission and Return to Menu. Defeat screen shows the same stats, checkpoint note, Retry Checkpoint and Return to Menu. Only `FIRST CONTACT` exists — no future mission is selectable. |
| HUD | Health / Shield / Energy bars, objective title and wave line, hostiles remaining, mission clock, crosshair with aiming state and hit confirmation, shockwave cooldown chip, Pause button, directional damage indicators, contextual hints. Debug telemetry only with `?debug=stats` or `?debug=1` (hidden on touch). |
| Settings | Graphics quality `auto/low/medium/high`, master and SFX volume, look sensitivity (0.25–3), camera shake, reduced motion, touch aim assist, fullscreen button. In-app quality change rebuilds the renderer and restarts the current wave from its checkpoint (stated in the UI). |
| Persistence | `incursion2227.settings.v1` and `incursion2227.save.v1`; validation/sanitising on read, graceful fallback when storage is missing, full or corrupt. |
| Audio | `AudioEngine.js`: original runtime-synthesised SFX cues (rifle, enemy rifle, impact, hit confirm, jump, dodge, shield on/hit/break, shockwave, player hit, explosion, low-health, drone alert/hum, wave start, victory, defeat, UI/menu); master/SFX buses; muted while paused; lazy unlock on first real gesture. No sampled or recorded audio. |
| Touch | `Input.js`: joystick with dead zone and edge sprint, right-side look drag, Fire/Jump/Shield/Shockwave hold/tap buttons, multi-pointer tracking, `pointercancel`/`lostpointercapture`/blur resets, safe-area-aware layout in `responsive.css`. |
| Fallback | Canvas 2D compatibility mode retained; 3D gameplay is gated honestly. |

## Performance snapshot (headless Chrome, baseline laptop)

Environment: `HeadlessChrome/159.0.0.0`, Windows 11, 2 logical cores, `deviceMemory` hint 4, WebGL2 via ANGLE D3D11 `"AMD Radeon(TM) Graphics (0x000015D8)"`, 1440×900 DPR 1, `?debug=stats&quality=<tier>&adaptive=0`. Runs measured with the player moving and firing; treat as smoke measurements, not a visible-display benchmark.

| Tier | Internal frame | Menu average | Gameplay average | Gameplay min / median |
| --- | --- | --- | --- | --- |
| Low | 864×540 | 58.2 fps | 47.6 fps | 27.9 / 52.5 fps |
| Medium | 1152×720 | 59.5 fps | 51.5 fps | 26.6 / 54.3 fps |
| High | 1440×900 | 57.4 fps | 40.0 fps | 24.0 / 41.1 fps |

Low-tier scene counters during gameplay: 249 draw calls, 8,312 triangles, 256 geometries, 16 textures. Adaptive scaling at forced High stepped render scale 1.0 → 0.9 → 0.8 → 0.75 (1080×675) over an 11-second manual-throttled run; frame rate samples were noisy (27–59 fps) and are not a stability guarantee.

## Deployment details

- **Pages URL:** <https://arnav27-22.github.io/incursion-2227/>
- **Source:** `main` branch, `/docs` folder, native GitHub Pages build (`build_type: legacy`), `.nojekyll`, no custom domain. The `Validation` workflow is read-only and does not deploy.
- **Phase 1 feature commit:** `257d3a1776e0bebd1528deb76233d35334a633c0` — `feat: implement first playable third-person combat mission`.
- **Follow-up fix commit:** `da2f1ed89c85aa3d6e6433b01e21e86cad7b3b7a` — `fix: hide debug telemetry dock on touch layouts` (live smoke on `257d3a1` caught the telemetry dock still rendering on touch with `?debug=stats`; the CSS fix hides it under `.app.is-touch`, re-verified locally and on the live site).
- **Actions / Pages verification:** green `Validation` runs `52137506618` (`257d3a1`) and `52138121866` (`da2f1ed`); Pages `built` for `da2f1ed` at `2026-12-27T16:32:18Z`; live smoke on `da2f1ed` recorded in `TESTING.md` §7.1 and `DEPLOYMENT.md` §6.2. Subsequent documentation-only commits do not change the verified `docs/` tree.

## Environment and hardware summary

- Windows 11 Home Single Language 10.0.26300 (PowerShell 5.1 shell)
- AMD Athlon Silver 3050U — 2 cores / 2 threads
- 5.9 GB RAM total
- AMD Radeon Graphics (integrated)
- Node `24.18.0`, npm `11.17.0`, Git `2.56.0.windows.4`, Python `3.12.10`; Chrome (HeadlessChrome/159) and Edge installed; GitHub CLI (`gh`) absent (Git Credential Manager and REST API used)
- Authenticated GitHub account: `arnav27-22` (ID `238826954`)

## Dependencies and footprint

- Runtime dependency: `three@0.188.0` (MIT), vendored to `docs/vendor/three/three.module.min.js` — 758,415 bytes raw / 188,016 bytes gzip, SHA-256 `d2c757ea8c97233b3d6cdc752223541e10058fc7e87cbc56e6449716fdeb6af1`, licence banner retained, `LICENSE.three.txt` copied. **No dependency was added in Phase 1**; no new licence review is needed.
- Dev dependency: `vite@8.4.6` (MIT), Node `>=22.12.0`; used only for dev server and local build sanity.
- Install footprint: 17 installed packages, `node_modules/` ~59.9 MB. Lockfile committed; exact pins. Package version bumped to `0.2.0` for the Phase 1 milestone.
- Total `docs/` static payload: 50 files, ~1.21 MB raw (including the 758 KB vendored Three.js); source JS (excluding vendor) 27 files / ~366 KB; CSS ~68 KB. No external network requests, fonts or media at runtime.
- Research-only repositories and decisions: see `DEPENDENCY_PLAN.md`.

## Preview links and diagnostics

- Local dev: `npm run dev` → <http://127.0.0.1:5173/>
- Live Pages: <https://arnav27-22.github.io/incursion-2227/>
- `?quality=low|medium|high` — force quality tier (an explicit choice in Settings supersedes the URL override).
- `?renderer=2d` — force Canvas 2D compatibility preview.
- `?adaptive=0` — disable adaptive render scale.
- `?debug=character` — development-only AEGIS-7 inspector (front/rear/left/right/360°, poses); exposes `window.__INCURSION_DEBUG__`.
- `?debug=stats` (or `?debug=1`) — show debug telemetry, expose `window.__INCURSION_DEBUG__` and enable the `is-debug` layout.

## Files and deliverables

- Root docs (20): unchanged set, all revised for Phase 1 where affected (`STATUS.md`, `CHANGELOG.md`, `README.md`, `ROADMAP.md`, `ARCHITECTURE.md`, `GAME_DESIGN.md`, `CHARACTER_DESIGN.md`, `PERFORMANCE_BUDGET.md`, `TESTING.md`, `KNOWN_ISSUES.md`, `CREDITS.md`, `DEPLOYMENT.md`, `DEVELOPMENT.md`, `AGENTS.md`, `ASSET_PIPELINE.md`, `GRAPHICS_PIPELINE.md`, `STORY.md`, `CONTRIBUTING.md`, `DEPENDENCY_PLAN.md`, `THIRD_PARTY_LICENSES.md`).
- Config/tooling: `package.json` (`0.2.0`), `package-lock.json`, `vite.config.js`, `.github/workflows/validation.yml`, `tools/validate.mjs`, `tests/quality.test.mjs`, `tests/noise.test.mjs`, `tests/gameplay.test.mjs`.
- Preview site: `docs/index.html`, `docs/.nojekyll`, `docs/favicon.svg`, four CSS files, `docs/js/{main,core/*,rendering/*,fallback/*,ui/*,utilities/*,game/*}`, two shader modules, vendored Three + licence, reserved `docs/assets/*` folders.
- Evidence: `reports/phase-0/*.png` (4), `reports/phase-1/*.png` (32), `references/Incursion-Suit.png` (creator-supplied AEGIS-7 visual reference, kept untracked and not deployed).

## Blockers and known gaps

- No technical blocker for Phase 1. The full list of verified limitations is in `KNOWN_ISSUES.md`; the most important are:
  - **Final art/audio not present:** AEGIS-7, the drones, the district and all sound are original procedural/synthesised Phase 1 content; there is no GLB asset, texture file or recorded audio yet.
  - **Unverified in a real visible browser:** pointer-lock capture (headless Chrome never grants it; drag-look + click-to-fire were verified), fullscreen enter/exit (the button is wired and feature-detected, but headless declined the request), and visible-window GPU performance (all numbers above are headless smoke measurements).
  - **Not exercised:** real phones/tablets, Firefox, Safari, Edge separately, sustained 10-minute sessions, memory-leak profiling.
- Official Astra 6.3 Game Builders Challenge rules/deadlines remain unverified in this repository and are only needed before release/submission work.

## Next milestone: Phase 2 — Two-domain vertical slice (not started)

See `ROADMAP.md`. Phase 2 work must not start until the creator approves its scope. It would extend `FIRST CONTACT` into a short ground-to-orbit sequence, add enemy variety and a light objective/boss structure, integrate a final AEGIS-7 GLB with LODs and clips if the asset is ready, and measure Low-tier performance in a real visible browser.
