# Development

## 1. Prerequisites

- **Node.js `>=22.12.0`** (baseline: `24.18.0`; CI: Node 24). Required by Vite 8.4.6.
- **npm** (baseline `11.17.0`) with the committed `package-lock.json`.
- A modern browser with WebGL2 for the main preview (baseline: Chrome and Edge installed).
- Git. GitHub CLI is **not** installed on the baseline machine and is not required.

No global npm packages, Python environment, database, Docker or background service is needed.

## 2. First-time setup

```bash
git clone https://github.com/arnav27-22/incursion-2227.git
cd incursion-2227
npm ci
npm run dev
```

Open <http://127.0.0.1:5173/>. The dev port is strict (`strictPort: true`); stop any process already using 5173 before starting.

## 3. Scripts

| Script | Command | What it does |
| --- | --- | --- |
| `npm run dev` | `vite` | Serves `docs/` at `http://127.0.0.1:5173/` with native ES modules and on-demand transforms. |
| `npm run build` | `vite build` | Sanity-bundles `docs/` into `dist/` (ignored, not deployed). |
| `npm run preview` | `vite preview` | Serves the `dist/` build at `http://127.0.0.1:4173/` after a build. |
| `npm run validate` | `node tools/validate.mjs` | Structure, pins, syntax, local references, Pages readiness and secret-pattern checks. |
| `npm test` | `node --test tests/quality.test.mjs tests/noise.test.mjs` | 13 unit tests with Node's built-in runner. |
| `npm run check` | `npm run validate && npm test` | Required pre-commit gate. |

`npm run build` warning: Rolldown/Vite may warn that the main JS chunk exceeds 500 kB because the Three.js runtime is bundled into it. That is expected for a single-chunk sanity build; the deployed `docs/` site uses the vendored ES module directly. Do not treat the warning as a deployment failure, and do not add code-splitting just to silence it without a real loading benefit.

## 4. Preview diagnostics

Append query parameters to the dev URL (they also work on the Pages URL):

| URL | Effect |
| --- | --- |
| `/?quality=low` | Force Low tier: 30 fps target, 540 px internal height cap, no MSAA, smaller geometry/textures. |
| `/?quality=medium` | Force Medium tier: 45 fps target, 720 px cap. |
| `/?quality=high` | Force High tier: 60 fps target, 1080 px cap, MSAA. |
| `/?renderer=2d` | Force the Canvas 2D compatibility preview and hide the WebGL canvas. |
| `/?adaptive=0` | Disable adaptive render-scale changes; works best with a forced quality tier. |
| `/?quality=low&adaptive=0&renderer=2d` | Combine options freely. |

Telemetry in the bottom-left dock shows the active renderer, quality tier/target, internal frame size and measured frame rate. It reflects real state, not decorative values.

## 5. Everyday workflow

1. Read `AGENTS.md`, `STATUS.md` and the owning document for the area.
2. Create a short-lived branch from `main` (for example `phase-1/player-controller`) when work is non-trivial.
3. Make focused changes. Keep `docs/` self-contained and relative-path safe.
4. Run `npm run check` and `npm run build`.
5. If you changed the preview UI/renderer, run browser checks (see below) and record actual observations in `TESTING.md` / `STATUS.md`.
6. Update `CHANGELOG.md` under `[Unreleased]` or the current version, and any affected docs or diagrams.
7. Commit with a concise imperative summary, push the branch, and open a pull request or fast-forward `main` when the creator approves.

## 6. Code guidelines

### Modules and imports

- Native ES modules only in `docs/`; always use relative specifiers with `.js` extensions (`../core/QualityManager.js`).
- Never import `three` as a bare specifier in `docs/`; import from the vendored path (`../../vendor/three/three.module.min.js`).
- Avoid circular imports. See `ARCHITECTURE.md` for planned Phase 1 module boundaries.
- Keep pure logic (quality math, noise, future combat/save rules) free of DOM/Three.js so Node tests can import it.

### Rendering

- Reuse `GameLoop` for animation; expect `dt` already clamped to 0.1 s and clamp again inside systems that may be called from tests.
- Dispose every geometry, material, texture, render target and event listener you create; add it to the owning scene/manager's `dispose()`.
- Avoid per-frame object/vector creation in loops. Reuse scratch objects or update existing vectors.
- Three.js r188 colour rules: colour textures use `SRGBColorSpace`; non-colour data remains linear. The renderer uses `SRGBColorSpace` output and ACES tone mapping.
- Do not enable shadows, post-processing or WebGPU by default without a measured reason and a Low-tier path.
- Keep the Canvas 2D fallback dependency-free and honest; it is a compatibility preview, not a second game engine.

### UI and accessibility

- All UI copy lives in `docs/index.html` or `PreviewUI.js` / future `GameUI.js`; no untrusted HTML injection.
- Keep `[hidden]` semantics; use `hidden` rather than CSS-only hiding for panels toggled by the controller.
- Maintain keyboard focus visibility, error-panel focus on failure, semantic headings, `aria-live` status updates and sufficient contrast.
- Add motion behind `prefers-reduced-motion` checks. Avoid flashes above three per second.
- Never add a button, menu item or telemetry row that is not backed by real behaviour.

### CSS

- Four stylesheets have distinct ownership: tokens/reset/layers (`main.css`), masthead/hero/error (`menu.css`), loader/telemetry/toast/noscript (`hud.css`), breakpoints/reduced motion (`responsive.css`).
- Use existing custom properties from `:root`; do not scatter new hard-coded brand colours.
- Check 390×844 portrait, short landscape (e.g. 844×390 or 1366×650), 1440×900 and narrow 320–380 px widths for clipping/overflow.
- The preview is intentionally a fixed, non-scrolling full-viewport experience; keep content inside safe areas and avoid horizontal overflow.

## 7. Vendoring Three.js (only when upgrading the pin)

The deployable site must not depend on a CDN or import map. Three.js is installed as a dev/runtime dependency to obtain its source and bundled into a single minified ES module committed under `docs/vendor/three/`.

Current pin: `three@0.188.0` (r188).

From the repository root, after `npm ci`:

```bash
npx rolldown node_modules/three/build/three.module.js \
  --format esm --platform browser --minify \
  --banner "/*! three.js r188 | MIT License | Copyright 2010-2026 Three.js Authors | https://threejs.org */" \
  --file docs/vendor/three/three.module.min.js
```

Then copy `node_modules/three/LICENSE` to `docs/vendor/three/LICENSE.three.txt`.

Verified output for r188:

- Size: `758,415` bytes (~741 KiB; ~188 KB gzip)
- SHA-256: `d2c757ea8c97233b3d6cdc752223541e10058fc7e87cbc56e6449716fdeb6af1`
- Banner starts with `/*! three.js r188 | MIT License | ... */`
- Build tool used: Rolldown `1.6.0`, installed transitively by Vite. `npx rolldown` resolves the local binary; no global install is needed.

After regenerating:

1. Update the banner year/version text and this section with the new size/SHA-256.
2. Update `package.json`, `package-lock.json`, `DEPENDENCY_PLAN.md`, `THIRD_PARTY_LICENSES.md` and any changed API usage in `DevScene.js`, `PlanetTexture.js`, `Renderer.js`.
3. Run `npm run check`, `npm run build` and browser checks.

Do not hand-edit the vendor file. Never append app code to it.

## 8. Adding a dependency

1. Confirm it is necessary and cannot be reasonably implemented in project code.
2. Check licence (SPDX), maintenance activity, release version, install/unpacked size, browser bundle cost and low-end performance impact.
3. Prefer exact pins. Update `DEPENDENCY_PLAN.md`, `THIRD_PARTY_LICENSES.md` and `CREDITS.md`.
4. Runtime libraries in `docs/` must be vendored as relative ES modules with licence notice, or loaded as lazy original-format assets (for example GLB decoders) with an honest error path.
5. Run `npm run validate`; it fails if declared dependencies are not exact-pinned or lockfile versions drift.

## 9. Browser verification

Minimum manual smoke matrix after UI/renderer changes:

1. Start `npm run dev`; open `http://127.0.0.1:5173/` at desktop width in Chrome or Edge. Confirm loader disappears, telemetry shows **WebGL2 · Three.js**, planet scene animates, no console errors.
2. Open at mobile dimensions (e.g. 390×844, DPR 2, touch emulation). Confirm no horizontal overflow, no overlapping text and the planet is visible between hero and telemetry.
3. Open `/?renderer=2d`. Confirm Canvas 2D active, WebGL canvas hidden, eyebrow/note updated honestly, telemetry shows **Canvas 2D / Compatibility**.
4. Disable WebGL (browser flags or a browser without WebGL2) and reload normal URL. Confirm automatic Canvas 2D fallback and no error panel.
5. Resize window and toggle tab visibility. Confirm canvas sizing stays correct and animation resumes without a burst in internal time.
6. If supported by the browser, use a context-loss test path (for example DevTools `WEBGL_lose_context` extension) to confirm notice and restoration. This has not yet been automated; record results honestly when performed.

The Phase 0 automated Chromium probe is kept outside the repository (temporary developer tooling). Results are recorded in `TESTING.md`; screenshots are in `reports/phase-0/`.

## 10. Validator details (`tools/validate.mjs`)

`npm run validate` performs 100+ assertions and exits non-zero with a list of failures. It checks:

- all required docs, config, source, test and placeholder files;
- reserved `docs/assets/*` folders and `references/` / `reports/` placeholders;
- `package.json` / `package-lock.json` validity, exact pins, private flag, ESM type and Node engine containing `22.12`;
- `node --check` syntax for Vite config, `docs/js`, `docs/shaders`, `tools/` and `tests/` JS/MJS files;
- relative HTML `src`/`href` references exist and are not root-absolute; relative CSS `url()` references exist; JS module imports are relative and resolve to files;
- required `index.html` ids, module entry, viewport meta and stylesheet links;
- `.nojekyll`, absence of `localhost`/`127.0.0.1`/`0.0.0.0` in published docs, absence of `node_modules` references in published docs;
- vendored Three banner/licence presence; read-only CI workflow commands; Vite relative `base`;
- basic secret patterns (GitHub tokens, `github_pat_...`, AWS access key IDs, private-key headers) across project text files.

When adding required source files, add them to the validator's required list if they are part of the baseline contract. Keep the validator dependency-free.

## 11. Git, GitHub and credentials

- Repository-local author is already configured:

  ```text
  ARNAV PAGARE <238826954+arnav27-22@users.noreply.github.com>
  ```

- `core.autocrlf` is `false` in this repo; `.gitattributes` normalizes text to LF and marks binaries/vendor assets.
- Authenticated GitHub account for this workspace: `arnav27-22`. Git Credential Manager holds the credential; do not store tokens in files, remotes or scripts.
- In non-interactive shells set `GCM_INTERACTIVE=Never` for git/credential calls and never print credentials. Example safe push:

  ```powershell
  $env:GCM_INTERACTIVE = 'Never'
  git push -u origin main
  ```

- Do not commit `dist/`, `node_modules/`, screenshots outside `reports/`, `.env` files, `.npmrc`, tokens or private notes (`NOTES.local.md`, `PRIVATE/` are ignored).
- GitHub Actions workflow `.github/workflows/validation.yml` uses `contents: read`; keep permissions minimal.

## 12. Common issues

| Symptom | Likely cause / fix |
| --- | --- |
| `Port 5173 is already in use` | Another dev server is running; stop it or use the existing server. Vite strict port is intentional. |
| `Failed to resolve import ...three.module.min.js` | Wrong relative depth or missing vendor file; run `npm run validate` to see the broken reference. |
| Preview shows Canvas 2D unexpectedly | WebGL2 disabled/unavailable or renderer startup failed; check browser hardware acceleration and console warning. Use `?quality=low` to reduce load. |
| `npm run build` warns about chunk size | Expected single-chunk bundle includes Three.js (~579 kB / ~146 kB gzip); not a failure. |
| PowerShell treats native stderr as an error | Set `$ErrorActionPreference = 'Continue'` around native commands or inspect `$LASTEXITCODE`. |
| Validator fails on docs | Ensure local links in HTML/CSS/JS are relative and every imported file exists; test fixtures must also pass syntax checks. |
