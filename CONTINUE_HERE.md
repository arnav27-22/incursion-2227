# Campaign integration handoff

Branch phase-2b-city-flight, promoted to main on 2026-12-29 at the creator's direction and live at https://arnav27-22.github.io/incursion-2227/ . Review MASTER_PROGRESS.md and reports/final/README.md before editing. The current build has 13 chapters. Validation passed 673 checks and 101 Node tests, with a successful Vite production build and the existing large-bundle advisory. Live-site headless verification passed menu, settings, pause/resume, Continue, all 13 chapters and combat input with no console or page errors.

Current work spans docs/js/game, core/App, UI, styles, tests, campaign reports and documentation. Follow git log and git show --stat for exact paths. Preserve the v1 keys, existing chapter IDs, Cyborg credit, local coastline mask and private reference exclusion.

Relay 06, Helix, orbital damage feedback, Architect, Spectre, Stalker, Colossus, Bulwark, walker geometry cache, lower-horizon revision and the refreshed Low-tier frame sweep are integrated. Uncommitted work is committed on this branch with the creator's Git identity.

Remaining work, in order:

1. Unassisted Standard playthrough on the target laptop beginning at FIRST CONTACT (creator, manual). Record elapsed play time, control or navigation issues, escort survivability and actual time spent acquiring each core. This cannot be done headlessly or by an agent and blocks release approval.
2. Visible-GPU tier benchmarks (low/medium/high) with the new convoy, escort, relay and walker units; the refreshed headless Low sweep is diagnostic only and was noisy because a desktop browser was open. Update review-low/medium/high screenshots if the UI changed.
3. Re-capture the review-* screenshot set so it reflects the new horizon, walker collars and outcome radio if a full visual comparison pass is wanted.
4. Real-device touch and gamepad testing, pointer lock, fullscreen, hidden-tab behaviour.
5. Close RELEASE_CHECKLIST.md (remaining items are creator/device gates) and obtain release sign-off. Pages is live from `main`; do not submit to the competition from an agent session.

Optional implementation candidates from earlier planning remain open: deeper ship component damage, broader accessibility input coverage, customization and richer city recovery. None are required for the review build.
