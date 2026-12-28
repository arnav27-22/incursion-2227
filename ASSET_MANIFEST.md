# Phase 2A asset inventory

All listed assets are original run-time constructions for Arnav Pagare’s INCURSION 2227, with AI assistance as recorded in CREDITS.md. The source links target the review branch. Project code is UNLICENSED. There are no separately encoded meshes, textures or audio downloads. Sizes below distinguish source module bytes from additional asset bytes. They do not measure GPU allocations.

| Asset | Author | Licence | Local path and source URL | Source bytes | Additional asset bytes | Use |
|---|---|---|---|---:|---:|---|
| AEGIS-7 and VK-7 | Arnav Pagare project | UNLICENSED | [docs/js/game/AegisModel.js](https://github.com/arnav27-22/incursion-2227/blob/phase-2a-realism/docs/js/game/AegisModel.js) | 39475 | 0 | Suit and weapon geometry |
| Ceramic wear and grain | Arnav Pagare project | UNLICENSED | [docs/js/utilities/textures.js](https://github.com/arnav27-22/incursion-2227/blob/phase-2a-realism/docs/js/utilities/textures.js) | 6075 | 0 | Generated surface maps |
| Joint geometry batches | Arnav Pagare project | UNLICENSED | [docs/js/utilities/geometry.js](https://github.com/arnav27-22/incursion-2227/blob/phase-2a-realism/docs/js/utilities/geometry.js) | 5153 | 0 | Reusable mesh construction |
| Reflection environment | Arnav Pagare project | UNLICENSED | [docs/js/utilities/environment.js](https://github.com/arnav27-22/incursion-2227/blob/phase-2a-realism/docs/js/utilities/environment.js) | 5388 | 0 | Shared sunset probe |
| District and planets | Arnav Pagare project | UNLICENSED | [docs/js/game/City.js](https://github.com/arnav27-22/incursion-2227/blob/phase-2a-realism/docs/js/game/City.js) | 59616 | 0 | Facades, scenery, collisions, sky, noise |
| Title deck and flyover | Arnav Pagare project | UNLICENSED | [docs/js/rendering/DevScene.js](https://github.com/arnav27-22/incursion-2227/blob/phase-2a-realism/docs/js/rendering/DevScene.js) | 5444 | 0 | Menu environment |
| Incursion drones | Arnav Pagare project | UNLICENSED | [docs/js/game/DroneModel.js](https://github.com/arnav27-22/incursion-2227/blob/phase-2a-realism/docs/js/game/DroneModel.js) | 13890 | 0 | Enemy geometry and materials |
| Effects pool | Arnav Pagare project | UNLICENSED | [docs/js/game/Effects.js](https://github.com/arnav27-22/incursion-2227/blob/phase-2a-realism/docs/js/game/Effects.js) | 20762 | 0 | Sparks, debris, rings, impacts |
| Mission audio | Arnav Pagare project | UNLICENSED | [docs/js/game/AudioEngine.js](https://github.com/arnav27-22/incursion-2227/blob/phase-2a-realism/docs/js/game/AudioEngine.js) | 16650 | 0 | Web Audio synthesis |

The private reference is excluded. The existing Three.js distribution and notices are documented in [THIRD_PARTY_LICENSES.md](THIRD_PARTY_LICENSES.md).

## Planet coastlines

Made with [Natural Earth](https://www.naturalearthdata.com/about/terms-of-use/). Public domain [1:110m land polygons](https://github.com/nvkelso/natural-earth-vector/blob/master/geojson/ne_110m_land.geojson) rasterized to docs/js/game/coast.png at 1024 × 512. Lighting, clouds and city lights are procedural.
