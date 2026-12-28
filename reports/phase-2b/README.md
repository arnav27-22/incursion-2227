# Phase 2B evidence — city, roster, weapons, boss, atmospheric flight, expanded city and Cyborg avatar

Branch: `phase-2b-city-flight` (local review only; never promoted to `main`, never submitted to the competition).
Captured with temporary headless-Chrome DevTools scripts against the local Vite dev server (1440×900 CSS px, Low tier unless noted; mobile captures emulated). Scripts are not committed to the repository. Credits: creator Arnav Pagare; AI implementation/verification assistance via OpenCode, session model DeepSeek V4.1 Flash.

## Captures

| Group | Files | What it shows |
| --- | --- | --- |
| Menu / select | `00-menu.png`, `01-opening.png`, `campaign-select.png` | Main menu, opening title state, Mission Select with sequential unlocks. |
| Ground campaign | `02-first-contact.png`, `03-movement.png`, `04-blackout-city.png`, `05-power-relay.png`, `06-fallen-district.png`, `07-launch-facility.png`, `08-atlas-boss.png`, `09-boarding.png` | Chapter 0 FIRST CONTACT, movement, chapter 1 BLACKOUT market/relays, chapter 2 FALLEN DISTRICT, chapter 3 LAST LAUNCH, ATLAS-9 boss and hangar boarding. |
| Atmospheric flight | `10-cockpit-runway.png` … `17-mission-complete.png` | STRATOS-X1 cockpit/ignition/takeoff, aerial combat, cloud deck, upper atmosphere, two Earths, BREAKING ATMOSPHERE victory. |
| Defeat / retry | `18-ground-defeat.png`, `19-flight-defeat.png` | Ground and flight defeat overlays with checkpoint retry. |
| Enemy bestiary | `20-scout.png`, `21-basic.png`, `22-sentinel.png`, `23-hunter.png`, `24-titan.png`, `25-atlas-model.png` | Bestiary captures of the enemy roster and ATLAS-9 inspection. |
| Weapons | `30-weapon-0.png` … `34-weapon-4.png` | VK-7, ARC-12, HELIOS, NOVA and AEGIS BLADE inspection/pose captures. |
| Aircraft inspection | `40-aircraft-front.png` … `45-aircraft-engine.png` | STRATOS-X1 front/right/rear/cockpit/top/engine views. |
| Touch / mobile | `50-mobile-portrait.png`, `51-mobile-landscape.png`, `52-mobile-flight.png` | 390×844 portrait and 844×390 landscape touch HUD, plus flight touch relabelling (guided shot). |
| Expanded city (2B.14) | `city-expanded-01-chapter.png` … `city-expanded-04-chapter.png` | Chapters 0–3 with neon boards, blade signs, skybridges, holo rings/pillars, deeper skyline and chapter 0 market stalls. |
| Sector references | `sector-1.png` … `sector-4.png` | Earlier Phase 2B sector captures retained. |
| Security Cyborg avatar (2B.15) | `avatar-cyborg-01-inspection-quarter.png`, `02-front-idle`, `03-front-run`, `04-front-aim`, `05-rear`, `06-weapon`, `07-ground-mission` | Cyborg selected in Settings: Armour Inspection views/focus (incl. Sidearm focus) and live use in a ground mission. |

## Verified results

- **Full ground + flight campaign (earlier run on this branch):** headless script cleared ch0 → ch1, ch2 → ch3, ATLAS-9 boss, hangar boarding → ch4 flight, save `{completed:true, unlocked:5, chapter:null}`, 0 console warnings/errors, 0 page errors. Later Phase 3 work changed the ch4 finale to hand off into chapter 6 (see `reports/phase-3/README.md`).
- **Expanded city (2B.14):** chapters 0–3 loaded with 0 console/page errors; colliders 75 / 43 / 30 / 34; draw calls 76 / 59 / 71 / 89 and triangles 48,942 / 32,984 / 32,668 / 34,964 at Low tier (before: 72 / 57 / 66 / 84 and 44,810 / 29,652 / 29,626 / 31,628).
- **Security Cyborg (2B.15):** model reports 23 meshes, 53,995 triangles, 65 bones and Mixamo clip `Take 001` (3.33 s); live Settings switch AEGIS-7 ↔ Cyborg works in the viewer and in a mission, persists under `incursion2227.settings.v1`, and reloads cleanly; 0 console warnings/errors, 0 page errors. Model by fletcherkinnear on Sketchfab, CC BY 4.0 (`THIRD_PARTY_LICENSES.md`).
- **Touch / mobile, bestiary, weapons, aircraft inspection:** previously verified and captured on this branch; not fully re-run after Phase 3.
- **Performance samples:** Low 54 fps, Medium 38 fps, High 30 fps gameplay, flight Low 59 fps; sector loads 845 / 2181 / 661 / 1558 ms (headless software-GL on the baseline laptop; smoke evidence only).

## Notes and limits

- CityRig 2.1 was inspected and **not** bundled: the archive holds Cinema 4D files only and a GFX-HUB licence forbidding redistribution. `CityExpansion.js` is original procedural work.
- All captures are headless-Chrome smoke evidence, not a visible-GPU benchmark; pointer lock, fullscreen and real-device input remain unverified.
