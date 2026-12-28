import test from 'node:test';
import assert from 'node:assert/strict';
import {
  CHAPTERS, LIMITS, MISSIONS, FINAL_CHAPTER, STABILISE_CHAPTER, FUTURE_CHAPTER,
  missionFor, isSpaceChapter, sectorId, startPoint, progress, recordVictory,
} from '../docs/js/game/Campaign.js';
import {
  DIFFICULTIES, DIFFICULTY_SPECS, difficultySpec, scaleIncoming, scaleEnemyHp,
} from '../docs/js/game/Difficulty.js';
import {
  RADIO_LINES, RADIO_SPEAKERS, radioLine, radioLines, formatRadioLine,
} from '../docs/js/game/Radio.js';
import {
  SPACE_CHAPTERS, SPACE_ENEMIES, SPACE_WEAPONS, SPACE_GUNS, SPACE_MISSIONS,
  spaceMission, spaceStageCount, spaceStageEnemies, spaceTotalTargets,
  spaceRemaining, spaceScore, spaceCheckpoint, spaceWeaponForSlot, spaceEnemyScore,
} from '../docs/js/game/SpaceRules.js';
import {
  STABILISE_ANCHORS, STABILISE_DURATION, STABILISE_HOLD, STABILISE_TITLES,
  createStabiliseRun, stepStabilise, stabiliseLost, stabiliseScore, stabiliseCheckpoint,
} from '../docs/js/game/StabiliseRules.js';
import { Guardian, NEXUS_HP, NEXUS_PHASE_NAMES, PHASE_NAMES } from '../docs/js/game/Guardian.js';
import { DRONE_SPECS, DroneBrain } from '../docs/js/game/DroneBrain.js';
import { DroneSystem } from '../docs/js/game/DroneSystem.js';
import { Walker } from '../docs/js/game/Walker.js';
import { operations } from '../docs/js/game/Operations.js';
import {
  DEFAULT_SETTINGS, SUIT_CHOICES, sanitizeSettings, parseSettings, createEmptySave, sanitizeSave,
} from '../docs/js/game/Settings.js';

test('campaign metadata covers 13 missions with the expected session kinds', () => {
  assert.equal(CHAPTERS.length, 13);
  assert.equal(LIMITS.length, 13);
  assert.equal(MISSIONS.length, 13);
  assert.equal(FINAL_CHAPTER, 12);
  assert.equal(STABILISE_CHAPTER, 8);
  assert.equal(FUTURE_CHAPTER, 9);
  const kinds = MISSIONS.map((m) => m.kind);
  assert.deepEqual(kinds, ['ground', 'ground', 'ground', 'ground', 'flight', 'orbital', 'space', 'space', 'stabilise', 'ground', 'ground', 'ground', 'ground']);
  MISSIONS.forEach((m, i) => {
    assert.equal(m.chapter, i);
    assert.equal(m.name, CHAPTERS[i]);
    assert.equal(isSpaceChapter(i), i === 6 || i === 7);
  });
  assert.equal(missionFor(9).sector, 'neo-meridian');
  assert.equal(missionFor(11).sector, 'neo-core');
  assert.equal(missionFor(12).sector, 'nexus');
  assert.equal(sectorId(0), 'campus');
  assert.deepEqual(SPACE_CHAPTERS, [6, 7]);
});

test('difficulty scales incoming damage and enemy hull only', () => {
  assert.deepEqual([...DIFFICULTIES], ['cadet', 'standard', 'veteran']);
  assert.equal(difficultySpec('cadet').damage, 0.7);
  assert.equal(difficultySpec('standard').enemyHp, 1);
  assert.equal(difficultySpec('veteran').damage, 1.35);
  assert.equal(difficultySpec('unknown'), DIFFICULTY_SPECS.standard);
  assert.equal(scaleIncoming(100, 'cadet'), 70);
  assert.equal(scaleIncoming(100, 'standard'), 100);
  assert.equal(scaleIncoming(100, 'veteran'), 135);
  assert.equal(scaleIncoming(-25, 'veteran'), 0);
  assert.equal(scaleEnemyHp(100, 'cadet'), 85);
  assert.equal(scaleEnemyHp(100, 'veteran'), 120);
  assert.equal(scaleEnemyHp(1, 'cadet'), 1);
  for (const spec of Object.values(DIFFICULTY_SPECS)) {
    assert.equal(typeof spec.label, 'string');
    assert.equal(spec.scoreMultiplier, undefined, 'scores are not modified by difficulty');
  }
});

test('settings sanitise the new Phase 6 fields and keep old v1 blobs valid', () => {
  assert.equal(DEFAULT_SETTINGS.difficulty, 'standard');
  assert.equal(DEFAULT_SETTINGS.suit, 'standard');
  assert.equal(DEFAULT_SETTINGS.hudScale, 1);
  assert.equal(DEFAULT_SETTINGS.captions, true);
  assert.deepEqual([...SUIT_CHOICES], ['standard', 'mk2']);
  const old = parseSettings(JSON.stringify({ version: 1, quality: 'low', avatar: 'cyborg', masterVolume: 0.5 }));
  assert.equal(old.quality, 'low');
  assert.equal(old.difficulty, 'standard');
  assert.equal(old.suit, 'standard');
  assert.equal(old.hudScale, 1);
  assert.equal(old.captions, true);
  const dirty = sanitizeSettings({ difficulty: 'nightmare', suit: 'gold', hudScale: 9, captions: 'yes' });
  assert.equal(dirty.difficulty, 'standard');
  assert.equal(dirty.suit, 'standard');
  assert.equal(dirty.hudScale, 1.25);
  assert.equal(dirty.captions, true);
  const custom = sanitizeSettings({ difficulty: 'veteran', suit: 'mk2', hudScale: 0.85, captions: false });
  assert.equal(custom.difficulty, 'veteran');
  assert.equal(custom.suit, 'mk2');
  assert.equal(custom.hudScale, 0.85);
  assert.equal(custom.captions, false);
});

test('every mission has original radio dialogue and captions format cleanly', () => {
  for (let chapter = 0; chapter < CHAPTERS.length; chapter++) {
    const lines = radioLines(chapter);
    assert.ok(lines.length >= 2, `chapter ${chapter} has radio lines`);
    for (const line of lines) {
      assert.ok(RADIO_SPEAKERS[line.who], `speaker ${line.who} is registered`);
      assert.ok(line.text.length > 10);
    }
    const first = radioLine(chapter, 0);
    assert.equal(first.who, RADIO_SPEAKERS[lines[0].who]);
    assert.ok(formatRadioLine(first).startsWith(first.who + ': '));
  }
  assert.deepEqual(radioLines(99), []);
  assert.equal(radioLine(6, 0).who, 'COMMAND');
  assert.equal(radioLine(12, 99).who, 'COMMAND');
  assert.equal(Object.keys(RADIO_LINES).length, 13);
});

test('space rules define two four-stage missions, five enemy classes and six systems', () => {
  assert.deepEqual([...SPACE_CHAPTERS], [6, 7]);
  assert.equal(Object.keys(SPACE_ENEMIES).length, 5);
  assert.deepEqual(Object.keys(SPACE_ENEMIES).sort(), ['BASTION', 'ECLIPSE', 'REAPER', 'VIPER', 'WRAITH']);
  assert.equal(SPACE_WEAPONS.length, 6);
  assert.equal(SPACE_GUNS.length, 3);
  assert.deepEqual(SPACE_GUNS.map((w) => w.id), ['pulse', 'rail', 'arc']);
  assert.equal(spaceWeaponForSlot(1).id, 'rail');
  assert.equal(spaceWeaponForSlot(9).id, 'arc');
  for (const chapter of SPACE_CHAPTERS) {
    assert.equal(spaceStageCount(chapter), 4);
    assert.equal(spaceMission(chapter).chapter, chapter);
    for (let stage = 0; stage < 4; stage++) {
      const list = spaceStageEnemies(chapter, stage);
      assert.ok(list.length > 0);
      for (const type of list) assert.ok(SPACE_ENEMIES[type], `${type} exists`);
    }
    const total = spaceTotalTargets(chapter);
    assert.ok(total > 0);
    assert.equal(spaceRemaining(chapter, 0, 0), total);
    assert.equal(spaceRemaining(chapter, 3, spaceStageEnemies(chapter, 3).length), 0);
  }
  assert.equal(spaceTotalTargets(6), 11);
  assert.equal(spaceTotalTargets(7), 10);
  assert.equal(SPACE_MISSIONS[7].name, 'ECLIPSE LINE');
  assert.equal(spaceEnemyScore('VIPER'), 180);
  assert.equal(spaceEnemyScore('ECLIPSE'), 1100);
  assert.equal(spaceScore(1000, 80), 1400);
  assert.equal(spaceScore(-10, -5), 0);
  const cp = spaceCheckpoint(6, 2, { health: 140, elapsed: 42 });
  assert.equal(cp.chapter, 6);
  assert.equal(cp.waveIndex, 2);
  assert.equal(cp.altitude, 460000);
  assert.equal(cp.health, 100);
  assert.equal(cp.enemiesDefeated, 6);
  assert.equal(cp.defeatedScore, 3 * 180 + 3 * 240);
  assert.equal(cp.elapsed, 42);
});

test('stabilisation rules lock three anchors, time out into collapse and score truthfully', () => {
  assert.equal(STABILISE_DURATION, 75);
  assert.equal(STABILISE_ANCHORS, 3);
  assert.equal(STABILISE_TITLES.length, 3);
  const run = createStabiliseRun();
  assert.equal(run.timeLeft, 75);
  assert.equal(run.anchors, 0);
  assert.equal(run.outcome, null);

  // Holding fire on the aligned anchor locks it after STABILISE_HOLD seconds.
  let firstResult = null;
  for (let i = 0; i < Math.ceil(STABILISE_HOLD * 60) + 2; i++) {
    firstResult = stepStabilise(run, 1 / 60, { aligned: true, firing: true });
    if (firstResult === 'anchor') break;
  }
  assert.equal(firstResult, 'anchor');
  assert.equal(run.anchors, 1);
  assert.equal(run.stage, 1);
  assert.equal(run.progress, 0);

  // Not firing drains progress rather than advancing it.
  const decay = createStabiliseRun();
  stepStabilise(decay, 0.1, { aligned: true, firing: true });
  const before = decay.progress;
  stepStabilise(decay, 0.1, { aligned: true, firing: false });
  assert.ok(decay.progress < before);

  // Finish all three anchors.
  const finish = createStabiliseRun();
  let outcome = null;
  for (let i = 0; i < 2000 && !outcome; i++) {
    const result = stepStabilise(finish, 0.1, { aligned: true, firing: true });
    if (result === 'stabilised') outcome = result;
  }
  assert.equal(outcome, 'stabilised');
  assert.equal(finish.anchors, 3);
  assert.equal(finish.outcome, 'stabilised');
  assert.equal(stepStabilise(finish, 1, { aligned: true, firing: true }), 'stabilised');

  // Timeout with no input collapses.
  const timeout = createStabiliseRun();
  outcome = null;
  for (let i = 0; i < 900 && !outcome; i++) outcome = stepStabilise(timeout, 0.1, {});
  assert.equal(outcome, 'collapse');
  assert.equal(timeout.outcome, 'collapse');
  assert.equal(timeout.timeLeft, 0);

  // Hull loss is a distinct defeat outcome.
  const lost = createStabiliseRun();
  assert.equal(stabiliseLost(lost), 'lost');
  assert.equal(stepStabilise(lost, 1, { aligned: true, firing: true }), 'lost');

  assert.equal(stabiliseScore({ anchors: 3, timeLeft: 10, hull: 80 }), 3 * 420 + 80 + 320);
  assert.equal(stabiliseScore(), 0);
  const cp = stabiliseCheckpoint(2, { health: 30, elapsed: 50 });
  assert.equal(cp.chapter, 8);
  assert.equal(cp.waveIndex, 2);
  assert.equal(cp.health, 65);
  assert.equal(cp.defeatedScore, 840);
});

test('NEXUS PRIME is a three-phase 740 HP boss and new machines have distinct stats', () => {
  assert.equal(NEXUS_HP.reduce((a, b) => a + b, 0), 740);
  assert.equal(NEXUS_PHASE_NAMES.length, 3);
  const nexus = new Guardian({ hp: NEXUS_HP, name: 'NEXUS PRIME', phases: NEXUS_PHASE_NAMES });
  assert.equal(nexus.name, 'NEXUS PRIME');
  assert.equal(nexus.phase, 0);
  assert.equal(nexus.remaining, 740);
  assert.equal(nexus.phaseName, 'Firewall shields');
  assert.equal(nexus.exposed(0), true);
  assert.equal(nexus.exposed(2), false);
  assert.equal(nexus.exposed(4), false);
  assert.equal(nexus.hit(0, 500), 110, 'damage is capped at the pool');
  assert.equal(nexus.phase, 0, 'phase persists while the paired pool survives');
  assert.equal(nexus.hit(1, 500), 110);
  assert.equal(nexus.phase, 1);
  assert.equal(nexus.phaseName, 'Armour lattice');
  assert.equal(nexus.exposed(0), false);
  assert.equal(nexus.exposed(2), true);
  assert.equal(nexus.hit(2, 500) + nexus.hit(3, 500), 260);
  assert.equal(nexus.phase, 2);
  assert.equal(nexus.phaseName, 'NEXUS core');
  assert.equal(nexus.hit(4, 999), 260);
  assert.equal(nexus.remaining, 0);
  assert.equal(nexus.phase, 2);

  const scaled = new Guardian({ hp: NEXUS_HP, name: 'NEXUS PRIME', phases: NEXUS_PHASE_NAMES, hpScale: 0.85 });
  assert.equal(scaled.remaining, scaled.hp.reduce((a, b) => a + b, 0));
  assert.equal(scaled.remaining, 631);

  const walker = new Walker('nexus');
  assert.equal(walker.guardian.name, 'NEXUS PRIME');
  assert.equal(walker.guardian.total, 740);
  assert.equal(walker.guardian.phases, NEXUS_PHASE_NAMES);
  walker.disposeParts();
  const atlas = new Walker('atlas');
  assert.equal(atlas.guardian.name, 'ATLAS-9');
  assert.equal(atlas.guardian.phases, PHASE_NAMES);
  atlas.disposeParts();

  assert.equal(DRONE_SPECS.reaver.maxHp, 140);
  assert.equal(DRONE_SPECS.reaver.score, 240);
  assert.equal(DRONE_SPECS.bulwark.maxHp, 320);
  assert.equal(DRONE_SPECS.bulwark.score, 460);
  assert.equal(DRONE_SPECS.nexus.maxHp, 740);
  assert.equal(DRONE_SPECS.nexus.score, 1600);
  assert.equal(new DroneBrain({ type: 'nexus', hpScale: 1.2 }).maxHp, 888);
  assert.equal(new DroneBrain({ type: 'reaver', hpScale: 0.85 }).maxHp, 119);
});

test('future-city operations exist for chapters 9-12 and include the new machines', () => {
  assert.deepEqual(operations(9).map((op) => op.title), ['Secure landing zone', 'Stabilise civic relay', 'Break Bulwark checkpoint', 'Restore transit uplink', 'Reach Neon Citadel gate']);
  assert.deepEqual(operations(10).map((op) => op.title), ['Breach neon arcade', 'Silence Reaver patrol', 'Disable Bulwark shield wall', 'Cut citadel broadcast', 'Reach NEXUS transit spire']);
  assert.deepEqual(operations(11).map((op) => op.title), ['Trace ghost signal', 'Purge relay phantoms', 'Destroy data core guard', 'Collapse ghost tunnel', 'Reach citadel core lift']);
  assert.deepEqual(operations(12).map((op) => op.title), ['Breach outer firewall', 'Disable shield pylons', 'Destroy guard frames', 'Defeat NEXUS PRIME']);
  const units = (chapter) => operations(chapter).flatMap((op) => op.enemies.map((e) => e.type));
  assert.ok(units(9).includes('reaver'));
  assert.ok(units(9).includes('bulwark'));
  assert.ok(units(10).includes('reaver'));
  assert.ok(units(11).includes('reaver'));
  assert.deepEqual(operations(12)[3].enemies.map((e) => e.type), ['nexus']);
  operations(12).forEach((op, i) => {
    assert.equal(op.index, i);
    assert.equal(op.label, 'NEXUS PRIME · ' + (i + 1));
    assert.ok(op.title && op.brief);
  });
  assert.equal(operations(0).length, LIMITS[0]);
  assert.equal(operations(1).length, LIMITS[1]);
  assert.equal(operations(2).length, LIMITS[2]);
  assert.equal(operations(3).length, LIMITS[3]);
});

test('DroneSystem scales new machine hull by difficulty and spawns NEXUS PRIME with its guardian', () => {
  const ds = new DroneSystem({ enemyHpScale: 1.2 });
  const wave = operations(12)[3];
  ds.spawnWave(wave);
  assert.equal(ds.aliveCount, 1);
  const boss = ds.drones[0];
  assert.equal(boss.type, 'nexus');
  assert.equal(boss.brain.maxHp, 888);
  assert.equal(boss.brain.hp, 888);
  assert.equal(boss.model.guardian.name, 'NEXUS PRIME');
  assert.equal(boss.model.guardian.total, 888);
  ds.clearAll();
  assert.equal(ds.aliveCount, 0);

  const reaverWave = { index: 0, enemies: [{ type: 'reaver', x: 4, z: 6 }, { type: 'bulwark', x: -4, z: 8 }] };
  ds.enemyHpScale = 0.85;
  ds.spawnWave(reaverWave);
  assert.equal(ds.aliveCount, 2);
  const byType = Object.fromEntries(ds.drones.map((d) => [d.type, d]));
  assert.equal(byType.reaver.brain.maxHp, 119);
  assert.equal(byType.reaver.ground, false);
  assert.equal(byType.bulwark.brain.maxHp, 272);
  assert.equal(byType.bulwark.ground, true);
  assert.equal(byType.bulwark.model.scale, 1.95);
  ds.dispose();
});

test('sanitised save keeps future checkpoints with derived altitude', () => {
  let save = createEmptySave();
  for (let c = 0; c <= 8; c++) save = recordVictory(save, c, 700);
  const parsed = sanitizeSave({ ...save, checkpoint: { ...startPoint(9, 2), health: 90 } });
  assert.ok(parsed);
  assert.equal(parsed.checkpoint.chapter, 9);
  assert.equal(parsed.checkpoint.waveIndex, 2);
  assert.equal(parsed.checkpoint.altitude, undefined);
  const stabilise = sanitizeSave({ ...save, checkpoint: startPoint(8, 1) });
  assert.equal(stabilise.checkpoint.altitude, 520000);
  assert.equal(progress(save).unlocked, 9);
});
