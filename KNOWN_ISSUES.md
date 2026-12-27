# Known Issues

Last reviewed: 2026-12-27 (Phase 0). This file lists real limitations and defects only. Planned features missing by design are described in `ROADMAP.md` and `GAME_DESIGN.md`, not as bugs.

## Scope limitations (by design in Phase 0)

| Item | Status / impact |
| --- | --- |
| No gameplay | There is no player controller, combat, enemy, mission, objective, HUD gameplay, audio or save system. The preview is a rendering foundation only. |
| Not the competition build | Nothing has been prepared for or submitted to the Astra 6.3 Game Builders Challenge. The UI says so honestly. |
| Canvas 2D is a preview, not gameplay | When WebGL2 is unavailable, the Canvas 2D fallback renders a stylised orbital vista and states that full 3D gameplay requires WebGL2. Future 3D gameplay will require a clear WebGL2 gate in fallback mode. |
| No final character or environment assets | AEGIS-7, story, missions and world are design documents only. No GLB, audio, font or reference files exist; `docs/assets/*` and `references/` are placeholders. |
| No Web Audio / `localStorage` | Not implemented in Phase 0; no persistence or network calls occur. |
| WebGPU not used | The renderer baseline is WebGL2 + Three.js r188. `navigator.gpu` is only probed/recorded in capabilities, not used. |

## Verified limitations and minor defects

| ID | Severity | Area | Description | Status / workaround |
| --- | --- | --- | --- | --- |
| KI-01 | Cosmetic | Mobile UI (360×640) | At 360 CSS px wide, the telemetry renderer value is truncated with an ellipsis ("WebGL2 · Thre…") and the footer note is truncated ("NOT …"). The preview note above the planet still states that this is Phase 0 and not the competition entry. | Open. Acceptable for Phase 0; adjust compact telemetry typography or shorten the label in Phase 1 UI work. |
| KI-02 | Low | Canvas 2D fallback performance | Headless Chrome with WebGL disabled rendered the 1280×800 Canvas 2D fallback at 16–19 fps (software environment). Fallback redraws gradients/stars each frame and caps DPR at 1.5. | Open. Not performance-critical as a compatibility preview, but do not reuse this drawing path as an interactive game mode without caching/optimisation. |
| KI-03 | Low | Startup work | Procedural planet maps (512×256 / 768×384 / 1024×512 × 2 maps) are generated synchronously on the main thread during boot, so High tier can block briefly on slow hardware. No loading progress percentage is shown (the loader shows real phase text, not a fake percentage). | Open. Measure on real low-end hardware in Phase 1; consider async/chunked generation or smaller default maps if boot feels slow. |
| KI-04 | Low | Device detection | `navigator.deviceMemory` is Chromium-only and capped at 8; `hardwareConcurrency` can be misleading; Firefox/Safari lack these hints and resolve to Medium unless constrained. Tier selection is heuristic and may over- or under-estimate device capability. | Open by design. Users can override with `?quality=low|medium|high`; adaptive scaling corrects within tier limits. |
| KI-05 | Low | Build warning (tooling only) | `npm run build` warns that the single JS chunk (578.62 kB, mostly bundled Three.js) exceeds Vite's 500 kB warning threshold. This affects only the local sanity build, not the deployed `docs/` site. | Known/expected; documented in `DEVELOPMENT.md` and `TESTING.md`. Revisit code-splitting only if the Vite build becomes the deployed artifact or real loading benefits. |
| KI-06 | Info | WebGL context loss | Context-lost/restored handlers show notices and stop/restart the loop, but have no automated test; actual restoration behavior depends on the browser/GPU driver. | Open; test manually with a context-loss extension or browser tooling before relying on it for gameplay. |
| KI-07 | Info | `CanvasFallback.dispose()` not exercised | Disposal code exists for the fallback canvas, but Phase 0 never transitions away from an active fallback at runtime, so it is not exercised in the browser. | Low risk; will be exercised when game state transitions are added and should get tests then. |
| KI-08 | Info | No browser/GPU benchmark matrix yet | Verified only in headless Chrome on the baseline machine plus an in-app Chromium check during development. Firefox, Safari, Edge separately, real phones and real-GPU long sessions are untested. | Open; planned for Phase 1/2 testing. Do not claim cross-browser or 60 fps real-GPU guarantees. |
| KI-09 | Info | Very wide viewports | Internal frame height is capped by tier; ultra-wide viewports still scale width proportionally and can exceed the typical 16:9 pixel count. | Edge case; users can force a lower tier. No layout failure observed at tested sizes. |

## Environment / project constraints

- **No reference images supplied:** `references/` is empty; visual designs in docs are proposals, not reference-matched reproductions.
- **Baseline toolchain:** Node `24.18.0`, npm `11.17.0`, Git `2.56.0.windows.4`; PowerShell 5.1 prints native stderr as errors under `$ErrorActionPreference='Stop'`. Scripts should check exit codes or set `Continue`.
- **GitHub CLI absent:** `gh` is not installed; GitHub operations use Git Credential Manager and REST API calls or the web UI.
- **Competition rules not yet verified in this repository:** official Astra 6.3 Game Builders Challenge rules, deadlines and submission requirements must be checked from authoritative sources before Phase 5.
- **No open-source licence:** project is `UNLICENSED`; public repo is not an open-source grant.

## Reporting a new issue

Open an issue at <https://github.com/arnav27-22/incursion-2227/issues> with reproduction steps, browser/OS/device, renderer path (WebGL2 or Canvas 2D), quality tier, URL options, expected/actual result and console output. Do not include secrets, tokens or personal data. When fixed, update this file and `TESTING.md` with the verified resolution.
