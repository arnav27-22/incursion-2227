# Phase 3 evidence — ORBITAL INTERCEPT (chapter 6)

Branch: `phase-2b-city-flight` (local review only; never promoted to `main`, never submitted to the competition).
Implementation: `docs/js/game/OrbitalRules.js` (pure rules), `docs/js/game/OrbitalSession.js` (Three.js session), plus campaign/settings/app/UI wiring. Credits: creator Arnav Pagare; AI implementation/verification assistance via OpenCode, session model DeepSeek V4.1 Flash.

## Mission design (as built)

- **Chapter 6 — ORBITAL INTERCEPT**, checkpointed in four stages at 420 km altitude:
  1. *Orbital approach* — break the picket line (2 interceptors, first stage goal 2 cumulative kills).
  2. *Picket line* — clear the carrier screen (cumulative 5 interceptor kills).
  3. *Shield nodes* — destroy the two carrier bow shield nodes.
  4. *Core strike* — destroy the exposed carrier core before the carrier jumps.
- 8 targets total: 5 interceptors + 2 shield nodes + 1 core. Score: `kills × 240 + cores × 500 + round(hull × 5)`.
- Reuses `fly`/`strike`/`Stratos`/`FlightWorld`/sky; adds an incursion carrier, point-defence bolts, lock-on fire and Q guided missile, shield, chase/cockpit camera (Z/H), stage banners, checkpoint saves, orbital HUD copy, defeat/retry and a "CARRIER DESTROYED" victory screen.
- `BREAKING ATMOSPHERE` (chapter 4) victory writes its score and hands off to chapter 5 (`ORBITAL INTERCEPT`). Finishing chapter 5 calls `recordVictory` with the final chapter, sets `completed:true` and clears the checkpoint. Save and settings keys remain `incursion2227.save.v1` and `incursion2227.settings.v1`.

## Captures

| File | What it shows |
| --- | --- |
| `00-menu-orbital-locked.png` | Fresh save: Mission Select with all six chapters, 02–06 locked. |
| `01-menu-orbital-unlocked.png` | Seeded scores unlock all six including `06 ORBITAL INTERCEPT`. |
| `02-orbital-picket-cockpit.png` | Chapter 6 started at stage 2 checkpoint in cockpit view. |
| `03-orbital-defeat.png` | Forced defeat result `STRATOS-X1 LOST` with checkpoint kept (stage 2, 420 km). |
| `04-orbital-approach.png` | Full run from stage 0: low-orbit approach, carrier ahead over Earth. |
| `05-orbital-fighter.png` | Interceptor in reticle, lock 100%, cockpit view. |
| `06-orbital-carrier-ahead.png` | Stage 1 → carrier screen in chase view. |
| `07-orbital-shield-nodes.png` | Stage 2 SHIELD NODES banner, two glowing nodes and shutter. |
| `08-orbital-node-1-destroyed.png` | First shield node destroyed. |
| `09-orbital-core-exposed.png` | Stage 3 CORE STRIKE banner, core exposed. |
| `10-orbital-carrier-explosion.png` | Carrier core detonated · stand clear (reveal camera + secondary explosions). |
| `11-orbital-victory.png` | Result: `CARRIER DESTROYED`, 8/8 targets, 84/100 health, score 3120, Replay Mission / Return to Menu. |
| `12-menu-orbital-complete.png` | Mission Select after completion; save `{completed:true, unlocked:5, scores:[…,3120], checkpoint:null, bestScore:3120}`. |
| `13-flight-two-earths.png` | BREAKING ATMOSPHERE final leg (seeded stage-2 flight checkpoint) riding the reveal. |
| `14-orbital-auto-start.png` | Automatic handoff into `OrbitalSession` after the flight victory. |
| `15-missions-after-handoff.png` | Mission Select showing `05 BREAKING ATMOSPHERE / 1700` and `06 ORBITAL INTERCEPT` unlocked. |

## Verified results (headless Chrome, Low tier, 1440×900, local Vite dev server)

- **Menu gate:** fresh save locks chapters 2–6; seeded scores unlock all six; chapter labels show best scores.
- **Defeat / retry:** forcing hull 0 at stage 2 produced `STRATOS-X1 LOST`, checkpoint `{chapter:5, waveIndex:1, altitude:420000}`, and Retry Checkpoint restored stage 2 with 2 cumulative kills and hull 100.
- **Full run:** real fire path with forced lock only where noted for automation — 5 interceptor kills across stages 0–1, Q missile + aimed fire on both shield nodes (stage 2), Q missile + fire on the core (stage 3); checkpoints written at each stage with cumulative `enemiesDefeated` / `defeatedScore` / health; final result `CARRIER DESTROYED`, 8/8 targets, `Targets +2700 · Health +420 · Time +0`, score 3120; persisted save `{scores:[150,150,150,150,150,3120], completed:true, unlocked:5, checkpoint:null, bestScore:3120}`; 0 console warnings/errors, 0 page errors.
- **Handoff:** seeded stage-2 flight checkpoint (`enemiesDefeated:5`, altitude stepped just below 32 km, hull held at 100) → flight victory recorded `scores[4]=1700` and auto-started `OrbitalSession` with checkpoint `{chapter:5, waveIndex:0, altitude:420000}`, `completed:false`, `unlocked:5`; 0 console/page errors.
- **Render load:** 66–86 draw calls, 10,544–12,214 triangles across the four stages/reveal at Low tier (headless, internal 864×540).
- **Automated tests:** `tests/orbital.test.mjs` (5 tests: chapter/finale constants, state restoration, stage gating, remaining/score arithmetic, checkpoint/unlock/completion flow) plus extended `tests/campaign.test.mjs`; suite now 74 tests (plus the Settings avatar sanitise/parse case in `tests/gameplay.test.mjs`). Validator 523 checks.

## Notes and limits

- The long single-session campaign script re-run after Phase 3 cleared chapters 0–3 and reached BREAKING ATMOSPHERE stage 2 (cloud deck), then timed out on the 32 km climb under headless software rendering; the handoff test above verifies the changed flight→orbital transition separately.
- Orbital combat is a single mission on the existing flight model; planetary collision, free-flight and extra orbital missions are not implemented.
- Interceptor and carrier visuals are procedural primitive builds, not final art.
- All results are headless smoke evidence; no visible-GPU benchmark, pointer lock, fullscreen or real-device pass.

## Campaign expansion review

See the [current capture notes](../final/README.md). Numbered files in this folder predate the latest campaign changes.
