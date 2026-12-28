# CREDITS.md

## Phase 2B / Phase 3 development branch

- **Security Cyborg avatar:** "Security Cyborg" by [fletcherkinnear](https://sketchfab.com/fletcherkinnear) on Sketchfab — <https://sketchfab.com/3d-models/security-cyborg-94ea8c717c374e3fa8aaa7549235b323> — licensed Creative Commons Attribution (CC BY 4.0). Supplied by the creator; repacked to external glTF buffer + WebP textures for the web. Optional avatar, default off (AEGIS-7 remains the default).
- **Three.js addons:** `GLTFLoader`, `BufferGeometryUtils` and `SkeletonUtils` from the pinned `three@0.188.0` package (MIT) are vendored under `docs/vendor/three/addons/` with import paths re-pointed to the local Three.js module.
- **CityRig 2.1:** inspected but not redistributed or bundled (Cinema 4D-only archive, GFX-HUB redistribution licence, no web-exportable mesh). See `THIRD_PARTY_LICENSES.md`.
- **Phase 2B / Phase 3 implementation and verification (in progress):** prepared with AI coding-agent assistance through **OpenCode** (session model: DeepSeek V4.1 Flash) under the creator's direction. Creator: Arnav Pagare.

---

## 0.3.0 review branch

INCURSION 2227 was created by Arnav Pagare. The Phase 2A working tree included earlier in-progress changes. OpenAI Codex assisted with implementation, integration, verification and documentation under the creator’s direction. The original Phase 1 credits below apply to that release.

---

## Project

**INCURSION 2227** — a cinematic third-person 3D sci-fi action game for the browser.

- **Creator, owner and director:** Arnav Pagare
- **Competition target:** Astra 6.3 Game Builders Challenge
- **Repository:** <https://github.com/arnav27-22/incursion-2227>
- **Preview:** <https://arnav27-22.github.io/incursion-2227/>

The game concept, project direction, competition participation and final submission decisions belong to the creator. No submission to the competition has been made at Phase 1. The only playable content is the *FIRST CONTACT* mission.

## Work attribution

| Contribution | Attribution |
| --- | --- |
| Concept, creative direction, project ownership, AEGIS-7 visual reference (`references/Incursion-Suit.png`), competition participation | Arnav Pagare |
| Phase 0 repository scaffold, preview implementation, tests, documentation and deployment setup | Prepared with AI coding-agent assistance through **OpenCode** (session model: DeepSeek V4.1 Flash) under the creator's direction |
| Phase 1 playable mission: AEGIS-7 procedural model and animation, city, drones, controller, combat, HUD, menu, settings/save, touch input, Web Audio synthesis, tests, browser verification and documentation | Prepared with AI coding-agent assistance through **OpenCode** (session model: DeepSeek V4.1 Flash) under the creator's direction |
| ChatGPT GPT-6.3 Astra | Did not contribute. A Phase 0 handoff note mentioning that model was future-work planning only and was superseded by the creator's instruction to continue with the current OpenCode session. No files, images or code from previous ChatGPT conversations were imported. |

AI assistance is credited for the work it actually performed. No tool, company, person or model is credited as a sponsor, partner or endorser of INCURSION 2227.

## Runtime and development software

| Software | Version used | Role | Licence | Attribution |
| --- | --- | --- | --- | --- |
| [Three.js](https://threejs.org/) | `0.188.0` (r188) | WebGL2 3D runtime, vendored in `docs/vendor/three/` | MIT | Copyright © 2010-2026 Three.js Authors |
| [Vite](https://vite.dev/) | `8.4.6` | Local dev server and production sanity build only | MIT | Copyright © 2019-present VoidZero Inc. and Vite contributors |
| [Node.js](https://nodejs.org/) | `24.18.0` on baseline; CI Node 24 | Tooling and test runner only | MIT-style | OpenJS Foundation and Node.js contributors |
| [npm](https://www.npmjs.com/) | `11.17.0` | Package installation | Artistic License 2.0 | npm, Inc. and contributors |
| [Git](https://git-scm.com/) | `2.56.0.windows.4` | Version control | GPL-2.0 | Git contributors |
| [GitHub](https://github.com/) / GitHub Pages | — | Source hosting, Actions CI and static hosting | Service terms | GitHub, Inc. |
| [OpenCode](https://opencode.ai/) | Agent session | AI coding-agent harness used for Phase 0 and Phase 1 | — | OpenCode project and contributors |

No dependency was added in Phase 1. Full third-party notices are in [THIRD_PARTY_LICENSES.md](THIRD_PARTY_LICENSES.md).

## Assets and creative content

All Phase 1 runtime content is original code written for this project; no third-party models, textures, fonts, music, sound effects or generated images are included.

- **AEGIS-7 procedural model and animation** (`docs/js/game/AegisModel.js`, `AegisAnimator.js`): original Three.js geometry and procedural posing built in code, following the visual direction of the creator-supplied `references/Incursion-Suit.png` (worn ivory ceramic armour, carbon-black undersuit, copper-orange visor, orange diagonal markings, cyan helmet/jetpack strips, layered plates, utility belt, twin rear thrusters). The reference image was inspected as visual guidance only; it is kept untracked and is not deployed or redistributed by the site.
- **Incursion Drone model** (`docs/js/game/DroneModel.js`): original procedural geometry (dark armour, crimson core, mechanical wings, rotating sensor ring, emitters, thrusters).
- **City district and textures** (`docs/js/game/City.js`): original procedural geometry, instanced street furniture and deterministic canvas facade/ground/sign textures, including the fictional "OpenAI Research HQ" landmark and its on-building non-affiliation notice.
- **Audio** (`docs/js/game/AudioEngine.js`): original runtime synthesis using Web Audio oscillators, gain envelopes and filtered noise buffers. There are no audio files, samples, music tracks or voice recordings.
- **Effects and UI icons** (`docs/js/game/Effects.js`, `docs/index.html`, `docs/favicon.svg`): pooled procedural particles/tracers/rings and original inline SVG / CSS.
- **Planet backdrop:** the Phase 0 procedural planet textures, shaders and Canvas 2D fallback artwork remain in use for the main menu and compatibility mode.
- **UI typography:** system font stacks only. No web fonts are bundled.
- **AEGIS-7 and all story characters:** original fictional designs described in `CHARACTER_DESIGN.md` and `STORY.md`.

## Reference material

- `references/Incursion-Suit.png` — AEGIS-7 visual reference supplied by the creator (Arnav Pagare) during Phase 1. Kept out of version control (`references/` is reserved for creator-only reference material) and not published by the site. It was not supplied in Phase 0.

## Research acknowledgements

The following public projects were inspected at the metadata/README/documentation level on 2026-12-27 to produce `DEPENDENCY_PLAN.md`. They are **not** dependencies, sponsors or endorsers, and no code or assets from them are included:

- `mrdoob/three.js` (adopted as the runtime)
- `OpenDCAI/GameFactory-3A` (documentation consulted as reference; no scripts executed and no code copied)
- `ThreeNativeHQ/threenative-engine`
- `zeux/meshoptimizer`
- `effekseer/Effekseer` and `effekseer/EffekseerForWebGL`
- `dimforge/rapier`
- `jrouwe/JoltPhysics.js`
- `Auburn/FastNoiseLite`
- `RodZill4/material-maker`
- `guillaumeblanc/ozz-animation`
- `Alchemist0823/three.quarks`
- `dgreenheck/ez-tree`
- `maxliebscher/WeedsJS`
- `playcanvas/engine`

## Fictional-content notice

`STORY.md`, the *FIRST CONTACT* mission and the in-game district refer to a fictional OpenAI research headquarters as a story location. That reference is imaginative fiction only. INCURSION 2227 is not affiliated with, sponsored by, endorsed by or produced in partnership with OpenAI or any other real organisation. The building sign itself carries the notice "FICTIONAL DEPICTION — NOT AFFILIATED WITH OPENAI". No real logos, brands, people or facilities are depicted. All other characters, locations and organisations are original fictional creations.

## Planet coastlines

Made with [Natural Earth](https://www.naturalearthdata.com/about/terms-of-use/). Public domain [1:110m land polygons](https://github.com/nvkelso/natural-earth-vector/blob/master/geojson/ne_110m_land.geojson) rasterized to docs/js/game/coast.png at 1024 × 512. Lighting, clouds and city lights are procedural.
