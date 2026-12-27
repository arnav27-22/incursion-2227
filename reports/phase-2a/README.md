# INCURSION 2227 · FIRST CONTACT
## Phase 2A graphics review · 0.3.0

This branch is for visual review before publication. Arnav Pagare created the game. Codex assisted with implementation, testing and documentation. The private suit reference is excluded.

![Phase 1 on the left and Phase 2A on the right](preview.jpg)

[Compare the menu, suit front and back, opening encounter and shield at larger size](comparison.jpg)

The title now frames AEGIS-7 with two planets above the launch deck. In gameplay the first drone arrives in front of the player. The smaller headquarters sign and offset tower open the skyline. The new suit has a curved visor, articulated armour and a separate weapon mount. Close-up inspection still shows angular shapes, grip intersections and simplified foliage. The planets use generated terrain.

These are actual browser captures. The contact sheets resize whole frames. The opening comparison uses Low on both sides. The character and title captures show the prior Low presentation against the new High presentation. The shield views use different action timings and camera angles. Captures 10–12, 14 and 20 use inspection camera positions in the rendered mission with HUD hidden. Capture 19 holds an active shockwave frame. The victory run uses scripted camera tracking and regular mouse fire. Some captures predate later fixes to the weapon mounting, movement and probe lifetime.

## Measurements

The archived Phase 1 Low smoke run reported 249 draw calls, 8,312 triangles, 256 geometries, 16 textures and 47.6 average FPS. Low now averages about 73 calls despite the higher geometry load. The original test used a different sampling method. Low and Medium exceeded their mean FPS targets in these samples. Low frame-time spikes, the 60-call goal and the High 60 FPS target remain open.

| Tier | Buffer | Mean FPS | Median FPS | 1% low | Frame ms p50 / p95 / p99 | Calls min / mean / max | Peak triangles | Geometries / textures | Ready ms |
|---|---|---:|---:|---:|---|---|---:|---|---:|
| low | 864 × 540 | 54 | 60.24 | 6.02 | 16.6 / 18 / 50.2 | 72 / 72.96 / 78 | 46,282 | 95 / 18 | 7875 |
| medium | 1152 × 720 | 49 | 59.17 | 19.26 | 16.9 / 34.5 / 50 | 117 / 118.12 / 123 | 114,392 | 96 / 21 | 1963 |
| high | 1440 × 900 | 28.67 | 30.03 | 12.05 | 33.3 / 50.3 / 66.9 | 117 / 118.08 / 123 | 170,540 | 96 / 21 | 5497 |
| Low window | 864 × 540 | 49.95 | 60.24 | 3.46 | 16.6 / 25 / 83.2 | 55 / 68.92 / 81 | 46,752 | 95 / 18 | 7201 |

**Method.** Chrome on the local Windows laptop, 1440 × 900 CSS pixels at DPR 1. The first three rows used headless Chrome for six seconds each. The last row used headed Chrome for ten seconds, with document visibility reported as visible and focus reported as True. These short runs use real-time frame callbacks. They do not establish sustained performance.

Serve the unchanged docs tree under /incursion-2227/ locally, with no HTTP compression. Start with a fresh profile, clear the HTTP cache between tiers, open ?debug=stats&adaptive=0&quality=low (or medium or high), hide debug readouts and play. Restart the mission five times from spawn, allowing eight animation frames after each restart. Measure from the same fixed opening position facing the HQ, with enemies active. After isolated draw counts, warm up 16 frames. Sample requestAnimationFrame intervals and renderer.info after each frame. Mean FPS is 1000 divided by mean frame time. The 1% low uses the mean of the slowest 1% of intervals rounded up to whole frames. Ignore the first partial interval. Ready time is navigation start to the app ready attribute, including initial scene generation. Tier order, background tasks and shader caching affect timing.

**Draw calls.** The renderer resets counters once before each frame. A second render with one group hidden at a time attributed 32 Low calls to the district, 22 to the suit and 13 to drones. Five remaining calls include sky and other objects. On Medium and High these counts were 55, 44, 13 and 5 respectively, including shadow work. Counts during combat vary with projectiles and effects.

**Transfer and memory.** Each headless navigation transferred 1,315,231 bytes including estimated headers, with 1,304,131 bytes of response bodies. This local test does not measure GitHub’s compression or network latency. Geometry and texture counts stayed constant through the five restarts on every tier. Sampled JS heap in MB before and after five restarts follows.

- low — 30.5 → 29.4
- medium — 52.0 → 44.1
- high — 59.3 → 65.4
- Low window — 29.7 → 28.5

Heap measurements include browser garbage collection and transient allocations. The High increase warrants a longer soak. No claim of leak-free behavior is made. See [headless samples](headless.json) and [window samples](window.json). The memory triples give geometry count, texture count and sampled JS heap bytes.

## Capture index

- [01 main menu](01-main-menu.png)
- [02 character front](02-character-front.png)
- [03 character rear](03-character-rear.png)
- [04 character left](04-character-left.png)
- [05 character right](05-character-right.png)
- [06 character three quarter](06-character-three-quarter.png)
- [07 helmet closeup](07-helmet-closeup.png)
- [08 armour materials](08-armour-materials.png)
- [09 weapon detail](09-weapon-detail.png)
- [10 city wide](10-city-wide.png)
- [11 research hq](11-research-hq.png)
- [12 street detail](12-street-detail.png)
- [13 starting camera](13-starting-camera.png)
- [14 second earth](14-second-earth.png)
- [15 combat](15-combat.png)
- [16 aiming](16-aiming.png)
- [17 sprinting](17-sprinting.png)
- [18 shield](18-shield.png)
- [19 shockwave](19-shockwave.png)
- [20 drone closeup](20-drone-closeup.png)
- [21 enemy destruction](21-enemy-destruction.png)
- [22 victory](22-victory.png)
- [23 defeat](23-defeat.png)
- [24 settings](24-settings.png)
- [25 mobile portrait](25-mobile-portrait.png)
- [26 mobile landscape](26-mobile-landscape.png)
- [27 low quality](27-low-quality.png)
- [28 medium quality](28-medium-quality.png)
- [29 high quality](29-high-quality.png)

## Verification and limits

Automated checks, controls, mission flow and compatibility testing are recorded in [TESTING.md](../../TESTING.md). The static server returned no page errors across the three tiers. The separate forced context-loss test produced cleanup warnings. One development-server replay run logged a refused connection after completing the mission. A prior complete run was clean. The browser did not verify audible output, native mobile behavior, pointer lock or fullscreen. See [remaining issues](../../KNOWN_ISSUES.md). No competition submission or update to the production branch was performed.
