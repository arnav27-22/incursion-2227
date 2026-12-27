# Performance Budget

This document separates **design targets** from **actual measurements**. Phase 0 is a lightweight orbital preview; no gameplay performance has been measured. Re-measure on real hardware at every phase and record real numbers before claiming a target is met.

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

## 5. Phase 0 static budgets (measured from files)

| Item | Raw | Gzip (level 9) |
| --- | --- | --- |
| Vendored Three.js r188 ES module | 758,415 B (~741 KiB) | 188,016 B (~184 KiB) |
| App source + CSS + HTML + shaders (18 files, excluding vendor) | ~92 KB | ~29 KB (sum of individual gzip) |
| Total `docs/` static files | ~852 KB (before screenshots) | — |
| `node_modules/` installed footprint | 59.9 MB | — |
| Vite production JS bundle (sanity build) | 578.62 kB | 145.90 kB |
| Vite production CSS | 15.21 kB | 4.33 kB |

No web fonts, images or audio are downloaded by the preview. The CSS/JS are same-origin static files with no third-party requests.

## 6. Provisional Phase 1+ budgets (not yet enforced or measured)

These are planning ceilings for the playable vertical slice. Validate and revise after real measurements.

### Frame time (per tier)

| Tier | Total frame | Simulation/JS | Render submit (CPU) | GPU target |
| --- | --- | --- | --- | --- |
| Low | ≤ 33.3 ms | ≤ 5 ms | ≤ 6 ms | Remaining, 30 fps |
| Medium | ≤ 22.2 ms | ≤ 4 ms | ≤ 5 ms | Remaining, 45 fps |
| High | ≤ 16.7 ms | ≤ 3 ms | ≤ 4 ms | Remaining, 60 fps |

P95 frame time should remain within the tier budget after warm-up; no single non-loading hitch above 150 ms during combat.

### Scene complexity (provisional)

| Metric | Low | Medium | High |
| --- | --- | --- | --- |
| Visible triangles per frame | ≤ 40k | ≤ 100k | ≤ 220k |
| Draw calls per frame | ≤ 60 | ≤ 120 | ≤ 220 |
| Texture memory (GPU estimate) | ≤ 64 MB | ≤ 128 MB | ≤ 256 MB |
| Dynamic lights (non-ambient) | ≤ 2 | ≤ 3 | ≤ 4 |
| Transparent/additive overlaps at once | ≤ 4 | ≤ 6 | ≤ 10 |
| Shadow maps / post-processing | None | None | None by default; only with measured approval |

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
- Procedural planet maps are generated on the CPU at boot (up to 1024×512 × 2 maps on High). This costs startup time and blocks the main thread briefly; measure boot-to-ready on real hardware and consider chunked generation or smaller defaults if it exceeds budgets.
- The procedural texture is computed once per boot; planet shading uses a bump map derived from the albedo, which has a GPU cost on Low tier integrated GPUs. Monitor.
- The Canvas 2D fallback redraws gradients and stars every frame at up to 1.5× DPR; it is acceptable as a compatibility preview but would need caching/lower DPR if reused for interactive menus.
- Adaptive scaling reacts after up to two warm-up seconds plus one window; severe low-end devices may briefly stutter at startup. The two-window grace is deliberate to avoid reacting to shader compilation.
- `deviceMemory` is Chromium-only and capped at 8; `hardwareConcurrency` can be misleading. Tier detection is a heuristic, not a benchmark.
- Headless Chrome measurements are software-rasterized and must never be presented as real-GPU results.
