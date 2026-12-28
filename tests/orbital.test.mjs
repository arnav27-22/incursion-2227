import test from 'node:test';
import assert from 'node:assert/strict';
import {
  ORBIT_ALTITUDE, ORBIT_TOTAL, ORBIT_STAGE_COUNT, ORBIT_KILL_GOALS, ORBIT_CORE_GOALS,
  orbitalState, orbitalStageComplete, orbitalRemaining, orbitalScore,
} from '../docs/js/game/OrbitalRules.js';
import { CHAPTERS, LIMITS, startPoint, progress, recordVictory } from '../docs/js/game/Campaign.js';
import { sanitizeSave, createEmptySave } from '../docs/js/game/Settings.js';

test('orbital chapter is the fourth-stage orbital mission of the 13-chapter campaign', () => {
  assert.equal(CHAPTERS.length, 13);
  assert.equal(CHAPTERS[5], 'ORBITAL INTERCEPT');
  assert.equal(LIMITS[5], ORBIT_STAGE_COUNT);
  assert.equal(ORBIT_TOTAL, 8);
  assert.equal(ORBIT_KILL_GOALS.length, 4);
  assert.equal(ORBIT_CORE_GOALS.length, 4);
});

test('orbital state starts powered in low orbit and restores stage progress', () => {
  const first = orbitalState(0);
  assert.equal(first.altitude, ORBIT_ALTITUDE);
  assert.ok(first.powered && first.airborne && first.ignition === 3 && first.gear === 0);
  assert.equal(first.kills, 0);
  assert.equal(first.cores, 0);
  const picket = orbitalState(1, { savedKills: 2 });
  assert.equal(picket.stage, 1);
  assert.equal(picket.kills, 2);
  assert.equal(picket.cores, 0);
  const nodes = orbitalState(2, { savedKills: 7 });
  assert.equal(nodes.stage, 2);
  assert.equal(nodes.kills, 5);
  assert.equal(nodes.cores, 0);
  const core = orbitalState(3, { savedKills: 7, health: 72 });
  assert.equal(core.stage, 3);
  assert.equal(core.kills, 5);
  assert.equal(core.cores, 2);
  assert.equal(core.hull, 72);
});

test('orbital stages gate on fighters, shield nodes and the core', () => {
  assert.ok(!orbitalStageComplete(0, 1, 0));
  assert.ok(orbitalStageComplete(0, 2, 0));
  assert.ok(!orbitalStageComplete(1, 4, 0));
  assert.ok(orbitalStageComplete(1, 5, 0));
  assert.ok(!orbitalStageComplete(2, 5, 1));
  assert.ok(orbitalStageComplete(2, 5, 2));
  assert.ok(!orbitalStageComplete(3, 5, 2));
  assert.ok(orbitalStageComplete(3, 5, 3));
});

test('orbital remaining count and score arithmetic', () => {
  assert.equal(orbitalRemaining(0, 0), 8);
  assert.equal(orbitalRemaining(2, 0), 6);
  assert.equal(orbitalRemaining(5, 2), 1);
  assert.equal(orbitalRemaining(5, 3), 0);
  assert.equal(orbitalRemaining(9, 9), 0);
  assert.equal(orbitalScore(5, 3, 100), 5 * 240 + 3 * 500 + 500);
  assert.equal(orbitalScore(0, 0, 0), 0);
});

test('chapter 5 checkpoints sanitise, unlock after chapter 4 and hand off to chapter 6', () => {
  let save = createEmptySave();
  for (let c = 0; c < 4; c++) save = recordVictory(save, c, 600);
  assert.equal(progress(save).unlocked, 4);
  assert.equal(sanitizeSave({ ...save, checkpoint: startPoint(5, 0) }), null, 'chapter 5 is locked before chapter 4 is won');

  save = recordVictory(save, 4, 900);
  assert.equal(progress(save).unlocked, 5);
  assert.equal(save.checkpoint.chapter, 5);
  const persisted = sanitizeSave(save);
  assert.ok(persisted);
  assert.equal(persisted.checkpoint.altitude, ORBIT_ALTITUDE);
  save = persisted;

  for (let stage = 0; stage < LIMITS[5]; stage++) {
    const cp = { ...startPoint(5, stage), altitude: ORBIT_ALTITUDE, health: 80, enemiesDefeated: stage };
    const loaded = sanitizeSave({ ...save, checkpoint: cp });
    assert.ok(loaded, `stage ${stage} checkpoint loads`);
    assert.equal(loaded.checkpoint.chapter, 5);
    assert.equal(loaded.checkpoint.waveIndex, stage);
    assert.equal(loaded.checkpoint.altitude, ORBIT_ALTITUDE);
  }
  assert.equal(sanitizeSave({ ...save, checkpoint: startPoint(5, LIMITS[5]) }), null, 'stage past the orbital mission is rejected');
  assert.equal(sanitizeSave({ ...save, checkpoint: startPoint(6, 0) }), null, 'chapter 6 stays locked before chapter 5 is won');

  const won = recordVictory(save, 5, 3600);
  assert.equal(won.completed, false);
  assert.equal(won.checkpoint.chapter, 6);
  assert.equal(sanitizeSave(won).checkpoint.chapter, 6);
  assert.equal(sanitizeSave(won).checkpoint.altitude, 460000);
  assert.equal(won.scores[5], 3600);
  assert.equal(won.bestScore, 3600);
  assert.equal(progress(won).unlocked, 6);
});
