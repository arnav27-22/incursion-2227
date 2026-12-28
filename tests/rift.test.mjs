import { test } from 'node:test';
import assert from 'node:assert/strict';
import { approachCore, coreEncounter, createStabiliseRun, stepStabilise } from '../docs/js/game/StabiliseRules.js';

test('core requires hits, guided collection and approach before a pulse', () => {
  const core = coreEncounter();
  approachCore(core, 0.1, false, 250, true);
  assert.equal(core.hits, 8);
  for (let i = 0; i < 7; i++) approachCore(core, 0.1, true, 250, true);
  assert.equal(approachCore(core, 0.1, true, 250, true), 'destroyed');
  assert.equal(core.captured, false);
  for (let i = 0; i < 32; i++) approachCore(core, 0.1, true, 250, false);
  assert.equal(core.captured, true);
  assert.equal(core.range, 160);
  for (let i = 0; i < 20; i++) approachCore(core, 0.1, true, 250, false);
  assert.equal(core.range, 90);
});

test('standard three-core run can finish under the clock, Cadet grants extra time', () => {
  assert.equal(createStabiliseRun(0, { difficulty: 'cadet' }).timeLeft, 100);
  const run = createStabiliseRun();
  let core = coreEncounter();
  for (let i = 0; i < 4500 && !run.outcome; i++) {
    const aligned = i % 180 > 40;
    approachCore(core, 1 / 60, aligned, 220, i % 8 === 0);
    if (stepStabilise(run, 1 / 60, { aligned: aligned && core.range <= 90, firing: true }) === 'anchor') {
      core = coreEncounter();
    }
  }
  assert.equal(run.outcome, 'stabilised');
});

test('absorbed surge accelerates only the last beam, never the simulation clock', () => {
  const a = createStabiliseRun(0), b = createStabiliseRun(2);
  for (const run of [a, b]) stepStabilise(run, 0.1, { aligned: true, firing: true, overdrive: true });
  assert.equal(a.timeLeft, b.timeLeft);
  assert.ok(b.progress > a.progress);
});
