import test from 'node:test';
import assert from 'node:assert/strict';
import {
  QUALITY_PROFILES,
  QUALITY_TIERS,
  QualityManager,
  computeEffectivePixelRatio,
  computeInternalResolution,
  resolveQualityTier,
} from '../docs/js/core/QualityManager.js';

test('quality tiers expose the documented frame-rate targets and internal height caps', () => {
  assert.deepEqual(QUALITY_TIERS, ['low', 'medium', 'high']);
  assert.equal(QUALITY_PROFILES.low.targetFps, 30);
  assert.equal(QUALITY_PROFILES.medium.targetFps, 45);
  assert.equal(QUALITY_PROFILES.high.targetFps, 60);
  assert.equal(QUALITY_PROFILES.low.maxInternalHeight, 540);
  assert.equal(QUALITY_PROFILES.medium.maxInternalHeight, 720);
  assert.equal(QUALITY_PROFILES.high.maxInternalHeight, 1080);
  assert.equal(QUALITY_PROFILES.low.antialias, false);
  assert.equal(QUALITY_PROFILES.high.antialias, true);
});

test('tier detection is conservative for constrained hardware', () => {
  assert.equal(
    resolveQualityTier({ deviceMemory: 4, hardwareConcurrency: 2, maxTextureSize: 8192 }).tier,
    'low',
  );
  assert.equal(
    resolveQualityTier({ deviceMemory: 4, hardwareConcurrency: 8, maxTextureSize: 8192 }).tier,
    'low',
  );
  assert.equal(
    resolveQualityTier({ deviceMemory: 8, hardwareConcurrency: 2, maxTextureSize: 8192 }).tier,
    'low',
  );
  assert.equal(
    resolveQualityTier({ deviceMemory: 8, hardwareConcurrency: 8, maxTextureSize: 2048 }).tier,
    'low',
  );
});

test('tier detection selects balanced or high tiers from available hints', () => {
  assert.equal(
    resolveQualityTier({ deviceMemory: 8, hardwareConcurrency: 8, maxTextureSize: 16384 }).tier,
    'high',
  );
  assert.equal(
    resolveQualityTier({
      deviceMemory: 8,
      hardwareConcurrency: 8,
      maxTextureSize: 16384,
      coarsePointer: true,
    }).tier,
    'medium',
  );
  assert.equal(
    resolveQualityTier({ deviceMemory: 8, hardwareConcurrency: 4, maxTextureSize: 8192 }).tier,
    'medium',
  );
  assert.equal(
    resolveQualityTier({ deviceMemory: null, hardwareConcurrency: 8, maxTextureSize: 16384 }).tier,
    'medium',
  );
});

test('URL override and Save-Data preference take precedence', () => {
  assert.deepEqual(
    resolveQualityTier({
      override: 'high',
      deviceMemory: 2,
      hardwareConcurrency: 2,
      maxTextureSize: 2048,
    }),
    { tier: 'high', reason: 'URL override' },
  );
  assert.equal(resolveQualityTier({ override: 'ultra', deviceMemory: 8, hardwareConcurrency: 8 }).tier, 'medium');
  assert.equal(resolveQualityTier({ saveData: true, deviceMemory: 8, hardwareConcurrency: 8 }).tier, 'low');
});

test('pixel ratio caps internal height to the tier target', () => {
  const lowAt1080 = computeEffectivePixelRatio(1920, 1080, 1, QUALITY_PROFILES.low, 1);
  assert.ok(Math.abs(lowAt1080 - 0.5) < 1e-9);
  assert.deepEqual(computeInternalResolution(1920, 1080, lowAt1080), { width: 960, height: 540 });

  const lowAt768 = computeEffectivePixelRatio(1366, 768, 1, QUALITY_PROFILES.low, 1);
  assert.deepEqual(computeInternalResolution(1366, 768, lowAt768), { width: 960, height: 540 });

  const mediumAt1080 = computeEffectivePixelRatio(1920, 1080, 1, QUALITY_PROFILES.medium, 1);
  assert.deepEqual(computeInternalResolution(1920, 1080, mediumAt1080), { width: 1280, height: 720 });

  const highAt4k = computeEffectivePixelRatio(3840, 2160, 2, QUALITY_PROFILES.high, 1);
  assert.deepEqual(computeInternalResolution(3840, 2160, highAt4k), { width: 1920, height: 1080 });

  const highAt1080 = computeEffectivePixelRatio(1920, 1080, 2, QUALITY_PROFILES.high, 1);
  assert.ok(Math.abs(highAt1080 - 1) < 1e-9);
});

test('adaptive render scale is clamped and never exceeds 1', () => {
  const low = QUALITY_PROFILES.low;
  assert.equal(computeEffectivePixelRatio(1920, 1080, 1, low, 0.01), 0.35);
  assert.equal(computeEffectivePixelRatio(800, 600, 1, low, 4), 0.9);
});

function feedWindow(manager, fps) {
  let changed = false;
  const frames = Math.round(fps) + 1;
  for (let i = 0; i < frames; i += 1) {
    if (manager.recordFrame(1 / fps)) changed = true;
  }
  return changed;
}

test('QualityManager backs off when a low-tier device misses its target', () => {
  const manager = new QualityManager('low');
  assert.equal(manager.renderScale, 1);
  assert.equal(manager.fps, null);

  // Two warm-up windows are ignored so shader compilation does not trigger a drop.
  assert.equal(feedWindow(manager, 30), false);
  assert.equal(feedWindow(manager, 30), false);
  assert.equal(manager.renderScale, 1);

  assert.equal(feedWindow(manager, 20), true);
  assert.equal(manager.renderScale, 0.9);
  assert.equal(feedWindow(manager, 20), true);
  assert.equal(manager.renderScale, 0.8);
  assert.equal(feedWindow(manager, 20), true);
  assert.equal(manager.renderScale, 0.7);
  assert.equal(feedWindow(manager, 20), true);
  assert.equal(manager.renderScale, 0.65);
  assert.equal(feedWindow(manager, 20), false);
  assert.equal(manager.renderScale, 0.65);
  assert.ok(Math.abs(manager.fps - 20) < 0.01);
});

test('QualityManager recovers only after four sustained healthy windows', () => {
  const manager = new QualityManager('low');
  manager.renderScale = 0.65;

  // Consume the two startup warm-up windows first.
  assert.equal(feedWindow(manager, 60), false);
  assert.equal(feedWindow(manager, 60), false);

  assert.equal(feedWindow(manager, 60), false);
  assert.equal(feedWindow(manager, 60), false);
  assert.equal(feedWindow(manager, 60), false);
  assert.equal(manager.renderScale, 0.65);
  assert.equal(feedWindow(manager, 60), true);
  assert.equal(manager.renderScale, 0.7);

  for (let i = 0; i < 3; i += 1) assert.equal(feedWindow(manager, 60), false);
  assert.equal(manager.renderScale, 0.7);
  assert.equal(feedWindow(manager, 60), true);
  assert.equal(manager.renderScale, 0.75);
});

test('QualityManager ignores stalls and respects disabled adaptivity', () => {
  const fixed = new QualityManager('low', { adaptive: false });
  for (let i = 0; i < 6; i += 1) feedWindow(fixed, 15);
  assert.equal(fixed.renderScale, 1);
  assert.equal(fixed.recordFrame(0.5), false);
  assert.equal(fixed.recordFrame(0), false);
  assert.equal(fixed.recordFrame(Number.NaN), false);

  assert.throws(() => new QualityManager('ultra'), /Unknown quality tier/);
});
