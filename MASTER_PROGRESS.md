# Campaign review
Status terms apply to the named scope only. Pending, In progress, Implemented, Tested, Verified and Blocked distinguish work from acceptance.

- Verified — recovery. HEAD ac509ac recorded six chapters. The working tree already included thirteen, mission select, difficulty, suit progression and review captures. Both handoffs were absent. Before new edits the validator passed 641 checks, 85 tests passed and Vite built.
- Verified — Low headless 1280 × 800 spot check. Menu 29 calls / 33,397 triangles, Orbital Intercept 66 / 10,544, Two Earths 49 / 12,324. Single frames only.
- Implemented — Phase 3 orbital rendering, flight, combat and missions (ORBITAL INTERCEPT, TIDAL GAUNTLET, ECLIPSE LINE). Headless-tested; final art and visible-GPU performance remain open.
- Implemented — Phase 4 timed alignment (TWO EARTHS), carrier collection and both planetary outcomes. Headless-tested.
- Implemented — Phase 5 four future chapters including re-entry, NEXUS and final replay. Headless-tested.
- Implemented — Phase 6 presentation, controls, audio and reliability. Headless-tested; physical input, pointer lock, fullscreen and visible-GPU acceptance remain open.
- Pending — unassisted campaign playthrough, real-device acceptance, visible-GPU benchmarks and final release approval. These require the creator on the target laptop. (The build was promoted to `main` and GitHub Pages at the creator's direction on 2026-12-29.)

- Tested — orbital flight modes, Wraith, finite ammunition, ECLIPSE components and approach rules. Shared local coast mask loaded. Initial Low captures showed cockpit obstruction and a dark night hemisphere. Changed orbital start to chase view and revised sunlight.
- Tested — three cores, timed absorption, reversal, dilation and timed endings. HUD now reports the active task. 90 tests passed before Phase 5 test registration.
- Implemented — scripted descent, damaged transit, NEXUS reinforcements, retry and final pulse. Browser opened the descent.
- Implemented — separate instrument and effect routing, 32 one-shot limit, adaptive procedural score, pad input, contrast, aim inversion and vignette suppression.

- Verified — headless Chrome with programmatic aiming and fixed simulation updates collected all three cores on Standard with 47.03 seconds and 40 hull remaining. Pause froze the clock. A separate shortened timeout reached collapse and the result screen. No page errors. Physical pilot balance remains pending.
- Implemented — three future ambushes now include Temporal Hunters that interrupt a repeated nearby power for three seconds.

- Verified — Low headless chapter start sweep with 45 intervals per sample, all thirteen chapters and menu. No page errors or horizontal overflow. See reports/final/frames.json. This is not sustained play.
- Implemented — ECLIPSE battery and generator checkpoints, saved rift budget and absorption, minimum 18 seconds per outstanding core on retry, failure restart and final campaign replay.

- Verified — seeded Chrome probe hit both ECLIPSE checkpoints, retried at parts 2 and 4, thrust into the reactor, reversed out and transferred to Two Earths. Automated three-core completion transferred to Return to Earth. Failure Retry Incursion started a fresh countdown.
- Implemented — saved NEXUS phases, final wide two-world shot, small-screen boss banner clearance and outcome-specific radio.

- Verified — accelerated Chrome route crossed all thirteen chapters in sequence and set completed and finalSuit. It used direct damage, scripted motion, assisted aim and synthetic flight gates. NEXUS retry restored the lattice and reinforcements, central pulse produced the two-world shot, and Replay Campaign returned to chapter one.
- Implemented — subgroup volume controls, optional shield and shockwave key swap, Veteran orbital attack cadence and single-step carrier reveal timing.

- Verified — headless context recovery with paused state, keyboard pause, resume, audio gesture unlock, reload Continue on four quality choices, settings persistence, corrupt JSON reset and forced Canvas fallback.

- Implemented — Relay 06 approach and hold interaction between the fighter screen and carrier, and shield-linked Helix escort with a failure condition in both heavy Tidal Gauntlet encounters.

- Tested — post-escort accelerated route reached completion. Forced unshielded damage led to HELIX LOST and retry reset stage 3 to full transport strength.
- Implemented — Bastion barrier and firing window, Reaper bay launch and damaged attack tempo, ship weapon doors, damage response and orbital moon.

- Tested — isolated Helix impacts in Chrome held 100 with shield and dropped to 84 without it. Both bay escorts deployed. Airframe damage reset and escort shielding also passed Node tests.
- Implemented — Architect repair and temporary guard, Spectre camouflage, quadruped Stalker, Colossus node fight and directional Bulwark guard in the future city.

- Implemented — screenshot review found the result divisor omitted two support kills. Both ground bosses now register reinforcement counts, reset on retry. Added batched walker armour collars, vents, axles and knee joints.

- Implemented — walker geometry cache (Walker.js): batched body/leg/gun/pack assemblies are merged once per type and reused by every spawn, with prewarmWalkerTypes() called from GameSession at chapter load for the roster's enemy types. Verified by fine-grained frame profiling on GHOST PROTOCOL: p99 dropped from 446 ms (recorded evidence) and 67 ms (pre-change probe) to 49 ms; NEON CITADEL control likewise improved. Per-instance disposal now frees only the guard cylinder and guardian node geometries; the shared cache is bounded (one entry per type+slot) and retained across sessions. 101 Node tests pass.
- Verified — lower horizon revision (FlightWorld.js, City.js): the horizon planet uses its own 96×64 sphere (disposed with the world) and ramps down and wider with altitude so its limb stays below the aircraft at every altitude and opens into a broad arc at orbital altitude; a per-material `dim` uniform (0.8 on the horizon globe) keeps the cloud deck from washing out the lower HUD. Fresh Low-tier headless captures of ORBITAL INTERCEPT and ECLIPSE LINE show a smooth cloud-banded horizon with no console or page errors. The committed review-* screenshots still predate this change.
- Verified — live GitHub Pages promotion (2026-12-29): `main` fast-forwarded to `b158c60` at the creator's direction; Validation workflow and Pages build both succeeded for that commit. Headless Chrome against https://arnav27-22.github.io/incursion-2227/ passed: menu and PLAY enabled, Settings panel opens (34 controls), pause overlay freezes the mission clock and resume continues it, return to menu offers Continue, all 13 chapters load and advance with working HUD/objective text, FIRST CONTACT fire spends energy (100→76), ECLIPSE LINE loads the revised horizon (earth at y −981, scale 20.7) and no console or page errors occurred. Chapter 4 engine-start objective correctly holds mission elapsed at 0 until ignition; chapter 9 descent holds the clock until the scripted descent finishes or is skipped with T, after which the clock runs. This is headless live-site verification, not manual play or visible-GPU acceptance.
- Verified — refreshed Low-tier headless frame sweep (1440×900, adaptation off, 21 rows in reports/final/frames.json) after the cache, horizon revision and convoy/escort/relay additions. No page errors, no horizontal overflow. Medians held near 16.6–17.6 ms; GHOST PROTOCOL read 52.9 mean / 33.8 ms p99 (43.5 / 65 ms in a second earlier pass) against 34.3 mean / 446 ms p99 previously, and re-entry geometry counts stayed at 120–121 geometries. The machine was also running a desktop browser during the sweep, so individual rows are noisy; visible-GPU tier benchmarks remain pending.
