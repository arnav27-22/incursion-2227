# INCURSION 2227

## Phase 3–6 local review

The review branch now includes thirteen chapters through NEXUS PRIME. See [mission guide](MISSION_DESIGN.md) for controls and [progress](MASTER_PROGRESS.md) for verification. The public release remains separate.

Earlier milestone notes follow.

**A cinematic third-person 3D sci-fi action game for the browser — planetary incursion, orbital combat and future Earth.**

Created by **Arnav Pagare** for the **Astra 6.3 Game Builders Challenge**.

> **Review branch status (`phase-2b-city-flight`):** this branch carries a six-chapter local-review campaign — FIRST CONTACT → BLACKOUT → FALLEN DISTRICT → LAST LAUNCH → BREAKING ATMOSPHERE → ORBITAL INTERCEPT — with enemy roster, five weapons, ATLAS-9 boss, STRATOS-X1 flight, orbital combat, an expanded procedural city and an optional Security Cyborg glTF avatar (CC BY 4.0, off by default). It is **not** promoted to `main`, **not** the competition entry and has **not** been submitted. There is no planetary collision, melee, backend or multiplayer. Evidence and caveats: `STATUS.md`, `reports/phase-2b/README.md`, `reports/phase-3/README.md`. The note below describes the published Phase 1 `main` build.
>
> **Phase 1 status (live on `main`):** the repository contains the **first playable third-person combat mission, *FIRST CONTACT***, built on the Phase 0 rendering foundation. Character, enemy, city and audio content are original procedural runtime content, not final production assets.

[![Validation](https://github.com/arnav27-22/incursion-2227/actions/workflows/validation.yml/badge.svg?branch=main)](https://github.com/arnav27-22/incursion-2227/actions/workflows/validation.yml)
[![Live preview](https://img.shields.io/badge/preview-GitHub%20Pages-ff7a1a)](https://arnav27-22.github.io/incursion-2227/)

## Live preview

- **GitHub Pages:** <https://arnav27-22.github.io/incursion-2227/>
- **Source:** <https://github.com/arnav27-22/incursion-2227>
- **Compatibility mode:** append `?renderer=2d` to force the Canvas 2D orbital backdrop (playable 3D requires WebGL2).
- **Quality override:** append `?quality=low`, `?quality=medium` or `?quality=high`.
- **Fixed render scale:** append `?adaptive=0` with a quality override to disable adaptive scaling.
- **Character viewer (development):** append `?debug=character`.

On desktop, the site boots with a brief diagnostic loader, selects a quality tier from browser hints (Low on constrained hardware), then shows the main menu over the retained procedural orbital backdrop. Choose **PLAY GAME** to start *FIRST CONTACT*.

![Main menu at 1440 x 900](reports/phase-1/01-main-menu.png)

*Actual Phase 1 main menu (headless Chrome, 1440×900, Low tier, `?quality=low&adaptive=0`).*

![Wave 2 combat](reports/phase-1/13-combat-wave2.png)

*Actual Phase 1 gameplay: Wave 2 of FIRST CONTACT in the research plaza.*

## What exists today (Phase 1)

| Area | Implemented |
| --- | --- |
| Main menu | Cinematic orbital backdrop with functional `PLAY GAME`, `CONTINUE` (valid unfinished checkpoint only), `SETTINGS`, `CONTROLS`, `MISSION INTEL`, `CREDITS`. |
| Mission | ***FIRST CONTACT*** — 3 waves, 8 drones: 2 basic → 3 from different directions → 1 reinforced + 2 basic. Victory, defeat, Retry Checkpoint, Replay Mission, Return to Menu. |
| District | Bounded 120 m × 120 m futuristic district around a fictional OpenAI research HQ (non-affiliation notice on the building and in the UI): skyscrapers, roads, sidewalks, crosswalks, streetlights, barriers, parked vehicles, rooftop equipment, antennas, gates, energy installations, skyline, haze and sunlight. Procedural canvas textures + instancing; collision footprints separate from visuals. |
| AEGIS-7 | Original procedural Three.js exo-frame (22 named groups, 138 meshes, 3,860 triangles in the viewer) following `references/Incursion-Suit.png`: worn ivory ceramic plates, carbon-black undersuit, copper-orange visor and diagonal markings, cyan helmet/jetpack strips, twin rear thrusters. Procedural idle, walk, run, sprint, strafe, jump, land, dodge, aim, recoil, damage, shield and defeat poses. |
| Controls | Camera-relative movement, sprint, jump, dodge, camera boom collision avoidance, recenter, aim zoom, sensitivity, reduced camera shake. |
| Combat | VK-7 pulse rifle (hitscan, muzzle flash, pooled tracers/impacts, recoil, hit confirmation), energy shield, radial shockwave; Health 100, Energy 100, Shield capacity 50. |
| Enemy | One detailed Incursion Drone archetype (basic 60 HP and reinforced 160 HP) with states `Patrol → Detect → Approach → Aim → Telegraph → Attack → Reposition`, plus `Damaged` and `Destroyed`; raycast LOS, telegraphed pooled projectiles, hit-id deduplication, destruction feedback. |
| HUD | Health / Shield / Energy, objective, wave, hostiles remaining, mission clock, crosshair, ability cooldown, Pause, directional damage indicators. |
| Persistence | `incursion2227.settings.v1` and `incursion2227.save.v1` in `localStorage`, sanitised, with graceful corruption/unavailable handling. |
| Audio | Original runtime Web Audio synthesis (no sampled assets), unlocked on first real gesture; master/SFX volume, paused mute. |
| Touch | Left joystick (edge-sprint), right-side look drag, Fire / Jump / Shield / Shockwave / Pause, multi-touch, safe areas, portrait and landscape. |
| Rendering | Retained Phase 0 orbital backdrop, Low / Medium / High tiers with adaptive render scale, reduced-motion path, automatic Canvas 2D compatibility fallback with an honest "3D gameplay needs WebGL2" gate, one renderer. |
| Tooling | Vite dev server and build check, zero-dependency validator (342 checks), 48 unit tests, read-only GitHub Actions validation workflow. |

## How to play

Desktop (keyboard + mouse):

| Input | Action |
| --- | --- |
| `W A S D` (arrow keys also work) | Move relative to the camera |
| Mouse — click the scene to capture the pointer, or drag | Look / orbit the camera |
| Left click (hold) | Fire the VK-7 pulse rifle |
| Right click (hold) | Aim — zoomed camera and tighter spread |
| `Shift` | Sprint |
| `Space` | Jump |
| `F` | Dodge burst with brief invulnerability |
| `E` (hold) | Raise the energy shield |
| `Q` | Radial shockwave (25 energy, 6 s cooldown) |
| `R` | Recenter the camera behind AEGIS-7 |
| `Esc` / `P` | Pause (`Esc` also closes panels and resumes from pause) |

Touch: left stick to move (push to the edge to sprint), drag on the right side of the scene to aim the camera, and use the on-screen FIRE (hold), SHIELD (hold), JUMP, SHOCK and Pause buttons. Touch aim assist is on by default and can be turned off in Settings. Gamepads are not supported in Phase 1.

Mission rules:

- **Resources:** Health 100, Energy 100, Shield capacity 50. The shield absorbs damage before health, drains 9 energy/s while raised plus 0.3 energy per point absorbed, and capacity regenerates 14/s after 2.8 s without damage. Energy regenerates 22/s after a 0.65 s delay when not raising the shield.
- **Rifle:** 20 damage per shot, 0.16 s cooldown, 4 energy per shot, 72 m range.
- **Shockwave:** 45 damage within 7.2 m, costs 25 energy, 6 s cooldown.
- **Drones:** basic — 60 HP, 12 damage, 0.8 s telegraph, 100 score; reinforced — 160 HP, 18 damage, 1.0 s telegraph, 250 score. Telegraphs are visible beams and pulsing cores; hits only land if line of sight is kept.
- **Score:** `drone score + round(remaining health × 5) + max(0, 300 − floor(seconds)) × 2`. The results screen shows the breakdown, best score and whether completion was saved.
- **Checkpoints:** saved at the start of every wave. Defeat keeps the checkpoint for **Retry Checkpoint**; victory clears it, marks the mission complete and keeps the best score. **Replay Mission** starts again from Wave 1.

## Not implemented yet

- Campaign missions, story cinematics, dialogue and narrative scenes.
- Orbital combat, ascent transition and additional enemy types.
- Melee/blade combat, gamepad support, key remapping, difficulty presets.
- GLB/glTF asset loading (no GLB proof was added in Phase 1) and final AEGIS-7 art, textures or animation clips.
- Recorded or imported audio, music tracks and voice.
- Competition build, submission package, trailer or store assets.

See `ROADMAP.md` for Phase 2+ plans, `KNOWN_ISSUES.md` for verified limitations and `TESTING.md` for what was actually exercised.

## Technology

- **Runtime:** HTML5, CSS, native ES modules, Three.js `0.188.0` (vendored locally as an ES module), Web Audio API and versioned `localStorage`.
- **Development only:** Node.js `>=22.12.0` and Vite `8.4.6` (Rolldown-based build, no esbuild binary).
- **Hosting:** GitHub Pages from `main` → `/docs`, `.nojekyll`, all local references relative so project-site subpaths work.
- **Design system:** deep navy, graphite, signal orange, ceramic ivory and energy cyan.

## Local development

Requirements: Node.js 22.12 or newer and npm. No global packages are required.

```bash
npm ci
npm run dev       # http://127.0.0.1:5173
npm run check     # validator (342 checks) + unit tests (48)
npm run build     # optional Vite production sanity build -> dist/
```

`npm run dev` serves `docs/` directly; `npm run build` is a build sanity check, not the deployment step. The publishable site is always the source in `docs/`.

### Diagnostics

| Option | Effect |
| --- | --- |
| `?quality=low` | 30 fps target, 540 px internal height cap, reduced geometry and 512×256 planet maps. |
| `?quality=medium` | 45 fps target, 720 px cap, 768×384 maps. |
| `?quality=high` | 60 fps target, 1080 px cap, antialiasing and 1024×512 maps. |
| `?renderer=2d` | Force the Canvas 2D compatibility backdrop even if WebGL2 exists (gameplay unavailable). |
| `?adaptive=0` | Keep render scale fixed instead of adapting to measured frame rate. |
| `?debug=character` | Development-only AEGIS-7 viewer: front / rear / left / right / 360° views and poses. |
| `?debug=stats` or `?debug=1` | Show the debug telemetry readout and expose `window.__INCURSION_DEBUG__`. |

Invalid values are ignored and automatic detection is used. An explicit quality choice made in Settings supersedes a `?quality=` override.

## Project structure

```text
INCURSION-2227/
├── AGENTS.md                  Agent and contributor operating rules
├── STATUS.md                  Verified current state and next step
├── README.md                  This file
├── docs/                      Publishable static site (GitHub Pages source)
│   ├── index.html             Menu, HUD, overlays, touch controls, panels
│   ├── css/                   main, menu, hud, responsive
│   ├── js/
│   │   ├── core/              App, Capabilities, GameLoop, QualityManager
│   │   ├── rendering/         Renderer, DevScene, PlanetTexture
│   │   ├── fallback/          CanvasFallback
│   │   ├── game/              GameSession, City, AegisModel, AegisAnimator,
│   │   │                      DroneModel, DroneBrain, DroneSystem, PlayerState,
│   │   │                      PlayerPhysics, Mission, Collision, Effects,
│   │   │                      AudioEngine, Input, Settings, CharacterViewer
│   │   ├── ui/                PreviewUI
│   │   └── utilities/         noise
│   ├── shaders/               backdrop and atmosphere GLSL strings
│   ├── vendor/three/          Three.js r188 ES module + MIT licence
│   └── assets/                Reserved folders; no production assets yet
├── tests/                     Node unit tests (quality, noise, gameplay)
├── tools/validate.mjs         Zero-dependency project validator
├── reports/phase-0/           Phase 0 preview captures
├── reports/phase-1/           Phase 1 browser captures (32 PNGs)
├── references/                Creator reference image (untracked, not deployed)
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

Created by **Arnav Pagare**. Phase 0 and Phase 1 implementation and documentation were prepared with AI coding-agent assistance through OpenCode (session model: DeepSeek V4.1 Flash); see `CREDITS.md` for accurate attribution.
