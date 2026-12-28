# Dependency Plan

## Phase 3–6 local review

No dependency changes in the campaign recovery pass. Natural Earth is local data. The browser already provides Web Audio and Gamepad APIs.

Earlier milestone notes follow.

**Research date:** 2026-12-27. **Policy:** keep the runtime tiny and browser-native; add nothing until a concrete need, licence check and low-end impact review justify it.

All figures below come from GitHub REST metadata, release metadata, README inspection and npm registry metadata on 2026-12-27 unless marked otherwise. Star counts and release tags are point-in-time facts and will drift. "Unpacked size" is npm registry metadata (approximate install size before deduplication), not a browser bundle measurement. None of the research-only projects are installed, executed or vendored.

## Branch additions (2026-12-28, `phase-2b-city-flight`)

**No npm package was added; exact pins remain `three@0.188.0` and `vite@8.4.6`.**

- **Vendored Three.js r188 addons (MIT):** `GLTFLoader.js`, `BufferGeometryUtils.js` and `SkeletonUtils.js` copied from the pinned `node_modules/three/examples/jsm/` into `docs/vendor/three/addons/{loaders,utils}/`; import specifiers re-pointed to the local `three.module.min.js`, MIT banner prepended, licence text in `LICENSE.three.txt`. Size roughly 180 KB combined source; licence recorded in `THIRD_PARTY_LICENSES.md`.
- **Security Cyborg glTF asset (CC BY 4.0, fletcherkinnear on Sketchfab):** repacked by the creator's supplied archive into `docs/assets/avatars/cyborg/` (~2.9 MB, on-demand load). Attribution recorded in `CREDITS.md` and `THIRD_PARTY_LICENSES.md`.
- **CityRig 2.1:** inspected and rejected for bundling (Cinema 4D-only files, GFX-HUB non-redistribution licence, no browser-loadable mesh). Not present in the repository or `docs/`. Procedural alternatives are original project code.

## 1. Adopted now

| Package | Pin | Role | Licence | Size / footprint | Why adopted |
| --- | --- | --- | --- | --- | --- |
| `three` | `0.188.0` (r188) | Browser WebGL2 3D runtime | MIT | npm unpacked ~18,775 KB; vendored browser module 758,415 B raw / 188,016 B gzip; 443 exports verified from bundle | Required rendering stack; mature, MIT, supports ES modules and glTF via addons when needed. |
| `vite` | `8.4.6` | Dev server + build sanity check only | MIT | npm unpacked ~2,575 KB; engines `^20.19.0 \|\| >=22.12.0`; Rolldown-based, no esbuild binary | Fast, minimal local DX; not shipped to `docs/` or required at runtime. |

**Install footprint on 2026-12-27:** `npm install` installed 17 packages (43 lockfile entries including optional platform bindings); `node_modules/` measured 59.9 MB. `npm ls --depth=0` shows only `three@0.188.0` and `vite@8.4.6`.

**Phase 1 outcome (2026-12-27):** **no dependency was added.** The playable mission was built entirely on the pinned stack plus original project code — custom kinematic movement/collision (`PlayerPhysics.js`, `Collision.js`), custom pooled effects (`Effects.js`), custom drone steering (`DroneBrain.js`, `DroneSystem.js`), procedural geometry (`AegisModel.js`, `DroneModel.js`, `City.js`) and runtime Web Audio synthesis (`AudioEngine.js`). No GLB loader addon, physics engine, VFX runtime, animation library or audio library is installed or vendored. Runtime dependency count remains two packages (`three`, `vite`); the package version is `0.2.0` for the milestone.

Three.js repository facts: `mrdoob/three.js`, 122,924 stars, MIT, JavaScript, repo size 1,719,391 KB, latest release r188 (2026-12-21), default branch `dev`.

Vite repository/licence: MIT, copyright 2019-present VoidZero Inc. and Vite contributors; `node_modules/vite/LICENSE.md` includes notices for bundled dependencies and is preserved in installed packages. Vite is not bundled into the published runtime.

## 2. Research summary — all candidate repositories

| Repository | Licence (API/metadata) | Stars | Language | Repo size | Latest release / npm candidate | Decision |
| --- | --- | ---: | --- | ---: | --- | --- |
| `mrdoob/three.js` | MIT | 122,924 | JavaScript | 1,719,391 KB | r188 (2026-12-21); npm `three@0.188.0` | **Adopt** as runtime. |
| `OpenDCAI/GameFactory-3A` | Apache-2.0 | 1,987 | Python | 5,810 KB | No GitHub release | **Reference only**, not installed. |
| `ThreeNativeHQ/threenative-engine` | MIT | 59 | TypeScript | 5,735,683 KB | release `runtime-native-v0.3.44` (2026-12-20); npm `@threenative/core@0.3.43` unpacked ~14,649 KB, licence field `MIT AND GPL-2.0-or-later` | Reject. |
| `zeux/meshoptimizer` | MIT | 9,714 | C++ | 6,275 KB | v1.3 (2026-09-25); npm `meshoptimizer@1.3.0` unpacked ~306 KB | Defer (asset optimization stage). |
| `effekseer/Effekseer` | MIT | 2,926 | C | 221,217 KB | 1808 (2026-10-30) | Defer (authoring/runtime heavy). |
| `effekseer/EffekseerForWebGL` | MIT | 146 | Python (repo metadata) | 17,133 KB | 170e (2023-05-24) | Defer/avoid (stale; WebGL/WebGPU runtime). |
| `dimforge/rapier` | Apache-2.0 | 6,574 | Rust | 83,368 KB | No GitHub release; npm `@dimforge/rapier3d-compat@0.21.0` unpacked ~14,686 KB | Defer (physics, only if needed). |
| `jrouwe/JoltPhysics.js` | MIT | 616 | C++ | 9,830 KB | 1.1.2 (2026-11-21); npm `jolt-physics@1.1.2` unpacked ~45,666 KB | Defer (heavier alternative). |
| `Auburn/FastNoiseLite` | MIT | 3,692 | Rust (multi-language) | 1,973 KB | v1.1.1 (2024-03-05); npm `fastnoise-lite@1.1.1` unpacked ~131 KB | Defer (own JS noise sufficient now). |
| `RodZill4/material-maker` | MIT | 6,780 | GDScript (Godot) | 858,772 KB | 1.8 (2026-10-25) | Not adopted (offline tool, Godot dependency). |
| `guillaumeblanc/ozz-animation` | API: `NOASSERTION`; `LICENSE.md` verified MIT | 3,510 | C++ | 128,681 KB | 0.17.0 (2026-08-01) | Defer/reject for browser pipeline (C++/WASM toolchain weight). |
| `Alchemist0823/three.quarks` | MIT | 1,583 | TypeScript | 9,900 KB | No GitHub release; npm `three.quarks@0.18.0` unpacked ~1,297 KB | Defer (VFX candidate for Phase 1+). |
| `dgreenheck/ez-tree` | MIT | 1,896 | JavaScript | 100,108 KB | v1.1.0 (2026-01-15); npm `@dgreenheck/ez-tree@1.1.0` unpacked ~23,362 KB | Reject/defer (not core sci-fi urban need). |
| `maxliebscher/WeedsJS` | MIT | 203 | JavaScript | 34,211 KB | No GitHub release; `weedsjs` not found on npm; README references `three@0.187.0` | Reject (not aligned, older Three peer). |
| `playcanvas/engine` | MIT | 17,625 | JavaScript | 747,585 KB | v2.25.0 (2026-12-17); npm `playcanvas@2.25.0` unpacked ~53,325 KB | Reject (second engine / scope risk). |

## 3. Detailed decisions

### 3.1 Three.js — adopted

- Chosen as the single rendering runtime and pinned to `0.188.0`, matching the r188 release on 2026-12-21.
- Installed via npm for source and tooling, but the browser loads a locally vendored ES module at `docs/vendor/three/three.module.min.js`; no CDN, import map or bare specifier at runtime.
- Licence banner and `LICENSE.three.txt` are preserved. Version verification: banner contains `three.js r188` and the bundle's `REVISION` is `188` with 443 exports (verified during vendoring).
- Three.js addons (GLTFLoader, DRACOLoader, meshopt decoder, etc.) will be vendored individually with their licence notice when needed. They are not currently included.

### 3.2 GameFactory-3A — reference only

- Apache-2.0 Python project (1,987 stars, no GitHub release), not a browser runtime library.
- Public documentation was inspected: repository README, `agent_skills/engine_context/three_js_api.md`, `browser-speed-rule.txt`, and `game-feel/SKILL.md` headings.
- **No scripts were installed or executed, and no code was copied or vendored.**
- High-level guidance adopted as independent engineering checks: verify the installed Three.js version before using APIs; colour textures use `sRGB` under the current Three.js colour pipeline (`SRGBColorSpace` since r152); use `GLTFLoader` for glTF/GLB; honour Vite `base`/Node engine requirements; review camera/game-feel constraints before and after implementation.
- If any future phase wants to copy or adapt Apache-2.0 code, that requires explicit review, NOTICE/NOTICE-style attribution and a plan update. It is not planned now.

### 3.3 ThreeNative engine — rejected

- A large TypeScript-native engine repository (~5.7 GB repo metadata; npm unpacked ~14.6 MB) with a native-app orientation and only 59 stars.
- npm licence field `MIT AND GPL-2.0-or-later` is a mixed-licence signal requiring legal review, and adopting it would replace the mandated lightweight Three.js stack.
- **Decision:** do not install. Current Three.js + web stack is sufficient.

### 3.4 meshoptimizer — deferred asset-stage candidate

- MIT, C++, 9,714 stars, active (v1.3 on 2026-09-25), small npm package (~306 KB unpacked).
- Useful for offline/asset-stage GLB mesh simplification, quantization and compression in Phase 2–3, not required for a procedural planet preview.
- If adopted later, prefer offline processing of authored GLBs; the tiny JS decoder may be vendored only if it measurably reduces download/runtime cost.

### 3.5 Effekseer and EffekseerForWebGL — deferred / likely avoid

- Effekseer 1808 (2026-10-30) is MIT but a large authoring + C++ runtime project (repo metadata ~221 MB). EffekseerForWebGL release 170e dates to 2023-05-24 and would need compatibility validation against Three.js r188.
- Adding a second VFX runtime for the vertical slice is unjustified when custom GPU points/sprites, shader quads and simple instancing cover Phase 1 combat effects.
- **Decision:** do not install. Re-evaluate only if particle authoring needs clearly exceed native Three.js/extensions and bundle cost is acceptable.

### 3.6 Rapier and JoltPhysics.js — deferred physics

- Rapier: Apache-2.0, Rust/WASM, 6,574 stars, no GitHub release tag at audit time; npm `@dimforge/rapier3d-compat@0.21.0` unpacked ~14.7 MB. Strong general-purpose choice if full rigid-body simulation is needed.
- JoltPhysics.js: MIT, 1.1.2 (2026-11-21), npm `jolt-physics@1.1.2` unpacked ~45.7 MB — much heavier footprint.
- Phase 1 ground combat needs only kinematic character movement, simple arena bounds, hit volumes and optionally capsule-vs-ESM raycasts. Three.js `Box3`/`Raycaster` or a small custom collider layer is sufficient and cheaper on low-end devices.
- **Decision:** added neither in Phase 1. Phase 1 uses the custom pure helpers in `docs/js/game/PlayerPhysics.js` and `docs/js/game/Collision.js` (circle-vs-AABB, ray/AABB, LOS, camera boom, sphere hits) covered by unit tests. If Phase 2 orbital debris/rigid bodies require real physics, prototype Rapier compat and measure initial bundle/WASM cost before committing. Avoid swapping between physics engines.

### 3.7 FastNoiseLite — deferred

- MIT, 3,692 stars, multi-language; npm `fastnoise-lite@1.1.1` unpacked ~131 KB. Good option if richer noise (cellular, domain warp, ridged) is needed for terrain/textures.
- Phase 0 uses original deterministic JS value noise/fBm (`docs/js/utilities/noise.js`, 13 Phase 0 unit tests cover quality/noise behavior; Phase 1 adds 35 gameplay tests in `tests/gameplay.test.mjs`), which is dependency-free and sufficient for the planet map, starfield and city variety.
- **Decision:** no noise dependency was added in Phase 1. Keep original noise unless a concrete visual need justifies an extra module; update licence docs and version pin if adopted.

### 3.8 Material Maker — offline tool, not adopted

- MIT, GDScript/Godot, 6,780 stars, 1.8 release (2026-10-25), huge repository (~859 MB metadata). It is a material authoring tool requiring Godot, not a browser dependency.
- Could be used by an artist offline to author procedural PBR textures in Phase 3, but no Godot toolchain is installed on the baseline machine and textures may be authored with other tools.
- **Decision:** do not install; not a runtime dependency. Any output textures must be original, licensed and recorded in `CREDITS.md`.

### 3.9 ozz-animation — deferred/rejected for browser pipeline

- C++ animation runtime and authoring tools (0.17.0, 2026-08-01, ~129 MB repo metadata); GitHub API reports `NOASSERTION` though `LICENSE.md` was verified as MIT. 3,510 stars.
- Powerful for large animation budgets, but requires a C++/WASM build and custom glTF pipeline. Phase 1–3 animation needs fit Three.js `AnimationMixer` and GLB clips exported from standard DCC/glTF tools.
- **Decision:** do not adopt; keep clips compact via standard glTF, one armature and shared additive clips. Revisit only if runtime animation CPU becomes a measured bottleneck.

### 3.10 three.quarks — deferred VFX candidate

- MIT, TypeScript particle/VFX system for Three.js with WebGL/WebGPU-TSL support; 1,583 stars, no GitHub release tag at audit, npm `three.quarks@0.18.0` unpacked ~1,297 KB.
- Reasonable future candidate for combat VFX if authoring complexity grows beyond custom pooled particles. Needs compatibility verification with Three r188 and bundle size measurement.
- **Decision:** not installed in Phase 1. Pooled custom effects in `Effects.js` (tracers, muzzle flashes, impacts, explosions, shockwave ring, shield bubble) covered the mission. Re-evaluate only if Phase 2 VFX authoring clearly exceeds the custom pools and the cost is justified.

### 3.11 ez-tree and WeedsJS — rejected

- `ez-tree` v1.1.0 (MIT, 1,896 stars, npm unpacked ~23.4 MB) and `WeedsJS` (MIT, 203 stars, not found on npm, README references Three `0.187.0`) are vegetation generators.
- INCURSION 2227's core environments are a besieged sci-fi metropolis, orbital platforms and space; vegetation is not a core need and WeedsJS would lag the pinned Three version.
- **Decision:** do not install.

### 3.12 PlayCanvas — rejected

- MIT, mature engine (17,625 stars, v2.25.0 on 2026-12-17, npm unpacked ~53.3 MB) but adopting it would replace Three.js, duplicate rendering/asset systems and contradict the lightweight single-runtime architecture.
- **Decision:** do not install.

## 4. Selection criteria for future dependencies

Score each candidate against:

1. **Necessity:** can this be built simply in project code, or does the dependency unlock a concrete shipped feature?
2. **Browser cost:** minified + gzip bytes, WASM size, startup/compile cost, memory footprint on Low tier.
3. **Licence:** OSI-approved permissive licence preferred; check notices, attribution and any mixed-licence signals; no copyleft runtime surprises in a browser bundle without review.
4. **Maintenance/security:** recent release or commits, responsive issue tracker, understandable supply chain, no postinstall scripts unless reviewed.
5. **Stack fit:** works with Three.js r188, ES modules and relative-path static hosting; no bundler-only runtime assumptions.
6. **Exit cost:** can it be removed or lazy-loaded without rewriting gameplay?

Useful rules:

- Prefer **one** runtime library per concern; no duplicate physics engines, particle engines or renderers.
- Dev dependencies stay dev-only and must not leak into `docs/` unless intentionally vendored.
- Pin exact versions. Update lockfile in the same commit as the manifest.
- Record adoption in `THIRD_PARTY_LICENSES.md` and `CREDITS.md`; record research-only status in this file.
- Never run unreviewed installer or postinstall scripts from research repositories.

## 5. Re-evaluation triggers

| Future trigger | Candidate to prototype | Budget gate before adoption |
| --- | --- | --- |
| Phase 2 VFX needs exceed the custom pooled `Effects.js` system or need editor tooling | `three.quarks@0.18.0` | Added gzip cost ≤ ~40 KB and verified r188 compatibility; otherwise extend custom VFX. |
| Rigid-body orbital debris or physical puzzles become a core mechanic | `@dimforge/rapier3d-compat` | Measure WASM + JS transfer; must fit Low-tier download/memory budget and improve gameplay measurably. |
| Planet/terrain generation needs more than value fBm | `fastnoise-lite@1.1.1` | ≤ ~15 KB gzip behavior; tree-shake or port only required functions if large. |
| GLB assets are introduced and exceed transfer budget | `meshoptimizer` (offline) + optional decoder | Measure real byte savings and decode cost; keep one compression path across all assets. Vendor the Three.js `GLTFLoader` addon (MIT) with licence notice and validator entries before wiring any GLB. |
| Animation CPU or clip memory becomes bottleneck | Standard glTF optimizations first; `ozz-animation` only as last resort | Requires proven bottleneck; C++/WASM toolchain plan and licence notice review. |
| Need authored material textures offline | Material Maker or DCC tools | Not a runtime dependency; licence/provenance recorded for outputs. |

## 6. Unresolved / watch items

- Exact Astra 6.3 Game Builders Challenge rules may impose dependency, asset or disclosure requirements; confirm from official sources before Phase 5.
- Some Chromium `deviceMemory` values are capped and Firefox/Safari do not expose them; tier selection must remain conservative without assuming these APIs exist.
- Three.js addons needed for GLB loading (e.g. `GLTFLoader.js`) are MIT under the same Three.js licence, but each vendored file must be recorded and covered by the validator when added.
- No package audit or vulnerability scan beyond `npm install`/`npm ci` has been recorded; run `npm audit` before releases and document actual output.
