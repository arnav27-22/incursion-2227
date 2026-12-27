# CREDITS.md

## Project

**INCURSION 2227** — a cinematic third-person 3D sci-fi action game for the browser.

- **Creator, owner and director:** Arnav Pagare
- **Competition target:** Astra 6.3 Game Builders Challenge
- **Repository:** <https://github.com/arnav27-22/incursion-2227>
- **Preview:** <https://arnav27-22.github.io/incursion-2227/>

The game concept, project direction, competition participation and final submission decisions belong to the creator. No submission to the competition has been made at Phase 0.

## Phase 0 work attribution

| Contribution | Attribution |
| --- | --- |
| Concept, creative direction, project ownership | Arnav Pagare |
| Phase 0 repository scaffold, preview implementation, tests, documentation and deployment setup | Prepared with AI coding-agent assistance through **OpenCode** (session model: DeepSeek V4.1 Flash) under the creator's direction |
| Phase 1 successor work | Not yet performed. Any handoff prompt for ChatGPT GPT-6.3 Astra describes future work only; that model did not contribute to Phase 0. |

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
| [OpenCode](https://opencode.ai/) | Agent session | AI coding-agent harness used for Phase 0 | — | OpenCode project and contributors |

Full third-party notices are in [THIRD_PARTY_LICENSES.md](THIRD_PARTY_LICENSES.md).

## Assets and creative content

- **Procedural planet textures:** original deterministic JavaScript noise code in `docs/js/rendering/PlanetTexture.js` and `docs/js/utilities/noise.js`. No external textures, photographs or generated images are used.
- **Shaders:** original backdrop and atmosphere GLSL in `docs/shaders/`, written for this project.
- **Canvas fallback artwork:** original procedural Canvas 2D drawing code in `docs/js/fallback/CanvasFallback.js`.
- **Brand mark / favicon:** original SVG created for this project.
- **UI typography:** system font stacks only. No web fonts are bundled.
- **AEGIS-7 and all story characters:** original fictional designs described in `CHARACTER_DESIGN.md` and `STORY.md`; no character model or audio exists yet.
- **Reference images:** none were supplied for Phase 0. `references/` is reserved and empty.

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

`STORY.md` refers to a fictional OpenAI research headquarters as a story location. That reference is imaginative fiction only. INCURSION 2227 is not affiliated with, sponsored by, endorsed by or produced in partnership with OpenAI or any other real organisation. No real logos, brands, people or facilities are depicted. All other characters, locations and organisations are original fictional creations.
