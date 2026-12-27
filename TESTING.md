# Testing

**Scope tested:** Phase 0 rendering foundation preview only. No gameplay, audio, save system, character asset or competition build exists to test.

All results below were observed on 2026-12-27 unless marked otherwise. Numbers from browser smoke probes are smoke evidence from headless Chrome on the baseline machine, not benchmarks or cross-browser certification.

## 1. Automated checks

| Check | Command | Result (2026-12-27) |
| --- | --- | --- |
| Unit tests | `npm test` | **13 passed, 0 failed** (9 quality tests + 4 noise tests; ~0.69 s in final run, ~0.48–0.69 s across runs). |
| Project validator | `npm run validate` | **Passed — 170 checks**, 0 failures (final run after all Phase 0 files were present). |
| Vite production sanity build | `npm run build` | **Passed** — 21 modules transformed; JS 578.62 kB (gzip 145.90 kB), CSS 15.21 kB (gzip 4.33 kB), HTML 5.67 kB (gzip 1.93 kB), favicon 0.61 kB; ~0.8 s. Emits expected >500 kB chunk warning because Three.js is bundled into the sanity build. |
| GitHub Actions `Validation` | push/PR to `main`, manual | **Passed** — run [`52122581548`](https://github.com/arnav27-22/incursion-2227/actions/runs/52122581548) on foundation commit `baf8e1a`: job "Validate project" completed `success`; all steps green (checkout, Node 24 + npm cache, `npm ci --no-audit --no-fund`, validate, unit tests, Vite build). |

### Unit test coverage

`tests/quality.test.mjs` (9 tests):

- quality tier list and Low/Medium/High frame-rate targets, height caps, MSAA flags;
- conservative Low selection for ≤ 4 GB memory hints, ≤ 2 cores or max texture < 4096;
- Medium/High selection from available hints, coarse-pointer downgrade, missing hints → Medium;
- URL override precedence and Save-Data → Low; invalid override ignored;
- pixel ratio height capping and internal resolutions at 1920×1080 Low/Medium/High, 1366×768 Low, 3840×2160 High;
- adaptive scale clamping lower bound 0.35 and upper bound 1.0;
- `QualityManager` 2-window warm-up, 0.10 back-off steps to min 0.65, 4-window recovery +0.05, FPS calculation;
- non-finite/zero/negative/long frames ignored, adaptivity disabled, unknown tier throws.

`tests/noise.test.mjs` (4 tests):

- `clamp`, `clamp01`, `lerp`, `smoothstep` boundaries;
- deterministic bounded 3D value noise and fBm across coordinates, seed sensitivity;
- integer/edge coordinate stability;
- deterministic `hash2` and seed-reproducible `createRandom`.

Not unit-tested: DOM/UI classes, `App` lifecycle, Three.js scene construction, `CanvasFallback` drawing, shaders, CSS layout. These are covered only by manual/browser smoke checks so far.

## 2. Browser smoke tests (headless Chrome, baseline machine)

Tooling: temporary Chrome DevTools Protocol (CDP) probe run from outside the repository, using installed Chrome (`C:\Program Files\Google\Chrome\Application\chrome.exe`) in headless mode with explicit device metrics, touch emulation for mobile runs, 1.6 s settle after ready, and saved PNG screenshots. The probe is not committed; this is a manual verification script, not an automated CI browser suite.

| Run | Viewport / DPR | Options / flags | Ready state | Renderer / tier | Internal frame | FPS shown | Console errors | Horizontal overflow |
| --- | --- | --- | --- | --- | --- | --- | --- | --- |
| Desktop high | 1440×900 / 1 | `?quality=high&adaptive=0` | ready | WebGL2 · Three.js / High (60 fps target) | 1440×900 | 60 fps | 0 | None |
| Desktop auto | 1440×900 / 1 | none | ready | WebGL2 · Three.js / Low (30 fps target) | 864×540 | 60 fps | 0 | None |
| Mobile WebGL | 390×844 / 2, touch | `?quality=low&adaptive=0` | ready | WebGL2 · Three.js / Low (30 fps target) | 249×540 | 60 fps | 0 | None |
| Mobile fallback forced | 390×844 / 2, touch | `?renderer=2d` | ready | Canvas 2D / Compatibility | 585×1266 | 60 fps | 0 | None |
| Short mobile WebGL | 360×640 / 2, touch | `?quality=low&adaptive=0` | ready | WebGL2 · Three.js / Low (30 fps target) | 303×540 | 60 fps | 0 | None |
| Short mobile fallback | 360×640 / 2, touch | `?renderer=2d` | ready | Canvas 2D / Compatibility | 540×960 | 60 fps | 0 | None |
| Desktop automatic fallback | 1280×800 / 1 | `?adaptive=0`, `--disable-gpu --disable-webgl --disable-webgl2 --disable-software-rasterizer` | ready | Canvas 2D / Compatibility | 1280×800 | 16 fps (19 fps in an earlier run) | 0 | None |

Verified in the same probes:

- Loader hidden after ready transition; `#app[data-state="ready"]`; hero opacity reaches 1.
- Forced Canvas 2D hides `#viewport`, shows `#fallback-canvas`, changes eyebrow to "Compatibility mode · Canvas 2D" and note to the requested-fallback message.
- WebGL-disabled run automatically selected Canvas 2D with no `renderer=2d` parameter and note "WebGL2 is not available in this browser…".
- Telemetry internal frame equals actual canvas drawing-buffer width × height after the final `Renderer.js` fix (e.g. 249×540 on 390×844 mobile rather than rounded 250×540).
- No uncaught exceptions, console errors, HTTP ≥ 400 responses or failed network loads were recorded in any final run.

### Evidence captures

| File | Shows |
| --- | --- |
| `reports/phase-0/desktop-webgl.png` | 1440×900 High tier WebGL2 preview, 60 fps telemetry. |
| `reports/phase-0/mobile-webgl.png` | 390×844 DPR 2 WebGL2 Low tier preview, 249×540 internal, 60 fps. |
| `reports/phase-0/mobile-fallback.png` | 390×844 DPR 2 forced Canvas 2D compatibility preview, 585×1266 internal, 60 fps. |
| `reports/phase-0/desktop-fallback-auto.png` | 1280×800 automatic Canvas 2D fallback with WebGL disabled. |

The mobile captures were retaken after lowering/re-sizing the portrait planet so orbit rings no longer cross the preview note, and after fixing telemetry to report the real canvas buffer width.

### Visual review notes

- Desktop 1440×900 High, mobile 390×844 WebGL/fallback and short mobile 360×640 WebGL/fallback were visually inspected: title, copy, honest preview note, planet and telemetry fit without text overlap or horizontal scrolling.
- At 360×640, telemetry truncates the renderer value with an ellipsis ("WebGL2 · Thre…") and the footer note truncates; the preview note still states that this is not the competition entry. Tracked as a cosmetic issue in `KNOWN_ISSUES.md`.
- WebGL Low tier on 390×844 DPR 2 has a visibly pixelated planet because the internal frame is only 249×540 upscaled to 390×844; this is intentional resolution scaling for low-end hardware, not broken rendering.

## 3. What was NOT tested

The following are **not performed** and must not be claimed:

- No automated end-to-end/browser test suite in the repository (no Playwright/Selenium dependency). Browser probes are manual, external scripts.
- No real mobile device, tablet, Firefox, Safari or Edge testing; only headless Chrome was exercised (local and Pages URL). Edge shares Chromium but was not separately run.
- No real-GPU performance benchmarking, sustained soak, memory-leak profiling or CPU/network throttling. Headless numbers are not real-GPU guarantees.
- No screen-reader, keyboard-only trap audit or automated accessibility (axe/Lighthouse) report.
- No automated test of `webglcontextlost` / `webglcontextrestored` notice and recovery, although the code path exists.
- No automated test of window resize/orientation events or tab visibility cycling beyond initial viewport emulation.
- No network failure testing (for example offline after first load) or service worker/offline behavior (none exists).
- No unit tests for `App`, `PreviewUI`, `DevScene` or `CanvasFallback`.
- No gameplay, input, audio, save, progression or competition-rule compliance tests, because none of those features exist.

## 4. Issues caught and resolved during Phase 0 verification

| Issue | Resolution |
| --- | --- |
| Vite dev server returned 500 for `Renderer.js`/`DevScene.js` due to one-too-shallow vendor import (`../vendor/...`). | Corrected imports to `../../vendor/three/three.module.min.js`; re-ran preview with no console errors and validator import checks. |
| Recovery unit test initially expected recovery one window earlier than the implementation's documented 4-window streak + 2 warm-up windows. | Test was corrected to consume warm-up windows; implementation behavior documented and covered. |
| Telemetry showed 250×540 while Three.js allocated a 249×540 buffer due to floor rounding at fractional pixel ratios. | `applyRendererResolution` now reports actual `renderer.domElement.width/height` and real pixel ratio. |
| Portrait planet/orbit ring overlapped the preview note as the hero text wrapped on 390×844. | Reduced portrait WebGL scale to 0.42 and moved it lower; fallback uses `0.68h` center and `min(0.3w, 0.115h)` radius; re-captured and visually verified tall and short mobile layouts. |

## 5. GitHub Actions CI

Workflow: `.github/workflows/validation.yml` ("Validation").

- Triggers: `push` to `main`, `pull_request` to `main`, `workflow_dispatch`.
- Permissions: `contents: read` only; no secrets; no deployment step.
- Concurrency group `validation-${{ github.ref }}` with `cancel-in-progress: true`.
- Steps on `ubuntu-latest`, timeout 8 minutes: checkout v4 → setup-node v4 (Node 24, npm cache) → `npm ci --no-audit --no-fund` → `npm run validate` → `npm test` → `npm run build`.
- Deployment is handled separately by native GitHub Pages from `main` / `docs`, not by this workflow.

Actual Phase 0 result: run `52122581548` for `baf8e1a` passed all steps on 2026-12-27. A docs/status follow-up commit triggers a subsequent run; see `STATUS.md` for the current verified state.

## 5.1 Live GitHub Pages smoke verification (2026-12-27)

After Pages reported `built` for `baf8e1a`:

- `GET https://arnav27-22.github.io/incursion-2227/` → HTTP 200, 5,766 bytes, `text/html; charset=utf-8`, title includes `INCURSION 2227`.
- Asset checks → CSS 200 `text/css`; JS modules and vendored Three 200 `application/javascript`; licence text 200 `text/plain`; favicon 200 `image/svg+xml`; unknown path → 404. `.nojekyll` and placeholder files are reachable but irrelevant to users.
- Headless Chrome against the live Pages URL:
  - **Desktop auto** 1440×900 DPR 1: `ready`, WebGL2 · Three.js, Low · 30 fps target, 864×540 internal, 60 fps, 0 console errors, 0 overflow.
  - **Mobile forced fallback** 390×844 DPR 2 touch, `?renderer=2d`: `ready`, Canvas 2D, Compatibility, 585×1266 internal, 60 fps, 0 console errors, 0 overflow.
- Live automatic fallback when WebGL is disabled was not separately repeated; the local identical `docs/` tree verified that path with flags. Live Firefox/Safari/real-device testing was not performed.

## 6. Manual test plan for the next change

For any renderer/UI/CSS change:

1. `npm run check` and `npm run build`.
2. `npm run dev`; check desktop 1440×900 WebGL, 390×844 touch WebGL Low, 360×640 short WebGL, `?renderer=2d` at mobile width, and WebGL-disabled auto fallback.
3. Inspect screenshots at each size for text overlap, clipped controls, fake/inaccurate copy and honest telemetry.
4. Check console errors/network failures, reduced-motion emulation if motion changed, and resize/tab visibility if lifecycle changed.
5. Update this file and `STATUS.md` with what was actually observed.

## 7. Test plan for Phase 1 (planned)

- Unit tests (Node): player movement/turn math, dodge i-frames, attack hit windows and cooldowns, health/damage/death, enemy state transitions, objective progression, settings/save validation and migration.
- Headless browser smoke (lightweight, optional in CI): boot title screen, start encounter, move/attack via synthetic input, enemy takes damage and dies, player can fail and retry, settings persist via `localStorage`.
- Real-hardware performance run with Low/Medium/High, recording P50/P95 frame time and memory per `PERFORMANCE_BUDGET.md`.
- Cross-browser matrix (Chrome, Edge, Firefox, Safari) and at least one Android/iOS touch device.
- Failure-path tests: GLB missing/corrupt, audio context blocked/fails, localStorage unavailable/corrupt, context loss, window blur while keys held.
- Accessibility checks: keyboard navigation, focus order, captions, reduced motion, colour-independent telegraphs.
