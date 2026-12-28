# Known Issues

## Phase 3–6 local review

See CONTINUE_HERE.md for open acceptance work. Automated aiming and direct component damage do not establish human playability. Ground frame-time outliers, controller coverage, touch ergonomics and quality-tier comparisons need further testing.

Earlier milestone notes follow.

## Phase 2B.14 / 2B.15 / Phase 3 review notes (branch `phase-2b-city-flight`)

- **CityRig 2.1 is not loaded or bundled.** The supplied archive contains only Cinema 4D project files (`Octane`, `Redshift`, `Standard` `.c4d`), texture maps and a GFX-HUB `License.txt` that forbids redistribution/sale; there is no browser-loadable mesh. The archive is not in `docs/` and no CityRig geometry or textures were copied. The district expansion (`CityExpansion.js`) is original procedural work inspired by the dense-neon direction. Importing CityRig visually would require the creator to export a licensed FBX/glTF from Cinema 4D and confirm the licence permits web redistribution.
- **Security Cyborg avatar is optional and has caveats.** AEGIS-7 remains the default. The Cyborg glTF/bin/WebP payload is ~2.9 MB and loads asynchronously on selection (a few seconds under software GL; a console warning is logged on failure and AEGIS-7 is kept). The supplied `.ccAvatar` (Reallusion binary) and FBX are unused. The supplied Mixamo `Take 001` clip is supplemented by `CyborgAnimator`'s procedural layer; poses were verified by screenshot, not by a frame-by-frame rig audit, and minor grip/holster intersections may exist. Attribution (CC BY 4.0, fletcherkinnear on Sketchfab) is in Credits, `CREDITS.md` and `THIRD_PARTY_LICENSES.md`.
- **ORBITAL INTERCEPT is one mission, not a full orbital mode.** Chapter 6 is a fixed-step mission on the existing flight physics/sky/`FlightWorld` with procedural interceptors, carrier, shield nodes and core. There is no free-flight sandbox, planetary collision, orbital docking, multi-mission orbital campaign or multiplayer. The interceptor/carrier are primitive-geometry builds, not final art.
- **Headless-only evidence on this branch.** City (76 / 59 / 71 / 89 draw calls), orbital (66–86 draw calls) and Cyborg checks ran in headless Chrome with software/ANGLE rendering; no visible-window GPU benchmark, pointer-lock, fullscreen or real-device pass was performed. The long single-session campaign re-run after Phase 3 reached the flight cloud deck and timed out on the 32 km climb under headless throttling; the flight→orbital handoff was verified separately from a stage-2 flight checkpoint.
- **Low tier remains above the approximate 60-call goal** in chapter 0/2/3 after the city expansion (76 / 71 / 89 draw calls); the added signs, skybridges and deeper towers cost ~3–7 calls and 3–4k triangles per chapter.
- **Result copy/stat labels** are chapter-aware, but the orbital result still labels the counters as "Targets destroyed" and uses the same layout as ground missions; there is no separate orbital debrief screen.

## 0.3.0 review notes

- The procedural suit and city are stylized. Some arm poses clip the stock or leave gaps around the grip. Foliage and traffic remain simplified. The planets use procedural landmasses, not geographic Earth imagery.
- Low still exceeds the approximate 60-call goal. Frame-time outliers and restart heap growth need longer profiling. High should be reserved for faster GPUs.
- The WebGL loss extension paused play and restoration resumed rendering in Chrome. A subsequent teardown produced INVALID_OPERATION resource deletion warnings. Check repeated loss and recovery on hardware before promotion.
- Touch verification used emulation. Native mobile input, pointer lock, fullscreen transitions and audible speaker output need manual verification. Checkpoint recovery uses the existing most recent wave save. There is no arbitrary wave picker.
- No promotion to main or live Pages verification for this branch. Earlier entries below describe Phase 1.

---

Last reviewed: 2026-12-27 (Phase 1). This file lists real limitations and defects only. Planned features missing by design are described in `ROADMAP.md` and `GAME_DESIGN.md`, not as bugs.

## Scope limitations (by design in Phase 1)

| Item | Status / impact |
| --- | --- |
| One mission only | The playable content is *FIRST CONTACT* (3 waves, 8 drones) in one 120 m × 120 m district. There is no campaign, story cinematic, orbital combat, melee/blade combat, difficulty preset, progression or multiplayer. |
| Not the competition build | Nothing has been prepared for or submitted to the Astra 6.3 Game Builders Challenge. The menu's Mission Intel panel and the results screen say so honestly. |
| Canvas 2D is a compatibility preview, not gameplay | When WebGL2 is unavailable, the Canvas 2D fallback renders the orbital backdrop/menu and states that 3D gameplay needs WebGL2. `PLAY GAME` is marked unavailable and `CONTINUE` is hidden; `?debug=character` shows a needs-WebGL2 notice. |
| Prototype art and synthesized audio | AEGIS-7, the Incursion Drone, the district and all sound are original Phase 1 procedural/synthesised runtime content. There is no GLB asset, texture file, recorded audio, music or voice-over yet, and none is presented as final production art. |
| One enemy archetype | Only the Incursion Drone exists, in two specs (basic and reinforced) that share one model and state machine. Other roster entries (Breacher, Weaver, Warden) are planned. |
| No GLB loading path | `ASSET_PIPELINE.md` describes the future GLB workflow, but no loader is vendored or wired and no GLB is loaded. |
| No gamepad or key remapping | Keyboard/mouse and touch bindings are fixed and documented in the in-game Controls panel. Gamepads are not supported. |
| WebGPU not used | The renderer baseline is WebGL2 + Three.js r188. `navigator.gpu` is only probed/recorded in capabilities, not used. |

## Verified limitations and open items

| ID | Severity | Area | Description | Status / workaround |
| --- | --- | --- | --- | --- |
| KI-01 | Resolved (mitigated) | Mobile telemetry | Phase 0 truncated telemetry text at 360 CSS px wide. Phase 1 hides debug telemetry under `.app.is-touch` and on touch layouts; 390×844 and 844×390 touch runs showed no telemetry and no overflow. | Fixed for touch; 360×640 was not specifically re-tested in Phase 1. |
| KI-02 | Low | Canvas 2D fallback performance | Headless Chrome with WebGL disabled rendered the 1280×800 Canvas 2D fallback at 16–19 fps in Phase 0 (software environment). Fallback redraws gradients/stars each frame and caps DPR at 1.5. Phase 1 did not re-benchmark it. | Open; not performance-critical as a compatibility preview. Do not reuse this drawing path as an interactive game mode without caching/optimisation. |
| KI-03 | Low | Startup work | Procedural planet maps are generated synchronously during boot; starting *FIRST CONTACT* also builds the district, its canvas textures, the AEGIS-7 model and drone assets on the main thread. On slow hardware this can block briefly. Loader/telemetry shows real phases, not a fake percentage. | Open; real-device boot and wave-transition timings are not yet measured; consider async/chunked generation or caching if it feels slow. |
| KI-04 | Low | Device detection | `navigator.deviceMemory` is Chromium-only and capped at 8; `hardwareConcurrency` can be misleading; Firefox/Safari lack these hints and resolve to Medium unless constrained. Tier selection is heuristic. | Open by design. Override with `?quality=low|medium|high` or Settings; adaptive scaling corrects within tier limits. |
| KI-05 | Low | Build warning (tooling only) | `npm run build` warns that the single JS chunk (765.64 kB, mostly bundled Three.js) exceeds Vite's 500 kB warning threshold. This affects only the local sanity build, not the deployed `docs/` site. | Known/expected; documented in `DEVELOPMENT.md` and `TESTING.md`. Revisit code-splitting only if the Vite build becomes deployed or real loading benefits. |
| KI-06 | Info | WebGL context loss/restore | Phase 1 browser smoke using `WEBGL_lose_context` in headless Chrome verified pause + honest copy + toast on loss, `webglcontextrestored` handling, "Graphics context restored." toast, and Resume returning to the wave with working movement. | Verified in headless Chrome; not verified on real GPU drivers or other browsers. |
| KI-07 | Info | `CanvasFallback.dispose()` not exercised | Disposal code exists for the fallback canvas, but no tested flow switches away from an active fallback to WebGL at runtime. | Low risk; check when a retry/recovery path is added. |
| KI-08 | Low | Unverified visible-browser input features | Pointer lock was never granted in headless Chrome (`pointerLocked:false`), so camera look was verified through drag-look and real mouse clicks for firing. The fullscreen button is feature-detected and wired, but a headless click did not enter fullscreen. | Verify pointer lock, pause-on-unlock and fullscreen enter/exit in a real visible Chrome/Edge/Firefox window before release. |
| KI-09 | Info | Very wide viewports | Internal frame height is capped by tier; ultra-wide viewports still scale width proportionally and can exceed the typical 16:9 pixel count. | Edge case; force a lower tier if needed. No layout failure observed at tested sizes. |
| KI-10 | Info | Headless-only performance evidence | All Phase 1 fps figures (Low avg 47.6 fps, Medium 51.5, High 40.0 in moving/firing soaks; Low min 27.9) come from headless Chrome/ANGLE on the baseline laptop, not a visible-window GPU benchmark. Adaptive High stepped render scale 1.0 → 0.75 in an 11 s noisy run. | Open; run the visible-browser Low/Medium/High benchmark and a real-phone check in Phase 2. Do not present these as real-GPU guarantees. |
| KI-11 | Info | Frame-time distribution and long sessions | Performance smoke reports average/min/median fps from an in-page sampler, not frame-time P50/P95/P99, JS heap growth or GPU memory. No soak longer than ~60 s per run and no repeated 50× retry/replay cycle. | Open; measure in Phase 2/4. |
| KI-12 | Info | Quality change restarts the wave | Changing Graphics quality from pause rebuilds the renderer and restarts the current wave from its checkpoint. | By design and stated in the Settings panel and toast. In-mission progress within the current wave is not preserved. |
| KI-13 | Info | Synthetic audio not auditioned | Web Audio synthesis runs without exceptions, unlocks on the first real gesture (no autoplay warning) and respects master/SFX volume and pause mute, but output was not auditioned on speakers/headphones by a human during verification. There is no music or voice track. | Open; needs a human listening pass. |
| KI-14 | Info | Accessibility gaps | Focus styles, Escape handling and touch target sizes were exercised; no screen-reader pass, axe/Lighthouse audit, colour-blind check of oracle/telegraph colours, scalable HUD or radio captions exist yet. | Open; Phase 2–4. |
| KI-15 | Info | Save edge cases | Version 1 schema only; no older versions exist to migrate. Corrupt, invalid and future-version data was verified to reset safely with warnings. Multi-tab conflicts, storage-quota exhaustion during play and private-mode eviction were not tested. | Open; add migration tests when the schema changes. |
| KI-16 | Info | Network failure / offline | The site is static and has no network calls at runtime, but a service worker/offline cache is not provided; offline behaviour depends on the browser cache. | Out of scope for Phase 1. |

## Environment / project constraints

- **Reference material:** `references/Incursion-Suit.png` is the creator-supplied AEGIS-7 visual reference added in Phase 1. It is kept untracked and is not deployed or served by the site. No other reference sheets exist.
- **Baseline toolchain:** Node `24.18.0`, npm `11.17.0`, Git `2.56.0.windows.4`; PowerShell 5.1 prints native stderr as errors under `$ErrorActionPreference='Stop'`. Scripts should check exit codes or set `Continue`.
- **GitHub CLI absent:** `gh` is not installed; GitHub operations use Git Credential Manager and REST API calls or the web UI.
- **Competition rules not yet verified in this repository:** official Astra 6.3 Game Builders Challenge rules, deadlines and submission requirements must be checked from authoritative sources before Phase 5.
- **No open-source licence:** project is `UNLICENSED`; public repo is not an open-source grant.

## Reporting a new issue

Open an issue at <https://github.com/arnav27-22/incursion-2227/issues> with reproduction steps, browser/OS/device, renderer path (WebGL2 or Canvas 2D), quality tier, URL options, expected/actual result and console output. Do not include secrets, tokens or personal data. When fixed, update this file and `TESTING.md` with the verified resolution.
