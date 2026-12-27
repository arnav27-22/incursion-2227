# INCURSION 2227

**A cinematic third-person 3D sci-fi action game for the browser — planetary incursion, orbital combat and future Earth.**

Created by **Arnav Pagare** for the **Astra 6.3 Game Builders Challenge**.

> **Phase 0 status:** This repository currently contains the **rendering foundation preview**, not campaign gameplay and **not the competition entry**. The preview proves browser diagnostics, a Three.js/WebGL2 renderer, a procedural orbital scene, quality scaling, a Canvas 2D compatibility fallback and GitHub Pages delivery. Nothing has been submitted to the competition.

[![Validation](https://github.com/arnav27-22/incursion-2227/actions/workflows/validation.yml/badge.svg?branch=main)](https://github.com/arnav27-22/incursion-2227/actions/workflows/validation.yml)
[![Live preview](https://img.shields.io/badge/preview-GitHub%20Pages-ff7a1a)](https://arnav27-22.github.io/incursion-2227/)

## Live preview

- **GitHub Pages:** <https://arnav27-22.github.io/incursion-2227/>
- **Source:** <https://github.com/arnav27-22/incursion-2227>
- **Compatibility mode:** append `?renderer=2d` to force the Canvas 2D fallback.
- **Quality override:** append `?quality=low`, `?quality=medium` or `?quality=high`.
- **Fixed render scale:** append `?adaptive=0` with a quality override to disable adaptive scaling.

The preview starts with a brief diagnostic loader, selects a quality tier from browser hints, then renders an original procedural planet, ring system, atmosphere rim, moon and starfield. On-screen telemetry reports the active renderer, tier, internal frame size and measured frame rate. No backend is required.

![Phase 0 development preview at 1440 x 900](reports/phase-0/desktop-webgl.png)

*Actual Phase 0 preview captured in Chrome from the local Vite server. This is a rendering foundation, not the game.*

## What exists today (Phase 0)

| Area | Implemented |
| --- | --- |
| Static site | `docs/` with semantic HTML, responsive CSS, loading, error and no-script states. |
| Renderer | Vendored Three.js r188 (`three@0.188.0`) WebGL2 renderer, ACES tone mapping, sRGB output. |
| Procedural scene | Noise-generated planet albedo/emissive maps, custom atmosphere rim shader, backdrop shader, orbit rings, orbital markers, moon, starfield, lighting. |
| Compatibility | Automatic Canvas 2D fallback when WebGL2 is unavailable or fails to start; optional `?renderer=2d`. |
| Performance controls | Low / Medium / High tiers with internal height caps, pixel-ratio caps, geometry/texture/particle counts and adaptive render scale. |
| Lifecycle | Resize/orientation handling, tab visibility suspension, WebGL context-loss notice/restore, fatal error panel with reload. |
| Tooling | Vite dev server and build check, zero-dependency validator, 13 unit tests, GitHub Actions validation workflow. |
| Documentation | Full Phase 0 documentation set covering design, story, architecture, pipelines, budgets, dependencies, testing and deployment. |

## Not implemented yet

- Campaign gameplay, player character controller, combat, enemies, missions, cinematics or narrative scenes.
- Final AEGIS-7 model, GLB/glTF assets, animations or textures beyond the procedural preview planet.
- Web Audio sound, music or voice.
- Menus beyond the preview masthead, save/settings persistence, checkpoints or progression.
- Competition build, submission package, trailer or store assets.

See `ROADMAP.md` for the proposed Phase 1 scope and `KNOWN_ISSUES.md` for current limitations.

## Technology

- **Runtime:** HTML5, CSS, native ES modules, Three.js `0.188.0` (vendored locally as an ES module).
- **Planned by design:** Web Audio, versioned `localStorage`, GLB/glTF assets.
- **Development only:** Node.js `>=22.12.0` and Vite `8.4.6` (Rolldown-based build, no esbuild binary).
- **Hosting:** GitHub Pages from `main` → `/docs`, `.nojekyll`, all local references relative so project-site subpaths work.
- **Design system:** deep navy, signal orange, ceramic ivory and energy cyan.

## Local development

Requirements: Node.js 22.12 or newer and npm. No global packages are required.

```bash
npm ci
npm run dev       # http://127.0.0.1:5173
npm run check     # validator + unit tests
npm run build     # optional Vite production sanity build -> dist/
```

`npm run dev` serves `docs/` directly; `npm run build` is a build sanity check, not the deployment step. The publishable site is always the source in `docs/`.

### Preview options

| Option | Effect |
| --- | --- |
| `?quality=low` | 30 fps target, 540 px internal height cap, reduced geometry and 512×256 planet maps. |
| `?quality=medium` | 45 fps target, 720 px cap, moderate geometry and 768×384 maps. |
| `?quality=high` | 60 fps target, 1080 px cap, antialiasing and 1024×512 maps. |
| `?renderer=2d` | Force the Canvas 2D compatibility preview even if WebGL2 exists. |
| `?adaptive=0` | Keep render scale fixed instead of adapting to measured frame rate. |

Invalid values are ignored and automatic detection is used.

## Project structure

```text
INCURSION-2227/
├── AGENTS.md                  Agent and contributor operating rules
├── STATUS.md                  Verified current state and next step
├── README.md                  This file
├── docs/                      Publishable static site (GitHub Pages source)
│   ├── index.html
│   ├── .nojekyll
│   ├── favicon.svg
│   ├── css/                   main, menu, hud, responsive
│   ├── js/                    core, rendering, fallback, ui, utilities
│   ├── shaders/               backdrop and atmosphere GLSL strings
│   ├── vendor/three/          Three.js r188 ES module + MIT licence
│   └── assets/                Reserved folders; no production assets yet
├── tests/                     Node unit tests (quality and noise)
├── tools/validate.mjs         Zero-dependency project validator
├── reports/phase-0/           Real Phase 0 preview captures
├── references/                Reserved for creator reference images (empty)
└── .github/workflows/         Validation-only CI workflow
```

## Documentation map

- **Project and planning:** [STATUS.md](STATUS.md) · [ROADMAP.md](ROADMAP.md) · [CHANGELOG.md](CHANGELOG.md) · [CREDITS.md](CREDITS.md) · [CONTRIBUTING.md](CONTRIBUTING.md)
- **Game and story:** [GAME_DESIGN.md](GAME_DESIGN.md) · [STORY.md](STORY.md) · [CHARACTER_DESIGN.md](CHARACTER_DESIGN.md)
- **Engineering:** [ARCHITECTURE.md](ARCHITECTURE.md) · [DEVELOPMENT.md](DEVELOPMENT.md) · [PERFORMANCE_BUDGET.md](PERFORMANCE_BUDGET.md)
- **Pipelines:** [ASSET_PIPELINE.md](ASSET_PIPELINE.md) · [GRAPHICS_PIPELINE.md](GRAPHICS_PIPELINE.md) · [DEPENDENCY_PLAN.md](DEPENDENCY_PLAN.md)
- **Quality and release:** [TESTING.md](TESTING.md) · [DEPLOYMENT.md](DEPLOYMENT.md) · [KNOWN_ISSUES.md](KNOWN_ISSUES.md) · [THIRD_PARTY_LICENSES.md](THIRD_PARTY_LICENSES.md)
- **For AI agents:** [AGENTS.md](AGENTS.md)

## Licence and credits

Original project code and content are currently **UNLICENSED**; no open-source licence is granted. Three.js and Vite are used under the MIT License — see [THIRD_PARTY_LICENSES.md](THIRD_PARTY_LICENSES.md) and [CREDITS.md](CREDITS.md).

Created by **Arnav Pagare**. Implementation and documentation were prepared with AI coding-agent assistance through OpenCode; see `CREDITS.md` for accurate attribution.
