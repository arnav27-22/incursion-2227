# Local campaign review

The review-* images are genuine headless Chrome captures on the local Vite server. Desktop ran at 1280 × 800. The debug overlay was hidden. The older numbered images and current-* comparisons predate this pass and are retained as historical work. No captured test scores are player records.

## What ran

A fresh browser started New Campaign and advanced through all 13 chapters using the game sessions and normal result callbacks. The harness moved to objectives, injected damage, set altitude and aerial kill gates, aimed automatically and advanced simulation steps. All chapter scores were recorded and completion unlocked MK-II. This tests transitions and checkpoint construction. It does not measure player difficulty, traversal or raw firing accuracy.

Separate probes started at later chapters with seeded unlocks. ECLIPSE resumed at components 2 and 4, entered the trench with thrust, took scripted damage at the reactor and cleared the escape with reverse. TWO EARTHS collected three cores with automated aim, ending with 46.92 s and 40 hull. The timer froze when paused. A shortened countdown exercised atmospheric contact and failure, then Retry Incursion. NEXUS resumed after the first pair of nodes with two reinforcements. Scripted damage and relay interaction triggered the ending, and Replay Campaign returned to chapter one. The final result image is from this isolated checkpoint run.

The browser reported no page exceptions in these probes. Keyboard pause, resume, WebGL context loss and restoration, audio gesture unlock, Continue across reloads, saved contrast, keyboard swap and music gain, corrupt settings and save reset, and forced 2D fallback were exercised. Portrait and landscape are emulated viewports. Physical input and manual play remain open.

## Frame diagnostics

[Raw data](frames.json) came from Low with adaptation disabled, before the last checkpoint and audio adjustments. Each row samples 45 requestAnimationFrame intervals following a short settle. ch is zero-based and -1 means menu. w is the entry checkpoint. mean and median are FPS, low is the reciprocal of p99 (one slowest sample here), p50/p95/p99 are milliseconds. Calls, triangles, geometries and textures are final renderer counters. Heap is a coarse browser estimate in bytes. No sample showed horizontal overflow.

Mean FPS was 60.9 in the menu, 45.3 at first ground entry, 61.0 at launch, 60.2 in orbital intercept, 60.1 at ECLIPSE, 60.3 at the incursion and 47.2 at final arena entry. GHOST PROTOCOL reached 34.3 with 59 ms p95 and a severe slow frame. Re-entering FIRST CONTACT twice returned to 116 geometries and 22 textures. Longer visible-device benchmarking, active boss and collapse timings, transition loads and memory soak are pending.

## Selected frames

[Menu](review-title.png) · [ECLIPSE](review-hull.png) · [Two Earths](review-binary.png) · [Collision](review-collision.png) · [Separation](review-success.png) · [Re-entry](review-descent.png) · [City](review-city.png) · [Epilogue](review-epilogue.png) · [Results](review-ending.png) · [Portrait](review-portrait.png) · [Landscape](review-landscape.png) · [Low](review-low.png) · [Medium](review-medium.png) · [High](review-high.png) · [Fallback](review-fallback.png)

Captures span successive revisions. The outcome radio and boss banner clearance changed after some desktop captures. The existing aircraft and towers still show angular procedural forms. The horizon below ECLIPSE needs further surface detail.
