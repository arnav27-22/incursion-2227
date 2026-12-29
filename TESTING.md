# Testing

## Thirteen-chapter campaign review

Validation, test, check and build were run separately. Latest review follow-up: validation passes **673 checks**, **101 Node tests** pass (including `tests/convoy.test.mjs` and `tests/future.test.mjs`), and the Vite production build passes with the same chunk-size advisory. [Browser scenarios and limitations](reports/final/README.md) cover accelerated progression, the refreshed 21-row Low headless frame sweep and separate checks of input, saves, context restoration and fallback. Open manual checks are in RELEASE_CHECKLIST.md.

Review follow-up verified in headless Chrome (Low tier, 1440 × 900, dev server): GHOST PROTOCOL frame profiling before/after the walker cache (p99 67 → 49 ms in the fine probe; 446 ms in the older sweep), refreshed all-chapter sweep with stable geometry counts on re-entry, and fresh ORBITAL INTERCEPT / ECLIPSE LINE captures showing the revised lower horizon. Details and caveats (desktop browser open during the sweep, headless renderer only) are in reports/final/README.md. Manual play, visible-GPU tiers, pointer lock/fullscreen and real touch/gamepad remain unverified here.

## Phase 2B / Phase 3 — local review branch checks (2026-12-28)

**Automated:** `npm run check` passed — validator **523 checks**, Node tests **74 passed / 0 failed** (new `tests/gameplay.test.mjs` case: avatar setting defaults to `aegis` and sanitises/parses `cyborg` only for known ids) (`tests/quality.test.mjs`, `tests/noise.test.mjs`, `tests/gameplay.test.mjs`, `tests/combat-art.test.mjs`, `tests/phase2a.test.mjs`, `tests/campaign.test.mjs`, `tests/flight.test.mjs`, `tests/orbital.test.mjs`). `npm run build` passed: single JS chunk 999.89 kB (gzip 270.62 kB), CSS 52.12 kB (gzip 11.54 kB), HTML 40.50 kB (gzip 8.75 kB), plus the emitted `cyborg-*.gltf` asset; chunk-size advisory only.

**Headless Chrome browser smoke** (isolated profiles via DevTools, local Vite dev server, 1440×900, Low tier unless noted; scripts kept outside the repository). Evidence in `reports/phase-2b/README.md` and `reports/phase-3/README.md`.

| Check | Result |
| --- | --- |
| Phase 2B.1–2B.13 campaign, bestiary, weapons, aircraft inspection, mobile/touch landscape+portrait, flight defeat/retry, performance samples | Previously verified on this branch; captures in `reports/phase-2b/` (00–52). Not re-run in full after Phase 3. |
| Screen audit + full ground/atmosphere campaign (earlier run this branch) | Passed end-to-end before Phase 3: ch0→1, ch2→3, boss kill, boarding→ch4 flight, save `{completed:true, unlocked:5, chapter:null}`, 0 console/page errors. |
| Phase 2B.14 expanded city (chapters 0–3) | Passed: no console warnings/errors or page errors; colliders 75 / 43 / 30 / 34 (incl. 6 stalls in ch0, 4 holo pillars in ch1/ch3); draw calls 76 / 59 / 71 / 89 and triangles 48,942 / 32,984 / 32,668 / 34,964 (Low tier, `?quality=low&debug=stats`), up from 72 / 57 / 66 / 84 and 44,810 / 29,652 / 29,626 / 31,628 before the expansion. Captures `city-expanded-01..04-chapter.png`. |
| Phase 2B.15 Cyborg avatar | Passed: viewer reports `kind: cyborg`, 23 meshes, 53,995 triangles, 65 bones, clip `Take 001` (3.33 s); live Settings switch AEGIS-7 ↔ Cyborg works in viewer and in a ground mission, persists in `incursion2227.settings.v1`; weapon module rebind keeps primary weapon visibility in sync; 0 console warnings/errors, 0 page errors. Captures `avatar-cyborg-01..07-*.png`. |
| Phase 3 ORBITAL INTERCEPT — menu gate | Passed: fresh save shows 6 chapters with 02–06 locked; seeded scores unlock all six including `06 ORBITAL INTERCEPT`. Captures `00-menu-orbital-locked.png`, `01-menu-orbital-unlocked.png`. |
| Phase 3 ORBITAL INTERCEPT — defeat/retry | Passed: starting at stage 2 (waveIndex 1) checkpoint, forced hull 0 → result `STRATOS-X1 LOST`, checkpoint `{chapter:5, waveIndex:1, altitude:420000}` kept; Retry Checkpoint restores stage 2 with 2 cumulative kills and hull 100. Capture `03-orbital-defeat.png`. |
| Phase 3 ORBITAL INTERCEPT — full run | Passed: stages 0→1→2→3 via real fire/missile path (lock + continuous fire + Q missile), 5 interceptor kills + 2 shield nodes + core, checkpoints written at each stage (`waveIndex` 0–3, `altitude:420000`, cumulative `enemiesDefeated`/`defeatedScore`, health), final result `CARRIER DESTROYED`, 8 / 8 targets, `Targets +2700 · Health +420 · Time +0`, persisted save `{completed:true, unlocked:5, scores:[…,3120], checkpoint:null, bestScore:3120}`; 0 console warnings/errors, 0 page errors. Captures `04`–`12`. |
| Phase 3 — flight → orbital handoff | Passed separately from a seeded stage-2 flight checkpoint (`enemiesDefeated:5`, altitude stepped just below 32 km): `FlightSession` victory wrote `scores[4]=1700` and transitioned automatically to `OrbitalSession` with checkpoint `{chapter:5, waveIndex:0, altitude:420000}`, `completed:false`, `unlocked:5`; Mission Select shows `05 BREAKING ATMOSPHERE / 1700` and `06 ORBITAL INTERCEPT` unlocked; 0 console/page errors. Captures `13`–`15`. |
| Orbital render load (Low, `?quality=low&debug=stats`) | Measured draw calls 66–86 and triangles 10,544–12,214 across the four stages and reveal (headless software-GL run reporting 60 fps at 864×540 internal). Not a visible-GPU benchmark. |
| Long single-session campaign re-run after Phase 3 | The script cleared chapters 0–3 and reached BREAKING ATMOSPHERE stage 2 (cloud deck, `14-cloud-deck.png`), then timed out after 200 s waiting for the 32 km climb under headless software rendering. The handoff test above covers the changed transition logic separately. |

**Not verified on this branch:** visible-window GPU performance (all fps/call figures are headless smoke), pointer-lock capture, fullscreen transitions, real phones/tablets, Firefox/Safari/Edge separately, long-session memory profiling, real audio output. The Cyborg avatar's layered procedural animation was inspected by screenshot/telemetry (idle/run/aim/rear/weapon views) but not frame-by-frame audited in a visible browser.

## Phase 2A · browser checks

**Final local checks passed.** 371 validator checks, 56 Node tests and a successful Vite production build. Vite warned about the 834.72 kB minified JavaScript chunk (220.70 kB gzip). Pages still serves docs directly. The static subpath test recorded 54.0 / 49.0 / 28.67 average headless FPS at Low / Medium / High. Focused visible Low averaged 49.95 FPS. See PERFORMANCE_BUDGET.md for frame-time spikes and measurement limits.

See [captures, comparison and measurements](reports/phase-2a/README.md). Used isolated Chrome profiles and CDP against the local app. The character viewer exposed front/rear/side/quarter view and focus actions. Desktop checks opened all menu panels, played the mission, paused, resumed, returned, retried after natural defeat and continued after reload. Automated target tracking and mouse fire completed waves 1–3, all eight kills, victory and Replay. This is a functional test, not a player difficulty assessment.

Chrome touch emulation ran at 390 × 844 and 844 × 390. Concurrent movement, fire and shield produced a changed position, shots and a raised shield. Shockwave and pause responded in landscape. A jump tap was sent, but the single sample did not establish airborne motion. Movement and jump have separate deterministic unit coverage. Both forced Canvas 2D and disabled WebGL showed the compatibility gate. Quality rebuild, saved preference precedence and malformed storage recovery passed. Web Audio reached running after a button gesture in muted test Chrome. See KNOWN_ISSUES for the context restoration warning and remaining manual checks.

The following sections retain the 0.2.0 test record.

---

**Scope tested:** Phase 1 — *FIRST CONTACT* playable mission, menu, HUD, settings/save, touch input, synthesized audio, character viewer, Canvas 2D fallback gate, plus Phase 0 regressions (renderer tiers, adaptive scaling, fallback boot). Phase 1 work was completed and verified on 2026-12-27.

All browser results below are **manual smoke evidence** from temporary headless-Chrome DevTools scripts run from outside the repository on the baseline laptop. They are not an automated CI browser suite, not a visible-window GPU benchmark and not cross-browser certification. Where a check was not performed it is listed in section 6.

## 1. Automated checks

| Check | Command | Result (2026-12-27) |
| --- | --- | --- |
| Full gate | `npm run check` | **Passed** — exit 0; `validate` followed by `test`. |
| Project validator | `npm run validate` | **Passed — 342 checks**, 0 failures. Covers required files, exact pins, syntax (`node --check`), relative local references, Phase 1 markup hooks and copy checks, Pages readiness and secret-pattern scan. |
| Unit tests | `npm test` | **48 passed, 0 failed** — 35 gameplay tests + 9 quality tests + 4 noise tests; Node 24 built-in runner; ~1 s (0.9–1.1 s across runs). |
| Vite production sanity build | `npm run build` | **Passed** (final run after the touch-telemetry fix) — 37 modules transformed in 0.91 s; JS 765.64 kB (gzip 198.28 kB), CSS 49.57 kB (gzip 10.80 kB), HTML 33.63 kB (gzip 7.67 kB), favicon 0.61 kB (gzip 0.36 kB). Emits the expected >500 kB chunk-size advisory because Three.js is bundled into the sanity build. `dist/` is not deployed. |
| GitHub Actions `Validation` | push to `main`, PR, manual | Workflow unchanged (read-only: `npm ci`, validate, tests, build). **Passed** — run [`52137506618`](https://github.com/arnav27-22/incursion-2227/actions/runs/52137506618) for `257d3a1` and run [`52138121866`](https://github.com/arnav27-22/incursion-2227/actions/runs/52138121866) for `da2f1ed`, both `completed` / `success` (see section 7). |

### 1.1 Unit test coverage (48 tests)

`tests/gameplay.test.mjs` (35 tests, new in Phase 1):

- **Collision helpers (3):** clamp/step/normalize; circle-vs-AABB penetration resolution on the dominant axis; 2D ray casts, line-of-sight, camera-boom fraction and sphere hit tests.
- **Player resources and abilities (8):** starting Health 100 / Energy 100 / Shield 50; unshielded damage and defeat; shield absorbs first, drains energy and breaks cleanly; holding shield drains energy and collapses before energy reaches zero; energy regeneration only after its delay; firing requires energy and refuses when drained; shield capacity regenerates after its delay but not while raised; shockwave spends 25 energy, enforces the 6 s cooldown and requires energy.
- **Movement physics (6):** acceleration/deceleration and walk speed cap; sprint faster than walk with normalised diagonal intent; jump rise/land/landing impact and no double jump; solid buildings block movement while low kerbs are stepped over; arena boundary at ±59 m and ground clamp; dodge burst with invulnerability window and cooldown.
- **Drone brain (4):** all nine documented states reached and telegraph before firing; telegraph aborts without line of sight; cooldown spaces shots and dead players are not targeted; damage applied once per hit id and destruction is terminal.
- **Mission rules (6):** three waves with 2, 3 and 1 reinforced + 2 basic drones; score formula (drone score, health bonus, time bonus); wave progression, kill recording and victory after wave 3; zero-health defeat result; checkpoint restore and repeatable retry; stable mission clock formatting.
- **Settings and save (7):** default settings match the documented controls; sanitising (clamped numbers, known quality tiers, safe booleans); corrupted/future-version fallback; persistence through the store; graceful degradation when storage is unavailable, corrupt or read-only; CONTINUE offered only for a valid unfinished checkpoint; save store persists checkpoints, writes completion and clears corrupt data.
- **Options (1):** preview options parse `quality`, `renderer`, `adaptive` and `debug` switches (`clean`, `character`, `stats`, …).

`tests/quality.test.mjs` (9 tests, Phase 0): tier targets and caps, constrained/high-end/fallback tier selection, URL override and Save-Data precedence, pixel-ratio height capping, adaptive scale clamping, 2-window warm-up / 0.10 back-off / 4-window recovery, invalid frames ignored, unknown tier throws.

`tests/noise.test.mjs` (4 tests, Phase 0): scalar helpers, deterministic 3D value noise/fBm, lattice hash stability, seed-reproducible `createRandom`.

Not unit-tested (covered only by browser smoke): DOM/UI classes (`PreviewUI`), `App` lifecycle and renderer rebuild, Three.js scene construction (`City`, `AegisModel`, `AegisAnimator`, `DroneModel`, `Effects`), `GameSession` integration, `Input` event plumbing, `AudioEngine` synthesis output, `CharacterViewer`, `CanvasFallback` drawing, shaders and CSS layout.

## 2. Browser smoke tests (headless Chrome, baseline machine)

**Tooling.** A temporary Node Chrome DevTools Protocol (CDP) driver kept in the system temp directory (not committed) launched installed Chrome (`C:\Program Files\Google\Chrome\Application\chrome.exe`, `HeadlessChrome/159.0.0.0`) with `--headless=new`, explicit viewport/DPR, touch emulation for mobile runs, real `Input.dispatchKeyEvent` / `dispatchMouseEvent` / `dispatchTouchEvent` input, console/page-error capture and PNG screenshots. Assertions read live state through `window.__INCURSION_DEBUG__` (exposed only when `?debug=stats`, `?debug=1` or `?debug=character` is present). For combat loops the script set camera yaw/pitch toward the first living drone and then held a **real** left-mouse button so the game's own hitscan, cooldown, energy and enemy code resolved every hit; one defeat scenario intentionally called the session's own `_handlePlayerHit` to reach a wave-2 checkpoint defeat quickly (disclosed below).

### 2.1 Run matrix

| Run | Viewport / DPR | Options / flags | Result | Console / page errors | Horizontal overflow |
| --- | --- | --- | --- | --- | --- |
| Desktop menu & capture flow | 1440×900 / 1 | `?quality=low&adaptive=0` (menu), `?debug=stats&quality=low&adaptive=0` (flow) | Passed | 0 / 0 | None |
| Character viewer | 1440×900 / 1 | `?debug=character&quality=low&adaptive=0` | Passed | 0 / 0 | None |
| Natural combat soak (idle player) | 1440×900 / 1 | `?debug=stats&quality=low&adaptive=0` | Passed (natural defeat) | 0 / 0 | None |
| Telegraph / damage / incoming capture | 1440×900 / 1 | `?debug=stats&quality=low&adaptive=0` | Passed | 0 / 0 | None |
| Shield absorption soak | 1440×900 / 1 | `?debug=stats&quality=low&adaptive=0` | Passed | 0 / 0 | None |
| Settings, quality rebuild, persistence, corrupt storage | 1440×900 / 1 | default, `?debug=1` | Passed | 0 / 0 | None |
| Panels & Escape/P probes | 1440×900 / 1 | `?quality=low&adaptive=0` / `?debug=stats` | Passed | 0 / 0 | None |
| Mobile touch portrait → landscape | 390×844 DPR 2 → 844×390 DPR 2, touch | `?debug=stats&quality=low&adaptive=0` | Passed | 0 / 0 | None |
| Canvas 2D requested | 1440×900 / 1 | `?renderer=2d&debug=stats` | Passed (gated) | 0 / 0 | None |
| WebGL disabled (auto fallback) | 1440×900 / 1 | `--disable-webgl --disable-webgl2 --disable-3d-apis`, `?debug=stats` | Passed (auto fallback) | 0 / 0 | None |
| Character viewer in 2D mode | 1280×800 / 1 | `?renderer=2d&debug=character` | Passed (notice) | 0 / 0 | None |
| Context loss & restore | 1024×640 / 1 | `?debug=stats&quality=low&adaptive=0` | Passed | 0 / 0 | None |
| Resize while playing | 1440×900 → 1024×640 | `?debug=stats&quality=low&adaptive=0` | Passed | 0 / 0 | None |
| Performance smoke | 1440×900 / 1 | `?debug=stats&quality=low\|medium\|high&adaptive=0`, plus adaptive at High | Measured (section 3) | 0 / 0 | None |
| Live GitHub Pages smoke (post-deploy, `da2f1ed`) | 1440×900 / 1 desktop; 390×844 → 844×390 DPR 2 touch | `https://arnav27-22.github.io/incursion-2227/` with `?debug=stats&quality=low&adaptive=0`; fallback `?renderer=2d&debug=stats` | Passed (section 7.1) | 0 / 0 | None |

### 2.2 Desktop flow, mission results and persistence

Observed in the final desktop capture/flow run (screenshots `01`–`04`, `08`–`17`, `27`–`30`):

- **Menu:** ready state reached; no overflow (`documentElement.scrollWidth/Height` 1440×900, no offenders). `MISSION INTEL`, `SETTINGS` and `CONTROLS` each open real panels; all four panels (including `CREDITS`, measured in the panel probe: settings 646/646 px, controls 603/603 px, intel 646/646 px, credits 500/500 px of panel box) fit inside the 1440×900 viewport with internal scrolling only.
- **Panels copy:** Settings shows quality, master/SFX volume, look sensitivity, camera shake, reduced motion, touch aim assist, fullscreen and the storage key note. Controls lists only implemented bindings (keyboard & mouse + touch); notes say gamepads are not supported in Phase 1 and that the reticle sits at the centre of the screen. Mission Intel names *FIRST CONTACT*, the eight drones across three waves and the non-affiliation notice.
- **Wave 1 → 2 → 3 (real combat):** Wave 1 cleared at 2.1 s (defeated 2, health 100); Wave 2 cleared at 7.1 s (defeated 5, health 100); Wave 3 reached at 11.2 s with 2 drones still alive; **victory at 14.9 s**: `FIRST CONTACT SECURED`, `Mission complete`, time `00:14.9`, enemies `8 / 8`, health `100 / 100`, score `2022`, breakdown `Drones +950 · Health +500 · Time +572`, save note "Mission completion saved in this browser. Best score: 2022.", Replay Mission shown, Retry Checkpoint hidden, CONTINUE hidden.
- **Save after victory:** `{"version":1,"completed":true,"checkpoint":null,"bestScore":2022,"lastResult":{"outcome":"victory","timeSeconds":14.9,"enemiesDefeated":8,"healthRemaining":100,"score":2022}}`. (An earlier flow run finished at 10.7 s → score `2030`; another at 11.7 s → `2028`; the formula was re-verified by unit tests.)
- **Replay Mission:** starts Wave 1 again with 2 drones, 100 HP / 100 EN / 50 shield; the menu CONTINUE note becomes "Wave 1 of 3 · checkpoint".
- **Full page reload:** CONTINUE is visible with note "Wave 1 of 3 · checkpoint"; clicking it resumes Wave 1 with 2 drones and 100 HP. (In-session pause → Return to Menu → CONTINUE was verified separately in the settings run.)
- **Wave-2 checkpoint defeat (accelerated):** after clearing Wave 1 again (Wave 2 reached at 5.8 s with 3 drones, energy 16), a single `_handlePlayerHit({ amount: 999, … })` call produced defeat. Result: `AEGIS-7 SIGNAL LOST` / `Mission failed`, time `00:05.8`, enemies `2 / 8`, health `0 / 100`, score `790` (`Drones +200 · Health +0 · Time +590`), save note "Checkpoint kept for Wave 2 of 3. Retry resumes at the start of that wave.", Retry Checkpoint shown, Replay Mission hidden. Saved data afterwards: `completed:false`, `bestScore:2022` preserved, `checkpoint.waveIndex:1` with `defeatedScore:200`, `energy:16`. **Retry Checkpoint** resumed Wave 2 with 3 drones, 100 HP and the timer continuing.
- **Pause menu:** `P` paused the mission (`screen: paused`, simulation paused, touch controls hidden) and focused Resume; Escape resumed once per press (no double toggle); Escape with the pause Settings panel open closed the panel and stayed paused; Escape again resumed. `P` while paused does nothing.
- **Return to Menu:** leaves the mission, keeps the wave checkpoint, CONTINUE shown; no console or page errors.

### 2.3 Controls, combat and enemy behaviour

- **Aim zoom:** holding right mouse changed FOV from 64 to 46 and added the `is-aiming` crosshair state; releasing restored 64.
- **Movement:** measured walk 4.4 m/s and sprint 7.2 m/s in a keyboard soak; dodge `F` moved the player from 0.96 m to 6.73 m in 140 ms; mouse drag rotated camera yaw to 2.884 and `R` recentered the character to that target.
- **Audio unlock:** before any gesture `audio.ready:false`, `ctx:null`, `navigator.userActivation.hasBeenActive:false`, console empty. After a real click on `PLAY GAME`: `audio.ready:true`, `ctx.state:"running"`, activation true; no autoplay warning was logged.
- **Natural combat (no injected damage):** with the player idle in the plaza, real drones progressed through `detect`, `approach`, `aim`, `telegraph`, `attack`, `reposition` and `patrol` (all recorded from live brain state). Telegraph capture showed 2 simultaneous telegraph beams at 4.65 s (HP 100). A damage-indicator capture at 5.82 s showed right-side indicator opacity 0.96 with HP 76 (shield 50 unused). Incoming-fire capture at 8.28 s showed 2 active enemy projectiles, HP 76. **Natural defeat** occurred at 16.8 s in the final run (five recorded health drops; an earlier soak run ended naturally at 28.75 s). Final result: `AEGIS-7 SIGNAL LOST`, time `00:16.8`, enemies `0 / 8`, health `0 / 100`, score `568` (`Drones +0 · Health +0 · Time +568`), Retry Checkpoint shown, Replay Mission hidden; saved checkpoint `waveIndex:0` kept, `completed:false`, `lastResult.outcome:"defeat"`.
- **Shield absorption:** holding real `E` from the first telegraph absorbed two 12-damage hits (health stayed 100, shield 50 → 38 → 26, energy −3.6 per absorbed hit, shield flash observed). Later holds with insufficient energy let damage through and the shield broke, after which health fell to 0 — matching the energy dependency covered by unit tests.
- **Hit-id deduplication and LOS:** covered by unit tests (telegraph aborts without line of sight, duplicate hit ids ignored, destruction terminal) and exercised implicitly by every combat run.

### 2.4 Lifecycle

- **Hidden tab:** simulating `document.hidden = true` + `visibilitychange` while playing paused the mission with copy "AEGIS-7 is holding position. Resume when ready — the mission is not saved while paused." The mission timer stayed frozen at 0.75 s after returning to visible; the game stays paused until the player resumes.
- **Resize:** resizing 1440×900 → 1024×640 while playing recomputed the internal frame to 864×540 (pixel ratio 0.84375, aspect 1.6) with no overflow and no errors.
- **Context loss/restore:** `WEBGL_lose_context.loseContext()` while playing fired `webglcontextlost` (captured `12b-pause-context-held.png`), paused the mission with pause copy "The graphics context was interrupted. Resume once rendering has recovered." and toast "Graphics context interrupted. Waiting for the browser to restore rendering…". `restoreContext()` fired `webglcontextrestored`, cleared `contextLost`, showed "Graphics context restored."; clicking Resume returned to playing at Wave 1 with 2 drones and a real `W` key press moved the player from z −17 to −13.99. No console or page errors.
- **Quality rebuild:** switching quality High → Low from pause Settings replaced the canvas (`oldConnected:false`), rebuilt at 864×540, showed toast "Graphics quality changed — the current wave restarted from its checkpoint.", and Resume returned to play in the restarted wave.
- **Reduced motion:** enabling it added `is-reduced-motion` on the app root and set the backdrop's reduced-motion flag; persisted across reload.

### 2.5 AEGIS-7 character viewer (`?debug=character`)

- Screen `character`, viewer panel visible, no console/page errors.
- Named groups present (22): `Root`, `Pelvis`, `LeftThigh`, `LeftShin`, `LeftFoot`, `RightThigh`, `RightShin`, `RightFoot`, `Spine`, `Chest`, `Neck`, `Helmet`, `LeftShoulder`, `LeftUpperArm`, `LeftForearm`, `LeftHand`, `RightShoulder`, `RightUpperArm`, `RightForearm`, `RightHand`, `Jetpack`, `Weapon`.
- Measured in viewer: 138 meshes, 3,860 triangles.
- All seven viewer poses applied (Idle, Walk, Run/Sprint, Aim, Shield, Jump, Defeat); all five views applied (Front, Rear, Left, Right, 360° orbit). `#btn-character-exit` returns to the menu (`character` disposed, menu shown).
- `?renderer=2d&debug=character` stays on the Canvas 2D fallback, shows "Character inspection needs WebGL2 and is unavailable in Canvas 2D compatibility mode." and keeps the menu visible.
- Animation states beyond the seven viewer poses (strafe, land, dodge, recoil, damage) exist in `AegisAnimator.js` and run in gameplay; they are not individually selectable in the viewer.

### 2.6 Settings, save and corruption handling

- Toggling controls persisted to `incursion2227.settings.v1` with sanitised values (`masterVolume:0.5`, `sfxVolume:0.4`, `mouseSensitivity:1.5`, `cameraShake:false`, `reducedMotion:true` verified).
- Choosing High on the menu rebuilt the renderer at High tier (1440×900 internal at DPR 1) with a new canvas swapped in.
- Reloading **without** debug flags restored the saved High quality, reduced-motion class and form values; telemetry and debug handle were hidden.
- With corrupted storage (`incursion2227.settings.v1` = invalid JSON, `incursion2227.save.v1` with `checkpoint.waveIndex:99`), reload reset to defaults (quality auto, master 0.8, reduced motion off), showed toast "Stored settings were unreadable and were reset to defaults. Saved mission data was invalid and has been ignored.", displayed the settings warning box and removed CONTINUE.
- `?debug=1` behaves as a telemetry/handle alias of `?debug=stats`.

### 2.7 Mobile / touch (390×844 DPR 2 and 844×390 DPR 2, touch emulation)

- `#app.is-touch` set; debug telemetry hidden on touch even when `?debug=stats` is present (both the HUD readout and the telemetry dock); no horizontal overflow in menu, play, pause or landscape menu; all panels fit.
- Touch `PLAY GAME` starts the mission in touch mode (`touchMode:true`).
- **Multi-touch:** joystick drag + FIRE hold + third-finger look drag at once → joystick `[0,-1]`, `fireHeld:true`, energy drained 100 → 64, camera yaw 3.142 → 2.931, player moved forward; releasing all pointers reset joystick to `[0,0]` and fire to false.
- **Shield:** hold raises the shield (`raised:true`, energy draining 50 → 34.9); release lowers it.
- **Jump:** tap lifted the player (airborne, peak 0.91 m in the capture run).
- **Shockwave:** tap started the 5.7 s cooldown text and spent energy.
- **Pause:** HUD Pause button → paused, touch controls hidden, Resume box within viewport; tap Resume returns to play. Landscape pause → Return to Menu works and CONTINUE is shown.
- **Landscape joystick:** moved the player 0.78 m east / 5.0 m north over ~0.7 s of touch drag; touch buttons sit inside 844×390 with safe margins.
- **Input cleanup:** `pointercancel` / `lostpointercapture` / blur / pause reset held joystick, look and button state (covered by code paths and release assertions in the smoke runs).

### 2.8 Canvas 2D fallback gate

- `?renderer=2d&debug=stats`: `is-fallback`, mode "Canvas 2D", quality "Compatibility", fallback canvas 1440×900 with a 2D context, `#viewport` hidden, note "Canvas 2D compatibility mode requested by the renderer=2d option. The 3D mission requires a WebGL2-capable browser, so PLAY GAME is unavailable in this compatibility mode.", PLAY marked `is-unavailable`/`aria-disabled`, CONTINUE hidden, no overflow. Clicking PLAY does not start a mission; it shows the notice explaining that *FIRST CONTACT* needs WebGL2.
- WebGL disabled with Chrome flags: automatic Canvas 2D fallback, probe confirms `webgl2:false`, `webgl:false`, note "WebGL2 is not available in this browser…", PLAY unavailable with the same notice, no console/page errors.

## 3. Performance smoke measurements (headless Chrome, baseline laptop)

**Environment:** `HeadlessChrome/159.0.0.0` on Windows 11, 2 logical cores, `deviceMemory` hint 4, WebGL2 reported via `WEBGL_debug_renderer_info`: `"ANGLE (AMD, AMD Radeon(TM) Graphics (0x000015D8) Direct3D11 vs_5_0 ps_5_0, D3D11)"` (vendor `"Google Inc. (AMD)"`), viewport 1440×900 DPR 1, `?debug=stats&quality=<tier>&adaptive=0`. Each tier: menu idle sample, then gameplay with continuous forward movement and automatic rifle fire; values are averages (and min/median) of the in-page FPS sampler, not frame-time percentiles.

| Tier | Internal frame | Menu avg | Gameplay avg | Gameplay min / median | Console / page errors |
| --- | --- | --- | --- | --- | --- |
| Low (30 fps target) | 864×540 | 58.2 fps | 47.6 fps | 27.9 / 52.5 fps (max 58.5) | 0 / 0 |
| Medium (45 fps target) | 1152×720 | 59.5 fps | 51.5 fps | 26.6 / 54.3 fps | 0 / 0 |
| High (60 fps target) | 1440×900 | 57.4 fps | 40.0 fps | 24.0 / 41.1 fps | 0 / 0 |

- **Low-tier scene counters (gameplay):** 249 draw calls, 8,312 triangles, 256 geometries, 16 textures.
- **Adaptive scaling:** `?quality=high` with adaptive scaling on, 11 s gameplay sample: render scale stepped 1.0 → 0.9 → 0.8 → 0.75 (final internal 1080×675); FPS samples were noisy (27.3–58.5 fps) with several later windows around 52–58 fps. Adaptive back-off works; the run is too short and noisy to claim a stabilised frame rate.
- **Recommended tier on this machine:** auto-detection selects **Low** ("constrained hardware": 2 cores, 4 GB memory hint).

**Caveats.** These are smoke measurements in headless Chrome on one laptop session. They show the Low tier averaging above its 30 fps target in this environment, and that Medium/High can run slower than their targets; they do **not** prove real-GPU performance in a visible window, on other drivers, or on phones. A visible-browser benchmark on the baseline laptop (and at least one real phone) remains open and is listed in `KNOWN_ISSUES.md` and `ROADMAP.md`.

## 4. Evidence captures (`reports/phase-1/`, 32 PNGs)

All captures were taken from the final code with headless Chrome via the CDP driver. Debug telemetry is visible only in screenshots that used `?debug=stats`; menu, character and gameplay "beauty" shots were taken without debug flags except where noted.

| File | Shows |
| --- | --- |
| `01-main-menu.png` | Main menu at 1440×900, Low tier, no debug overlay. |
| `02-mission-intel.png` | Mission Intel panel (mission, waves, non-affiliation notice, storage keys). |
| `03-settings.png` | Settings panel with all controls. |
| `04-controls.png` | Controls panel (keyboard & mouse, touch; honest Phase 1 notes). |
| `05-character-front.png` | AEGIS-7 viewer — front, idle pose. |
| `06-character-rear.png` | AEGIS-7 viewer — rear (jetpack/thrusters). |
| `07-character-front-aim.png` | AEGIS-7 viewer — front, aim pose. |
| `07b-character-orbit-sprint.png` | AEGIS-7 viewer — 360° orbit, run/sprint pose. |
| `08-gameplay-wave1-banner.png` | Start of *FIRST CONTACT*: Wave 1 banner over the plaza. |
| `09-gameplay-plaza.png` | Wave 1 gameplay in front of the research HQ (debug telemetry visible). |
| `10-gameplay-shield.png` | Energy shield raised with `E` (cyan bubble, energy draining). |
| `11-gameplay-firing.png` | Rifle firing — muzzle flash and tracer. |
| `12-pause-menu.png` | In-game pause menu (Resume focused, honest copy). |
| `12b-pause-context-held.png` | WebGL context-loss pause state with honest copy and toast (debug telemetry visible). |
| `13-combat-wave2.png` | Wave 2 combat — three drones approaching, rifle tracer. |
| `14-combat-wave3.png` | Wave 3 combat — reinforced core + escorts. |
| `15-victory.png` | Victory results: `FIRST CONTACT SECURED`, 8/8, 100/100, score with breakdown, save note. |
| `16-menu-continue.png` | Menu after a full page reload with CONTINUE and "Wave 1 of 3 · checkpoint". |
| `17-defeat-checkpoint.png` | Wave-2 checkpoint defeat results (accelerated trigger, disclosed in 2.2). |
| `18-mobile-menu.png` | 390×844 DPR 2 touch menu. |
| `19-mobile-play.png` | 390×844 touch gameplay in portrait (joystick, buttons, HUD, no telemetry). |
| `20-mobile-multitouch.png` | Multi-touch: joystick + FIRE + look drag simultaneously. |
| `21-mobile-shield.png` | Touch SHIELD hold raised. |
| `22-mobile-pause.png` | Touch pause menu in portrait. |
| `23-mobile-play-landscape.png` | 844×390 landscape touch gameplay. |
| `24-mobile-menu-landscape.png` | 844×390 landscape menu with CONTINUE. |
| `25-fallback-canvas2d.png` | `?renderer=2d` gated Canvas 2D menu with honest note. |
| `26-fallback-webgl-disabled.png` | Automatic Canvas 2D fallback with WebGL disabled by flags. |
| `27-combat-natural-incoming.png` | Natural combat: two enemy plasma projectiles in flight, damage vignette, health 52. |
| `28-combat-natural-telegraph.png` | Natural combat: two drones in Telegraph state (converging beams) at 4.65 s. |
| `29-gameplay-damage-indicator.png` | Natural hit: directional damage indicators (left/right) and health 76. |
| `30-defeat-natural.png` | Genuine natural defeat after an idle soak: 0/8, 0/100, 00:16.8, score 568, checkpoint kept. |

## 5. Issues caught and fixed during Phase 1 verification

| Issue | Resolution |
| --- | --- |
| Escape to resume from pause immediately re-paused the game because both `PreviewUI` and `Input` handled the same key event. | `PreviewUI` now resumes from pause when no panel is open; `Input._onKeyDown` returns early when `event.defaultPrevented` is set. Verified with Esc pause → Esc resume → P pause → Resume button → Esc with Settings open → Esc resume. |
| Audio context was constructed at load and Chrome logged an autoplay warning even though playback waited for a gesture. | `AudioEngine.unlock()` now defers creation until a real gesture (`navigator.userActivation.hasBeenActive` when available); verified no console warning at load and `state:"running"` after PLAY click. |
| Menu panels overflowed the 1440×900 viewport and the hidden CONTINUE item left a gap in the sequential menu numbering. | Modal widened to 58rem, intel/settings spacing tightened, sequential numbering moved to CSS counters; all four panels now fit with zero page scroll. |
| Debug telemetry overlapped the weapon HUD and appeared on touch layouts. | Readout moved up and the HUD readout hidden under `.app.is-touch`. Live smoke on `257d3a1` then caught the `?debug=stats` telemetry dock still rendering on touch (`display: block` at 390×844); commit `da2f1ed` hides both `.telemetry` and `.debug-readout` under `.app.is-touch`. Re-verified locally and live on `da2f1ed`: `display: none` in touch portrait and landscape, `display: block` on desktop, no overflow or console errors. |
| Copy said "seven drones" while the mission defines eight. | Index copy and results placeholder corrected to "eight drones" and `0 / 8`; validator copy checks added. |
| In-app quality changes could be overridden by a stale `?quality=` URL option. | Explicit in-app choice clears the URL override; rebuild verified. |
| Touch jump smoke sampled a single instant and missed the jump under uneven headless frame pacing. | Probe changed to poll for airborne state; subsequent runs observed peak 0.91 m. (Game code unchanged; a fresh-jump probe already confirmed correct jump physics.) |

## 6. What was NOT tested

- **No automated browser suite in the repository.** Browser probes are temporary external scripts; CI runs validator, unit tests and Vite build only.
- **Pointer lock:** headless Chrome did not grant pointer lock (`pointerLocked:false`), so camera look and firing were verified through the drag-look fallback and real left-click/hold. Pointer-lock capture and pause-on-unlock are wired in code but unverified in a real visible window.
- **Fullscreen enter/exit:** the Settings button is feature-detected and wired, but a headless click did not enter fullscreen (`document.fullscreenElement` stayed null). Unverified in a real visible window.
- **Visible-window GPU benchmark, frame-time percentiles, long sessions, memory-leak profiling, CPU/network throttling.** Only the headless smoke numbers in section 3 exist.
- **Real devices:** no physical phone or tablet, no Firefox, Safari or Edge-specific run; only headless Chrome with touch emulation at 390×844 and 844×390.
- **Audio quality:** synthesis runs without exceptions and unlocks correctly, but sound output was not auditioned on speakers/headphones by a human in this verification.
- **Accessibility audit:** no screen-reader pass, automated axe/Lighthouse report or full keyboard trap audit; focus styles and Escape handling were exercised by probes.
- **Network failure / offline behaviour, save migration from older schema versions (none exist yet), multi-tab conflicts.**
- **Stress cases:** no long-duration soak beyond the ~30–60 s mission runs, no repeated 50× retry/replay cycle, no Low-memory tab kill test.

## 7. GitHub Actions CI

Workflow: `.github/workflows/validation.yml` ("Validation"), unchanged from Phase 0: triggers on `push`/`pull_request` to `main` and `workflow_dispatch`; permissions `contents: read`; `ubuntu-latest`, timeout 8 minutes; checkout → Node 24 → `npm ci --no-audit --no-fund` → `npm run validate` → `npm test` → `npm run build`. It does not deploy.

Phase 1 run results (GitHub REST API, authenticated via Git Credential Manager; token never printed or stored):

- **`257d3a1`** (`feat: implement first playable third-person combat mission`): run [`52137506618`](https://github.com/arnav27-22/incursion-2227/actions/runs/52137506618) — `completed` / `success` (created `2026-12-27T16:26:47Z`).
- **`da2f1ed`** (`fix: hide debug telemetry dock on touch layouts`): run [`52138121866`](https://github.com/arnav27-22/incursion-2227/actions/runs/52138121866) — `completed` / `success` (created `2026-12-27T16:31:46Z`, updated `2026-12-27T16:32:06Z`). Job `Validate project` (`completed` / `success`): Set up job, Check out repository, Set up Node.js, Install pinned dependencies, Validate structure/syntax/local references, Run unit tests, Verify Vite production build, Post steps and Complete job all `success`.
- Both runs retained read-only permissions. Note that CI runs on Ubuntu/Linux and is case-sensitive, while local verification ran on Windows.

## 7.1 Live GitHub Pages smoke verification

Verified on 2026-12-27 after Pages reported `built` for the pushed commits. Queries used the GitHub REST API for `arnav27-22/incursion-2227`; page and asset requests used cache-busting `?v=da2f1ed` query strings.

- **Pages builds:** `built` for `257d3a1` at `2026-12-27T16:27:14Z` (created `16:26:46Z`, 28.5 s); `built` for `da2f1ed` at `2026-12-27T16:32:18Z` (created `16:31:45Z`, 33.6 s). Source `main` / `/docs`, `build_type: legacy`.
- **Published files:** all 50 files tracked under `docs/` returned HTTP 200 from `https://arnav27-22.github.io/incursion-2227/`; the 37 non-empty files had the expected content types (HTML `text/html`, JS `application/javascript`, CSS `text/css`, SVG `image/svg+xml`, licence `text/plain`), and the 13 zero-byte files (`.nojekyll` and 12 `.gitkeep` placeholders) returned 200 as `application/octet-stream` with zero bytes as expected. No 404s. `index.html` = 33,729 bytes; `css/hud.css` = 25,867 bytes (includes the touch-telemetry fix); `vendor/three/three.module.min.js` = 758,415 bytes.
- **Live desktop flow** (1440×900, `?debug=stats&quality=low&adaptive=0`): ready; menu shown on auto-selected **Low**, `PLAY GAME` enabled, `CONTINUE` hidden, telemetry dock visible, audio not yet unlocked; no horizontal overflow. Clicking `PLAY GAME` started *FIRST CONTACT*: screen `playing`, Wave 1, 2 drones alive, HP 100 / energy 100 / shield 50, HUD visible, audio `ready: true` / `state: "running"`. Real `W` key moved the player 4.48 m; real left-mouse hold spent 16 energy on rifle fire. `P` paused; `Escape` resumed to Wave 1 with 2 drones; `P` → Return to Menu showed `CONTINUE` with note "Wave 1 of 3 · checkpoint" and save `{version:1, completed:false, checkpoint:{waveIndex:0, health:100, energy:100, shield:50, elapsed:0, enemiesDefeated:0, defeatedScore:0}, bestScore:0, lastResult:null}`. Full page reload → ready → `CONTINUE` visible → clicking it resumed Wave 1 with 2 drones, HP 100. 0 console events, 0 page errors, no overflow in menu or gameplay.
- **Live Canvas 2D gate** (`?renderer=2d&debug=stats`, 1440×900): fallback active; `PLAY GAME` had `is-unavailable` and `aria-disabled="true"`, `CONTINUE` hidden; note read "Canvas 2D compatibility mode requested by the renderer=2d option. The 3D mission requires a WebGL2-capable browser, so PLAY GAME is unavailable in this compatibility mode." Clicking `PLAY GAME` kept the menu and showed toast "FIRST CONTACT needs WebGL2. This browser is showing the Canvas 2D orbital compatibility backdrop only." No overflow, 0 console/page errors.
- **Live touch flow** (390×844 DPR 2 → 844×390 DPR 2, touch emulation, `?debug=stats&quality=low&adaptive=0`): ready; menu on Low with `#app.is-touch`; telemetry dock `display: none`. A real touch tap on `PLAY GAME` started Wave 1 with 2 drones, `touchMode: true`, HUD and touch controls visible, telemetry `display: none`, audio `ready: true` / `state: "running"`. After rotating to 844×390: `is-touch` retained, touch controls visible, telemetry `display: none`. No horizontal overflow at either size; 0 console/page errors.
- **Note:** the live mobile check on `257d3a1` is what caught the telemetry dock still showing on touch with `?debug=stats`; the results above are from the re-run on `da2f1ed` after the fix and its Pages rebuild. These live checks are headless-Chrome smoke tests with the same pointer-lock/fullscreen/visible-GPU limitations listed in section 6.

## 8. Manual test checklist for the next change

For any change touching gameplay, UI, CSS or the renderer:

1. `npm run check` and `npm run build`.
2. `npm run dev`; run the desktop flow (menu → panels → PLAY → pause → resume → menu), character viewer and a quick combat check.
3. Mobile 390×844 touch emulation (joystick, multi-touch fire/look, shield, jump, shockwave, pause, landscape).
4. `?renderer=2d` and WebGL-disabled auto fallback — confirm PLAY stays gated and copy is honest.
5. Settings change → quality rebuild; reload → persistence; corrupt `localStorage` → defaults + warnings.
6. Check console/page errors, horizontal overflow at 1440×900, 1024×640, 390×844 and 844×390.
7. Update this file and `STATUS.md` with only what was observed.

## 9. Test plan for Phase 2 (planned)

- Visible-window performance run on the baseline laptop with Low/Medium/High, frame-time P50/P95, JS heap and GPU info; repeat on at least one real phone.
- Pointer-lock and fullscreen verification in real Chrome/Edge/Firefox.
- Automated browser smoke (lightweight, deterministic) only if it stays within CI cost limits.
- Unit tests for orbital flight maths, new enemy roles, additional missions and save schema migration.
- Save-migration tests if the schema changes; multi-tab and storage-quota behaviour.
- Real-device touch testing (Android + iOS), audio audition, accessibility audit (axe/Lighthouse, screen reader, keyboard-only) and colour-independent telegraph check.
