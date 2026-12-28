#!/usr/bin/env node
/**
 * INCURSION 2227 — zero-dependency project validator.
 * Checks required files, syntax, JSON, local references and Pages readiness.
 * Run with: npm run validate
 */
import { existsSync, readFileSync, readdirSync, statSync } from 'node:fs';
import { spawnSync } from 'node:child_process';
import { dirname, extname, join, relative, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const docsDir = join(root, 'docs');
const failures = [];
let passed = 0;

function check(name, condition, detail = '') {
  if (condition) {
    passed += 1;
    return true;
  }
  failures.push(detail ? `${name}: ${detail}` : name);
  return false;
}

function exists(path) {
  return existsSync(path);
}

function isFile(path) {
  return exists(path) && statSync(path).isFile();
}

function read(path) {
  return readFileSync(path, 'utf8');
}

function walk(dir, { skipDirs = new Set() } = {}) {
  const results = [];
  if (!exists(dir)) return results;
  for (const entry of readdirSync(dir, { withFileTypes: true })) {
    if (entry.isDirectory()) {
      if (skipDirs.has(entry.name)) continue;
      results.push(...walk(join(dir, entry.name), { skipDirs }));
    } else if (entry.isFile()) {
      results.push(join(dir, entry.name));
    }
  }
  return results;
}

function toPosix(path) {
  return path.split('\\').join('/');
}

function isExternalReference(reference) {
  return /^(?:[a-z][a-z0-9+.-]*:|\/\/|#)/i.test(reference);
}

// ---------------------------------------------------------------------------
// 1. Required documentation, configuration and source files
// ---------------------------------------------------------------------------
const requiredFiles = [
  'AGENTS.md',
  'STATUS.md',
  'CREDITS.md',
  'README.md',
  'ROADMAP.md',
  'CHANGELOG.md',
  'GAME_DESIGN.md',
  'STORY.md',
  'ARCHITECTURE.md',
  'DEVELOPMENT.md',
  'PERFORMANCE_BUDGET.md',
  'DEPENDENCY_PLAN.md',
  'ASSET_PIPELINE.md',
  'GRAPHICS_PIPELINE.md',
  'CHARACTER_DESIGN.md',
  'TESTING.md',
  'DEPLOYMENT.md',
  'KNOWN_ISSUES.md',
  'THIRD_PARTY_LICENSES.md',
  'CONTRIBUTING.md',
  '.gitignore',
  '.editorconfig',
  '.gitattributes',
  '.github/workflows/validation.yml',
  'package.json',
  'package-lock.json',
  'vite.config.js',
  'tools/validate.mjs',
  'tests/quality.test.mjs',
  'tests/noise.test.mjs',
  'tests/gameplay.test.mjs',
  'docs/index.html',
  'docs/.nojekyll',
  'docs/favicon.svg',
  'docs/css/main.css',
  'docs/css/menu.css',
  'docs/css/hud.css',
  'docs/css/responsive.css',
  'docs/js/main.js',
  'docs/js/core/App.js',
  'docs/js/core/Capabilities.js',
  'docs/js/core/GameLoop.js',
  'docs/js/core/QualityManager.js',
  'docs/js/rendering/Renderer.js',
  'docs/js/rendering/DevScene.js',
  'docs/js/rendering/PlanetTexture.js',
  'docs/js/fallback/CanvasFallback.js',
  'docs/js/ui/PreviewUI.js',
  'docs/js/utilities/noise.js',
  'docs/js/game/AegisAnimator.js',
  'docs/js/game/AegisModel.js',
  'docs/js/game/AudioEngine.js',
  'docs/js/game/CharacterViewer.js',
  'docs/js/game/City.js',
  'docs/js/game/CityExpansion.js',
  'docs/js/game/Collision.js',
  'docs/js/game/DroneBrain.js',
  'docs/js/game/DroneModel.js',
  'docs/js/game/DroneSystem.js',
  'docs/js/game/Effects.js',
  'docs/js/game/CyborgModel.js',
  'docs/js/game/OrbitalRules.js',
  'docs/js/game/OrbitalSession.js',
  'docs/assets/avatars/cyborg/cyborg.gltf',
  'docs/assets/avatars/cyborg/cyborg.bin',
  'docs/vendor/three/addons/loaders/GLTFLoader.js',
  'docs/vendor/three/addons/utils/BufferGeometryUtils.js',
  'docs/vendor/three/addons/utils/SkeletonUtils.js',
  'tests/orbital.test.mjs',
  'docs/js/game/GameSession.js',
  'docs/js/game/Input.js',
  'docs/js/game/Mission.js',
  'docs/js/game/PlayerPhysics.js',
  'docs/js/game/PlayerState.js',
  'docs/js/game/Settings.js',
  // Phase 3-6 expansion modules.
  'docs/js/game/Campaign.js',
  'docs/js/game/Difficulty.js',
  'docs/js/game/Radio.js',
  'docs/js/game/FlightPhysics.js',
  'docs/js/game/FlightSession.js',
  'docs/js/game/FlightWorld.js',
  'docs/js/game/SpaceRules.js',
  'docs/js/game/SpaceSession.js',
  'docs/js/game/StabiliseRules.js',
  'docs/js/game/StabiliseSession.js',
  'docs/js/game/Operations.js',
  'docs/js/game/Sectors.js',
  'docs/js/game/Guardian.js',
  'docs/js/game/Walker.js',
  'docs/js/game/Arsenal.js',
  'docs/js/game/AegisAnimator.js',
  'docs/js/game/Stratos.js',
  'docs/js/ui/CampaignUI.js',
  'tests/expansion.test.mjs',
  'tests/campaign.test.mjs',
  'tests/flight.test.mjs',
  'tests/phase2a.test.mjs',
  'tests/combat-art.test.mjs',
  'tests/quality.test.mjs',
  'tests/noise.test.mjs',
  'tests/gameplay.test.mjs',
  'docs/shaders/atmosphere.glsl.js',
  'docs/shaders/backdrop.glsl.js',
  'docs/vendor/three/three.module.min.js',
  'docs/vendor/three/LICENSE.three.txt',
  'references/.gitkeep',
  'reports/.gitkeep',
];

for (const file of requiredFiles) {
  check(`Required file ${file}`, isFile(join(root, file)));
}

const reservedAssetFolders = [
  'models',
  'characters',
  'robots',
  'buildings',
  'vehicles',
  'planets',
  'textures',
  'materials',
  'sounds',
  'fonts',
  'icons',
  'particles',
];
for (const folder of reservedAssetFolders) {
  check(`Reserved asset directory docs/assets/${folder}`, isFile(join(docsDir, 'assets', folder, '.gitkeep')));
}

// ---------------------------------------------------------------------------
// 2. package.json / package-lock.json consistency and exact pins
// ---------------------------------------------------------------------------
let packageJson = null;
try {
  packageJson = JSON.parse(read(join(root, 'package.json')));
  check('package.json parses', true);
} catch (error) {
  check('package.json parses', false, error.message);
}

let lockJson = null;
try {
  lockJson = JSON.parse(read(join(root, 'package-lock.json')));
  check('package-lock.json parses', true);
} catch (error) {
  check('package-lock.json parses', false, error.message);
}

if (packageJson) {
  const allDeps = { ...(packageJson.dependencies || {}), ...(packageJson.devDependencies || {}) };
  for (const [name, version] of Object.entries(allDeps)) {
    check(`Exact dependency pin ${name}`, /^\d+\.\d+\.\d+$/.test(version), `expected exact version, found "${version}"`);
    if (lockJson?.packages?.[`node_modules/${name}`]) {
      check(
        `Lockfile matches ${name}`,
        lockJson.packages[`node_modules/${name}`].version === version,
        `lock=${lockJson.packages[`node_modules/${name}`].version} manifest=${version}`,
      );
    }
  }
  check('package.json is private', packageJson.private === true);
  check('package.json uses ES modules', packageJson.type === 'module');
  check(
    'Node engine satisfies Vite requirement',
    typeof packageJson.engines?.node === 'string' && packageJson.engines.node.includes('22.12'),
  );
}

// ---------------------------------------------------------------------------
// 3. JavaScript syntax checks
// ---------------------------------------------------------------------------
const jsFiles = [
  join(root, 'vite.config.js'),
  ...walk(join(docsDir, 'js')),
  ...walk(join(docsDir, 'shaders')),
  ...walk(join(root, 'tools')),
  ...walk(join(root, 'tests')),
].filter((file) => ['.js', '.mjs'].includes(extname(file)));

for (const file of jsFiles) {
  const result = spawnSync(process.execPath, ['--check', file], { encoding: 'utf8' });
  check(`JS syntax ${toPosix(relative(root, file))}`, result.status === 0, (result.stderr || '').trim().split('\n')[0]);
}

// ---------------------------------------------------------------------------
// 4. Local references in HTML, CSS and JavaScript
// ---------------------------------------------------------------------------
function resolveLocal(baseDir, reference) {
  const clean = reference.split('#')[0].split('?')[0];
  if (!clean) return null;
  const target = clean.startsWith('/') ? resolve(docsDir, `.${clean}`) : resolve(baseDir, clean);
  return target;
}

const htmlFiles = walk(docsDir).filter((file) => extname(file) === '.html');
for (const file of htmlFiles) {
  const html = read(file);
  const dir = dirname(file);
  const refs = [...html.matchAll(/\b(?:src|href)\s*=\s*["']([^"']+)["']/gi)].map((match) => match[1]);
  for (const ref of refs) {
    if (isExternalReference(ref)) continue;
    check(
      `Relative HTML reference ${toPosix(relative(root, file))} → ${ref}`,
      !ref.startsWith('/'),
      'root-relative paths break GitHub Pages project sites',
    );
    const target = resolveLocal(dir, ref);
    if (!target) continue;
    const resolved = exists(target) && statSync(target).isDirectory() ? join(target, 'index.html') : target;
    check(`HTML reference exists ${toPosix(relative(root, file))} → ${ref}`, isFile(resolved));
  }
}

const cssFiles = walk(join(docsDir, 'css')).filter((file) => extname(file) === '.css');
for (const file of cssFiles) {
  const css = read(file);
  const refs = [...css.matchAll(/url\(\s*["']?([^"')]+)["']?\s*\)/gi)].map((match) => match[1].trim());
  for (const ref of refs) {
    if (isExternalReference(ref) || ref.startsWith('data:')) continue;
    check(`Relative CSS reference ${toPosix(relative(root, file))} → ${ref}`, !ref.startsWith('/'));
    check(`CSS reference exists ${ref}`, isFile(resolveLocal(dirname(file), ref)) || false);
  }
}

const moduleFiles = [...walk(join(docsDir, 'js')), ...walk(join(docsDir, 'shaders'))].filter((file) =>
  ['.js', '.mjs'].includes(extname(file)),
);
for (const file of moduleFiles) {
  const source = read(file);
  const specifiers = [
    ...source.matchAll(/\b(?:import|export)\s+(?:[^'"]*?\s+from\s+)?["']([^"']+)["']/g),
  ].map((match) => match[1]);
  for (const specifier of specifiers) {
    if (isExternalReference(specifier)) continue;
    const isRelative = specifier.startsWith('./') || specifier.startsWith('../');
    check(
      `Relative module import ${toPosix(relative(root, file))} → ${specifier}`,
      isRelative,
      'bare or root-relative imports are not allowed in the static docs build',
    );
    if (!isRelative) continue;
    check(`Module import exists ${specifier}`, isFile(resolve(dirname(file), specifier)), `from ${toPosix(relative(root, file))}`);
  }
}

// ---------------------------------------------------------------------------
// 5. Markup hooks required by the app and UI controller
// ---------------------------------------------------------------------------
const indexHtml = read(join(docsDir, 'index.html'));
const requiredIds = [
  'app',
  'viewport',
  'fallback-canvas',
  'loader',
  'loader-status',
  'error-panel',
  'error-message',
  'retry-button',
  'toast',
  'hero-eyebrow',
  'preview-note',
  'telemetry-mode',
  'telemetry-quality',
  'telemetry-resolution',
  'telemetry-fps',
  // Phase 1: main menu, panels, HUD, overlays, touch controls and debug hooks.
  'menu',
  'btn-missions','btn-aircraft','weapon-wheel','flight-strip','boss-status','command-pad',
  'btn-play',
  'btn-continue',
  'btn-settings',
  'btn-controls',
  'btn-intel',
  'btn-credits',
  'modal',
  'panel-settings',
  'panel-controls',
  'panel-intel',
  'panel-credits',
  'setting-quality',
  'setting-master',
  'setting-sfx',
  'setting-sensitivity',
  'setting-shake',
  'setting-reduced-motion',
  'setting-aim-assist',
  'setting-suit',
  'setting-difficulty',
  'setting-captions',
  'setting-hudScale',
  'btn-fullscreen',
  'btn-story',
  'panel-story',
  'story-list',
  'radio-captions',
  'radio-captions-who',
  'radio-captions-text',
  'hud-hostiles-label',
  'vital-health-label',
  'result-health-label',
  'hud',
  'hud-objective',
  'hud-wave',
  'hud-enemies',
  'hud-time',
  'btn-pause',
  'hud-health-value',
  'hud-health-fill',
  'hud-shield-value',
  'hud-shield-fill',
  'hud-energy-value',
  'hud-energy-fill',
  'hud-ability-cd',
  'hud-ability-fill',
  'crosshair',
  'hit-marker',
  'damage-indicators',
  'wave-banner',
  'pause-menu',
  'btn-resume',
  'btn-pause-settings',
  'btn-pause-restart',
  'btn-pause-menu',
  'results',
  'result-title',
  'result-time',
  'result-enemies',
  'result-health',
  'result-score',
  'btn-replay',
  'btn-retry',
  'btn-result-menu',
  'touch-controls',
  'joystick-zone',
  'joystick-knob',
  'look-zone',
  'btn-fire',
  'btn-jump',
  'btn-shield',
  'btn-shockwave',
  'character-panel',
  'btn-character-exit',
  'debug-readout',
];
for (const id of requiredIds) {
  check(`index.html contains #${id}`, new RegExp(`id=["']${id}["']`).test(indexHtml));
}
check('index.html loads the ES module entry', /<script\s+type="module"\s+src="\.\/js\/main\.js">/.test(indexHtml));
check('index.html includes viewport meta', /name="viewport"/.test(indexHtml));
check('index.html links all four stylesheets', ['main.css', 'menu.css', 'hud.css', 'responsive.css'].every((name) => indexHtml.includes(`./css/${name}`)));
check('index.html has no inline event handlers', !/\son[a-z]+\s*=\s*["']/i.test(indexHtml));
check('index.html states the fictional HQ non-affiliation notice', indexHtml.includes('not affiliated with, endorsed by or connected to') && indexHtml.includes('OpenAI'));
check('index.html leaves gamepad support honestly marked unsupported', indexHtml.includes('Gamepads are not supported'));
check('HUD is hidden by default and telemetry is debug-only', /id="hud"[^>]*\bhidden\b/.test(indexHtml) && /id="telemetry"[^>]*\bhidden\b/.test(indexHtml));
check('AEGIS-7 viewer is hidden by default', /id="character-panel"[^>]*\bhidden\b/.test(indexHtml));

// ---------------------------------------------------------------------------
// 6. Deployment readiness for GitHub Pages under a repository subpath
// ---------------------------------------------------------------------------
check('docs/.nojekyll present', exists(join(docsDir, '.nojekyll')));
check('docs/index.html present', isFile(join(docsDir, 'index.html')));
check('Docs contain no hardcoded local dev server URLs', !moduleFiles.concat(htmlFiles, cssFiles).some((file) => /localhost|127\.0\.0\.1|0\.0\.0\.0/.test(read(file))));
check('Docs do not reference node_modules', !moduleFiles.concat(htmlFiles, cssFiles).some((file) => read(file).includes('node_modules')));
check('Three.js vendor bundle present', isFile(join(docsDir, 'vendor', 'three', 'three.module.min.js')));
const vendorSource = read(join(docsDir, 'vendor', 'three', 'three.module.min.js'));
check('Vendored Three.js retains licence banner', vendorSource.includes('three.js r188') && vendorSource.includes('MIT License'));
check('Vendored Three.js licence text present', read(join(docsDir, 'vendor', 'three', 'LICENSE.three.txt')).includes('The MIT License'));

const workflow = read(join(root, '.github/workflows/validation.yml'));
check('Workflow uses minimal read-only permissions', workflow.includes('permissions:') && workflow.includes('contents: read'));
check('Workflow runs validator and unit tests', workflow.includes('npm run validate') && workflow.includes('npm test'));
check('Workflow builds with Vite', workflow.includes('npm run build'));
check('Vite config uses relative base', /base:\s*['"]\.\/['"]/.test(read(join(root, 'vite.config.js'))));

// ---------------------------------------------------------------------------
// 7. Secret-pattern sanity scan (no credentials belong in the repository)
// ---------------------------------------------------------------------------
const secretPatterns = [
  new RegExp('gh' + 'p_[A-Za-z0-9]{20,}'),
  new RegExp('github' + '_pat_[A-Za-z0-9_]{20,}'),
  new RegExp('AK' + 'IA[0-9A-Z]{16}'),
  new RegExp('-----BEGIN ' + '(?:RSA |EC |OPENSSH )?PRIVATE KEY-----'),
];
const scanFiles = walk(root, { skipDirs: new Set(['.git', 'node_modules', 'dist', 'vendor', 'coverage']) }).filter(
  (file) => ['.js', '.mjs', '.json', '.md', '.yml', '.yaml', '.html', '.css', '.svg', '.txt'].includes(extname(file)) && !file.endsWith('package-lock.json'),
);
const secretHits = [];
for (const file of scanFiles) {
  const content = read(file);
  for (const pattern of secretPatterns) {
    if (pattern.test(content)) secretHits.push(toPosix(relative(root, file)));
  }
}
check('No obvious credential patterns in project files', secretHits.length === 0, secretHits.join(', '));

// ---------------------------------------------------------------------------
// Summary
// ---------------------------------------------------------------------------
if (failures.length > 0) {
  console.error(`Validation FAILED (${failures.length} issue${failures.length === 1 ? '' : 's'}):`);
  for (const failure of failures) console.error(`  - ${failure}`);
  process.exit(1);
}

console.log(`Validation passed: ${passed} checks across structure, pins, syntax, references and Pages readiness.`);
