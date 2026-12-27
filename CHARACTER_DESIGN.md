# Character Design — AEGIS-7 and Lieutenant Arin Vale

> **Status: design specification + Phase 1 procedural runtime model.** Phase 1 ships an original procedural AEGIS-7 built in Three.js code (`docs/js/game/AegisModel.js`, `AegisAnimator.js`) following the creator-supplied `references/Incursion-Suit.png`: 22 named groups, 138 meshes, 3,860 triangles measured in the dev viewer, with procedural poses (idle, walk, run, sprint, strafe, jump, land, dodge, aim, recoil, damage, shield, defeat). There is **no rigged/skinned GLB, texture atlas or final production model yet**; the runtime model is prototype art, and this document remains the target specification for the future GLB. The only playable level is *FIRST CONTACT*; orbital mode is not implemented.

## 1. Identity

- **Character:** Lieutenant **Arin Vale**, callsign **Vanguard**.
- **Suit / frame:** **AEGIS-7** — Autonomous Emergency Guardian & Incursion Exo-frame, seventh-generation prototype.
- **Role in game:** player character in ground third-person combat, ascent transition and orbital combat.
- **Originality:** AEGIS-7 and Arin Vale are original designs created for INCURSION 2227. No existing franchise, real person, real military uniform or real corporate logo should be referenced.

## 2. Visual concept

A human-scale rescue-and-defence frame built for entering collapsing structures and surviving orbital debris — compact, readable and believable rather than an oversized anime mecha.

- **Silhouette:** broad shielded shoulders, compact helmet, tapered waist, heavy forearm guards, articulated legs with reinforced knee housings and two compact engine pods mounted high on the back.
- **Readability at distance:** ivory armor plates catch warm key light; carbon-black joints separate limbs; the copper-orange visor and cyan core provide instant orientation cues even at Low tier.
- **Storytelling:** scuffed ivory ceramic panels show rescue service; orange hazard stripes on the left shoulder and right shin mark it as a prototype; cyan energy seams show a live, human-controlled machine.

## 3. Palette

| Area | Colour | Approx. hex | Notes |
| --- | --- | --- | --- |
| Primary armour | Ceramic ivory | `#F3EAD8` | Slightly warm, matte-to-satin ceramic; primary readable mass |
| Joints, undersuit, recesses | Carbon black / deep navy | `#0B111B` / `#061221` | Flexible seals, mechanical cavities, inner frame |
| Accent panels | Copper-orange | `#D9641E` / `#FF7A1A` | Diagonal marking bands, WARNING chevrons, hazard edges |
| Visor and sensors | Copper-orange with warm emissive core | `#FF8A2B` to `#FFD09A` | Expressive, friendly direction; not a red enemy eye |
| Energy system | Energy cyan | `#39E6FF` / `#9CEFFF` | Chest core, spine conduit, engine inner glow, ability accents |
| Secondary mechanical detail | Gunmetal and bronze | `#3A4654` / `#8A6240` | Pistons, vents, fasteners, worn edges |

Constraints:

- Keep hostile danger orange/red separate from the player's cyan energy in gameplay readability; the player's orange visor/markings are not attack telegraphs.
- Do not exceed roughly 75% ivory on the body; dark joints and negative space keep the silhouette readable in dark navy scenes.
- Energy emissives should remain visible with bloom disabled. Plan a non-emissive fallback color for Low tier.
- All colour pairs must remain distinguishable for common colour-vision deficiencies; markings pair colour with shape/position.

## 4. Form breakdown

### Helmet

- Rounded ceramic shell with a narrow, slightly angled copper-orange visor band wrapping the sides.
- No exposed human face in gameplay framing; the frame is the character.
- Small cyan sensor ticks beside the visor; short antenna fin on the right side for asymmetry.
- Front-facing ivory brow plate carries a small original AEGIS-7 serial mark, not a real military or corporate insignia.

### Torso and core

- Layered chest plate over a dark flexible undersuit.
- Circular/hexagonal **cyan core housing** centered on the sternum, visible from front and slightly from side. It is the visual anchor for energy and damage states.
- Backpack harness carries two compact **hall-effect / ion-style propulsion pods** (original fictional technology, no exhaust in ground idle), angled outward at roughly 25–35 degrees.
- Orange diagonal stripe on the left upper arm/shoulder and a matching band on the right shin; one bold diagonal stripe on the chest.

### Arms and weapon integration

- Heavy ivory forearm guards with dark mechanical hands and knuckle plates.
- Right forearm can mount or project a compact pulse emitter; left forearm carries a short **Vanguard blade** housing that extends for melee.
- **Phase 1 implementation:** the procedural runtime model carries the VK-7 pulse rifle as a `Weapon` group attached to the right arm; it does not model the Vanguard blade (melee is not implemented). Hands and weapon follow the procedural pose set.
- For the future GLB, separate meshes for blade and emitter should be parented to the rig and use the same materials; keep hands free when idle and let the emitter deploy or glow when aiming if the animation set supports it.

### Legs and locomotion

- Armoured thigh and shin shells with dark knee joints; heel and toe thrusters are small, cyan-tinted auxiliary vents.
- Broad soles, readable foot placement, slight heroic proportion shift: about 7 heads tall in-suit.
- Ground locomotion: planted, weighty stride with readable dodge and sprint poses.
- Orbital locomotion: legs trail slightly with knees bent; arms stabilised in a flight-ready pose; engine pods and back vents provide the main visual motion.

### Engines

- Two compact back-mounted pods, each with dark housing, ivory cowl and cyan inner ring.
- Idle: subtle cyan glow and tiny heat shimmer particles (budget dependent).
- Boost/dodge: short cyan/orange blend trail, never a screen-filling effect.
- Orbital: pod nozzles rotate/tilt within a small rig range for steering readability.

## 5. Animation requirements

One shared skeleton and clip naming convention across all scenes and cutscenes.

| Clip | Type | Use | Phase |
| --- | --- | --- | --- |
| `idle_ground` | Looping | Ground default | 1 |
| `run_forward` | Looping | Ground locomotion | 1 |
| `sprint_boost` | Looping | Sprint / boost | 1 |
| `strafe_left`, `strafe_right` | Looping | Target-lock movement | 1–2 |
| `jump_start`, `air_loop`, `land` | One-shot / loop | Traversal | 1–2 |
| `dodge_roll` or `dodge_burst` | One-shot | Evasion | 1 |
| `melee_combo_1..3` | One-shot chain | Vanguard blade | 1 |
| `pulse_fire` | Upper-body additive | Ranged attack | 1 |
| `hit_react_light`, `hit_react_heavy` | One-shot additive | Damage feedback | 1–2 |
| `defeat` | One-shot | Death | 1 |
| `idle_orbit`, `boost_orbit`, `strafe_orbit` | Looping | Orbital flight | 2 |
| `ability_aegis_burst` | One-shot additive | Radial ability | 2 |
| `cinematic_*` | One-shot | Brief story beats | 2–3 |

Rules:

- Root motion stays in code for predictability; animation clips are in-place. Any root motion baked for cinematics lives on a separate additive track or is processed explicitly.
- Use one armature, one material set and reusable upper-body/additive clips to keep the GLB small.
- No facial rig is required inside the helmet. Visor emissive intensity and head/body pose carry emotion.
- Animation frame rate can be 30 fps; compress rotation tracks sensibly and avoid dense per-frame keys on every bone.

## 6. Asset budgets (targets, not measurements)

| LOD | Triangle target | Materials | Texture policy | Use |
| --- | --- | --- | --- | --- |
| LOD0 | 28k–40k tris | 2–3 | 1024×1024 atlas (base colour + ORM/emissive as needed) | Cinematics and close camera |
| LOD1 | 14k–20k tris | 2 | Same atlas | Ground gameplay High/Medium |
| LOD2 | 6k–9k tris | 1–2 | 512×512 atlas or shared | Low tier / distant / orbital background |
| Blockout | ≤3k tris | 3 flat materials | None | Phase 1 prototype only |

**Phase 1 measured runtime model (not a GLB, for comparison):** 138 meshes and 3,860 triangles reported by the character viewer at `?debug=character` (slightly above the provisional ≤3k blockout target), built from original chamfered/tapered `BufferGeometry` shells with a small shared material palette and no texture files. The 22 named groups are `Root`, `Pelvis`, `Spine`, `Chest`, `Neck`, `Helmet`, `LeftShoulder`, `RightShoulder`, `LeftUpperArm`, `RightUpperArm`, `LeftForearm`, `RightForearm`, `LeftHand`, `RightHand`, `LeftThigh`, `RightThigh`, `LeftShin`, `RightShin`, `LeftFoot`, `RightFoot`, `Jetpack`, `Weapon`.

- Target one GLB file under 3 MB gzipped with geometry, rig and Phase 1–2 clips; split animation only if measurements justify it.
- Use Draco or meshopt only if it measurably helps and the decoder cost is acceptable; see `ASSET_PIPELINE.md`.
- Prefer a single shared 1024px atlas over many small textures to limit draw calls and texture switches.
- Total skeleton joints: target ≤60; no cloth simulation, no per-frame CPU skinning.

## 7. Material and shader notes

- Build in glTF PBR metal/rough conventions: ceramic ivory roughness ~0.45–0.6, metallic 0; dark joints roughness ~0.7–0.85; metal trim metallic 0.8–1.0.
- Keep emissive surfaces as masked regions in one emissive texture rather than separate glowing meshes where possible.
- Engine trails, blade swoosh, shield hit flash and muzzle glow are VFX meshes/sprites in code, not baked into the character.
- Correct colour management: colour textures are tagged sRGB on import (`SRGBColorSpace` in Three.js r188); ORM/normal/emissive masks stay linear.
- No custom skin shader until the base PBR model is verified across tiers.

## 8. Production path

1. **Phase 1 (delivered as procedural code, no GLB):** original runtime model built from procedural Three.js geometry with the 22 named groups and a procedural pose set, shown in the dev viewer. It proves scale, third-person framing, group naming and gameplay animation states, but **not GLB loading**; it is labelled prototype art.
2. **Phase 2 (planned):** mid-detail AEGIS-7 GLB with LOD1/LOD2, first full animation set and cyan/orange energy accents; prove the GLB pipeline and replace the procedural model in gameplay first, or keep the procedural model and label it clearly as prototype.
3. **Phase 3:** final LOD0 sculpt/detail pass, UV atlas, texture bake, LOD chain, final clips, cinematic use. Remove blockout assets from `docs/assets/characters/` once unused.
4. **Approval:** creator reviews silhouette, palette and readability in actual gameplay lighting before final export.

## 9. Do and do not

**Do**

- Keep the ivory / carbon-black / orange / cyan read from every camera angle.
- Check silhouette at Low tier and in small mobile viewport before adding micro-detail.
- Keep hands, feet and engine pods clear of clipping in all locomotion and attack poses.
- Validate orientation, scale (1 unit = 1 metre, about 2.0 m tall in-suit), origin at ground between feet and forward axis as documented in `ASSET_PIPELINE.md`.

**Do not**

- Do not add real-world military, corporate or OpenAI logos to the suit.
- Do not give AEGIS-7 a red "villain" visor or oversized weapon silhouettes.
- Do not create a second high-detail character model for orbital scenes; reuse the same rig and materials.
- Do not rely on face animation, cloth or hair physics.
- Do not claim the procedural Phase 1 model is reference-accurate or final art. `references/Incursion-Suit.png` was supplied by the creator during Phase 1 and guided the palette and silhouette (ivory ceramic plates, carbon undersuit, copper visor, orange diagonal markings, cyan strips, utility belt, twin rear thrusters); the model is an original interpretation in code, and any final GLB requires creator approval.
