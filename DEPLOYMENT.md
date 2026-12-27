# Deployment

## 1. Publishing model

- **Repository:** <https://github.com/arnav27-22/incursion-2227> (public)
- **Branch:** `main`
- **Publish directory:** `/docs`
- **Host:** GitHub Pages (native static Pages build, **not** GitHub Actions deployment)
- **Public URL:** <https://arnav27-22.github.io/incursion-2227/>
- **Custom domain:** none
- **Deployment status:** **Live and verified (2026-12-27)** for foundation commit `baf8e1afc86bf01d56beff75e9999eec0eb72285` — Pages build `built` at `2026-12-27T14:27:19Z` (~42.9 s); HTTPS 200, assets 200 with correct MIME types. See `STATUS.md` for details.

The Vite `dist/` directory is a local build sanity artifact only. It is ignored by Git and is never deployed. The `Validation` workflow is read-only and does not publish.

## 2. Why `docs/` is directly deployable

- `docs/index.html` is a complete static entry point using relative links to `./css/*.css`, `./favicon.svg` and `./js/main.js`.
- `docs/js/main.js` and all modules use relative imports; Three.js is vendored at `docs/vendor/three/three.module.min.js` and imported as `../../vendor/three/three.module.min.js` from renderer modules.
- No bare specifiers, import maps, CDN URLs, root-absolute paths, server runtime, redirects or SPA fallback routes are needed.
- `docs/.nojekyll` disables Jekyll processing so vendor files and any future underscore-prefixed assets are served unchanged.
- Relative URLs work both at `http://127.0.0.1:5173/` (Vite dev root) and at `https://arnav27-22.github.io/incursion-2227/` (repository subpath).
- The site is a single page; no 404 routing fallback is required.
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
   - Actions: latest `Validation` run on `main` is green (validate, 13 tests, build).
   - Pages API: latest build status `built` for the pushed commit (allow a short propagation delay).
   - Public URL returns HTTPS 200 and serves the updated page.
   - Browser check on the live URL: WebGL2 preview ready, telemetry populated, no console/network errors; `?renderer=2d` shows Canvas 2D; mobile width has no overflow.
   - Local relative URLs are unchanged and validator passes.
5. Update `STATUS.md` / `CHANGELOG.md` with the verified state and commit.

## 5. Rollback

- **Fast rollback:** revert the offending commit on `main` (`git revert <sha>`) and push. Pages rebuilds `/docs` from the new tip.
- **Pin to a known-good tree:** in an emergency, configure Pages source to a tag/branch containing the last verified `docs/` tree, or restore `docs/` from the last good commit and push. Record the reason in `CHANGELOG.md`/`KNOWN_ISSUES.md`.
- **Caching:** GitHub Pages/Fastly may serve cached assets briefly after deployment. Use a hard reload or a cache-busting query string when confirming. There is no custom service worker cache in Phase 0.
- Do not force-push `main`; use revert commits so history and Pages builds stay traceable.

## 6. Verification checklist (Phase 0 results)

- [x] `docs/index.html`, `.nojekyll`, `favicon.svg`, all CSS/JS/shaders and `vendor/three/three.module.min.js` + `LICENSE.three.txt` are present on `main` (`baf8e1a`).
- [x] GitHub Pages source is `main` / `/docs`; build for foundation commit `baf8e1a` reported `built` at `2026-12-27T14:27:19Z`.
- [x] `https://arnav27-22.github.io/incursion-2227/` loads over HTTPS with 200, 5,766 bytes of HTML, `INCURSION 2227` title present.
- [x] `/incursion-2227/css/*.css` load 200 `text/css`; `/incursion-2227/js/main.js`, `js/core/App.js`, `js/rendering/Renderer.js`, `vendor/three/three.module.min.js` load 200 `application/javascript`; licence text 200 `text/plain`; unknown path returns 404.
- [x] Live preview reaches ready state in headless Chrome: desktop auto (1440×900 DPR 1) → WebGL2 / Low, 864×540 internal, 60 fps, no console errors, no overflow; mobile forced 2D (390×844 DPR 2 touch) → Canvas 2D / Compatibility, 585×1266 internal, 60 fps, no console errors, no overflow.
- [x] Forced Canvas 2D works on the live URL; automatic no-WebGL fallback was verified on the identical local `docs/` tree with WebGL flags disabled (1280×800, 16 fps, no console errors, no overflow). Live automatic-fallback test with WebGL disabled was not separately repeated.
- [x] Local mobile-width layouts (390×844 and 360×640, WebGL and fallback) were visually checked with no horizontal overflow or text/planet overlap.
- [x] Page copy states this is Phase 0 / development preview, not gameplay and not the competition build.
- [x] Validation workflow run [`52122581548`](https://github.com/arnav27-22/incursion-2227/actions/runs/52122581548) is green for `baf8e1a` and retains `contents: read`.
- [x] No secrets, tokens, `.env` files or private paths appear in staged repository files; validator secret-pattern scan passed.

Note: the checklist above records verification of the foundation commit. Documentation-only status updates pushed afterward trigger the same workflow and Pages rebuild automatically; check the latest run/build for the tip of `main`.

## 7. Troubleshooting

| Symptom | Checks |
| --- | --- |
| Pages URL 404 for a few minutes after first setup | New Pages sites can take time to provision and build; poll latest build/status. Confirm repo is public and source is `main` / `/docs`. |
| Page loads unstyled or blank | Open browser console/network; verify relative paths and `.nojekyll`. Run `npm run validate` to catch root-absolute paths or missing files. |
| `Failed to load module script` / MIME error | Ensure JS is served as `text/javascript` (GitHub Pages does) and no Jekyll rewriting is active (`.nojekyll`). |
| WebGL preview falls back to Canvas 2D on desktop | Browser/hardware acceleration or WebGL2 unavailable; expected fallback. Check Chrome/Edge GPU settings or try another browser. |
| 2D fallback is slow at large desktop sizes | Known Phase 0 limitation in software-rendered/headless environments; fallback is a compatibility preview, not gameplay. |
| Pages shows stale content | Wait for the Pages build for the latest commit, then hard-refresh. Confirm the deployed commit SHA via Pages API. |
| Validation workflow fails only on CI | Reproduce with `npm ci` + `npm run check` + `npm run build`; check case-sensitive file paths (Windows is case-insensitive, Linux CI is not). |

## 8. Competition release (not performed)

GitHub Pages deployment is **not** competition submission. Phase 5 release steps — confirming current Astra 6.3 Game Builders Challenge rules, packaging, tagging, required forms/video and submitting as the creator — are in `ROADMAP.md`. No submission has been made.
