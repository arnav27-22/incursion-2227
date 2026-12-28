# Third-Party Licences and Notices

## Phase 2B / Phase 3 development branch (0.3.0 working tree)

The following additions were made after the 0.3.0 review snapshot. No npm package was added; the runtime dependency set remains `three@0.188.0` and `vite@8.4.6`.

### Three.js addons (vendored from `three@0.188.0`)

- **Files:** `docs/vendor/three/addons/loaders/GLTFLoader.js`, `docs/vendor/three/addons/utils/BufferGeometryUtils.js`, `docs/vendor/three/addons/utils/SkeletonUtils.js`
- **Source:** `node_modules/three/examples/jsm/` from the pinned `three@0.188.0` package (MIT — same licence and copyright notice as Three.js above; full text in `docs/vendor/three/LICENSE.three.txt`).
- **Changes:** the bare `'three'` import specifier was re-pointed to the vendored `three.module.min.js`, and a short MIT banner comment was prepended. Algorithmic code is otherwise unmodified.

### "Security Cyborg" 3D model (optional player avatar)

- **Title:** Security Cyborg — <https://sketchfab.com/3d-models/security-cyborg-94ea8c717c374e3fa8aaa7549235b323> (Sketchfab model ID `94ea8c7`)
- **Author:** fletcherkinnear (<https://sketchfab.com/fletcherkinnear>)
- **Licence:** Creative Commons Attribution (CC BY 4.0) — <https://creativecommons.org/licenses/by/4.0/> — as displayed on the Sketchfab model page (verified 2026-12-28)
- **Supplied by:** the creator, Arnav Pagare, as the archive `Security Cyborg by fletcherkinnear.rar` (FBX + textured GLTF + PNG maps) and the proprietary `.ccAvatar` file, plus the `Security Cyborg (armed)` `.ccAvatar`. The `.ccAvatar` (Reallusion Character Creator binary) and FBX are not used or deployed.
- **Files:** `docs/assets/avatars/cyborg/cyborg.gltf`, `cyborg.bin`, and thirteen WebP texture maps (`*_albedo.webp`, `*_normal.webp`, `*_data.webp`), total ~2.9 MB.
- **Modifications:** embedded base64 buffers were decoded and merged into a single external `cyborg.bin`; the referenced PNG maps were resized and re-encoded to WebP (albedo/normal cap 1024 px, data maps cap 512 px); glTF asset metadata notes the original author and licence; a procedural animation layer (`docs/js/game/CyborgModel.js`) poses the Mixamo skeleton on top of the supplied `Take 001` clip.
- **Scope:** optional avatar selectable in Settings (AEGIS-7 remains the default). Not used in marketing or promotional material outside this project.

### CityRig 2.1 (not bundled)

The creator-supplied `CityRig2.1 Standard-Octane-Redshift.rar` was inspected and **not** added to the repository or `docs/`. The archive contains only Cinema 4D project files (`CityRIG2-1_Octane.c4d`, `CityRIG2-1_Redshift.c4d`, `CityRIG2-1_Standard.c4d`), texture maps and a `License.txt` from GFX-HUB redistribution. There is no browser-loadable mesh (no FBX/OBJ/glTF), and the bundled licence restricts use to the recipient's own projects and forbids redistribution/sale of the files. Its visual direction (denser, more varied city streets) informed procedural additions in `City.js`; no CityRig geometry or textures were copied.

---

INCURSION 2227's original code and content are currently `UNLICENSED` (all rights reserved by the creator). The project depends on the third-party software below. Their licences apply to their respective works; nothing here grants a licence to the original project.

## Runtime libraries distributed in `docs/`

### Three.js `0.188.0` (r188)

- **Project:** Three.js — JavaScript 3D library, <https://threejs.org/>
- **Source:** <https://github.com/mrdoob/three.js>
- **Package:** `three@0.188.0`
- **Files:** `docs/vendor/three/three.module.min.js` (bundled/minified ES module of `node_modules/three/build/three.module.js` with licence banner), `docs/vendor/three/LICENSE.three.txt`
- **Licence:** MIT
- **Banner retained in bundle:** `/*! three.js r188 | MIT License | Copyright 2010-2026 Three.js Authors | https://threejs.org */`
- **SHA-256 of vendor module:** `d2c757ea8c97233b3d6cdc752223541e10058fc7e87cbc56e6449716fdeb6af1`

```text
The MIT License

Copyright © 2010-2026 three.js authors

Permission is hereby granted, free of charge, to any person obtaining a copy
of this software and associated documentation files (the "Software"), to deal
in the Software without restriction, including without limitation the rights
to use, copy, modify, merge, publish, distribute, sublicense, and/or sell
copies of the Software, and to permit persons to whom the Software is
furnished to do so, subject to the following conditions:

The above copyright notice and this permission notice shall be included in
all copies or substantial portions of the Software.

THE SOFTWARE IS PROVIDED "AS IS", WITHOUT WARRANTY OF ANY KIND, EXPRESS OR
IMPLIED, INCLUDING BUT NOT LIMITED TO THE WARRANTIES OF MERCHANTABILITY,
FITNESS FOR A PARTICULAR PURPOSE AND NONINFRINGEMENT. IN NO EVENT SHALL THE
AUTHORS OR COPYRIGHT HOLDERS BE LIABLE FOR ANY CLAIM, DAMAGES OR OTHER
LIABILITY, WHETHER IN AN ACTION OF CONTRACT, TORT OR OTHERWISE, ARISING FROM,
OUT OF OR IN CONNECTION WITH THE SOFTWARE OR THE USE OR OTHER DEALINGS IN
THE SOFTWARE.
```

The authoritative full licence text is also included alongside the vendor module in `docs/vendor/three/LICENSE.three.txt`.

## Development-only tools (not bundled into the published runtime)

### Vite `8.4.6`

- **Project:** Vite, <https://vite.dev/> — source <https://github.com/vitejs/vite>
- **Role:** Local dev server and optional build sanity check; not required by or shipped in the GitHub Pages runtime.
- **Licence:** MIT — Copyright © 2019-present VoidZero Inc. and Vite contributors.
- **Notices:** `node_modules/vite/LICENSE.md` (includes notices for dependencies bundled with Vite). Not copied into `docs/`. If a future distribution includes a Vite-generated bundle, preserve the applicable Vite licence notices.

```text
MIT License

Copyright (c) 2019-present, VoidZero Inc. and Vite contributors

Permission is hereby granted, free of charge, to any person obtaining a copy
of this software and associated documentation files (the "Software"), to deal
in the Software without restriction, including without limitation the rights
to use, copy, modify, merge, publish, distribute, sublicense, and/or sell
copies of the Software, and to permit persons to whom the Software is
furnished to do so, subject to the following conditions:

The above copyright notice and this permission notice shall be included in all
copies or substantial portions of the Software.

THE SOFTWARE IS PROVIDED "AS IS", WITHOUT WARRANTY OF ANY KIND, EXPRESS OR
IMPLIED, INCLUDING BUT NOT LIMITED TO THE WARRANTIES OF MERCHANTABILITY,
FITNESS FOR A PARTICULAR PURPOSE AND NONINFRINGEMENT. IN NO EVENT SHALL THE
AUTHORS OR COPYRIGHT HOLDERS BE LIABLE FOR ANY CLAIM, DAMAGES OR OTHER
LIABILITY, WHETHER IN AN ACTION OF CONTRACT, TORT OR OTHERWISE, ARISING FROM,
OUT OF OR IN CONNECTION WITH THE SOFTWARE OR THE USE OR OTHER DEALINGS IN THE
SOFTWARE.
```

### Rolldown `1.6.0` (transitive via Vite)

- Used locally to bundle Three.js's official `three.module.js` into the vendored ES module. MIT licence; installed transitively with Vite (`node_modules/rolldown` and platform binding), not shipped in `docs/`.

### Other installed transitive packages

`npm ci` installs Three.js, Vite and their small transitive dependencies (Rolldown bindings, etc.) listed in `package-lock.json`. They remain in `node_modules/` for development only and are not distributed through GitHub Pages. Review their licences in `node_modules` before redistributing any build output that includes them.

### Node.js, npm, Git, GitHub, OpenCode

- **Node.js** (baseline 24.18.0; CI Node 24) — tooling/tests only; Node.js is distributed under the MIT-style Node.js licence.
- **npm** (11.17.0) — package installation; Artistic License 2.0.
- **Git** (2.56.0.windows.4) — version control; GPL-2.0.
- **GitHub / GitHub Pages / GitHub Actions** — hosting and CI service under GitHub's terms; no third-party code is bundled from them.
- **OpenCode** — AI coding-agent harness used to prepare Phase 0 and Phase 1 (session model: DeepSeek V4.1 Flash); not a dependency of the game and not distributed with it. No code from OpenCode, DeepSeek or any other model vendor is included beyond original project source prepared with that assistance.

## Research-only projects (not dependencies, not bundled)

The following were inspected at metadata/README/documentation level on 2026-12-27 for `DEPENDENCY_PLAN.md`. None are installed, executed, copied or distributed with INCURSION 2227:

| Project | Licence reported |
| --- | --- |
| `OpenDCAI/GameFactory-3A` | Apache-2.0 |
| `ThreeNativeHQ/threenative-engine` | MIT; npm candidate field `MIT AND GPL-2.0-or-later` |
| `zeux/meshoptimizer` | MIT |
| `effekseer/Effekseer` | MIT |
| `effekseer/EffekseerForWebGL` | MIT |
| `dimforge/rapier` | Apache-2.0 |
| `jrouwe/JoltPhysics.js` | MIT |
| `Auburn/FastNoiseLite` | MIT |
| `RodZill4/material-maker` | MIT |
| `guillaumeblanc/ozz-animation` | MIT (LICENSE.md verified; GitHub API reported NOASSERTION) |
| `Alchemist0823/three.quarks` | MIT |
| `dgreenheck/ez-tree` | MIT |
| `maxliebscher/WeedsJS` | MIT |
| `playcanvas/engine` | MIT |

If any research-only project is adopted in a future phase, its full licence text and attribution must be added here before merge.

## Original project content

The following are original works created for INCURSION 2227 and are not covered by any third-party licence:

- HTML/CSS/UI design, brand mark, favicon, menu/HUD copy and original JavaScript modules under `docs/` (excluding `docs/vendor/`), including the Phase 1 gameplay modules in `docs/js/game/`.
- Backdrop and atmosphere shaders in `docs/shaders/`.
- Procedural planet maps and Canvas 2D fallback art.
- Phase 1 procedural runtime content built in code: the AEGIS-7 exo-frame and poses, the Incursion Drone, the 120 m research district, canvas facade/ground/sign textures, pooled combat effects, and all game text.
- Phase 1 runtime-synthesized Web Audio sound effects (`docs/js/game/AudioEngine.js`). No audio samples, recordings, music tracks or voice files are included.
- Game design, story, characters (including AEGIS-7 and Arin Vale) and documentation.
- Screenshots in `reports/phase-0/` and `reports/phase-1/` captured from this project's preview and playable build.
- `references/Incursion-Suit.png` is a creator-supplied AEGIS-7 visual reference (not third-party code or a runtime asset); it is kept untracked and is not deployed. No production art from it was copied into the repository.

## Fictional reference notice

`STORY.md`, the playable *FIRST CONTACT* mission and related documents mention a fictional OpenAI research headquarters as a narrative location and in-game landmark. This is fiction only and implies no affiliation, sponsorship, endorsement or partnership with OpenAI or any other organisation. No OpenAI code, logos, assets or trademarks are included in this project. The in-world building sign and the Mission Intel panel display the notice "FICTIONAL DEPICTION — NOT AFFILIATED WITH OPENAI".

## Planet coastlines

Made with [Natural Earth](https://www.naturalearthdata.com/about/terms-of-use/). Public domain [1:110m land polygons](https://github.com/nvkelso/natural-earth-vector/blob/master/geojson/ne_110m_land.geojson) rasterized to docs/js/game/coast.png at 1024 × 512. Lighting, clouds and city lights are procedural.
