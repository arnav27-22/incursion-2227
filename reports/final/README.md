# Local campaign review

The review-* images are genuine headless Chrome captures on the local Vite server. Desktop ran at 1280 × 800. The debug overlay was hidden. The older numbered images and current-* comparisons predate this pass and are retained as historical work. No captured test scores are player records.

## What ran

A fresh browser started New Campaign and advanced through all 13 chapters using the game sessions and normal result callbacks. The harness moved to objectives, injected damage, set altitude and aerial kill gates, aimed automatically and advanced simulation steps. All chapter scores were recorded and completion unlocked MK-II. This tests transitions and checkpoint construction. It does not measure player difficulty, traversal or raw firing accuracy.

Separate probes started at later chapters with seeded unlocks. ECLIPSE resumed at components 2 and 4, entered the trench with thrust, took scripted damage at the reactor and cleared the escape with reverse. TWO EARTHS collected three cores with automated aim, ending with 46.92 s and 40 hull. The timer froze when paused. A shortened countdown exercised atmospheric contact and failure, then Retry Incursion. NEXUS resumed after the first pair of nodes with two reinforcements. Scripted damage and relay interaction triggered the ending, and Replay Campaign returned to chapter one. The final result image is from this isolated checkpoint run.

The browser reported no page exceptions in these probes. Keyboard pause, resume, WebGL context loss and restoration, audio gesture unlock, Continue across reloads, saved contrast, keyboard swap and music gain, corrupt settings and save reset, and forced 2D fallback were exercised. Portrait and landscape are emulated viewports. Physical input and manual play remain open.

## Frame diagnostics

[Raw data](frames.json) is the refreshed Low-tier sweep (1440 × 900 headless Chrome, adaptation disabled), recorded after the walker geometry cache, the lower-horizon revision and the convoy/escort/relay/walker additions. Each row samples 45 requestAnimationFrame intervals after a 2.5 s settle. ch is zero-based and -1 means menu. w is the entry checkpoint. mean and median are FPS, low is the reciprocal of p99 (one slowest sample here), p50/p95/p99 are milliseconds. Calls, triangles, geometries and textures are final renderer counters. Heap is a coarse browser estimate in bytes. No sample showed horizontal overflow and no page errors were logged.

The 21-row sweep ran on the target laptop while a desktop browser was also open, so frame times were noisy: the menu row read 44.9 mean / 53.7 ms p99 in this pass against 59.7 / 19.4 ms in an earlier pass the same day, and individual chapters show single-sample spikes (for example chapter 1 at 532 ms p99). Steady-state medians stayed near 16.6–17.6 ms. GHOST PROTOCOL (chapter 11) read 52.9 mean / 33.3 ms p95 / 33.8 ms p99 here, against 43.5 / 45.6 / 65 ms in the earlier pass and 34.3 mean / 59 ms p95 / 446 ms p99 in the previous recorded sweep; the walker geometry cache and load-time pre-warm removed the activation hitch cluster. NEON CITADEL (chapter 10) read 41.4 / 50.4 / 66.4 ms as control. Re-entering FIRST CONTACT three times held 120–121 geometries and 22–23 textures; chapter 12 checkpoint entry read 105 geometries and 19 textures. These are diagnostic headless samples, not sustained play or visible-GPU results. Visible-device tier benchmarking, active boss and collapse timings, transition loads and memory soak are pending.

An earlier fine-grained 20 s rAF profile of chapter 11 (temp probe, not committed) measured p99 at 67 ms before the walker cache and 49–65 ms after, with the remaining multi-second frame at session/city construction rather than gameplay.

## Selected frames

[Menu](review-title.png) · [ECLIPSE](review-hull.png) · [Two Earths](review-binary.png) · [Collision](review-collision.png) · [Separation](review-success.png) · [Re-entry](review-descent.png) · [City](review-city.png) · [Epilogue](review-epilogue.png) · [Results](review-ending.png) · [Portrait](review-portrait.png) · [Landscape](review-landscape.png) · [Low](review-low.png) · [Medium](review-medium.png) · [High](review-high.png) · [Fallback](review-fallback.png)

Captures span successive revisions. The outcome radio and boss banner clearance changed after some desktop captures. The existing aircraft and towers still show angular procedural forms. The earlier note that the horizon below ECLIPSE needed further surface detail was addressed after these captures: FlightWorld now draws the lower planet as a higher-detail sphere with its limb kept below the aircraft at every altitude, opening into a broad, gently curved horizon at orbital altitude (verified in fresh headless captures of ORBITAL INTERCEPT and ECLIPSE LINE, not yet re-run through the full screenshot set).

## Encounter follow-up

[Relay](review-relay.png) · [Escort](review-escort.png) · [Reaper and escorts](review-carrier-bays.png) · [Spectre](review-spectre.png) · [Colossus](review-colossus.png)

The accelerated campaign passed again with the new relay, transport and machine encounters. A targeted test kept Helix at 100 during a shielded hit, dropped it to 84 on an unshielded hit and reached HELIX LOST after repeated damage. Retry returned to the same encounter with full cargo. The walker frames above precede the extra collar and joint detail. The refreshed frame samples above include the walker geometry cache; the earlier tier screenshots (review-low/medium/high) still predate these changes.
