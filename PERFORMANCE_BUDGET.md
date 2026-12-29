# Performance Budget

## Phase 3–6 local review

The refreshed sweep in reports/final/frames.json (21 rows, 45 intervals after a 2.5 s settle) was recorded after the walker geometry cache, lower-horizon revision and convoy/escort/relay/walker additions. No page errors or horizontal overflow. Steady-state medians were 16.6–17.6 ms, but the run was noisy because a desktop browser was also open on the target laptop: GHOST PROTOCOL read 52.9 mean / 33.3 ms p95 / 33.8 ms p99 (43.5 / 45.6 / 65 ms in an earlier pass; 34.3 / 59 / 446 ms previously), NEON CITADEL control read 41.4 / 50.4 / 66.4 ms, and re-entering FIRST CONTACT kept 120–121 geometries and 22–23 textures. The walker geometry cache (per-type merged geometry plus prewarmWalkerTypes() at GameSession load) is the change behind the GHOST PROTOCOL improvement. These are diagnostic headless samples only; keep the sustained targets and real-device gates open.

Earlier milestone notes follow.

## Phase 2B.14 / Phase 3 measurements (2026-12-28, headless Chrome, Low tier)

Measured on the baseline laptop with the Vite dev server, `?quality=low&debug=stats`, 1440×900 CSS px, internal frame 864×540, after one frame with `renderer.info` reset at frame start (calls/triangles include HUD-adjacent game scene only). Treat as headless smoke counters, not a visible-GPU benchmark.

| Scene | Draw calls | Triangles | Notes |
| --- | ---: | ---: | --- |
| Chapter 0 FIRST CONTACT — before 2B.14 | 72 | 44,810 | Phase 2B.13 sample |
| Chapter 0 FIRST CONTACT — after 2B.14 | 76 | 48,942 | +6 stalls, boards, skybridges, rings, towers |
| Chapter 1 BLACKOUT — before / after | 57 → 59 | 29,652 → 32,984 | +4 holo pillars, common expansion |
| Chapter 2 FALLEN DISTRICT — before / after | 66 → 71 | 29,626 → 32,668 | common expansion |
| Chapter 3 LAST LAUNCH — before / after | 84 → 89 | 31,628 → 34,964 | +4 holo pillars, common expansion |
| ORBITAL INTERCEPT — stage 0 approach | 66 | 10,544 | cockpit view, no carrier visible |
| ORBITAL INTERCEPT — stage 0–1 combat | 71–79 | 11,116–11,538 | interceptor + carrier + effects |
| ORBITAL INTERCEPT — stage 2 shield nodes | 78–81 | 11,616–11,710 | carrier bow; nodes |
| ORBITAL INTERCEPT — stage 3 core + reveal | 73–86 | 11,284–12,214 | detonation bursts |

**Cyborg avatar payload:** `docs/assets/avatars/cyborg/cyborg.gltf` 58 kB, `cyborg.bin` ~1.83 MB, 13 WebP maps; total ~2.9 MB on disk, fetched only when the avatar is selected. In the viewer the loaded model reports 23 meshes, 53,995 triangles and 65 bones. AEGIS-7 remains the default avatar, so this cost is opt-in.

**FPS caveat:** the headless orbital runs reported 60 fps at Low/864×540 in the telemetry, and city frames reported 54–60 fps, but these are single-session headless software-GL samples on the dev server, not frame-time distributions, and do not replace the Phase 2B visible-browser benchmark item in `KNOWN_ISSUES.md`.

## 0.3.0 · static subpath measurements

| Tier | Buffer | Mean FPS | Median FPS | 1% low | Frame ms p50 / p95 / p99 | Calls min / mean / max | Peak triangles | Geometries / textures | Ready ms |
|---|---|---:|---:|---:|---|---|---:|---|---:|
| low | 864 × 540 | 54 | 60.24 | 6.02 | 16.6 / 18 / 50.2 | 72 / 72.96 / 78 | 46,282 | 95 / 18 | 7875 |
| medium | 1152 × 720 | 49 | 59.17 | 19.26 | 16.9 / 34.5 / 50 | 117 / 118.12 / 123 | 114,392 | 96 / 21 | 1963 |
| high | 1440 × 900 | 28.67 | 30.03 | 12.05 | 33.3 / 50.3 / 66.9 | 117 / 118.08 / 123 | 170,540 | 96 / 21 | 5497 |
| Low window | 864 × 540 | 49.95 | 60.24 | 3.46 | 16.6 / 25 / 83.2 | 55 / 68.92 / 81 | 46,752 | 95 / 18 | 7201 |

**Method.** Chrome on the local Windows laptop, 1440 × 900 CSS pixels at DPR 1. The first three rows used headless Chrome for six seconds each. The last row used headed Chrome for ten seconds, with document visibility reported as visible and focus reported as True. These short runs use real-time frame callbacks. They do not establish sustained performance.

Serve the unchanged docs tree under /incursion-2227/ locally, with no HTTP compression. Start with a fresh profile, clear the HTTP cache between tiers, open ?debug=stats&adaptive=0&quality=low (or medium or high), hide debug readouts and play. Restart the mission five times from spawn, allowing eight animation frames after each restart. Measure from the same fixed opening position facing the HQ, with enemies active. After isolated draw counts, warm up 16 frames. Sample requestAnimationFrame intervals and renderer.info after each frame. Mean FPS is 1000 divided by mean frame time. The 1% low uses the mean of the slowest 1% of intervals rounded up to whole frames. Ignore the first partial interval. Ready time is navigation start to the app ready attribute, including initial scene generation. Tier order, background tasks and shader caching affect timing.

**Draw calls.** The renderer resets counters once before each frame. A second render with one group hidden at a time attributed 32 Low calls to the district, 22 to the suit and 13 to drones. Five remaining calls include sky and other objects. On Medium and High these counts were 55, 44, 13 and 5 respectively, including shadow work. Counts during combat vary with projectiles and effects.

**Transfer and memory.** Each headless navigation transferred 1,315,231 bytes including estimated headers, with 1,304,131 bytes of response bodies. This local test does not measure GitHub’s compression or network latency. Geometry and texture counts stayed constant through the five restarts on every tier. Sampled JS heap in MB before and after five restarts follows.

- low — 30.5 → 29.4
- medium — 52.0 → 44.1
- high — 59.3 → 65.4
- Low window — 29.7 → 28.5

Heap measurements include browser garbage collection and transient allocations. The High increase warrants a longer soak. No claim of leak-free behavior is made. See [headless samples](reports/phase-2a/headless.json) and [window samples](reports/phase-2a/window.json). The memory triples give geometry count, texture count and sampled JS heap bytes.

## Phase 1 archive

This document separates **design targets** from **actual measurements**. Phase 1 adds the playable *FIRST CONTACT* mission and its smoke measurements (section 4.2). All gameplay numbers so far are **headless-Chrome smoke measurements on the baseline laptop**, not a visible-window GPU benchmark. Re-measure on real hardware at every phase and record real numbers before claiming a target is met.

## 1. Baseline hardware

Audited 2026-12-27 on the development machine:

| Component | Value |
| --- | --- |
| OS | Windows 11 Home Single Language, version 10.0.26300 |
| CPU | AMD Athlon Silver 3050U — 2 cores / 2 threads |
| RAM | 5.9 GB total, about 1.4 GB available at audit time |
| GPU | AMD Radeon Graphics (integrated) |
| Disk | C: 20.6 GB free of 188 GB |
| Runtime/tools | Node 24.18.0, npm 11.17.0, Git 2.56.0.windows.4, Chrome and Edge installed |

This is a constrained low-end baseline. Design decisions must not assume a discrete GPU. Browser capability hints (`deviceMemory`, `hardwareConcurrency`) are coarse and unavailable or capped in some browsers, so they are hints only.

## 2. Quality tiers (implemented in `QualityManager.js`)

| Setting | Low | Medium | High |
| --- | --- | --- | --- |
| Frame-rate target | 30 fps | 45 fps | 60 fps |
| Frame-time target | 33.3 ms | 22.2 ms | 16.7 ms |
| Internal height cap | 540 px | 720 px | 1080 px |
| Max device pixel ratio | 1 | 1.25 | 2 |
| Minimum adaptive render scale | 0.65 | 0.70 | 0.75 |
| MSAA (`antialias`) | Off | Off | On |
| Star count | 420 | 860 | 1,400 |
| Ring segments | 96 | 128 | 160 |
| Planet geometry | 48 × 32 | 56 × 38 | 72 × 48 |
| Atmosphere geometry | 40 × 24 | 48 × 28 | 56 × 36 |
| Moon geometry | 20 × 14 | 24 × 16 | 32 × 20 |
| Planet texture maps (albedo + emissive) | 512 × 256 | 768 × 384 | 1024 × 512 |
| GPU power preference | `default` | `high-performance` | `high-performance` |

These are **targets**, not guaranteed frame rates. Low tier intentionally prefers a clean, lower-resolution image over dropping frames on integrated graphics. Internal frame dimensions are capped by height regardless of viewport width; an extremely wide viewport can still produce a wide frame.

## 3. Tier selection and adaptive behavior

Tier selection order (`resolveQualityTier`):

1. Valid `?quality=low|medium|high` override.
2. `navigator.connection.saveData` true → Low.
3. Constrained hardware — `deviceMemory <= 4`, `hardwareConcurrency <= 2`, or WebGL2 `MAX_TEXTURE_SIZE < 4096` → Low.
4. High-end — `deviceMemory >= 8`, `hardwareConcurrency >= 8`, `MAX_TEXTURE_SIZE >= 8192` and fine pointer → High.
5. Otherwise Medium.

Adaptive render scale (`QualityManager.recordFrame`):

- Evaluates 1-second windows; the first two windows are warm-up grace and never change scale.
- Ignores frames with non-finite/non-positive `dt` or `dt > 0.25 s` to avoid reacting to tab stalls.
- Below **86% of target fps**: decrease `renderScale` by 0.10, down to the tier minimum.
- Above **115% of target fps** for **four consecutive windows**: increase `renderScale` by 0.05, up to 1.0.
- Any unhealthy or merely adequate window resets the recovery streak.
- `?adaptive=0` disables scale changes; startup tier and caps still apply.
- `GameLoop` clamps `dt` to `0.1 s`; systems clamp again where appropriate.

Effective pixel ratio = `min(devicePixelRatio, maxPixelRatio, maxInternalHeight / viewportHeight) * renderScale`, with a floor of 0.35. CSS pixel size never changes.

Examples verified by unit tests:

| Viewport | DPR | Tier | Pixel ratio (scale 1) | Internal frame |
| --- | --- | --- | --- | --- |
| 1920×1080 | 1 | Low | 0.5 | 960×540 |
| 1366×768 | 1 | Low | 0.703125 | 960×540 |
| 1920×1080 | 1 | Medium | 0.6667 | 1280×720 |
| 3840×2160 | 2 | High | 0.5 | 1920×1080 |
| 1920×1080 | 2 | High | 1.0 | 1920×1080 |

## 4. Phase 0 actual measurements (smoke evidence, not benchmarks)

All browser runs below were on the baseline machine using Chrome (headless CDP probes with software rendering). They confirm boot, fallback, console cleanliness and layout; **they are not real-GPU frame-rate guarantees**. No real mobile device or GPU-accelerated long-session benchmark has been performed.

| Run | Viewport / DPR | Options | Renderer / tier | Internal frame | Observed fps | Console errors / overflow |
| --- | --- | --- | --- | --- | --- | --- |
| Desktop high | 1440×900 / 1 | `?quality=high&adaptive=0` | WebGL2 / High | 1440×900 | 60 fps | 0 / none |
| Desktop auto | 1440×900 / 1 | none | WebGL2 / Low | 864×540 | 60 fps | 0 / none |
| Mobile WebGL | 390×844 / 2 (touch) | `?quality=low&adaptive=0` | WebGL2 / Low | 249×540 | 60 fps | 0 / none |
| Mobile fallback | 390×844 / 2 (touch) | `?renderer=2d` | Canvas 2D / Compatibility | 585×1266 | 60 fps | 0 / none |
| Short mobile WebGL | 360×640 / 2 (touch) | `?quality=low&adaptive=0` | WebGL2 / Low | 303×540 | 60 fps | 0 / none |
| Short mobile fallback | 360×640 / 2 (touch) | `?renderer=2d` | Canvas 2D / Compatibility | 540×960 | 60 fps | 0 / none |
| Desktop no WebGL | 1280×800 / 1 | `?adaptive=0`, GPU/WebGL flags disabled | Canvas 2D / Compatibility | 1280×800 | 16–19 fps across runs | 0 / none |

Notes:

- Headless Chromium often uses software rasterization (SwiftShader/ANGLE), so 60 fps above does not prove 60 fps on a real integrated GPU. Conversely the 16–19 fps no-WebGL fallback runs show the 2D canvas at full 1280×800 is not a gameplay mode and is not performance-critical.
- The final evidence captures in `reports/phase-0/` were taken after the final layout/renderer edits: `desktop-webgl.png` is the 1440×900 High-tier run; `mobile-webgl.png` and `mobile-fallback.png` are 390×844 DPR 2; `desktop-fallback-auto.png` is the 1280×800 WebGL-disabled auto-fallback run.
- The no-WebGL run was launched without `?renderer=2d`, confirming the automatic fallback path. Its slower frame rate reflects full-size unoptimized Canvas 2D drawing in software-rendered headless mode.
- Loader-to-ready timing from headless probes (~1.6–8.0 s across runs, including software startup and CDP emulation overhead) is not reported as a load benchmark; real-device load timing is still unmeasured.

## 4.2 Phase 1 actual measurements (headless Chrome smoke, not a visible-GPU benchmark)

**Environment:** `HeadlessChrome/159.0.0.0`, Windows 11, 2 logical cores, `deviceMemory` hint 4, WebGL2 via ANGLE D3D11 adapter `"AMD Radeon(TM) Graphics (0x000015D8) Direct3D11 vs_5_0 ps_5_0, D3D11)"`, viewport 1440×900 DPR 1, `?debug=stats&quality=<tier>&adaptive=0`. Each tier sampled menu idle, then gameplay with continuous forward movement and automatic rifle fire. Values are averages (with min/median where noted) from the in-page fps sampler. Console/page errors were 0 in every tier.

| Tier | Target | Internal frame | Menu average | Gameplay average | Gameplay min / median |
| --- | --- | --- | --- | --- | --- |
| Low | 30 fps | 864×540 | 58.2 fps | 47.6 fps | 27.9 / 52.5 fps (max 58.5) |
| Medium | 45 fps | 1152×720 | 59.5 fps | 51.5 fps | 26.6 / 54.3 fps |
| High | 60 fps | 1440×900 | 57.4 fps | 40.0 fps | 24.0 / 41.1 fps (telemetry ~41) |

- **Low-tier scene counters during gameplay:** 249 draw calls, 8,312 triangles, 256 geometries, 16 textures (reported by the debug telemetry from `renderer.info`). Medium/High add resolution and MSAA (High) but the same district content; counters were not separately captured per tier.
- **Adaptive scaling:** forced `?quality=high` with adaptive scaling enabled ran for 11 s of gameplay; render scale stepped 1.0 → 0.9 → 0.8 → 0.75 (final internal frame 1080×675). Frame-rate samples were noisy (27–59 fps) with several later windows around 52–58 fps. This shows back-off working; it is not a stability guarantee.
- **Auto-selected tier on this machine:** Low ("constrained hardware": 2 logical cores, 4 GB memory hint).
- **Menu and gameplay scene budget status:** the menu backdrop retains the Phase 0 planet scene; the mission scene measured 8,312 triangles and 249 draw calls on Low, which is **above** the provisional Phase 1 ceiling of 60 draw calls written before implementation (see section 6). This is a planning miss to address in Phase 2 (batching/instancing candidates) or to re-baseline against measured Low-tier results on real hardware.
- **What is not measured:** visible-window GPU performance, frame-time P50/P95/P99, JS heap/GC, GPU memory, boot-to-ready and wave-start build time on a visible browser, real phone performance, thermal throttling, sustained sessions beyond roughly one minute.
- **Caveat:** headless Chromium frame pacing is uneven; the Low average above 30 fps suggests the target is plausible on this adapter but does not prove it. Do not present these numbers as real-GPU guarantees.

## 5. Static budgets (measured from files)

### 5.1 Phase 0 snapshot

| Item | Raw | Gzip (level 9) |
| --- | --- | --- |
| Vendored Three.js r188 ES module | 758,415 B (~741 KiB) | 188,016 B (~184 KiB) |
| App source + CSS + HTML + shaders (18 files, excluding vendor) | ~92 KB | ~29 KB (sum of individual gzip) |
| Total `docs/` static files | ~852 KB (before screenshots) | — |
| `node_modules/` installed footprint | 59.9 MB | — |
| Vite production JS bundle (sanity build) | 578.62 kB | 145.90 kB |
| Vite production CSS | 15.21 kB | 4.33 kB |

No web fonts, images or audio are downloaded by the preview. The CSS/JS are same-origin static files with no third-party requests.

### 5.2 Phase 1 snapshot (2026-12-27)

| Item | Raw | Notes |
| --- | --- | --- |
| Vendored Three.js r188 ES module | 758,415 B | unchanged; 188,016 B gzip |
| `docs/js/` source excluding vendor | 27 files, ~366 KB | includes 15 new `game/*.js` modules (~6,398 lines measured) |
| `docs/css/` | ~68 KB (4 files) | main, menu, hud, responsive |
| Total `docs/` static payload | 50 files, ~1.21 MB | includes vendored Three.js; no runtime images/audio/fonts |
| `node_modules/` installed footprint | 59.9 MB (17 packages) | unchanged from Phase 0; no new dependencies |
| Vite production JS bundle (sanity build) | 765.64 kB | 198.28 kB gzip; mostly Three.js |
| Vite production CSS | 49.57 kB | 10.80 kB gzip |
| Vite production HTML | 33.63 kB | 7.67 kB gzip |
| Evidence captures | 32 PNGs in `reports/phase-1/` | not loaded by the site; not deployed with `docs/` |

No web fonts, images or audio are downloaded at runtime. Sound is synthesized at runtime with Web Audio; models and textures are generated at runtime in code.

## 6. Provisional Phase 1+ budgets (status after Phase 1)

These remain planning ceilings; Phase 1 measured only part of them (headless smoke, section 4.2).

These are planning ceilings for the playable vertical slice. Validate and revise after real measurements.

### Frame time (per tier)

| Tier | Total frame | Simulation/JS | Render submit (CPU) | GPU target |
| --- | --- | --- | --- | --- |
| Low | ≤ 33.3 ms | ≤ 5 ms | ≤ 6 ms | Remaining, 30 fps |
| Medium | ≤ 22.2 ms | ≤ 4 ms | ≤ 5 ms | Remaining, 45 fps |
| High | ≤ 16.7 ms | ≤ 3 ms | ≤ 4 ms | Remaining, 60 fps |

P95 frame time should remain within the tier budget after warm-up; no single non-loading hitch above 150 ms during combat.

### Scene complexity (provisional vs Phase 1 Low-tier measurement)

| Metric | Low target | Medium target | High target | Phase 1 Low measured (headless) |
| --- | --- | --- | --- | --- |
| Visible triangles per frame | ≤ 40k | ≤ 100k | ≤ 220k | 8,312 |
| Draw calls per frame | ≤ 60 | ≤ 120 | ≤ 220 | **249 — over target** |
| Texture memory (GPU estimate) | ≤ 64 MB | ≤ 128 MB | ≤ 256 MB | Not measured (16 textures registered) |
| Geometries registered | — | — | — | 256 |
| Dynamic lights (non-ambient) | ≤ 2 | ≤ 3 | ≤ 4 | 2 non-ambient direct lights (sun + rim) plus 1 hemisphere light in `City.js`; menu/character-viewer lights are not in the mission scene |
| Transparent/additive overlaps at once | ≤ 4 | ≤ 6 | ≤ 10 | Not measured |
| Shadow maps / post-processing | None | None | None by default | None implemented |

The 249 draw calls against the earlier ≤ 60 ceiling is a real gap: the district has many individually drawn architectural pieces, street furniture instances and signs. Candidate reductions for Phase 2: merge static district geometry by material/atlas, instance repeated props more aggressively, batch decals/signs, and measure on a visible browser before/after. No claim is made yet that the Low tier meets the draw-call budget.

### Memory and asset delivery (provisional)

- Initial HTML + CSS + JS + critical assets: target ≤ 450 KB gzip; absolute Phase 1 ceiling 600 KB gzip.
- Per-mission lazy payload: target ≤ 12 MB gzip including GLB, textures and audio; avoid monolithic downloads on first load.
- JS heap after 10 minutes of play: ≤ 220 MB Low, ≤ 320 MB Medium, ≤ 450 MB High; no unbounded growth across retries.
- GLB single character asset: ≤ 3 MB gzip; preview models much smaller.
- Texture rules: procedural where practical; power-of-two atlas maps, tier-appropriate sizes, no 4K textures in Phase 1, generate mipmaps for 3D surfaces.
- Audio: stream/loop music without blocking first interaction; short SFX decoded once and reused; no per-frame node churn.

### Interaction budgets

- First user input acknowledgment after a real click/tap: target < 100 ms.
- Retry from failure to player control: target < 2 s without a page reload.
- Pause/resume: immediate state freeze; audio ducks within one frame.
- Resize/orientation change: recompute within one rAF; no visible stretch for more than two frames.

## 7. Measurement protocol (Phase 1+)

1. Test on the baseline Athlon Silver 3050U in a **real visible browser** with hardware acceleration, plus at least one representative mid-range device and one phone.
2. For each tier: 1440×900 desktop, 390×844 mobile; record warm-up excluded, at least 120 seconds of active gameplay and a 10-minute idle/retry soak.
3. Use browser performance tooling (Chrome DevTools Performance + Memory, `PerformanceObserver` long tasks, in-game frame timer) and report median, P95 and worst frame times, plus fps, JS heap before/after GC, GPU texture estimate and total transferred bytes.
4. Test CPU throttling (4× and 6×) and network throttling (Fast 3G/Slow 4G) to expose main-thread and loader issues; label results clearly as throttled.
5. Record hardware, browser version, flags, commit SHA, URL options and observed numbers in `TESTING.md`. Do not copy targets into measurement tables.
6. Fix budget misses in this order: reduce overdraw/transparency, reduce lights/draw calls, simplify materials/geometry, reduce internal resolution cap, lazy-load assets, then add quality tiers only if justified.

## 8. Known performance risks

- The vendored Three.js module is ~741 KiB raw / ~184 KiB gzip; it is the single largest initial download and is cached by the browser after first visit.
- Procedural planet maps are generated on the CPU at boot (up to 1024×512 × 2 maps on High). Starting *FIRST CONTACT* also builds the district, its canvas facade/ground/sign textures, the AEGIS-7 model, drone assets and effects pools on the main thread. Both can block briefly on slow hardware; real-device boot and wave-start timing is unmeasured.
- **District draw calls (249 on Low, measured headless)** exceed the original ≤ 60 ceiling. Draw-call reduction (merging static meshes, instancing, atlasing) is the main Phase 2 optimisation candidate; until then the Low fps target is supported only by the headless smoke figures.
- The procedural texture is computed once per boot; planet shading uses a bump map derived from the albedo, which has a GPU cost on Low tier integrated GPUs. Monitor.
- The Canvas 2D fallback redraws gradients and stars every frame at up to 1.5× DPR; it is acceptable as a compatibility preview but would need caching/lower DPR if reused for interactive menus.
- Adaptive scaling reacts after up to two warm-up seconds plus one window; severe low-end devices may briefly stutter at startup. The two-window grace is deliberate to avoid reacting to shader compilation.
- `deviceMemory` is Chromium-only and capped at 8; `hardwareConcurrency` can be misleading. Tier detection is a heuristic, not a benchmark.
- Headless Chrome measurements reflect headless frame pacing and ANGLE in a single laptop session; they must never be presented as visible-window real-GPU results.
- Mid-mission quality changes rebuild the renderer and restart the current wave from its checkpoint (documented in the UI); the rebuild cost is a procedural scene rebuild and was not timed.
