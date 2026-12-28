# Roadmap

## Phase 3–6 local review

Phase 3–6 implementation is approved. The branch has a thirteen-chapter path using the existing chapter names and save IDs. Follow CONTINUE_HERE.md for remaining scope and release gates.

Earlier milestone notes follow.

## Phase 3 · orbital combat chapter (implemented on local review branch)

**Branch `phase-2b-city-flight` — local review only, not promoted to `main`, not submitted.** On top of Phase 2B (city, enemy roster, weapons, boss and atmospheric flight), the branch now includes chapter 6 **ORBITAL INTERCEPT** (`OrbitalRules.js`, `OrbitalSession.js`), the optional CC BY 4.0 Security Cyborg glTF avatar with vendored Three.js addons, and a procedural city-density pass (`CityExpansion.js`). The campaign is playable end to end across six chapters: FIRST CONTACT → BLACKOUT → FALLEN DISTRICT → LAST LAUNCH → BREAKING ATMOSPHERE → ORBITAL INTERCEPT. Remaining out of scope: planetary collision, free-flight/sandbox orbital mode, additional orbital missions, story cinematics, a final AEGIS-7 GLB, real-device/visible-GPU performance sign-off and competition submission (creator-owned).

## Phase 2B · city and atmospheric flight (historical scope note)

Approved for local review. Extend FIRST CONTACT through BLACKOUT, FALLEN DISTRICT, LAST LAUNCH and BREAKING ATMOSPHERE. Full orbital combat and planetary collision remain out of scope. Prior phase sections are historical.

## Phase 2A · approved graphics and game feel pass

The 0.3.0 review branch revises FIRST CONTACT only. The two-domain milestone below remains unapproved. Review the comparison in [the visual report](reports/phase-2a/README.md) before promoting the branch to main.

---

This roadmap is a **plan**, not a record of completed work. Phases 0 and 1 are implemented. Dates are intentionally omitted; phases advance when their exit criteria are met and the creator approves the next scope.

## Phase summary

| Phase | Name | Status | Headline outcome |
| --- | --- | --- | --- |
| 0 | Foundation preview | **Complete** (2026-12-27) | Reliable browser/WebGL2 foundation, fallback, tooling, documentation and Pages delivery. |
| 1 | First playable 3D combat mission | **Complete** (2026-12-27) | Main menu, *FIRST CONTACT* mission (3 waves, 8 drones), third-person AEGIS-7 combat, HUD, pause/victory/defeat/retry, settings and save, touch controls, synthesized audio and honest Canvas 2D gate. |
| 2 | Two-domain vertical slice | **Implemented on local review branch** (Phase 2B; not promoted to `main`) | Six-chapter campaign from FIRST CONTACT through BREAKING ATMOSPHERE, with enemy roster, weapons, boss, aircraft and optional Cyborg avatar. |
| 3 | Orbital combat / campaign content | **Orbital chapter implemented on review branch**; broader campaign content planned | ORBITAL INTERCEPT chapter 6 (interceptors, shield nodes, carrier core) with checkpoints and finale; story missions, final original AEGIS-7 GLB, audio identity and narrative presentation still planned. |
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

## Phase 1 — First playable 3D combat mission (complete, 2026-12-27)

**Goal:** turn the rendering foundation into a small, genuinely playable third-person ground encounter using original procedural Phase 1 content until final AEGIS-7 art exists.

**Delivered (see `STATUS.md`, `CHANGELOG.md` and `TESTING.md` for verified detail)**

1. **Application shell and state machine:** `boot → menu → playing ↔ paused → result` (plus dev-only `character` viewer and `error`), one renderer, functional menu items only. Versioned settings and save via `localStorage`.
2. **Input layer:** keyboard + mouse (pointer lock when available, drag-look fallback, right-mouse aim, sensitivity, recenter) and touch controls (joystick with edge sprint, look drag, Fire/Jump/Shield/Shockwave/Pause, multi-touch, safe areas); input suspended on blur/pause.
3. **Third-person controller:** AEGIS-7 moves, sprints, jumps and dodges inside a bounded 120 m × 120 m district with collision-aware camera boom and recenter.
4. **Combat core:** VK-7 hitscan pulse rifle, energy shield (damage absorption + energy drain), radial shockwave, touch/soft aim assist, health/energy/shield/cooldown rules, pooled effects, death and checkpoint retry.
5. **One enemy archetype:** Incursion Drone with `Patrol`, `Detect`, `Approach`, `Aim`, `Telegraph`, `Attack`, `Reposition`, `Damaged`, `Destroyed`; basic and reinforced specs; LOS and telegraphed projectiles. No navigation library.
6. **HUD:** health, shield, energy, objective, wave, hostiles remaining, mission clock, crosshair with hit feedback, cooldown chip, directional damage indicators, Pause — all bound to real state.
7. **Audio foundation:** original runtime Web Audio synthesis unlocked on first real gesture, master/SFX volume controls, paused mute. No sampled assets.
8. **Mission `FIRST CONTACT`:** 3 waves / 8 drones, checkpoints at each wave start, calculated score with breakdown, victory and defeat results, Retry Checkpoint, Replay Mission and Return to Menu.
9. **Verification:** 35 gameplay unit tests (48 total), 342 validator checks, Vite build, headless-Chrome smoke passes for desktop, touch, character viewer, settings/persistence, fallback, natural combat, shield absorption and context loss/restore; performance smoke numbers recorded with caveats; 32 evidence screenshots.

**Scope deviations and carry-over items (truthful record)**

- **Melee/blade combat was not implemented.** Phase 1 ships the energy rifle, shield and shockwave only; melee is deferred.
- **No GLB asset path proof was added.** AEGIS-7 and the drones are procedural Three.js models built in code. GLB loading stays a Phase 2/3 task when a real asset exists.
- **Bindings are fixed** (no remapping, no gamepad). Controls are documented in the in-game Controls panel.
- **The real visible-window Low-tier performance check was not completed.** Only headless-Chrome measurements exist (Low gameplay average 47.6 fps in a moving/firing soak). A visible-browser benchmark on the baseline laptop is a Phase 2 prerequisite.
- **Pointer lock and fullscreen enter/exit are wired but unverified in a real visible window**; headless Chrome declined both. Drag-look, click-to-fire and the fullscreen button's feature detection were verified.

**Exit criteria**

- [x] A player can start a session, move, attack, defeat enemies, take damage, fail and retry without reloading the page (verified in browser smoke, including a full natural defeat and checkpoint retry).
- [x] No fake controls, placeholder copy or unimplemented menu actions remain in the playable path.
- [ ] WebGL2 gameplay runs at or above the Low tier target on the baseline machine in a real (non-headless) browser test — **not yet verified**; headless smoke only (documented with measurements and caveats).
- [x] Canvas fallback remains truthful: `PLAY GAME` is unavailable and explains that 3D gameplay requires WebGL2.
- [x] Settings and mission saves persist across reloads under a versioned schema with corruption/unavailable handling.
- [x] `npm run check`, `npm run build` and browser smoke checks pass; `STATUS.md` and `TESTING.md` reflect measured results.

**Explicit non-goals for Phase 1 (unchanged):** final character art, full campaign, orbital combat, cinematics, voice acting, large open environments, multiplayer, backend services, progression economy, competition submission.

## Phase 2 — Two-domain vertical slice

**Goal:** prove the "ground to orbit" promise in one short, polished sequence.

- Extend the Phase 1 district and *FIRST CONTACT* loop into a small besieged-metropolis sequence with one clear objective and a playable ending; add melee combat if playtests justify it.
- Add a scripted ascent/launch transition into a bounded orbital encounter with simplified six-degree-of-freedom boost/strafe/lock-on combat using the same AEGIS-7 model and animation set.
- Add two or three enemy roles and one light boss or objective structure; reuse the Phase 1 wave checkpoints and retry flow.
- Integrate the final original AEGIS-7 GLB with LODs, animation clips and improved materials and prove the GLB loading path if the asset is ready; otherwise keep the truthful procedural model and label it as prototype art.
- Run the first visible-window performance pass on the baseline laptop (Low/Medium/High), resolve pointer-lock/fullscreen verification, and expand the synthesized audio pass (music layers, radio cues) without introducing heavy downloads.
- Consider automated browser smoke checks in CI only if they remain lightweight and deterministic.

**Exit criteria:** a new player can complete the short two-domain slice in roughly 8–12 minutes, understand every core verb, and see consistent art direction and audio feedback across ground and orbital segments. Low-tier performance is measured on real hardware in a visible browser, not only headless Chromium.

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
