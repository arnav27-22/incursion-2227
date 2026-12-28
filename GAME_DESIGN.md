# Game Design

## Phase 3–6 local review

Read MISSION_DESIGN.md for current progression. Cadet increases the incursion window and aim tolerance. Standard grants 75 seconds. Veteran increases enemy health and incoming damage. MK-II is earned at campaign completion.

Earlier milestone notes follow.

> **Status: local review branch `phase-2b-city-flight`.** Implemented: six-chapter campaign — FIRST CONTACT, BLACKOUT, FALLEN DISTRICT, LAST LAUNCH, BREAKING ATMOSPHERE and ORBITAL INTERCEPT (Phase 3 orbital combat: interceptor picket waves, two carrier shield nodes and the carrier core across four checkpointed stages). The optional Security Cyborg glTF avatar and an expanded procedural city are also on the branch. Verified results and caveats are in `STATUS.md`, `TESTING.md`, `reports/phase-2b/README.md` and `reports/phase-3/README.md`. Remaining sections of this document (story missions, planetary collision, free-flight orbital sandbox, melee, final art) are still proposals and must not be described as implemented until code, tests and `STATUS.md` say so.

## 1. High concept

**INCURSION 2227** is a single-player, cinematic third-person 3D sci-fi action game that runs in the browser. The player controls Lieutenant **Arin Vale**, wearing the original **AEGIS-7** powered exo-frame, during a sudden hostile incursion on future Earth in the year 2227. The campaign spans a besieged coastal metropolis, a dramatic ascent and close-range orbital combat.

- **Fantasy:** be a fast, readable, human-scale hero in a very large sci-fi crisis — holding a line on the ground, then carrying the fight into orbit.
- **Session shape:** short, replayable missions with generous checkpoints and a fast retry loop, suited to browser play and a competition demo.
- **Technical identity:** lightweight, original procedural and GLB content, deterministic rendering foundations, strong low-end performance.

## 2. Design pillars

1. **Cinematic momentum.** Every mission should have a clear destination, changing scale and at least one memorable visual beat. Cinematic does not mean non-interactive: camera, staging, sound and objectives carry momentum during play.
2. **Readable combat.** Enemy intent must be visible before damage lands. Telegraphs use shape, motion and colour together (never colour alone). The player should always understand why they were hit.
3. **One hero, one frame.** The same AEGIS-7 model, materials and animation library appear on the ground, during ascent and in orbit. Modes change locomotion, not the character's identity.
4. **Low-end first.** Visual targets are designed to scale down cleanly. Gameplay systems stay deterministic and testable without a GPU. Loader honesty and fallback clarity matter more than visual excess.
5. **Browser-native reliability.** Pause/resume, tab switching, resizing, touch input, context loss and saves must behave predictably. No backend account is required to play.

## 3. Player fantasy and controls

### 3.1 Ground mode (implemented in Phase 1 — *FIRST CONTACT*)

Fixed bindings shown in the in-game Controls panel. Keyboard + mouse, or touch.

| Verb | Keyboard + mouse | Touch | Purpose |
| --- | --- | --- | --- |
| Move | `W A S D` or arrow keys | Left joystick (push to edge to sprint) | Camera-relative movement |
| Camera | Mouse click-to-lock (when granted) or drag to look | Drag on the right side of the scene | Third-person orbit camera with boom collision avoidance and recenter (`R`) |
| Fire | Left mouse (hold) | FIRE button (hold) | VK-7 hitscan pulse rifle |
| Aim | Right mouse (hold) | — | Zoomed camera (FOV 64 → 46) and tighter spread |
| Sprint | `Shift` | Joystick at outer edge | 7.2 m/s instead of 4.4 m/s walk |
| Jump | `Space` | JUMP button | Jump (7.4 m/s launch, 21 m/s² gravity) |
| Dodge | `F` | — | Short burst (12.5 m/s, 0.22 s, 0.85 s cooldown) with 0.34 s invulnerability |
| Energy shield | `E` (hold) | SHIELD button (hold) | Absorbs incoming damage while draining energy |
| Shockwave | `Q` | SHOCK button | Radial burst around AEGIS-7 |
| Recenter camera | `R` | — | Swing camera behind the character |
| Pause | `Esc` or `P` | Pause button | Pause menu; `Esc` also closes panels/resumes |

Not implemented in Phase 1: melee/blade combat, target lock-on/tab lock, mouse-wheel/key remapping, gamepad input, difficulty presets. Touch has optional aim assist (on by default) instead of target lock.

### 3.1.1 Phase 1 combat numbers (source of truth: `PlayerState.js`, `GameSession.js`, `DroneBrain.js`, `Mission.js`)

| System | Implemented rule |
| --- | --- |
| Health | Max 100; reduced by unshielded hits; no regeneration during the mission. |
| Energy | Max 100; regenerates 22/s after a 0.65 s delay when the shield is not raised. Rifle shots cost 4 energy and are refused when drained. |
| Shield | Capacity 50; absorbing damage costs 0.3 energy per point absorbed; holding the shield raised drains 9 energy/s; capacity regenerates 14/s after 2.8 s without damage (not while raised); collapses cleanly when shield or energy reaches zero. |
| VK-7 Pulse Rifle | 20 damage per shot, 0.16 s cooldown, 72 m range, hitscan, tighter spread while aiming. |
| Shockwave | 25 energy, 6 s cooldown, 45 damage to drones within 7.2 m. |
| Incursion Drone (basic) | 60 HP, 4.4 m/s, preferred range 10.5 m, 12 damage, 1.95 s attack cooldown, 0.32 s aim, 0.8 s telegraph, 22 m/s projectile, 100 score. |
| Reinforced Incursion Drone | 160 HP, 3.3 m/s, preferred range 9.0 m, 18 damage, 2.25 s attack cooldown, 1.0 s telegraph, 26 m/s projectile, 250 score. |
| Damage resolution | Each enemy hit carries an id; a hit is applied once. Shield absorbs before health. Directional indicators show the incoming side. |
| Checkpoints | Written at the start of each wave; kept on return-to-menu and on defeat; cleared on victory. |

### 3.2 Orbital mode (planned, Phase 2)

The same AEGIS-7 uses its twin compact propulsion engines for bounded free-flight combat around an orbital arena.

- **Movement:** boost forward/back, strafe, vertical translation and roll-free aiming tuned for readability; camera-relative controls, not a hardcore space simulator.
- **Combat:** lock-on pulse fire, heavy charge shot or blade rush, and short evasive burn with cooldown.
- **Readability:** arena boundaries, threat markers and incoming-fire warnings are diegetic and also shown in HUD. Motion sickness options reduce camera roll, FOV shifts and screen shake.
- **Scope guardrail:** orbital combat is an arena encounter, not an open solar system.

## 4. Core loop

### 4.1 Implemented in Phase 1

1. **Read** — the menu states the mission; in play the HUD shows the wave objective, hostiles remaining and mission clock, and drones telegraph before firing.
2. **Move** — close distance, strafe, sprint, jump, dodge through or out of telegraphed shots, and use the plaza cover (buildings, barriers, parked vehicles block movement and line of sight).
3. **Commit** — fire the hitscan pulse rifle, raise the energy shield or spend 25 energy on the shockwave.
4. **Manage** — balance health, shield capacity, energy, fire cost and the 6 s shockwave cooldown.
5. **Advance** — clear a wave (checkpoint saved at the start of the next one), finish Wave 3 and view the result with time, health, score and save status.
6. **Retry** — on defeat, **Retry Checkpoint** reloads the saved wave start with one press and no page reload; **Replay Mission** restarts Wave 1 in place.

### 4.2 Planned for later phases

- **Choose** — melee strings, additional abilities and upgrades against a wider enemy roster.
- **Cinematic beats** — a short ground-to-orbit transition and staged story moments inside the same engine.

## 5. Combat design

### 5.1 Damage and resources

- **Health:** 100; no mid-mission regeneration (checkpoints restore the saved values).
- **Energy:** 100; powers rifle shots (4 each), the raised shield (9/s plus 0.3 per absorbed point) and shockwave (25). Regenerates after a short delay when not shielding.
- **Shield capacity:** 50; absorbs damage before health, regenerates out of combat, and breaks when capacity or energy runs out. There is no separate heat/overcharge meter in Phase 1.
- **i-frames:** dodge (`F`) grants a short explicit invulnerability window (0.34 s of a 0.22 s burst).

### 5.2 Player toolkit (Phase 1 implemented)

- **VK-7 pulse rifle:** hitscan mid-range fire with recoil, muzzle flash, pooled tracer/impact effects, hit marker and ammo replaced by energy. Aim zoom tightens spread.
- **Energy shield ("aegis barrier"):** hold-to-raise cyan shield bubble that absorbs damage first; readable in HUD and audio; encourages energy management.
- **Shockwave:** short-range radial burst (the Phase 1 form of the concept's "Aegis burst") that deals 45 damage to every drone within 7.2 m; costs 25 energy, has a 6 s cooldown shown in the HUD, and does not destroy projectiles.
- **Dodge burst:** directional dash with afterimage/fade and brief invulnerability.

Planned but not implemented: Vanguard blade three-hit melee combo, heavy finisher, upgrades, lock-on.

### 5.3 Enemy roster

| Enemy | Role | Readable telegraph | Counterplay | Status |
| --- | --- | --- | --- | --- |
| **Incursion Drone** (basic + reinforced specs) | Ranged skirmisher | Converging beam lines and pulsing crimson core during `Telegraph` (0.8 s basic / 1.0 s reinforced), then a travelling plasma bolt | Strafe, dodge, raise shield, break line of sight, shockwave when close, punish the attack/reposition window | **Implemented** |
| **Breacher** (planned Phase 2) | Armoured melee pressure | Planted stance, cyan/white shoulder vents, overhead charge | Dodge laterally, attack rear vent, keep out of corner | Not implemented |
| **Weaver** (planned Phase 3) | Area denial / support | Tethered rings and ground/canopy markers | Destroy nodes, break line of sight, prioritise | Not implemented |
| **Warden** (planned boss/objective) | Orbital platform guardian | Segmented shield arms open before beam sweeps | Shoot exposed cores, boost through gaps | Not implemented |

Enemy counts stay small and readable; encounter design emphasises positioning and timing over crowd density. Drones use direct steering with arena bounds and collision checks (no navigation mesh or pathfinding library).

### 5.4 Feedback

- Directional damage indicators in the HUD plus a brief damage vignette and armour/weapon audio cues.
- Distinct audio cues for rifle fire, hit confirmation, enemy fire, impacts, shield on/hit/break, shockwave, player hit, explosion, low health and wave start.
- Shield bubble, telegraph beams, hit markers, pooled particles/tracers and drone destruction explosions. There are no floating damage numbers; hit confirmation is the crosshair hit marker plus impact effects.
- Camera shake and flashes respect the reduced-motion setting; shake can also be toggled separately in Settings.
- Death is immediate and clearly explained ("AEGIS-7 SIGNAL LOST"); retry requires one real button press and relaunches only the saved wave state.

## 6. Mission structure

### 6.1 Implemented mission — *FIRST CONTACT* (Phase 1)

One mission in a bounded 120 m × 120 m futuristic district around a fictional OpenAI research HQ (non-affiliation notice on the building and in the Mission Intel panel).

| Wave | Name | Enemies | Spawn directions |
| --- | --- | --- | --- |
| 1 | Open assault | 2 basic drones | West and east |
| 2 | Three-axis pressure | 3 basic drones | South, east and west |
| 3 | Reinforced core | 1 reinforced + 2 basic drones | North (reinforced), west and east (basics) |

- **Total:** 8 drones; base score 2 basics × 100 + 1 reinforced × 250 per wave totals 950.
- **Score:** `defeated drone score + round(remaining health × 5) + max(0, 300 − floor(seconds)) × 2`.
- **Clock:** counts mission time from mission start; checkpoints retain elapsed time, health, energy, shield, defeated score and enemies defeated.
- **Victory:** after the last wave, results show mission time, enemies defeated (`8 / 8`), remaining health, score with breakdown, save note and best score, **Replay Mission** and **Return to Menu**. Completion is saved (`completed: true`, checkpoint cleared, best score updated).
- **Defeat:** at zero health, **Mission Failed** results show the checkpoint state and offer **Retry Checkpoint** and **Return to Menu**; the wave checkpoint is kept.
- Only *FIRST CONTACT* exists; no future mission is selectable or advertised as playable.

### 6.2 Planned campaign shape (not implemented)

Provisional campaign, subject to scope trimming in Phase 3:

1. **Last Light over Meridian-9 (ground).** Incursion probes breach the city; Arin defends the civilian evacuation routes around the fictional OpenAI research campus and learns the swarm is converging on the orbital defense lattice. *FIRST CONTACT* is an early slice of this ground setting.
2. **The Long Ascent (ground → transition).** Fight through the tether terminal and protect the launch sequence; a short interactive ascent transitions to orbit using the same character.
3. **Ring of Ash (orbital).** Bounded orbital arena: disable relay structures, survive drone waves and face the Warden platform.
4. **The Quiet Signal (orbital → resolution).** Enter the incursion's command structure, sever its replication order and choose what to do with the dormant probe technology.

Each mission targets roughly 5–8 minutes in the final campaign, with checkpoints after major beats. A two-domain vertical slice (Phase 2) combines early versions of missions 1 and 3 in about 8–12 minutes.

## 7. Progression and difficulty

- **No loot boxes, gacha, shops, battle passes or multiplayer.** The game is a complete single-player browser experience.
- **Unlocks (planned):** mission-based unlocks only; optional upgrade nodes may be added in Phase 3 if they improve replay without requiring grind.
- **Difficulty presets (planned):** Story/Standard/Challenge adjusting damage taken, telegraph timing windows and aim assist. No difficulty option is shown until implemented.
- **Save model (implemented v1):** versioned `localStorage` keys `incursion2227.settings.v1` and `incursion2227.save.v1`; mission checkpoints, completion and best score persist in the same browser; never required for first load; corrupt or future-version data falls back safely with warnings.

## 8. User experience and interface

### 8.1 Implemented Phase 1 UI

- **Main menu:** staged over the retained orbital backdrop with `INCURSION` / `2227`; functional `PLAY GAME`, `CONTINUE` (only with a valid unfinished checkpoint), `SETTINGS`, `CONTROLS`, `MISSION INTEL`, `CREDITS`. No fake buttons, loading bars or always-on debug telemetry.
- **HUD:** Health / Shield / Energy bars, objective title and wave line, hostiles remaining, mission clock, crosshair with aiming and hit states, shockwave cooldown chip, Pause button, directional damage indicators, wave banner and contextual hints.
- **Pause:** Resume, Settings, Restart Checkpoint, Return to Menu; simulation freezes, audio mutes; honest copy about visibility pause and context loss.
- **Results:** victory and defeat overlays with real mission time, enemies defeated, remaining health, score breakdown, save note, and the appropriate Replay/Retry/Return actions.
- **Settings:** Graphics quality (`auto`/`low`/`medium`/`high`), Master and SFX volume, Look sensitivity (0.25–3), Camera shake, Reduced motion, Touch aim assist, Fullscreen. Changing quality in-mission rebuilds the renderer and restarts the current wave from its checkpoint (stated in the panel).
- **Controls:** lists only implemented keyboard/mouse and touch bindings and notes that gamepads are not supported in Phase 1.
- **Mission Intel:** names *FIRST CONTACT*, the three waves / eight drones, the fictional non-affiliation notice and the storage keys.
- **Credits:** accurate attribution (Arnav Pagare; OpenCode DeepSeek V4.1 Flash) and third-party notices.
- **Debug telemetry:** only with `?debug=stats` or `?debug=1`; hidden on touch layouts.

### 8.2 Planned UX work

- Remappable keyboard controls, hold/toggle alternatives, captions for radio dialogue, colour-independent telegraph checks, scalable HUD, screen-reader audit and an invert-Y option if playtests ask for it.
- Landscape-first combat on larger phones with a clear rotate prompt only if a device is genuinely unplayable in portrait; all touch targets at least 44 CSS pixels; pause when the page is hidden (already implemented).

## 9. Audio direction

- **Palette:** cold synthetic space ambience, warm brass/ivory UI confirmation tones, orange/copper accents for danger, cyan/glassy shimmer for player energy.
- **Implementation (Phase 1):** Web Audio only, unlocked on a real user gesture; original runtime synthesis using oscillators, gain envelopes and filtered noise buffers — **no audio files, samples, music or voice**. Master/SFX buses, paused mute and volume controls exist.
- **Planned:** music layers and radio cues when an audio pass is scheduled; procedural synthesis stays the default for compactness, with any samples original/licensed and recorded in `CREDITS.md`. Silent autoplay is an error state, not a blocker to rendering.

## 10. Technical design constraints

- Browser ES modules + Three.js r188; no engine swap.
- Renderer, simulation and UI are separated; pure combat/mission/save rules are unit-tested in Node without WebGL.
- Low tier targets 30 fps at capped internal resolution; Medium 45; High 60. Figures are targets until measured on real hardware; headless smoke figures are in `PERFORMANCE_BUDGET.md` and `TESTING.md`.
- Procedural or compact assets; keep the initial path small; no external network requests.
- Fixed-step simulation (`FIXED_STEP = 1/60` inside the mission session) with clamped delta; seeded randomness for procedural content.
- Canvas 2D fallback remains a clear compatibility preview. It must not imitate playable 3D gameplay if gameplay requires WebGL2.

## 11. Out of scope

- Multiplayer, co-op, PvP or online accounts.
- Open-world traversal, seamless planet-to-orbit flight or a solar-system sim.
- Procedural narrative, dialogue trees or romance.
- Monetisation of any kind.
- User-generated content or mod support.
- Native desktop/mobile app wrappers.
- Competition submission automation.

## 12. Resolved and open design questions

Resolved by the Phase 1 implementation:

1. **Input schemes:** both keyboard + mouse and touch are supported from Phase 1; no gamepad.
2. **Energy/heat model:** Phase 1 ships energy only (no heat meter) with rifle, shield and shockwave; melee is deferred.
3. **Camera look:** third-person orbit camera with soft touch aim assist; no hard lock-on.
4. **Camera recenter and reduced shake:** `R` recenter, aim zoom, camera shake toggle and reduced-motion scaling are implemented.

Open for Phase 2+:

5. Which original GLB test asset best proves the pipeline when final AEGIS-7 art is being prepared?
6. Does melee add enough to the ground loop to justify its animation and balance cost?
7. What are the exact Astra 6.3 submission requirements and do they impose build, content or disclosure constraints? Confirm from official rules before Phase 5.
