/**
 * INCURSION 2227 — Phase 1 gameplay logic tests.
 * Exercises the pure (DOM-free, Three.js-free) game modules that run inside the
 * browser build: collision math, player resources, movement physics, drone
 * state machine, mission waves/score/checkpoints, settings/save persistence
 * and URL option parsing. Rendering, audio and pointer lock are covered by the
 * browser smoke pass documented in TESTING.md.
 */
import test from 'node:test';
import assert from 'node:assert/strict';

import {
  cameraBoomFraction,
  clamp,
  moveToward,
  nearestColliderHit,
  normalize2D,
  pointSegmentDistanceSq,
  raycastAabb,
  raycastSphere,
  resolveCircleAabb,
  segmentIntersectsAabb3D,
} from '../docs/js/game/Collision.js';
import { PLAYER_STATS, PlayerState } from '../docs/js/game/PlayerState.js';
import {
  ARENA_HALF,
  PLAYER_RADIUS,
  createPlayerPhysicsState,
  playerSpeed,
  resetPlayerPhysics,
  stepPlayerPhysics,
} from '../docs/js/game/PlayerPhysics.js';
import { DRONE_SPECS, DRONE_STATES, DroneBrain } from '../docs/js/game/DroneBrain.js';
import {
  MISSION_NAME,
  MISSION_TIME_BONUS_WINDOW,
  MISSION_WAVES,
  MissionState,
  computeScore,
  formatMissionTime,
  totalEnemiesInWaves,
} from '../docs/js/game/Mission.js';
import {
  DEFAULT_SETTINGS,
  SAVE_KEY,
  SAVE_VERSION,
  SETTINGS_KEY,
  SETTINGS_VERSION,
  SaveStore,
  SettingsStore,
  canContinue,
  createDefaultSettings,
  createEmptySave,
  parseSave,
  parseSettings,
  sanitizeSave,
  sanitizeSettings,
} from '../docs/js/game/Settings.js';
import { parseOptions } from '../docs/js/core/Capabilities.js';

const STEP = 1 / 60;

function createMemoryStorage({ failWrites = false } = {}) {
  const map = new Map();
  return {
    map,
    getItem(key) {
      return map.has(key) ? map.get(key) : null;
    },
    setItem(key, value) {
      if (failWrites) throw new Error('QuotaExceededError');
      map.set(key, String(value));
    },
    removeItem(key) {
      map.delete(key);
    },
  };
}

function runSteps(fn, seconds, dt = 0.05) {
  const count = Math.round(seconds / dt);
  for (let i = 0; i < count; i += 1) fn(dt, i);
  return count;
}

/** Advances a mission clock in fixed sub-steps (MissionState clamps each call to 0.1 s). */
function advanceFor(mission, seconds, dt = 0.05) {
  runSteps((step) => mission.advance(step), seconds, dt);
}

// ---------------------------------------------------------------------------
// Collision math
// ---------------------------------------------------------------------------

test('collision helpers clamp, step toward and normalize', () => {
  assert.equal(clamp(5, 0, 3), 3);
  assert.equal(clamp(-2, 0, 3), 0);
  assert.equal(clamp(1.5, 0, 3), 1.5);
  assert.equal(moveToward(0, 10, 3), 3);
  assert.equal(moveToward(10, 0, 3), 7);
  assert.equal(moveToward(1, 2, 3), 2);
  const normalized = normalize2D(3, 4);
  assert.equal(normalized.x, 0.6);
  assert.equal(normalized.z, 0.8);
  assert.equal(normalized.length, 1);
  assert.deepEqual(normalize2D(0, 0), { x: 0, z: 0, length: 0 });
  const half = normalize2D(0.3, 0.4);
  assert.equal(half.length, 0.5);
});

test('circle vs AABB resolves penetration on the dominant axis', () => {
  const box = { minX: 2, maxX: 4, minZ: -1, maxZ: 1 };
  const position = { x: 1.8, z: 0 };
  const hit = resolveCircleAabb(position, 0.42, box);
  assert.equal(hit, 'x-');
  assert.ok(Math.abs(position.x - (2 - 0.42)) < 1e-9);
  assert.equal(position.z, 0);

  const clear = { x: 1.5, z: 0 };
  assert.equal(resolveCircleAabb(clear, 0.42, box), null);
  assert.equal(clear.x, 1.5);

  // Centre inside the box exits through the nearest face.
  const inside = { x: 2.1, z: 0 };
  assert.equal(resolveCircleAabb(inside, 0.42, box), 'x-');
  assert.equal(inside.x, 2 - 0.42);
});

test('ray casts, line-of-sight, boom collision and sphere hits', () => {
  const wall = { minX: -1, maxX: 1, minZ: 4, maxZ: 5, minY: 0, maxY: 6 };

  assert.equal(raycastAabb(0, 2, 0, 0, 0, 1, 20, wall), 4);
  assert.equal(raycastAabb(0, 2, 0, 0, 0, -1, 20, wall), null);
  assert.equal(raycastAabb(0, 2, 4.5, 0, 0, 1, 20, wall), 0);

  const hit = nearestColliderHit(0, 2, 0, 0, 0, 1, 20, [wall]);
  assert.ok(hit);
  assert.equal(hit.t, 4);
  assert.equal(hit.box, wall);
  assert.equal(nearestColliderHit(0, 2, 0, 0, 0, 1, 2, [wall]), null);

  // Segment tests: a shot from the player to a drone behind the wall is blocked.
  assert.equal(segmentIntersectsAabb3D(0, 2, 0, 0, 2, 8, wall), true);
  assert.equal(segmentIntersectsAabb3D(3, 2, 0, 3, 2, 8, wall), false);

  // Camera boom pulls in before the wall.
  const origin = { x: 0, y: 2, z: 0 };
  const offset = { x: 0, y: 0, z: 8 };
  const fraction = cameraBoomFraction(origin, offset, [wall], 0.25);
  assert.ok(fraction !== null && fraction > 0 && fraction < 0.75);
  assert.equal(cameraBoomFraction(origin, { x: 0, y: 0, z: -8 }, [wall], 0.25), null);

  // Sphere raycast hits a drone at z = 10 with radius 0.9.
  const t = raycastSphere(0, 2, 0, 0, 0, 1, 50, 0, 2, 10, 0.9);
  assert.ok(t !== null && Math.abs(t - 9.1) < 1e-9);
  assert.equal(raycastSphere(5, 2, 0, 0, 0, 1, 50, 0, 2, 10, 0.9), null);
  assert.equal(raycastSphere(0, 2, 0, 0, 0, 1, 5, 0, 2, 10, 0.9), null);

  // Point-to-segment distance for projectile sweeps.
  const distSq = pointSegmentDistanceSq(0, 0, 5, 0, 0, 0, 0, 0, 10);
  assert.equal(distSq, 0);
  const offAxis = pointSegmentDistanceSq(3, 0, 5, 0, 0, 0, 0, 0, 10);
  assert.equal(offAxis, 9);
});

// ---------------------------------------------------------------------------
// Player resources: health, energy, shield, shockwave
// ---------------------------------------------------------------------------

test('player starts with Health 100, Energy 100 and Shield capacity 50', () => {
  const player = new PlayerState();
  assert.equal(PLAYER_STATS.maxHealth, 100);
  assert.equal(PLAYER_STATS.maxEnergy, 100);
  assert.equal(PLAYER_STATS.maxShield, 50);
  assert.equal(player.health, 100);
  assert.equal(player.energy, 100);
  assert.equal(player.shield, 50);
  assert.equal(player.isAlive, true);
  assert.equal(player.shieldRaised, false);
  assert.equal(PLAYER_STATS.shockwaveCooldown, 6);
  assert.equal(PLAYER_STATS.shockwaveEnergyCost, 25);
});

test('unshielded damage reduces health and can defeat the player', () => {
  const player = new PlayerState();
  const first = player.takeDamage(PLAYER_STATS.maxHealth / 2);
  assert.equal(first.healthDamage, 50);
  assert.equal(first.absorbed, 0);
  assert.equal(player.health, 50);
  assert.equal(first.died, false);

  const lethal = player.takeDamage(80);
  assert.equal(lethal.died, true);
  assert.equal(player.health, 0);
  assert.equal(player.isAlive, false);

  // Damage after defeat is ignored, never applied twice.
  const after = player.takeDamage(25);
  assert.equal(after.requested, 25);
  assert.equal(after.healthDamage, 0);
  assert.equal(player.health, 0);

  // Zero or invalid damage does nothing.
  const fresh = new PlayerState();
  assert.equal(fresh.takeDamage(0).healthDamage, 0);
  assert.equal(fresh.takeDamage(-10).healthDamage, 0);
  assert.equal(fresh.health, 100);
});

test('energy shield absorbs damage first, drains energy and breaks cleanly', () => {
  const player = new PlayerState();
  assert.equal(player.setShield(true), true);
  assert.equal(player.shieldRaised, true);

  const absorbed = player.takeDamage(30);
  assert.equal(absorbed.absorbed, 30);
  assert.equal(absorbed.healthDamage, 0);
  assert.equal(absorbed.shieldBroken, false);
  assert.equal(player.shield, 20);
  assert.equal(player.health, 100);
  assert.equal(player.energy, 100 - 30 * PLAYER_STATS.shieldDamageEnergyCost);

  // Overflow breaks the shield and spills into health exactly once.
  const overflow = player.takeDamage(30);
  assert.equal(overflow.absorbed, 20);
  assert.equal(overflow.shieldDamage, 20);
  assert.equal(overflow.healthDamage, 10);
  assert.equal(overflow.shieldBroken, true);
  assert.equal(player.shield, 0);
  assert.equal(player.health, 90);
  assert.equal(player.shieldRaised, false);

  // A collapsed shield cannot be raised until capacity regenerates.
  assert.equal(player.setShield(true), false);
  assert.equal(player.shieldRaised, false);
});

test('holding the shield drains energy and collapses before energy hits zero', () => {
  const player = new PlayerState();
  player.setShield(true);
  let steps = 0;
  while (player.shieldRaised && steps < 400) {
    player.update(0.05);
    steps += 1;
  }
  assert.equal(player.shieldRaised, false);
  assert.ok(player.energy <= 0.001);
  assert.equal(player.shield, 50);
  assert.ok(Math.abs(steps * 0.05 - 100 / PLAYER_STATS.shieldDrainPerSecond) < 0.06);
});

test('energy regenerates only after its delay', () => {
  const player = new PlayerState();
  assert.equal(player.consumeShotEnergy(40), true);
  assert.equal(player.energy, 60);

  runSteps((dt) => player.update(dt), 0.6);
  assert.equal(player.energy, 60);

  // After 1.0 s the 0.65 s delay has elapsed and 0.35 s of regen was applied.
  runSteps((dt) => player.update(dt), 0.4);
  const expected = 60 + 0.35 * PLAYER_STATS.energyRegenPerSecond;
  assert.ok(Math.abs(player.energy - expected) < 1e-6, `energy=${player.energy} expected=${expected}`);

  // Never exceeds the cap.
  player.energy = 99;
  player.energyRegenDelay = 0;
  runSteps((dt) => player.update(dt), 1);
  assert.equal(player.energy, 100);
});

test('firing needs energy and refuses to fire when drained', () => {
  const player = new PlayerState();
  assert.equal(player.consumeShotEnergy(60), true);
  assert.equal(player.energy, 40);
  assert.equal(player.consumeShotEnergy(60), false);
  assert.equal(player.energy, 40);
  player.energy = 0;
  assert.equal(player.consumeShotEnergy(), false);
  assert.equal(player.energy, 0);
});

test('shield capacity regenerates after its delay, but not while raised', () => {
  const player = new PlayerState();
  player.setShield(true);
  player.takeDamage(20);
  assert.equal(player.shield, 30);
  player.setShield(false);
  assert.equal(player.shield, 30);

  // Still inside the 2.8 s delay.
  runSteps((dt) => player.update(dt), 2.7);
  assert.equal(player.shield, 30);

  // 3.0 s total: 0.2 s of regen at 14/s = 2.8.
  runSteps((dt) => player.update(dt), 0.3);
  assert.ok(Math.abs(player.shield - 32.8) < 1e-6, `shield=${player.shield}`);

  player.shieldRegenDelay = 0;
  player.setShield(true);
  const before = player.shield;
  runSteps((dt) => player.update(dt), 0.5);
  assert.ok(player.shield <= before);
});

test('shockwave spends 25 energy, enforces a 6 second cooldown and needs energy', () => {
  const player = new PlayerState();
  assert.equal(player.tryShockwave(), true);
  assert.equal(player.energy, 75);
  assert.equal(player.shockwaveCooldown, 6);

  assert.equal(player.tryShockwave(), false);
  assert.equal(player.energy, 75);

  runSteps((dt) => player.update(dt), 6.0);
  assert.ok(player.shockwaveCooldown < 1e-9, `cooldown=${player.shockwaveCooldown}`);
  assert.ok(Math.abs(player.energy - 100) < 1e-9, `energy=${player.energy}`);

  const weak = new PlayerState();
  weak.energy = 24;
  assert.equal(weak.tryShockwave(), false);
  assert.equal(weak.energy, 24);
  assert.equal(weak.shockwaveCooldown, 0);
});

// ---------------------------------------------------------------------------
// Movement physics
// ---------------------------------------------------------------------------

test('walking speeds up, decelerates and never exceeds the walk speed', () => {
  const state = createPlayerPhysicsState();
  assert.deepEqual(resetPlayerPhysics(state), state);

  let maxSpeed = 0;
  for (let i = 0; i < 120; i += 1) {
    stepPlayerPhysics(state, { moveX: 1, moveZ: 0 }, STEP);
    maxSpeed = Math.max(maxSpeed, playerSpeed(state));
  }
  assert.ok(maxSpeed <= PLAYER_STATS.walkSpeed + 1e-6);
  assert.ok(playerSpeed(state) > PLAYER_STATS.walkSpeed - 0.05);
  assert.ok(state.x > 6, `x=${state.x}`);
  assert.equal(state.hitWall, false);

  // Ground deceleration returns to a full stop in under half a second.
  runSteps((dt) => stepPlayerPhysics(state, { moveX: 0, moveZ: 0 }, dt), 0.5);
  assert.ok(playerSpeed(state) < 1e-6);
});

test('sprinting is faster than walking and diagonal intent is normalized', () => {
  const walker = createPlayerPhysicsState();
  const sprinter = createPlayerPhysicsState();
  for (let i = 0; i < 90; i += 1) {
    stepPlayerPhysics(walker, { moveX: 0, moveZ: -1 }, STEP);
    stepPlayerPhysics(sprinter, { moveX: 0, moveZ: -1, sprint: true }, STEP);
  }
  assert.ok(Math.abs(playerSpeed(walker) - PLAYER_STATS.walkSpeed) < 1e-3);
  assert.ok(Math.abs(playerSpeed(sprinter) - PLAYER_STATS.sprintSpeed) < 1e-3);

  const diagonal = createPlayerPhysicsState();
  const startX = diagonal.x;
  const startZ = diagonal.z;
  for (let i = 0; i < 120; i += 1) {
    stepPlayerPhysics(diagonal, { moveX: 1, moveZ: 1, sprint: true }, STEP);
  }
  assert.ok(playerSpeed(diagonal) <= PLAYER_STATS.sprintSpeed + 1e-6);
  // Equal intent on both axes produces equal displacement on both axes.
  assert.ok(Math.abs((diagonal.x - startX) - (diagonal.z - startZ)) < 1e-6);
});

test('jump rises, lands and reports landing impact without double jumping', () => {
  const state = createPlayerPhysicsState();
  stepPlayerPhysics(state, { jump: true }, STEP);
  assert.equal(state.grounded, false);
  assert.ok(state.vy > 0);

  // A second jump press while airborne is ignored.
  const vyAfterJump = state.vy;
  stepPlayerPhysics(state, { jump: true }, STEP);
  assert.ok(state.vy < vyAfterJump);

  let maxHeight = 0;
  let landed = false;
  let impact = 0;
  for (let i = 0; i < 180; i += 1) {
    stepPlayerPhysics(state, {}, STEP);
    maxHeight = Math.max(maxHeight, state.y);
    if (state.grounded) {
      landed = true;
      impact = state.landedImpact;
      break;
    }
  }
  assert.equal(landed, true);
  assert.ok(maxHeight > 1, `maxHeight=${maxHeight}`);
  assert.ok(impact > 2.5, `impact=${impact}`);
  assert.equal(state.y, 0);
  assert.equal(state.vy, 0);
});

test('solid buildings block movement while low kerbs are stepped over', () => {
  const state = resetPlayerPhysics(createPlayerPhysicsState(), { x: 0, z: 0 });
  const wall = { minX: 1.2, maxX: 6, minZ: -2, maxZ: 2, minY: 0, maxY: 8 };
  for (let i = 0; i < 180; i += 1) {
    stepPlayerPhysics(state, { moveX: 1, moveZ: 0 }, STEP, { colliders: [wall] });
  }
  assert.ok(state.x <= wall.minX - PLAYER_RADIUS + 1e-6, `x=${state.x}`);
  assert.ok(state.x > wall.minX - PLAYER_RADIUS - 0.05);
  assert.ok(Math.abs(state.z) < 1e-6);

  // A low kerb (maxY <= 0.35) does not block the player.
  const kerb = { minX: 1.2, maxX: 1.6, minZ: -2, maxZ: 2, minY: 0, maxY: 0.3 };
  const walker = resetPlayerPhysics(createPlayerPhysicsState(), { x: 0, z: 0 });
  for (let i = 0; i < 120; i += 1) {
    stepPlayerPhysics(walker, { moveX: 1, moveZ: 0 }, STEP, { colliders: [kerb] });
  }
  assert.ok(walker.x > 3, `walker.x=${walker.x}`);
});

test('the arena boundary keeps the player inside plus-59 metres and above ground', () => {
  const state = createPlayerPhysicsState();
  for (let i = 0; i < 1400; i += 1) {
    stepPlayerPhysics(state, { moveX: 1, moveZ: 1, sprint: true }, STEP, { arenaHalf: ARENA_HALF });
  }
  const limit = ARENA_HALF - PLAYER_RADIUS;
  assert.ok(state.x <= limit + 1e-9);
  assert.ok(state.z <= limit + 1e-9);
  assert.equal(state.y, 0);
  assert.equal(state.grounded, true);
});

test('dodge is a short burst with brief invulnerability and a cooldown', () => {
  const state = createPlayerPhysicsState();
  stepPlayerPhysics(state, { dodge: true, dodgeX: 1, dodgeZ: 0 }, STEP);
  assert.equal(state.dodgeCount, 1);
  assert.ok(state.vx > PLAYER_STATS.sprintSpeed, `vx=${state.vx}`);
  assert.ok(state.invulnerableTimer > 0.25);
  assert.ok(state.dodgeCooldown > 0.7);

  const vxAfter = state.vx;
  stepPlayerPhysics(state, { dodge: true, dodgeX: 1, dodgeZ: 0 }, STEP);
  assert.equal(state.dodgeCount, 1, 'dodge must respect its cooldown');
  assert.ok(state.vx <= vxAfter);

  // After the burst the player settles back to a stop and the cooldown expires.
  runSteps((dt) => stepPlayerPhysics(state, {}, dt), 0.95, STEP);
  assert.ok(playerSpeed(state) < 0.01);
  assert.equal(state.invulnerableTimer, 0);
  assert.equal(state.dodgeCooldown, 0);
});

// ---------------------------------------------------------------------------
// Drone state machine
// ---------------------------------------------------------------------------

function advanceBrainUntil(brain, predicate, ctx, { dt = 0.05, maxSteps = 400 } = {}) {
  for (let i = 0; i < maxSteps; i += 1) {
    const result = brain.update(dt, ctx);
    if (predicate(brain, result)) return { result, steps: i + 1 };
  }
  return null;
}

test('drones cover every documented state and telegraph before firing', () => {
  assert.deepEqual(DRONE_STATES, [
    'patrol',
    'detect',
    'approach',
    'aim',
    'telegraph',
    'attack',
    'reposition',
    'damaged',
    'destroyed',
  ]);

  const brain = new DroneBrain({ type: 'basic', id: 'drone-1' });
  assert.equal(brain.state, 'patrol');
  assert.equal(brain.hp, DRONE_SPECS.basic.maxHp);

  const seen = new Set([brain.state]);
  const track = (b) => seen.add(b.state);

  const farCtx = { distance: 30, hasLineOfSight: true, playerAlive: true };
  // Out of weapon range the drone closes in but never fires.
  const distant = new DroneBrain({ type: 'basic' });
  let distantShot = false;
  for (let i = 0; i < 400; i += 1) {
    if (distant.update(0.05, farCtx) === 'fire') distantShot = true;
  }
  assert.equal(distantShot, false);
  assert.ok(['approach', 'reposition'].includes(distant.state), distant.state);

  const closeCtx = { distance: 8, hasLineOfSight: true, playerAlive: true };
  assert.ok(advanceBrainUntil(brain, (b, r) => { track(b); return r === 'fire'; }, closeCtx));
  track(brain);
  assert.equal(brain.state, 'attack');

  // Attack recovery returns to reposition, then the loop resumes.
  assert.ok(advanceBrainUntil(brain, (b) => { track(b); return b.state === 'reposition'; }, closeCtx));
  assert.ok(advanceBrainUntil(brain, (b) => { track(b); return b.state === 'aim' || b.state === 'approach'; }, closeCtx));

  // The brain must pass through telegraph and never skip it.
  assert.ok(seen.has('detect'));
  assert.ok(seen.has('approach'));
  assert.ok(seen.has('aim'));
  assert.ok(seen.has('telegraph'));
  assert.ok(seen.has('attack'));
  assert.ok(seen.has('reposition'));

  // Non-lethal damage interrupts into 'damaged' and then repositions.
  const damaged = brain.takeDamage(10, 'hit-a');
  assert.equal(damaged.applied, true);
  assert.equal(brain.state, 'damaged');
  assert.ok(advanceBrainUntil(brain, (b) => b.state === 'reposition', closeCtx));
});

test('telegraph aborts without line of sight so drones never shoot through buildings', () => {
  const brain = new DroneBrain({ type: 'basic' });
  const losCtx = { distance: 8, hasLineOfSight: true, playerAlive: true };
  assert.ok(advanceBrainUntil(brain, (b) => b.state === 'telegraph', losCtx));
  assert.equal(brain.telegraphProgress, 0, 'telegraph starts at zero progress');
  brain.update(0.05, losCtx);
  assert.ok(brain.telegraphProgress > 0 && brain.telegraphProgress < 1);

  // Cover is regained mid-wind-up.
  const blocked = brain.update(0.05, { distance: 8, hasLineOfSight: false, playerAlive: true });
  assert.equal(blocked, null);
  assert.equal(brain.state, 'reposition');
  assert.equal(brain.telegraphProgress, 0);

  // Staying behind cover never produces a fire event.
  let fired = false;
  for (let i = 0; i < 300; i += 1) {
    if (brain.update(0.05, { distance: 8, hasLineOfSight: false, playerAlive: true }) === 'fire') fired = true;
  }
  assert.equal(fired, false);
});

test('attack cooldown spaces shots and dead players are not targeted', () => {
  const brain = new DroneBrain({ type: 'reinforced' });
  const ctx = { distance: 7, hasLineOfSight: true, playerAlive: true };
  let shots = 0;
  let firstShotAt = -1;
  let secondShotAt = -1;
  for (let i = 0; i < 400; i += 1) {
    const result = brain.update(0.05, ctx);
    if (result === 'fire') {
      shots += 1;
      if (shots === 1) firstShotAt = i;
      if (shots === 2) secondShotAt = i;
    }
  }
  assert.ok(shots >= 2, `shots=${shots}`);
  const gap = (secondShotAt - firstShotAt) * 0.05;
  assert.ok(gap >= DRONE_SPECS.reinforced.attackCooldown - 0.6, `gap=${gap}`);

  // With the player dead, the drone disengages and never fires.
  const idle = new DroneBrain({ type: 'basic' });
  let firedAtDead = false;
  for (let i = 0; i < 200; i += 1) {
    if (idle.update(0.05, { distance: 5, hasLineOfSight: true, playerAlive: false }) === 'fire') {
      firedAtDead = true;
    }
  }
  assert.equal(firedAtDead, false);
  assert.ok(['patrol', 'detect'].includes(idle.state));
});

test('drone damage is applied once per hit id and destruction is terminal', () => {
  const brain = new DroneBrain({ type: 'basic' });
  const first = brain.takeDamage(20, 'shot-1');
  assert.equal(first.applied, true);
  assert.equal(first.hp, 40);

  // Replaying the same hit id (double event / duplicate callback) is ignored.
  const duplicate = brain.takeDamage(20, 'shot-1');
  assert.equal(duplicate.applied, false);
  assert.equal(duplicate.damage, 0);
  assert.equal(brain.hp, 40);

  const lethal = brain.takeDamage(60, 'shot-2');
  assert.equal(lethal.applied, true);
  assert.equal(lethal.destroyed, true);
  assert.equal(brain.state, 'destroyed');
  assert.equal(brain.hp, 0);

  const overkill = brain.takeDamage(50, 'shot-3');
  assert.equal(overkill.applied, false);
  assert.equal(overkill.destroyed, true);
  assert.equal(brain.update(1, { distance: 1, hasLineOfSight: true, playerAlive: true }), null);
  assert.equal(brain.state, 'destroyed');

  // Reinforced drones are tougher, hit harder and are worth more.
  assert.ok(DRONE_SPECS.reinforced.maxHp > DRONE_SPECS.basic.maxHp);
  assert.ok(DRONE_SPECS.reinforced.attackDamage > DRONE_SPECS.basic.attackDamage);
  assert.ok(DRONE_SPECS.reinforced.telegraphDuration >= DRONE_SPECS.basic.telegraphDuration);
  assert.ok(DRONE_SPECS.reinforced.score > DRONE_SPECS.basic.score);
});

// ---------------------------------------------------------------------------
// Mission FIRST CONTACT: waves, scoring, results, checkpoints
// ---------------------------------------------------------------------------

test('FIRST CONTACT defines three waves with 2, 3 and 1 reinforced + 2 basic drones', () => {
  assert.equal(MISSION_NAME, 'FIRST CONTACT');
  assert.equal(MISSION_WAVES.length, 3);
  assert.deepEqual(
    MISSION_WAVES.map((wave) => wave.enemies.length),
    [2, 3, 3],
  );
  assert.deepEqual(
    MISSION_WAVES.map((wave) => wave.enemies.filter((e) => e.type === 'basic').length),
    [2, 3, 2],
  );
  assert.equal(MISSION_WAVES[2].enemies.filter((e) => e.type === 'reinforced').length, 1);
  assert.equal(totalEnemiesInWaves(MISSION_WAVES), 8);
  // Every spawn has a distinct direction label in its wave and valid coordinates.
  for (const wave of MISSION_WAVES) {
    assert.equal(new Set(wave.enemies.map((e) => e.from)).size, wave.enemies.length);
    for (const enemy of wave.enemies) {
      assert.ok(Number.isFinite(enemy.x) && Number.isFinite(enemy.y) && Number.isFinite(enemy.z));
      assert.ok(Math.abs(enemy.x) < ARENA_HALF && Math.abs(enemy.z) < ARENA_HALF);
      assert.ok(DRONE_SPECS[enemy.type]);
    }
  }
});

test('score combines drone score, remaining health and time bonus', () => {
  assert.equal(computeScore({ defeatedScore: 0, healthRemaining: 0, elapsedSeconds: 0 }), MISSION_TIME_BONUS_WINDOW * 2);
  assert.equal(computeScore({ defeatedScore: 450, healthRemaining: 100, elapsedSeconds: 45.9 }), 450 + 500 + (300 - 45) * 2);
  assert.equal(computeScore({ defeatedScore: 100, healthRemaining: 50, elapsedSeconds: 400 }), 100 + 250 + 0);
  // Fractional health is rounded to the nearest point of bonus.
  assert.equal(computeScore({ defeatedScore: 0, healthRemaining: 50.4, elapsedSeconds: 400 }), 252);
  assert.equal(computeScore({ defeatedScore: 0, healthRemaining: 999, elapsedSeconds: -20 }), 500 + 600);
  assert.equal(computeScore(), 600);
});

test('mission advances waves, records kills and reaches victory after wave 3', () => {
  const mission = new MissionState();
  assert.equal(mission.waveNumber, 1);
  assert.equal(mission.isActive, true);
  assert.equal(mission.totalEnemies, 8);

  advanceFor(mission, 12.3);
  assert.ok(Math.abs(mission.elapsed - 12.3) < 1e-9, `elapsed=${mission.elapsed}`);

  mission.recordKill('basic');
  mission.recordKill('basic');
  assert.equal(mission.enemiesDefeated, 2);
  assert.equal(mission.defeatedScore, 200);

  let info = mission.completeWave();
  assert.deepEqual(info, { waveCompleted: true, nextWaveIndex: 1, victory: false });
  assert.equal(mission.waveNumber, 2);

  mission.recordKill('basic');
  mission.recordKill('basic');
  mission.recordKill('basic');
  info = mission.completeWave();
  assert.equal(info.victory, false);
  assert.equal(mission.waveNumber, 3);

  mission.recordKill('basic');
  mission.recordKill('basic');
  mission.recordKill('reinforced');
  info = mission.completeWave();
  assert.equal(info.victory, true);
  assert.equal(mission.isVictory, true);
  assert.equal(mission.enemiesDefeated, 8);
  assert.equal(mission.defeatedScore, 950);

  // Further kills or waves do nothing once the mission is over.
  mission.completeWave();
  assert.equal(mission.waveNumber, 3);

  const result = mission.buildResult({ healthRemaining: 72.4 });
  assert.equal(result.outcome, 'victory');
  assert.equal(result.enemiesDefeated, 8);
  assert.equal(result.healthRemaining, 72.4);
  assert.equal(result.defeatedScore, 950);
  assert.equal(result.healthBonus, 362);
  assert.equal(result.timeBonus, (300 - Math.floor(12.3)) * 2);
  assert.equal(result.score, 950 + 362 + 288 * 2);
  assert.ok(Math.abs(result.timeSeconds - 12.3) < 1e-9);
});

test('mission failure builds a zero-health defeat result', () => {
  const mission = new MissionState();
  advanceFor(mission, 10);
  mission.recordKill('basic');
  mission.fail();
  assert.equal(mission.isDefeat, true);
  assert.equal(mission.isActive, false);
  // No victory can be claimed after failure.
  mission.completeWave();
  assert.equal(mission.isVictory, false);

  const result = mission.buildResult({ healthRemaining: 0 });
  assert.equal(result.outcome, 'defeat');
  assert.equal(result.healthRemaining, 0);
  assert.equal(result.enemiesDefeated, 1);
  assert.equal(result.healthBonus, 0);
  assert.equal(result.score, 100 + (300 - 10) * 2);
});

test('checkpoints restore wave, timer, score and player resources; retry is repeatable', () => {
  const mission = new MissionState();
  advanceFor(mission, 20);
  mission.recordKill('basic');
  mission.recordKill('basic');
  mission.completeWave();
  advanceFor(mission, 5);

  const checkpoint = mission.makeCheckpoint({ health: 64, energy: 33, shield: 12 });
  assert.equal(checkpoint.waveIndex, 1);
  assert.equal(checkpoint.health, 64);
  assert.equal(checkpoint.energy, 33);
  assert.equal(checkpoint.shield, 12);
  assert.ok(Math.abs(checkpoint.elapsed - 25) < 1e-9, `elapsed=${checkpoint.elapsed}`);
  assert.equal(checkpoint.enemiesDefeated, 2);
  assert.equal(checkpoint.defeatedScore, 200);
  assert.deepEqual(Object.keys(checkpoint).sort(), [
    'defeatedScore',
    'elapsed',
    'enemiesDefeated',
    'energy',
    'health',
    'shield',
    'waveIndex',
  ]);

  // Simulate a defeat, then a retry from the stored checkpoint.
  mission.recordKill('basic');
  mission.fail();
  const restored = new MissionState();
  assert.equal(restored.restoreCheckpoint(checkpoint), true);
  assert.equal(restored.isActive, true);
  assert.equal(restored.waveNumber, 2);
  assert.equal(restored.enemiesDefeated, 2);
  assert.equal(restored.defeatedScore, 200);
  assert.ok(Math.abs(restored.elapsed - 25) < 1e-9);

  // Restoring from a fresh session (as after a page reload) behaves the same.
  const reloaded = new MissionState();
  assert.equal(reloaded.restoreCheckpoint(checkpoint), true);
  assert.equal(reloaded.waveNumber, 2);

  // Invalid checkpoints are rejected without changing state.
  for (const bad of [null, {}, { waveIndex: -1 }, { waveIndex: 3 }, { waveIndex: 1.5 }, { waveIndex: 'x' }]) {
    assert.equal(reloaded.restoreCheckpoint(bad), false);
    assert.equal(reloaded.waveNumber, 2);
  }
});

test('mission clock formatting is stable for HUD and results', () => {
  assert.equal(formatMissionTime(0), '00:00');
  assert.equal(formatMissionTime(9.9), '00:09');
  assert.equal(formatMissionTime(65), '01:05');
  assert.equal(formatMissionTime(600.2), '10:00');
  assert.equal(formatMissionTime(-4), '00:00');
  assert.equal(formatMissionTime(undefined), '00:00');
});

// ---------------------------------------------------------------------------
// Settings and save persistence
// ---------------------------------------------------------------------------

test('default settings match the documented Phase 1 controls', () => {
  assert.equal(SETTINGS_KEY, 'incursion2227.settings.v1');
  assert.equal(SAVE_KEY, 'incursion2227.save.v1');
  assert.equal(SETTINGS_VERSION, 1);
  assert.equal(DEFAULT_SETTINGS.quality, 'auto');
  assert.equal(DEFAULT_SETTINGS.masterVolume, 0.8);
  assert.equal(DEFAULT_SETTINGS.sfxVolume, 0.9);
  assert.equal(DEFAULT_SETTINGS.mouseSensitivity, 1);
  assert.equal(DEFAULT_SETTINGS.cameraShake, true);
  assert.equal(DEFAULT_SETTINGS.reducedMotion, false);
  assert.equal(DEFAULT_SETTINGS.touchAimAssist, true);
  assert.equal(createDefaultSettings({ reducedMotion: true }).reducedMotion, true);
  assert.equal(createDefaultSettings().reducedMotion, false);
});

test('settings are sanitized: clamped numbers, known quality tiers, safe booleans', () => {
  const clean = sanitizeSettings({
    quality: 'ultra',
    masterVolume: 5,
    sfxVolume: -2,
    mouseSensitivity: 99,
    cameraShake: 'yes',
    reducedMotion: true,
    touchAimAssist: false,
  });
  assert.equal(clean.version, 1);
  assert.equal(clean.quality, 'auto');
  assert.equal(clean.masterVolume, 1);
  assert.equal(clean.sfxVolume, 0);
  assert.equal(clean.mouseSensitivity, 3);
  assert.equal(clean.cameraShake, true);
  assert.equal(clean.reducedMotion, true);
  assert.equal(clean.touchAimAssist, false);

  const low = sanitizeSettings({ quality: 'low', mouseSensitivity: 0.05, masterVolume: 'nope' });
  assert.equal(low.quality, 'low');
  assert.equal(low.mouseSensitivity, 0.25);
  assert.equal(low.masterVolume, 0.8);

  for (const quality of ['auto', 'low', 'medium', 'high']) {
    assert.equal(sanitizeSettings({ quality }).quality, quality);
  }
});

test('avatar choice defaults to AEGIS-7 and only accepts known avatar ids', () => {
  assert.equal(DEFAULT_SETTINGS.avatar, 'aegis');
  assert.equal(sanitizeSettings({}).avatar, 'aegis');
  assert.equal(sanitizeSettings({ avatar: 'cyborg' }).avatar, 'cyborg');
  assert.equal(sanitizeSettings({ avatar: 'aegis' }).avatar, 'aegis');
  assert.equal(sanitizeSettings({ avatar: 'unknown-model' }).avatar, 'aegis');
  assert.equal(sanitizeSettings({ avatar: 42 }).avatar, 'aegis');
  const roundTrip = parseSettings(JSON.stringify({ version: 1, avatar: 'cyborg' }));
  assert.equal(roundTrip.avatar, 'cyborg');
});

test('corrupted or future-version settings fall back to defaults', () => {
  assert.equal(parseSettings('{not json').quality, 'auto');
  assert.equal(parseSettings('"a string"').masterVolume, 0.8);
  assert.equal(parseSettings(JSON.stringify({ version: 99, quality: 'high' })).quality, 'auto');
  assert.equal(parseSettings(null).mouseSensitivity, 1);
  assert.equal(parseSettings(JSON.stringify({ version: 1, quality: 'high', sfxVolume: 0.25 })).quality, 'high');
  assert.equal(parseSettings(JSON.stringify({ version: 1, quality: 'high', sfxVolume: 0.25 })).sfxVolume, 0.25);
});

test('settings persist through the store and survive reloads', () => {
  const storage = createMemoryStorage();
  const store = new SettingsStore(storage, createDefaultSettings());
  const initial = store.load();
  assert.equal(store.warning, null);
  assert.equal(initial.quality, 'auto');

  const saved = store.save({ ...initial, quality: 'low', masterVolume: 0.35, cameraShake: false, reducedMotion: true });
  assert.equal(saved.quality, 'low');
  assert.ok(storage.map.has(SETTINGS_KEY));
  const raw = JSON.parse(storage.map.get(SETTINGS_KEY));
  assert.equal(raw.version, 1);
  assert.equal(raw.quality, 'low');
  assert.equal(raw.cameraShake, false);

  // A new store instance (page reload) reads the persisted values.
  const reloaded = new SettingsStore(storage, createDefaultSettings()).load();
  assert.equal(reloaded.quality, 'low');
  assert.equal(reloaded.masterVolume, 0.35);
  assert.equal(reloaded.cameraShake, false);
  assert.equal(reloaded.reducedMotion, true);
});

test('settings store degrades gracefully when storage is unavailable, corrupt or read-only', () => {
  const unavailable = new SettingsStore(null, createDefaultSettings());
  const defaults = unavailable.load();
  assert.equal(defaults.quality, 'auto');
  assert.match(unavailable.warning, /storage is unavailable/i);
  const sessionOnly = unavailable.save({ ...defaults, quality: 'high' });
  assert.equal(sessionOnly.quality, 'high');
  assert.match(unavailable.warning, /session only/i);

  const corrupt = createMemoryStorage();
  corrupt.setItem(SETTINGS_KEY, '{broken');
  const corruptStore = new SettingsStore(corrupt, createDefaultSettings());
  const reset = corruptStore.load();
  assert.equal(reset.quality, 'auto');
  assert.match(corruptStore.warning, /unreadable|reset/i);

  const readOnly = new SettingsStore(createMemoryStorage({ failWrites: true }), createDefaultSettings());
  const clean = readOnly.load();
  const kept = readOnly.save({ ...clean, sfxVolume: 0.4 });
  assert.equal(kept.sfxVolume, 0.4, 'changes still apply in memory');
  assert.match(readOnly.warning, /refused to store/i);
});

test('CONTINUE is only offered for a valid unfinished checkpoint', () => {
  assert.equal(canContinue(null), false);
  assert.equal(canContinue(createEmptySave()), false);

  const cp = {
    waveIndex: 1,
    health: 80,
    energy: 55,
    shield: 30,
    elapsed: 42,
    enemiesDefeated: 2,
    defeatedScore: 200,
  };
  const inProgress = sanitizeSave({
    version: SAVE_VERSION,
    completed: false,
    checkpoint: cp,
    bestScore: 1200,
    lastResult: { outcome: 'defeat', timeSeconds: 50, enemiesDefeated: 2, healthRemaining: 0, score: 700 },
  });
  assert.equal(inProgress.version, SAVE_VERSION);
  assert.equal(inProgress.completed, false);
  assert.deepEqual(inProgress.checkpoint, cp);
  assert.equal(canContinue(inProgress), true);

  // Completed missions hide CONTINUE even if an old checkpoint object is present.
  const completed = sanitizeSave({ version: 1, completed: true, checkpoint: cp, bestScore: 2400 });
  assert.equal(completed.completed, true);
  assert.equal(completed.checkpoint, null);
  assert.equal(canContinue(completed), false);

  // Corrupt / wrong-version / invalid-wave saves are rejected.
  assert.equal(sanitizeSave({ version: 2, completed: false, checkpoint: cp }), null);
  assert.equal(parseSave('{oops'), null);
  assert.equal(parseSave(''), null);
  assert.equal(sanitizeSave({ version: 1, completed: false, checkpoint: { ...cp, waveIndex: 9 } }), null);
  assert.equal(canContinue(sanitizeSave({ version: 1, completed: false, checkpoint: { ...cp, waveIndex: 9 } })), false);
  // An empty in-progress save without a checkpoint is valid but cannot continue.
  assert.equal(canContinue(sanitizeSave({ version: 1, completed: false, checkpoint: null })), false);
});

test('save store persists checkpoints, writes completion and clears corrupt data', () => {
  const storage = createMemoryStorage();
  const store = new SaveStore(storage, { waveCount: MISSION_WAVES.length });
  assert.equal(store.load(), null);

  const checkpoint = {
    waveIndex: 2,
    health: 45,
    energy: 70,
    shield: 20,
    elapsed: 88.5,
    enemiesDefeated: 5,
    defeatedScore: 650,
  };
  const saved = store.save({ version: SAVE_VERSION, completed: false, checkpoint, bestScore: 0, lastResult: null });
  assert.equal(saved.checkpoint.waveIndex, 2);
  assert.ok(storage.map.has(SAVE_KEY));

  const reloaded = new SaveStore(storage, { waveCount: 3 }).load();
  assert.equal(canContinue(reloaded), true);
  assert.equal(reloaded.checkpoint.waveIndex, 2);
  assert.equal(reloaded.checkpoint.defeatedScore, 650);

  // Victory replaces the checkpoint with completion data and best score.
  const finished = store.save({
    ...reloaded,
    completed: true,
    checkpoint: null,
    bestScore: 2140,
    lastResult: { outcome: 'victory', timeSeconds: 95.2, enemiesDefeated: 8, healthRemaining: 60, score: 2140 },
  });
  assert.equal(finished.completed, true);
  assert.equal(canContinue(finished), false);
  const afterVictory = new SaveStore(storage, { waveCount: 3 }).load();
  assert.equal(afterVictory.bestScore, 2140);
  assert.equal(afterVictory.lastResult.outcome, 'victory');
  assert.equal(canContinue(afterVictory), false);

  // Corrupted save data is ignored and removed from storage.
  storage.setItem(SAVE_KEY, '{"version":1,"completed":false,"checkpoint":{"waveIndex":"bad"}}');
  const corruptStore = new SaveStore(storage, { waveCount: 3 });
  assert.equal(corruptStore.load(), null);
  assert.match(corruptStore.warning, /invalid/i);
  assert.equal(storage.map.has(SAVE_KEY), false);

  // Storage that refuses writes still keeps the session alive.
  const blocked = new SaveStore(createMemoryStorage({ failWrites: true }), { waveCount: 3 });
  const sessionSave = blocked.save({ version: 1, completed: false, checkpoint: { ...checkpoint, waveIndex: 0 } });
  assert.equal(sessionSave.checkpoint.waveIndex, 0);
  assert.match(blocked.warning, /refused to store/i);

  // Missing storage is reported honestly.
  const none = new SaveStore(null, { waveCount: 3 });
  assert.equal(none.load(), null);
  const offline = none.save({ version: 1, completed: false, checkpoint });
  assert.equal(canContinue(offline), true);
  assert.match(none.warning, /storage is unavailable/i);
});

// ---------------------------------------------------------------------------
// URL options
// ---------------------------------------------------------------------------

test('preview options parse quality, renderer, adaptive and debug switches', () => {
  assert.deepEqual(parseOptions(''), {
    quality: null,
    renderer: 'auto',
    adaptive: true,
    debug: null,
  });
  const forced = parseOptions('?quality=low&renderer=2d&adaptive=0&debug=character');
  assert.equal(forced.quality, 'low');
  assert.equal(forced.renderer, '2d');
  assert.equal(forced.adaptive, false);
  assert.equal(forced.debug, 'character');
  assert.equal(parseOptions('?debug=stats').debug, 'stats');
  assert.equal(parseOptions('?debug=1').debug, 'stats');
  assert.equal(parseOptions('?debug=all').debug, 'stats');
  assert.equal(parseOptions('?debug=other').debug, null);
  assert.equal(parseOptions('?quality=ultra').quality, null);
  assert.equal(parseOptions('?quality=HIGH').quality, 'high');
  assert.equal(parseOptions('?renderer=webgpu').renderer, 'auto');
});
