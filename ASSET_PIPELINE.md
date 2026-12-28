# Asset Pipeline

## Phase 3–6 local review

The local Natural Earth mask uses longitude and latitude in a 1024 × 512 grayscale raster. See ASSET_MANIFEST.md for the data attribution. No runtime download or external renderer is needed.

Earlier milestone notes follow.

## 0.3.0 procedural assets

See [asset inventory](ASSET_MANIFEST.md). The suit, weapon, drones, district, planets, reflection environment and audio are generated locally. No imported GLB or downloaded texture is required. The private reference remains outside the deployed tree.

---

**Current state (Phase 1):** all runtime content is original code, procedural geometry/textures and synthesized Web Audio; there are no production GLB, image, audio or font files. `docs/assets/*` still contain only `.gitkeep` placeholders. The creator-supplied AEGIS-7 visual reference exists at `references/Incursion-Suit.png` (kept untracked and not deployed). Phase 1 did **not** add a GLB loader or GLB asset proof. This document defines the path for adding assets without breaking the lightweight/static/GitHub Pages constraints.

## 1. Principles

1. **Original or clearly licensed.** Every asset must have a known author, source and licence. Record it in `CREDITS.md` and, for third-party content, `THIRD_PARTY_LICENSES.md`.
2. **Static and relative.** Runtime assets live under `docs/assets/<category>/` and are referenced with relative URLs only. No root-absolute paths, CDNs or runtime bundler assumptions.
3. **Small by default.** Prefer procedural generation, compact atlases, moderate polygon counts and lazy loading per mission. Low-end hardware and mobile data are first-class.
4. **One source of truth.** Each asset has one approved source file (kept outside the published site if editable source is large) and one optimized runtime file in `docs/assets/`.
5. **No fake assets in the playable path.** A missing model/audio file must produce a visible fallback or an honest error, never a silent broken state or placeholder UI claiming a feature exists.
6. **Provenance over speed.** No ripped game assets, AI-generated images with unclear rights, copyrighted music or real corporate logos.

## 2. Directory layout

```text
docs/assets/
  models/        Generic environment/prop GLB files and shared manifests
  characters/    AEGIS-7 GLB, LODs, texture atlases (future production)
  robots/        Enemy/drone GLBs and variants
  buildings/     Metropolis kit pieces and orbital structures
  vehicles/      Support craft/vehicles (if used)
  planets/       Optional high-detail planet textures/meshes (preview is procedural)
  textures/      Shared PBR maps, decals, sprites, UI lighting maps
  materials/     Palette/material source notes or small material data JSON
  sounds/        SFX and music loops (original/licensed)
  fonts/         Web fonts if ever adopted (currently none; system stacks used)
  icons/         Original SVG/PNG UI icons
  particles/     Particle sprite sheets or flipbooks
references/      Creator-only references; not deployed; holds Incursion-Suit.png (untracked)
```

Use lower-case, hyphenated, ASCII file names, e.g. `aegis7_lod1.glb`, `drone_idle_01.glb`, `sfx_pulse_fire_01.ogg`. Avoid spaces and version suffixes like `final-final`. Version data belongs in a manifest or in `CHANGELOG.md`.

## 3. Asset classes and target specs

### 3.1 GLB / glTF 3D assets (planned for Phase 2+; not yet loaded)

- **Format:** binary glTF 2.0 (`.glb`) for runtime; `.gltf` + separate buffers only when debugging needs it and is explicitly documented.
- **Units/orientation:** 1 unit = 1 metre; +Y up; characters face +Z in their local space unless a loader wrapper rotates them consistently; origin at ground/root between feet for characters, at logical pivot for props.
- **Transforms:** apply scale/rotation on export; no negative scales; keep object names stable.
- **Materials:** glTF PBR metallic-roughness. Colour/albedo textures use sRGB; normal/roughness/metalness/occlusion/emissive are linear data. Three.js r188 colour pipeline: set `texture.colorSpace = THREE.SRGBColorSpace` for colour maps when modifying loaded textures; modern loaders already handle glTF color spaces.
- **Geometry:** triangulated, no n-gons, clean normals/tangents where normal maps are used, UVs non-overlapping on atlased assets, no hidden high-poly geometry in runtime files.
- **Rigging:** one armature per character, ≤ 60 joints target, ≤ 4 bone influences per vertex, no runtime constraints/drivers.
- **Animation:** in-place clips with agreed names (`CHARACTER_DESIGN.md`); 30 fps samples; keep loops seamless; trim unused tracks.
- **Textures:** embed in the GLB if the total stays under budget; otherwise use external relative `.webp`/`.png` in the same category folder. Power-of-two atlases preferred. ORM packing (R=AO, G=roughness, B=metalness) where supported by the loader path.

**Target budgets (Phase 1–3, provisional):**

| Asset class | Runtime triangles | Textures | Compressed file size |
| --- | --- | --- | --- |
| AEGIS-7 LOD1 (gameplay) | ≤ 20k | 1024px atlas(s), 2–3 materials | ≤ 3 MB gzip with rig + core clips |
| AEGIS-7 LOD0 (cinematics) | ≤ 40k | 1024px atlas, 3 materials | ≤ 4.5 MB gzip; may lazy-load |
| Incursion Drone | ≤ 6k | 512px atlas | ≤ 600 KB gzip |
| Warden (boss/platform) | ≤ 30k | 1024px | ≤ 3 MB gzip |
| Environment kit module | ≤ 12k per hero piece, ≤ 3k per repeated prop | shared 1024px tile atlas | mission payload ≤ 12 MB gzip |
| Projectile/VFX mesh | ≤ 300 tris | sprite/atlas | negligible |

### 3.2 Textures (non-GLB, future)

- `.webp` (preferred) or `.png` for UI/decals; power-of-two for 3D surfaces; mipmaps enabled for 3D, disabled for UI.
- One 1024×1024 texture can cost ~5.3 MB uncompressed RGBA plus mipmaps on GPU; budget by GPU memory, not just download size. Low tier should use 512px variants or shared atlases.
- No 4K textures in Phase 1. 2K only for a measured hero cinematic asset, ideally lazy-loaded.
- `docs/js/rendering/PlanetTexture.js` remains the Phase 0 reference: generated at 512×256 / 768×384 / 1024×512 by tier on CPU and uploaded with `SRGBColorSpace`.

### 3.3 Audio (Web Audio; synthesis implemented in Phase 1, sample pipeline future)

- **Phase 1 implemented:** `docs/js/game/AudioEngine.js` synthesizes every cue at runtime with oscillators, gain envelopes and filtered noise buffers (rifle, enemy rifle, impacts, hit confirm, jump, dodge, shield on/hit/break, shockwave, player hit, explosions, low health, drone alert/hum, wave start, victory, defeat, UI/menu). No audio files are shipped or downloaded.
- For future music/ambience, prefer original procedural synthesis first; use short original or licensed `.ogg`/`.webm`/`.mp3`/`.wav` samples only when synthesis cannot deliver the required cue.
- Mono for positional SFX (if positional audio is added), stereo for music/ambience; 44.1 or 48 kHz; normalize consistently, trim silence, loop points clean.
- Target initial audio payload ≤ 2 MB gzip; mission music/SFX streamed or lazy-loaded within the ≤ 12 MB gzip mission budget.
- Audio decode and playback must wait for a real user gesture. Provide master/music/SFX volume controls and handle decode failure without breaking rendering.
- Every track/sample needs author/source/licence in `CREDITS.md`. No copyrighted or "no copyright intended" material.

### 3.4 Fonts

- None bundled in Phase 0; CSS uses system stacks (`Bahnschrift`/`DIN Alternate` families, Segoe UI, Cascadia Mono/Consolas fallbacks).
- If a display font is added for consistent branding, use an OFL/Apache-licensed `.woff2` subset with licence text in `docs/assets/fonts/` and `THIRD_PARTY_LICENSES.md`. Limit total font payload to ≤ 150 KB gzip and provide fallbacks. No hotlinking.

### 3.5 SVG/icons

- Hand-authored or clearly licensed. Keep viewBox, `currentColor` where possible, and accessibility attributes consistent with `docs/favicon.svg` and the masthead mark.

### 3.6 Reference images

- `references/` is reserved for creator-provided reference sheets (character, UI, environment) and is not deployed. It currently holds `references/Incursion-Suit.png` (supplied by the creator during Phase 1; untracked in Git). References are inspiration only; shipped assets are original code and must not copy protected designs or real logos.

### 3.7 Phase 1 runtime-generated content (no asset files)

| Content | Where it lives | How it is produced | Status |
| --- | --- | --- | --- |
| AEGIS-7 model + poses | `docs/js/game/AegisModel.js`, `AegisAnimator.js` | Original Three.js `BufferGeometry` built at runtime; 22 named groups; procedural pose blending | Prototype runtime art; not final, not a rigged GLB |
| Incursion Drone model | `docs/js/game/DroneModel.js` | Original procedural geometry; shared geometry/materials with per-drone emissive materials | Prototype runtime art |
| District + textures | `docs/js/game/City.js` | Procedural geometry, instanced street furniture, deterministic canvas facade/ground/sign textures | Prototype runtime art |
| Effects | `docs/js/game/Effects.js` | Pooled particles, tracers, rings, shield bubble, flashes | Implemented |
| Audio | `docs/js/game/AudioEngine.js` | Runtime Web Audio synthesis | Implemented placeholder sound design |
| Planet backdrop | Phase 0 `PlanetTexture.js`, shaders, `CanvasFallback.js` | Procedural CPU maps + shaders / Canvas 2D | Implemented, retained |

## 4. Planned authoring and optimization workflow

```
Reference/design brief
  → blockout / original concept
  → creator approval of silhouette & palette
  → source asset (Blender/DCC/source SVG/audio DAW/script)
  → export intermediate (glTF 2.0, PNG/WAV, etc.)
  → optimize (mesh decimation, LODs, texture resize/atlas/bake, compression)
  → validate (tri counts, materials, clip names, file sizes, licence metadata)
  → place runtime file in docs/assets/<category>/
  → manifest/licence/credits update
  → browser smoke test on Low + High, desktop + mobile
  → record measurements and commit
```

### Recommended tooling stages (not wired yet)

- **Modeling/DCC:** any tool that exports valid glTF 2.0; the creator decides. Keep editable source files outside `docs/` (or in a future non-deployed `source_assets/` folder if size permits).
- **Mesh optimization:** offline simplification and quantization with `meshoptimizer` (deferred candidate, MIT) if measurements justify it. Keep one compression path per asset set; do not mix Draco and meshopt without need.
- **Textures:** original procedural generation, DCC baking or offline tools; no real logos/third-party art. Use WebP/PNG and atlases.
- **Audio:** original synthesis or DAW exports; normalize and compress offline.
- **Verification:** a future `tools/validate-assets.mjs` (or extension of `tools/validate.mjs`) can check manifest entries, file existence, sizes and import budgets. Not implemented yet.

## 5. Runtime loading design (planned)

Phase 1 does not import any loader and no GLB path proof exists yet. When GLB support is added:

1. Vendor the required Three.js addon(s) (e.g. `GLTFLoader.js`) as relative ES modules under `docs/vendor/three/addons/` with licence notices and validator entries; or implement only what is needed. Do not add a bundler-only bare import.
2. Create `docs/js/assets/AssetLoader.js` with a small cache, relative URL resolution against the page (works under `/incursion-2227/`), progress reporting based on real load events, and explicit failure errors.
3. Load only what the current state needs. Show the existing loader with real progress; never fake progress.
4. On load: verify scene bounds/scale, apply `SRGBColorSpace` to colour maps, register animation clips, prepare LODs. On failure: log details and show an honest fallback/error (for example a blockout mesh or "asset failed to load" panel), not a blank screen.
5. On teardown: dispose geometries, materials, textures, skeleton buffers, animation mixers and object URLs.

Suggested manifest entry shape (future):

```json
{
  "id": "aegis7",
  "url": "../assets/characters/aegis7_lod1.glb",
  "bytes": 1234567,
  "type": "model/gltf-binary",
  "tris": 18500,
  "clips": ["idle_ground", "run_forward", "sprint_boost"],
  "source": "Original project asset",
  "license": "UNLICENSED"
}
```

Paths inside manifests are resolved consistently relative to the manifest/page; test both local dev (`/`) and Pages subpath (`/incursion-2227/`).

## 6. Placeholder and blockout rules

- Phase 1's procedural AEGIS-7, drone and district are prototype runtime art and must never be described as final production art.
- The procedural AEGIS-7 uses the 22 named groups listed in `AegisModel.js` (`Root`, `Pelvis`, `Spine`, `Chest`, `Neck`, `Helmet`, shoulders/arms/hands, thighs/shins/feet, `Jetpack`, `Weapon`) so a future rigged GLB can map onto the same slots without changing gameplay code.
- Do not ship placeholder audio or visual assets in a competition release. Track replacements in `CHANGELOG.md` and clean unused files from `docs/assets/`.
- The creator-supplied reference `references/Incursion-Suit.png` is not a runtime asset and must not be copied into `docs/`.

## 7. Provenance and licence checklist

For every asset added, record:

- [ ] File path and category
- [ ] Author/creator (Arnav Pagare, commissioned artist, AI tool with model/terms, or third party)
- [ ] Source/tool and licence (or `UNLICENSED` original project asset)
- [ ] Edits/optimizations performed
- [ ] Confirmation it contains no real-world logos, copyrighted characters, unlicensed audio or personal data
- [ ] Runtime size, triangle/texture/audio budget check
- [ ] Entry in `CREDITS.md`, and `THIRD_PARTY_LICENSES.md` if third-party
- [ ] Browser test results at Low and High tiers

## 8. What not to do

- Do not hotlink assets or fonts from external servers.
- Do not commit large unoptimized source files, PSDs, blend files with packed caches or multi-megabyte GIFs to `docs/`.
- Do not put tokens/API keys in asset metadata or `.glb` extras.
- Do not use generated images that imitate a living artist's style or infringe trademarks.
- Do not use real OpenAI logos, facilities or branding for the fictional research headquarters location.
- Do not add binary decoders or loaders without updating `DEPENDENCY_PLAN.md`, `THIRD_PARTY_LICENSES.md` and the validator.
