# Roadmap

This roadmap is a **plan**, not a record of completed work. Only Phase 0 is implemented. Dates are intentionally omitted; phases advance when their exit criteria are met and the creator approves the next scope.

## Phase summary

| Phase | Name | Status | Headline outcome |
| --- | --- | --- | --- |
| 0 | Foundation preview | **Complete** (2026-12-27) | Reliable browser/WebGL2 foundation, fallback, tooling, documentation and Pages delivery. |
| 1 | Playable combat vertical slice | **Next — not started** | One playable AEGIS-7 ground encounter with real input, third-person camera, basic combat, one enemy, HUD and retry loop. |
| 2 | Two-domain vertical slice | Planned | A short ground mission that transitions into a bounded orbital combat segment with the same character and save/settings. |
| 3 | Campaign content | Planned | Story missions, enemy variety, progression, final original AEGIS-7 GLB, audio identity and narrative presentation. |
| 4 | Polish and accessibility | Planned | Performance validation on real low-end hardware, accessibility, game feel, balance, bug fixing and content freeze. |
| 5 | Competition release | Planned | Rules compliance, submission package, final QA, submission performed by the creator. |

## Phase 0 — Foundation preview (complete)

**Goal:** prove that INCURSION 2227 can boot and render reliably as a lightweight, browser-native, GitHub Pages-hosted 3D experience, and establish truthful engineering documentation before building gameplay.

**Delivered**

- `docs/` static site with honest Phase 0 messaging, responsive UI and live telemetry.
- Vendored Three.js r188 WebGL2 renderer and procedural orbital preview.
- Canvas 2D compatibility fallback and URL diagnostics.
- Quality tiers, capability detection and adaptive resolution.
- Validator, 13 unit tests, read-only CI workflow and Vite build check.
- Full documentation set, dependency research and licence notices.
- Public repository and GitHub Pages deployment from `main` / `docs`.

**Exit criteria (verified — see `STATUS.md` and `TESTING.md`)**

- [x] `npm run validate`, `npm test` and `npm run build` pass locally.
- [x] Preview reaches ready state with WebGL2 and with Canvas 2D forced or WebGL disabled.
- [x] Desktop and mobile-width layouts render without console errors or horizontal overflow in the tested Chromium environment.
- [x] Repository is public, `main` is pushed, and Pages serves the preview.
- [x] Documentation distinguishes implemented features from plans and targets.

## Phase 1 — Playable combat vertical slice (next)

**Goal:** turn the rendering foundation into a small, genuinely playable third-person ground encounter using temporary original placeholder geometry until the AEGIS-7 model exists.

**Proposed scope**

1. **Application shell and state machine:** boot → title → play → pause → result, with only functional buttons (no fake menu items). A versioned save/settings module using `localStorage` (settings only at first).
2. **Input layer:** keyboard + mouse and touch controls, remappable sensitivity/bindings if lightweight, pointer-lock or well-behaved drag camera on desktop, gamepad optional later. Suspend input cleanly on blur/pause.
3. **Third-person controller:** AEGIS-7 blockout moves, turns, sprints/boosts, dodges and jumps in a bounded test arena; camera follows with collision-aware boom and recenter.
4. **Combat core:** light melee and ranged pulse attack, target lock/aim assist, hit detection, health/energy/cooldown rules, hit feedback, death and fast retry.
5. **One enemy archetype:** a readable "Incursion drone" with approach, telegraph, attack and death states. One enemy done well is better than several unfinished ones.
6. **Minimal HUD:** health, energy/heat, target indicator and objective text, all bound to real state. No placeholder abilities.
7. **Audio foundation:** Web Audio unlock on first user gesture, a small set of synthesized/placeholder combat and UI sounds with master/music/SFX volume controls. No unlicensed samples.
8. **Asset path proof:** load one original GLB test model (even a simple blockout) through the documented GLB pipeline with relative paths, disposing resources on teardown.
9. **Verification:** tests for controller/combat/save logic, browser smoke checks for the play loop, and updated performance measurements on the baseline machine.

**Exit criteria**

- A player can start a session, move, attack, defeat an enemy, take damage, fail and retry without reloading the page.
- No fake controls, placeholder copy or unimplemented menu actions remain in the playable path.
- WebGL2 preview runs at or above the Low tier target on the baseline machine in a real (non-headless) browser test, or the gap is documented with measurements and mitigations.
- Canvas fallback remains truthful: it can show a clear "3D gameplay requires WebGL2" state rather than pretending to be playable.
- Settings persist across reloads under a versioned schema with migration/fallback.
- `npm run check`, `npm run build` and browser smoke checks pass; `STATUS.md` and `TESTING.md` reflect measured results.

**Explicit non-goals for Phase 1:** final character art, full campaign, orbital combat, cinematics, voice acting, large open environments, multiplayer, backend services, progression economy, competition submission.

## Phase 2 — Two-domain vertical slice

**Goal:** prove the "ground to orbit" promise in one short, polished sequence.

- Expand the test arena into a small besieged-metropolis slice with one clear objective and a playable ending.
- Add a scripted ascent/launch transition into a bounded orbital encounter with simplified six-degree-of-freedom boost/strafe/lock-on combat using the same AEGIS-7 model and animation set.
- Add two or three enemy roles and one light boss or objective structure; introduce mission checkpoints and retry from checkpoint.
- Integrate the final original AEGIS-7 GLB with LODs, animation clips and improved materials, if the asset is ready; otherwise keep truthful blockout visuals.
- Add a functional title/pause/settings flow, versioned save data and the first complete audio pass.
- Establish automated browser smoke checks in CI only if they remain lightweight and deterministic.

**Exit criteria:** a new player can complete the short two-domain slice in roughly 8–12 minutes, understand every core verb, and see consistent art direction and audio feedback across ground and orbital segments. Low-tier performance is measured on real hardware, not only headless Chromium.

## Phase 3 — Campaign content

**Goal:** build the competition-scale campaign.

- Produce the campaign missions outlined in `GAME_DESIGN.md` and `STORY.md` (scope may be trimmed to protect quality).
- Complete enemy roster, encounter scripting, difficulty options, checkpoints, mission results and progression only where it improves the core loop.
- Deliver final AEGIS-7 model, animation set, environment kit, VFX and audio identity; replace all temporary assets and remove unused placeholders.
- Add narrative delivery through in-engine staging, radio dialogue and brief cinematic beats using the same character model.
- Complete accessibility basics: remapping, captions for spoken radio lines, reduced motion, colour-independent telegraphs, scalable HUD and pause-safe audio.

**Exit criteria:** campaign is content-complete, all shipped content has clear provenance/licence, and no known blocker remains for release candidate testing.

## Phase 4 — Polish, performance and accessibility

**Goal:** make the build competition-ready on modest hardware.

- Profile real low-end laptops and representative phones; close budget misses in `PERFORMANCE_BUDGET.md` or lower defaults.
- Tune combat feel, camera, enemy telegraphs, difficulty curve and retry times from playtest feedback.
- Complete cross-browser checks (Chrome, Edge, Firefox, Safari) and mobile touch verification.
- Run save-migration, long-session, context-loss, resize and network-failure tests; fix issues and triage `KNOWN_ISSUES.md`.
- Freeze features; update documentation, credits, licences and test evidence.

**Exit criteria:** release-candidate build passes the full testing matrix, performance budgets are met or exceptions approved by the creator, and `KNOWN_ISSUES.md` contains no unresolved release blocker.

## Phase 5 — Competition release

**Goal:** deliver the Astra 6.3 Game Builders Challenge entry.

- Confirm current competition rules, eligibility, submission format, deadlines and required disclosures directly from official Astra 6.3 sources.
- Prepare submission package, build/version tag, instructions, credits and any required video or description.
- The **creator** performs the actual submission. Agents prepare and verify, but do not represent the creator or submit on their behalf.
- Tag the release, archive final evidence and update `STATUS.md`, `CHANGELOG.md` and `DEPLOYMENT.md`.

**Exit criteria:** creator-approved submission confirmed by the competition platform; released version reproducible from the tagged commit and documented Pages URL.

## Guardrails

- Scope grows only after the current phase's exit criteria are met.
- No phase adds fake UI, fabricated test results or unlicensed assets.
- Dependencies are added only after evaluating size, licence, maintenance and low-end impact in `DEPENDENCY_PLAN.md`.
- The baseline performance budget is a design input, not an afterthought.
