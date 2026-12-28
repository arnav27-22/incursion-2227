# Deployment

## Phase 3–6 local review

The live site returned HTTP 200. The anonymous Pages settings request returned 404, so branch configuration was not independently confirmed. Vite still uses docs and a relative base. Keep main and the workflow unchanged until review.

Earlier milestone notes follow.

## 1. Publishing model

- **Repository:** <https://github.com/arnav27-22/incursion-2227> (public)
- **Branch:** `main`
- **Publish directory:** `/docs`
- **Host:** GitHub Pages (native static Pages build, **not** GitHub Actions deployment)
- **Public URL:** <https://arnav27-22.github.io/incursion-2227/>
- **Custom domain:** none
- **Deployment status:** **Live (2026-12-27)** — Phase 0 foundation retained; **Phase 1 verified live** for commit `257d3a1776e0bebd1528deb76233d35334a633c0` (`feat: implement first playable third-person combat mission`) and the verified code head `da2f1ed89c85aa3d6e6433b01e21e86cad7b3b7a` (`fix: hide debug telemetry dock on touch layouts`). Pages built `da2f1ed` at `2026-12-27T16:32:18Z` (~33.6 s); live desktop, Canvas 2D gate and touch smoke checks passed with zero console/page errors. Details in section 6.2 and `STATUS.md`.

Phase 0 verification (retained for history): foundation commit `baf8e1afc86bf01d56beff75e9999eec0eb72285` — Pages build `built` at `2026-12-27T14:27:19Z` (~42.9 s); HTTPS 200, assets 200 with correct MIME types.

The Vite `dist/` directory is a local build sanity artifact only. It is ignored by Git and is never deployed. The `Validation` workflow is read-only and does not publish.

## 2. Why `docs/` is directly deployable

- `docs/index.html` is a complete static entry point using relative links to `./css/*.css`, `./favicon.svg` and `./js/main.js`.
- `docs/js/main.js` and all modules use relative imports; Three.js is vendored at `docs/vendor/three/three.module.min.js` and imported as `../../vendor/three/three.module.min.js` from renderer and game modules.
- No bare specifiers, import maps, CDN URLs, root-absolute paths, server runtime, redirects or SPA fallback routes are needed.
- `docs/.nojekyll` disables Jekyll processing so vendor files and any future underscore-prefixed assets are served unchanged.
- Relative URLs work both at `http://127.0.0.1:5173/` (Vite dev root) and at `https://arnav27-22.github.io/incursion-2227/` (repository subpath).
- The site is a single page; no 404 routing fallback is required.
- All gameplay content is generated at runtime in code: no GLB, image, audio, font or other binary asset request is needed for *FIRST CONTACT*.
- Cross-origin isolation, custom headers and server-side environment variables are not used.

## 3. GitHub Pages configuration (completed during Phase 0)

Native Pages is configured through the GitHub REST API for the authenticated repository owner using Git Credential Manager credentials (never stored in the repo):

```http
POST /repos/arnav27-22/incursion-2227/pages
Accept: application/vnd.github+json
Authorization: Bearer <session token, never logged>

{
  "source": { "branch": "main", "path": "/docs" }
}
```

A Pages build can be requested with:

```http
POST /repos/arnav27-22/incursion-2227/pages/builds
```

Status is checked through `GET /repos/arnav27-22/incursion-2227/pages` and `GET /repos/arnav27-22/incursion-2227/pages/builds/latest`, plus the Actions API for workflow runs. Equivalent manual setup: **Settings → Pages → Build and deployment → Source: Deploy from a branch → Branch: `main` / `/docs` → Save**.

Do not add a Pages deploy workflow or `pages: write` permission while native branch deployment is in use.

## 4. Release / update procedure

1. Make and verify changes locally (`npm run check`, `npm run build`, browser smoke checks).
2. Commit and push to `main` using Git Credential Manager; never embed tokens in remote URLs or shell history.
3. GitHub Pages rebuilds from `/docs` automatically after the push. The read-only `Validation` workflow runs in parallel.
4. Verify:
   - Actions: latest `Validation` run on `main` is green (validate, 48 unit tests, build).
   - Pages API: latest build status `built` for the pushed commit (allow a short propagation delay).
   - Public URL returns HTTPS 200 and serves the updated page.
   - Browser check on the live URL: menu ready on WebGL2 with no console/network errors; `PLAY GAME` starts *FIRST CONTACT*; `?renderer=2d` shows the gated Canvas 2D fallback; mobile width has no overflow.
   - Local relative URLs are unchanged and validator passes.
5. Update `STATUS.md` / `CHANGELOG.md` with the verified state and commit.

## 5. Rollback

- **Fast rollback:** revert the offending commit on `main` (`git revert <sha>`) and push. Pages rebuilds `/docs` from the new tip.
- **Pin to a known-good tree:** in an emergency, configure Pages source to a tag/branch containing the last verified `docs/` tree, or restore `docs/` from the last good commit and push. Record the reason in `CHANGELOG.md`/`KNOWN_ISSUES.md`.
- **Caching:** GitHub Pages/Fastly may serve cached assets briefly after deployment. Use a hard reload or a cache-busting query string when confirming. There is no custom service worker cache.
- **Save-data caveat:** `localStorage` saves are namespaced (`incursion2227.settings.v1`, `incursion2227.save.v1`) and carry a `version` field. A rollback to Phase 0 leaves the keys untouched (Phase 0 does not read them); a later schema change must handle old versions.
- Do not force-push `main`; use revert commits so history and Pages builds stay traceable.

## 6. Verification checklists

### 6.1 Phase 0 results (retained)

- [x] `docs/index.html`, `.nojekyll`, `favicon.svg`, all CSS/JS/shaders and `vendor/three/three.module.min.js` + `LICENSE.three.txt` are present on `main` (`baf8e1a`).
- [x] GitHub Pages source is `main` / `/docs`; build for foundation commit `baf8e1a` reported `built` at `2026-12-27T14:27:19Z`.
- [x] `https://arnav27-22.github.io/incursion-2227/` loads over HTTPS with 200, 5,766 bytes of HTML, `INCURSION 2227` title present.
- [x] `/incursion-2227/css/*.css` load 200 `text/css`; `/incursion-2227/js/main.js`, `js/core/App.js`, `js/rendering/Renderer.js`, `vendor/three/three.module.min.js` load 200 `application/javascript`; licence text 200 `text/plain`; unknown path returns 404.
- [x] Live preview reaches ready state in headless Chrome: desktop auto (1440×900 DPR 1) → WebGL2 / Low, 864×540 internal, 60 fps, no console errors, no overflow; mobile forced 2D (390×844 DPR 2 touch) → Canvas 2D / Compatibility, 585×1266 internal, 60 fps, no console errors, no overflow.
- [x] Forced Canvas 2D works on the live URL; automatic no-WebGL fallback was verified on the identical local `docs/` tree with WebGL flags disabled (1280×800, 16 fps, no console errors, no overflow).
- [x] Local mobile-width layouts (390×844 and 360×640, WebGL and fallback) were visually checked with no horizontal overflow or text/planet overlap.
- [x] Page copy states this is Phase 0 / development preview, not gameplay and not the competition build.
- [x] Validation workflow run [`52122581548`](https://github.com/arnav27-22/incursion-2227/actions/runs/52122581548) is green for `baf8e1a` and retains `contents: read`.
- [x] No secrets, tokens, `.env` files or private paths appear in staged repository files; validator secret-pattern scan passed.

### 6.2 Phase 1 results (verified 2026-12-27)

- [x] Phase 1 feature commit `257d3a1776e0bebd1528deb76233d35334a633c0` (`feat: implement first playable third-person combat mission`) pushed to `main` without force; remote `main` resolved to that SHA via the GitHub REST API.
- [x] `Validation` workflow run [`52137506618`](https://github.com/arnav27-22/incursion-2227/actions/runs/52137506618) for `257d3a1`: `completed` / `success` (created `2026-12-27T16:26:47Z`), read-only `contents: read` retained.
- [x] Pages latest build for `257d3a1`: `built` at `2026-12-27T16:27:14Z` (build `28477` ms).
- [x] Live smoke on `257d3a1` passed for desktop, fallback and mobile; it also caught the `?debug=stats` telemetry dock still rendering on touch. Follow-up fix commit `da2f1ed89c85aa3d6e6433b01e21e86cad7b3b7a` (`fix: hide debug telemetry dock on touch layouts`) was pushed to `main` without force; remote `main` resolved to that SHA.
- [x] `Validation` workflow run [`52138121866`](https://github.com/arnav27-22/incursion-2227/actions/runs/52138121866) for `da2f1ed`: `completed` / `success` (created `2026-12-27T16:31:46Z`, updated `16:32:06Z`). Steps: Set up job, Check out repository, Set up Node.js, Install pinned dependencies, Validate structure/syntax/local references, Run unit tests, Verify Vite production build, Post steps and Complete job — all `success`.
- [x] Pages latest build for `da2f1ed`: `built` at `2026-12-27T16:32:18Z` (created `16:31:45Z`, 33.6 s). Public URL <https://arnav27-22.github.io/incursion-2227/> returned HTTPS 200 with the Phase 1 `docs/index.html` (33,729 bytes, `INCURSION 2227` title, menu markup and *FIRST CONTACT* copy present).
- [x] Live URL asset checks: all 50 files tracked under `docs/` returned HTTP 200 with no 404s; all 37 non-empty files had the expected MIME types (JS `application/javascript`, CSS `text/css`, HTML `text/html`, SVG `image/svg+xml`, licence `text/plain`); zero-byte `.nojekyll` and `.gitkeep` placeholders returned 200 as expected. `css/hud.css` (25,867 bytes) includes the touch-telemetry fix; no bare specifiers or root-absolute paths were introduced.
- [x] Live headless smoke on `da2f1ed`: desktop auto-selected Low with menu and no overflow; `PLAY GAME` started Wave 1 with 2 drones, audio unlocked `running`, real `W` movement moved 4.48 m, real mouse firing spent 16 energy, `P` pause → `Escape` resume → pause menu → Return to Menu kept the Wave 1 checkpoint, `CONTINUE` survived a full reload and resumed Wave 1, 0 console/page errors. `?renderer=2d&debug=stats` showed the Canvas 2D gate (`PLAY GAME` unavailable/`aria-disabled`, `CONTINUE` hidden); clicking it kept the menu and showed the WebGL2 toast. 390×844 → 844×390 touch: tap started Wave 1 in touch mode, touch controls visible, telemetry dock `display: none` in portrait and landscape, no overflow, 0 console/page errors.
- [x] No `dist/`, `_tmp-*`, browser profiles or probe scripts are committed; `references/Incursion-Suit.png` remains untracked by design.
- [x] `npm run check` (342 validator checks, 48 tests) and `npm run build` (37 modules; JS 765.64 kB / 198.28 kB gzip, CSS 49.57 kB / 10.80 kB gzip, HTML 33.63 kB / 7.67 kB gzip) passed locally after the fix; validator secret-pattern scan passed.

> The local Phase 1 browser evidence (32 screenshots, 48 unit tests, 342 validator checks, build sizes, headless performance smoke) is recorded in `TESTING.md` and `STATUS.md`; full live-check detail is in `TESTING.md` §7.1. This documentation follow-up commit changes only Markdown files and does not alter the deployed `docs/` tree verified at `da2f1ed`.

## 7. Troubleshooting

| Symptom | Checks |
| --- | --- |
| Pages URL 404 for a few minutes after first setup | New Pages sites can take time to provision and build; poll latest build/status. Confirm repo is public and source is `main` / `/docs`. |
| Page loads unstyled or blank | Open browser console/network; verify relative paths and `.nojekyll`. Run `npm run validate` to catch root-absolute paths or missing files. |
| `Failed to load module script` / MIME error | Ensure JS is served as `text/javascript` (GitHub Pages does) and no Jekyll rewriting is active (`.nojekyll`). Check the new `docs/js/game/` modules return 200 on the live URL. |
| `PLAY GAME` unavailable / "requires WebGL2" notice | The site is in Canvas 2D compatibility mode (`?renderer=2d`, WebGL disabled/unavailable, or WebGL2 startup failed). Use a WebGL2-capable browser with hardware acceleration. |
| Game launches but canvas is black | Check console for shader/WebGL errors; try `?quality=low&adaptive=0`; confirm the GPU blocklist is not forcing software rendering. |
| WebGL preview falls back to Canvas 2D on desktop | Browser/hardware acceleration or WebGL2 unavailable; expected fallback. Check Chrome/Edge GPU settings or try another browser. |
| 2D fallback is slow at large desktop sizes | Known limitation in software-rendered/headless environments; fallback is a compatibility preview, not gameplay. |
| `CONTINUE` missing on the menu | No valid unfinished checkpoint is stored (fresh browser, victory cleared it, wave not yet saved, or storage was corrupt/unavailable and reset). Start `PLAY GAME`. |
| Settings or saves reset after reload | Storage is blocked (private mode / site data disabled) or the stored JSON was invalid; the UI shows a warning. Check browser site-data settings. |
| Audio silent until a click | By design: Web Audio unlocks on the first real user gesture. Check Master/SFX volume and browser tab mute. |
| Pages shows stale content | Wait for the Pages build for the latest commit, then hard-refresh. Confirm the deployed commit SHA via Pages API. |
| Validation workflow fails only on CI | Reproduce with `npm ci` + `npm run check` + `npm run build`; check case-sensitive file paths (Windows is case-insensitive, Linux CI is not). |

## 8. Competition release (not performed)

GitHub Pages deployment is **not** competition submission. Phase 5 release steps — confirming current Astra 6.3 Game Builders Challenge rules, packaging, tagging, required forms/video and submitting as the creator — are in `ROADMAP.md`. No submission has been made.
