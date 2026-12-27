# Game Design

> **Status: design proposal — not implemented.** Phase 0 contains no gameplay, player controller, enemies, missions or progression. This document aligns Phase 1 and later work; every mechanic below must be treated as planned until code, tests and `STATUS.md` say otherwise.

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

### 3.1 Ground mode (planned, Phase 1)

A responsive over-the-shoulder action camera with movement relative to the camera, a strong sense of weight and a compact verb set.

| Verb | Proposed keyboard + mouse | Proposed touch | Purpose |
| --- | --- | --- | --- |
| Move | `W A S D` | Left virtual stick | Camera-relative movement |
| Camera | Mouse | Drag right side | Orbit/look with soft recenter |
| Sprint / boost | `Shift` | Sprint button | Close distance, evade, traverse |
| Dodge | `Space` + direction | Dodge button | Short i-frames, reposition |
| Jump / hover | `Space` | Jump button | Verticality; hover recovery if approved |
| Light melee | Left mouse | Attack button | Fast combo, closes distance |
| Pulse ranged | Right mouse | Aim/attack button | Mid-range pressure, energy use |
| Lock / focus | `Tab` or middle mouse | Lock button | Keeps target readable; enables strafing |
| Pause | `Esc` | Pause icon | Pause, settings, quit to title |

Final bindings are a Phase 1 decision and must be displayed only when functional and remappable or clearly fixed.

### 3.2 Orbital mode (planned, Phase 2)

The same AEGIS-7 uses its twin compact propulsion engines for bounded free-flight combat around an orbital arena.

- **Movement:** boost forward/back, strafe, vertical translation and roll-free aiming tuned for readability; camera-relative controls, not a hardcore space simulator.
- **Combat:** lock-on pulse fire, heavy charge shot or blade rush, and short evasive burn with cooldown.
- **Readability:** arena boundaries, threat markers and incoming-fire warnings are diegetic and also shown in HUD. Motion sickness options reduce camera roll, FOV shifts and screen shake.
- **Scope guardrail:** orbital combat is an arena encounter, not an open solar system.

## 4. Core loop

1. **Read** — scan threats, objectives and civilian/research assets at risk.
2. **Move** — close distance, gain height or line of sight, use boost/dodge and cover where appropriate.
3. **Commit** — choose melee strings, pulse fire or an energy ability against a targeted threat.
4. **Manage** — balance health, energy/heat and cooldowns; disengage or dodge after telegraphs.
5. **Advance** — clear a wave or objective, trigger a checkpoint and a short cinematic beat.
6. **Retry** — on failure, quick retry from the latest checkpoint (target under 2 seconds to control) without a full page reload.

## 5. Combat design

### 5.1 Damage and resources

- **Integrity (health):** starts at 100; regenerates only in safe segments or via checkpoints. No random loot drops.
- **Core energy:** powers boost, pulse shots and abilities; regenerates over time when not using energy actions.
- **Heat / overcharge (provisional):** repeated pulse fire builds heat; overheating forces a short vent. Only add this if playtests show it improves decisions in Phase 1; otherwise keep energy alone.
- **i-frames:** dodge has a short, explicit invulnerability window with a clear visual/audio cue.

### 5.2 Player toolkit (vertical slice)

- **Vanguard blade combo:** three-hit light melee string with forward step on the first hit; heavy finisher available only after upgrade if it earns its place.
- **Pulse carbine:** accurate mid-range burst, ammo replaced by energy/heat. Aim assist on touch/gamepad; optional mild magnetism on desktop.
- **Aegis burst (cooldown ability):** short-range radial stagger that reflects the cyan energy motif in the armor. Only include when a real key/button and cooldown UI exist.
- **Boost dodge:** short directional dash with trail effect and i-frames.

### 5.3 Enemy roster (planned)

| Enemy | Role | Readable telegraph | Counterplay |
| --- | --- | --- | --- |
| **Incursion Drone** (Phase 1) | Ranged skirmisher and first enemy | Orange aperture flash and rising tone before a slow bolt | Strafe, dodge at flash, close distance with boost, punish recovery |
| **Breacher** (Phase 2) | Armoured melee pressure | Planted stance, cyan/white shoulder vents, overhead charge | Dodge laterally, attack rear vent, keep out of corner |
| **Weaver** (Phase 3) | Area denial / support | Tethered rings and ground/canopy markers | Destroy nodes, break line of sight, prioritise |
| **Warden** (Phase 2 boss/objective) | Orbital platform guardian | Segmented shield arms open before beam sweeps | Shoot exposed cores, boost through gaps |

Enemy counts stay small and readable; encounter design emphasises positioning and timing over crowd density.

### 5.4 Feedback

- Hit-stop of 30–70 ms for melee finishers only, never for incoming damage.
- Directional damage indicators in the HUD plus brief armor flash.
- Distinct audio layers for player hit, enemy hit, shield/armor break and kill.
- Camera shake and flashes respect the reduced-motion setting and can be disabled separately.
- Death is immediate and clearly explained; retry requires one real button press and reloads only the encounter state.

## 6. Mission structure

Provisional campaign shape — four compact missions, subject to scope trimming in Phase 3:

1. **Last Light over Meridian-9 (ground).** Incursion probes breach the city; Arin defends the civilian evacuation routes around the fictional OpenAI research campus and learns the swarm is converging on the orbital defense lattice.
2. **The Long Ascent (ground → transition).** Fight through the tether terminal and protect the launch sequence; a short interactive ascent transitions to orbit using the same character.
3. **Ring of Ash (orbital).** Bounded orbital arena: disable relay structures, survive drone waves and face the Warden platform.
4. **The Quiet Signal (orbital → resolution).** Enter the incursion's command structure, sever its replication order and choose what to do with the dormant probe technology.

Each mission targets roughly 5–8 minutes in the final campaign, with checkpoints after major beats. A two-domain vertical slice (Phase 2) combines early versions of missions 1 and 3 in about 8–12 minutes.

## 7. Progression and difficulty

- **No loot boxes, gacha, shops, battle passes or multiplayer.** The game is a complete single-player browser experience.
- **Unlocks:** mission-based unlocks only; optional upgrade nodes (e.g. +1 dodge charge, faster heat vent, wider Aegis burst) may be added in Phase 3 if they improve replay without requiring grind.
- **Difficulty presets:** Story/Standard/Challenge adjust damage taken, telegraph timing windows and aim assist. No difficulty option is shown until implemented.
- **Save model:** versioned `localStorage` for settings and mission checkpoints; never required for the first load. Corrupt or older saves fall back safely.

## 8. User experience and interface

- **Phase 0 preview:** masthead, title hero, honest preview note, telemetry dock and error/loading overlays. These are not a game menu.
- **Future title flow:** Continue / New Incursion / Settings / Credits, each functional. Options appear only when wired.
- **HUD (Phase 1):** integrity bar, energy/heat indicator, target reticle/lock marker, objective line, context action prompts and damage direction arcs.
- **Pause:** resume, restart checkpoint, settings, quit to title; audio ducks and the simulation pauses.
- **Settings:** master/music/SFX volume, quality tier, adaptive scaling, camera sensitivity, invert Y, reduced motion, screen shake, touch control opacity and layout.
- **Accessibility:** remappable keyboard controls, hold/toggle alternatives, captions for radio dialogue, colour-independent telegraphs, scalable HUD, no flashing above three times per second and a reduced-motion mode that also calms the 3D preview.
- **Mobile:** landscape-first combat with a clear rotate prompt only if portrait is unplayable; touch targets at least 44 CSS pixels; pause when the page is hidden.

## 9. Audio direction

- **Palette:** cold synthetic space ambience, warm brass/ivory UI confirmation tones, orange/copper accents for danger, cyan/glassy shimmer for player energy.
- **Implementation:** Web Audio only, unlocked on a real user gesture. Procedural synthesis and original/commissioned samples; no unlicensed music.
- **Mix:** separate music and SFX buses, master compressor/limiter, pause-aware ducking and volume controls. Silent autoplay is an error state, not a blocker to rendering.
- **Music:** layered ambient pads and percussive pulses that intensify by encounter state; avoid a single large audio download on Low tier.

## 10. Technical design constraints

- Browser ES modules + Three.js; no engine swap.
- Renderer, simulation and UI remain separable so combat logic can be unit-tested in Node without WebGL.
- Low tier targets 30 fps at capped internal resolution; Medium 45; High 60. Figures are targets until measured on real hardware.
- Procedural or compact assets; lazy-load mission content; keep initial path small.
- Determinism: fixed-step or clamped-delta simulation for combat tests; seeded randomness for procedural effects.
- Canvas 2D fallback remains a clear compatibility preview. It must not imitate playable 3D gameplay if gameplay requires WebGL2.

## 11. Out of scope

- Multiplayer, co-op, PvP or online accounts.
- Open-world traversal, seamless planet-to-orbit flight or a solar-system sim.
- Procedural narrative, dialogue trees or romance.
- Monetisation of any kind.
- User-generated content or mod support.
- Native desktop/mobile app wrappers in Phase 1.
- Competition submission automation.

## 12. Open questions for Phase 1

1. Which input scheme is primary for the vertical slice: keyboard + mouse, touch, or both from day one? Both are required eventually for a browser game; sequencing affects test effort.
2. Is the pulse/energy/heat model fun with one ranged and one melee verb, or should Phase 1 ship only energy?
3. Should the camera support hard lock-on in the first encounter, or soft aim assist only?
4. What is the minimum acceptable frame rate on the baseline Athlon Silver 3050U in a real browser: 30 fps Low target or a lower threshold with automatic resolution scaling?
5. Which original GLB test asset best proves the pipeline while final AEGIS-7 art is pending?
6. What are the exact Astra 6.3 submission requirements and do they impose build, content or disclosure constraints? Confirm from official rules before Phase 5.
