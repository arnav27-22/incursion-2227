import test from 'node:test';
import assert from 'node:assert/strict';
import { eclipsePhase, manoeuvre } from '../docs/js/game/SpaceRules.js';
import { SpaceSession } from '../docs/js/game/SpaceSession.js';
import * as T from '../docs/vendor/three/three.module.min.js';

test('assistance brakes relative motion while inertia coasts and manual braking arrests drift', () => {
  const m = { offset: [0, 0, 0], velocity: [2, 3, 4], assisted: false };
  const c = { throttle: 0, strafe: 0, lift: 0 };
  const advance = () => { for (let i = 0; i < 60; i++) manoeuvre(m, c, 1 / 60); };
  advance();
  assert.deepEqual(m.velocity, [2, 3, 4]);
  m.assisted = true;
  advance();
  assert.ok(m.velocity[2] < 0.25);
  m.assisted = false;
  c.stop = true;
  advance();
  assert.ok(m.velocity[2] < 0.001);
});

test('ECLIPSE consumes separate components, gates reactor on flight and awards only after escape', () => {
  const s = Object.create(SpaceSession.prototype);
  Object.assign(s, {
    f: { stage: 3, hull: 100 }, chapter: 7, defeated: 0, defeatedScore: 0, time: 0,
    camera: new T.PerspectiveCamera(70, 1, 0.08, 2400),
    enemies: [], enemyGroup: new T.Group(), enemyHpScale: 1, missile: {}, bolts: [],
    motion: { offset: [0, 0, 0], velocity: [0, 0, 0] },
    effects: { explosion() {}, spawnRing() {} },
  });
  s.camera.lookAt(0, 0, 1);
  s.camera.updateMatrixWorld();
  s._spawnStage();
  const boss = s.capital;
  const tick = () => s._updateEnemies(1 / 60);
  for (let i = 0; i < 4; i++) {
    tick();
    assert.ok(boss.visible);
    s._damageEnemy(boss, 1000);
    assert.equal(boss.part, i + 1);
  }
  s._damageEnemy(boss, 1000);
  assert.equal(boss.part, 4);
  assert.equal(eclipsePhase(4, [18, 0, 40]), 'approach');
  s.motion.offset[2] = 40;
  tick();
  s._damageEnemy(boss, 1000);
  tick();
  assert.equal(boss.mode, 'escape');
  assert.equal(s.defeated, 0);
  s.motion.offset[2] = -1;
  tick();
  tick();
  assert.equal(s.defeated, 1);
  assert.equal(s.defeatedScore, 1100);
  s._clearEnemies();
  assert.equal(s.enemyGroup.children.length, 0);
});
