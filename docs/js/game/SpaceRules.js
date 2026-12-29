/**
 * INCURSION 2227 — Phase 3 orbital warfare rules (pure, DOM/Three-free).
 * Missions 07 (TIDAL GAUNTLET) and 08 (ECLIPSE LINE) fly STRATOS-X1 in low
 * orbit against five enemy classes with six space-combat systems.
 */
import { clamp } from './Collision.js';
import { startPoint } from './Campaign.js';

export const SPACE_CHAPTERS = Object.freeze([6, 7]);
export const SPACE_STAGE_COUNT = 4;

/** Enemy classes. Motion values are presentation hints used by SpaceSession. */
export const SPACE_ENEMIES = Object.freeze({
  VIPER: Object.freeze({
    label: 'VIPER', role: 'Interceptor', hp: 70, score: 180, radius: 1.15, damage: 10,
    range: 104, oscillate: 34, weave: 0.31, wave: 0.61, orbit: 0.87, orbitAmp: 36,
    fireEvery: 5.2, shots: 1, color: 0xff5a2a,
  }),
  WRAITH: Object.freeze({
    label: 'WRAITH', role: 'Flanker', hp: 95, score: 240, radius: 1.25, damage: 12,
    range: 124, oscillate: 42, weave: 0.46, wave: 0.83, orbit: 1.12, orbitAmp: 44,
    fireEvery: 4.8, shots: 1, color: 0x9b6bff,
  }),
  BASTION: Object.freeze({
    label: 'BASTION', role: 'Weapons platform', hp: 230, score: 420, radius: 2.5, damage: 16,
    range: 150, oscillate: 0, weave: 0.09, wave: 0.15, orbit: 0.32, orbitAmp: 0,
    fireEvery: 4.2, shots: 2, color: 0xffb347,
  }),
  REAPER: Object.freeze({
    label: 'REAPER', role: 'Heavy gunship', hp: 310, score: 620, radius: 2.1, damage: 20,
    range: 138, oscillate: 22, weave: 0.24, wave: 0.39, orbit: 0.58, orbitAmp: 18,
    fireEvery: 4.4, shots: 2, color: 0xff2d55,
  }),
  ECLIPSE: Object.freeze({
    label: 'ECLIPSE', role: 'Mothership', hp: 540, score: 1100, radius: 2.7, damage: 24,
    range: 118, oscillate: 38, weave: 0.52, wave: 0.71, orbit: 0.98, orbitAmp: 40,
    fireEvery: 3.8, shots: 2, color: 0xe6e9ff,
  }),
});
export const SPACE_ENEMY_CLASSES = Object.freeze(Object.keys(SPACE_ENEMIES));

/** Six space-combat systems: three selectable guns, missile, shield, quantum drive. */
export const SPACE_WEAPONS = Object.freeze([
  Object.freeze({ id: 'pulse', key: '1', slot: 0, name: 'Pulse Cannon', damage: 8, cooldown: 0.12, energy: 0, radius: 0.22, hint: 'Rapid fire; forgiving aim cone.' }),
  Object.freeze({ id: 'rail', key: '2', slot: 1, name: 'Rail Lance', damage: 34, cooldown: 0.85, energy: 10, radius: 0.13, hint: 'Heavy slug; tight aim or a full lock.' }),
  Object.freeze({ id: 'arc', key: '3', slot: 2, name: 'Arc Nova', damage: 22, cooldown: 1.3, energy: 16, radius: 0.42, hint: 'Wide energy sweep; hits clustered targets.' }),
  Object.freeze({ id: 'missile', key: 'Q', slot: -1, name: 'Homing Salvo', damage: 76, cooldown: 4.5, energy: 18, requiresLock: true, hint: 'Fire at full lock; homes on the target.' }),
  Object.freeze({ id: 'shield', key: 'E', slot: -1, name: 'Ion Shield', damage: 0, cooldown: 0, energy: 0, hold: true, hint: 'Hold to absorb damage while charge lasts.' }),
  Object.freeze({ id: 'drive', key: 'Shift', slot: -1, name: 'Quantum Drive', damage: 0, cooldown: 0, energy: 21, perSecond: true, hint: 'Spend charge for a fast boost.' }),
]);
export const SPACE_GUNS = Object.freeze(SPACE_WEAPONS.filter((weapon) => weapon.slot >= 0));

const GAUNTLET_STAGES = [
  { title: 'Viper screen', name: 'Break the Viper picket', brief: 'Digit1/2/3 pick Pulse, Rail or Arc. Hold fire on the reticle to lock.', enemies: ['VIPER', 'VIPER', 'VIPER'] },
  { title: 'Wraith crossfire', name: 'Destroy the Wraith flankers', brief: 'Wraiths weave across the bow. Bank with A/D and keep them in the reticle.', enemies: ['WRAITH', 'WRAITH', 'WRAITH'] },
  { title: 'Bastion batteries', name: 'Silence the Bastion batteries', brief: 'Protect Helix. Shield the red bolts and break both Bastions with Rail and missiles.', enemies: ['BASTION', 'BASTION'] },
  { title: 'Reaper breakthrough', name: 'Break the Reaper picket', brief: 'A Reaper gunship leads two Vipers. Finish it to open the orbital lane.', enemies: ['REAPER', 'VIPER', 'VIPER'] },
];

const ECLIPSE_STAGES = [
  { title: 'Outer picket', name: 'Clear the outer picket', brief: 'Vipers and a Wraith screen the Eclipse line. Spend charge carefully.', enemies: ['VIPER', 'VIPER', 'WRAITH'] },
  { title: 'Bastion wall', name: 'Break the Bastion wall', brief: 'Two Bastions anchor the formation. Hold E to absorb their bursts.', enemies: ['BASTION', 'WRAITH', 'VIPER', 'VIPER'] },
  { title: 'Reaper wing', name: 'Destroy the Reaper wing', brief: 'Reapers close to mid range. Arc Nova sweeps their escorts.', enemies: ['REAPER', 'REAPER'] },
  { title: 'Eclipse', name: 'Breach the mothership', brief: 'Break the batteries and generators. Thrust through the trench, destroy the reactor and reverse out.', enemies: ['ECLIPSE'] },
];

export const SPACE_MISSIONS = Object.freeze({
  6: Object.freeze({ chapter: 6, id: 7, name: 'TIDAL GAUNTLET', altitude: 460000, stages: Object.freeze(GAUNTLET_STAGES.map(Object.freeze)) }),
  7: Object.freeze({ chapter: 7, id: 8, name: 'ECLIPSE LINE', altitude: 510000, stages: Object.freeze(ECLIPSE_STAGES.map(Object.freeze)) }),
});

export function spaceMission(chapter) {
  return SPACE_MISSIONS[chapter] || SPACE_MISSIONS[6];
}

export function spaceStageCount(chapter) {
  return spaceMission(chapter).stages.length;
}

export function spaceStageEnemies(chapter, stage) {
  return spaceMission(chapter).stages[clamp(stage, 0, spaceStageCount(chapter) - 1)].enemies;
}

export function spaceTotalTargets(chapter) {
  return spaceMission(chapter).stages.reduce((sum, stage) => sum + stage.enemies.length, 0);
}

export function spaceEnemyHp(type) {
  return SPACE_ENEMIES[type]?.hp ?? 60;
}

export function spaceEnemyScore(type) {
  return SPACE_ENEMIES[type]?.score ?? 100;
}

/** Largest hit radius accepted by the current weapon (Arc Nova sweeps wide). */
export function spaceWeaponById(id) {
  return SPACE_WEAPONS.find((weapon) => weapon.id === id) || SPACE_WEAPONS[0];
}

export function spaceWeaponForSlot(slot) {
  return SPACE_GUNS[clamp(Math.round(slot) || 0, 0, SPACE_GUNS.length - 1)];
}

/**
 * Flight state for a checkpoint. Mirrors flightState's fields so FlightPhysics.fly
 * and the shared HUD can drive it directly.
 */
export function spaceState(chapter, stage = 0, { health = 100 } = {}) {
  const count = spaceStageCount(chapter);
  const safeStage = clamp(Number.isInteger(stage) ? stage : 0, 0, count - 1);
  const altitude = spaceMission(chapter).altitude;
  return {
    stage: safeStage,
    altitude,
    speed: 215,
    throttle: 0.72,
    pitch: 0,
    yaw: 0,
    bank: 0,
    x: 0,
    z: 0,
    climb: 0,
    charge: 100,
    hull: clamp(Number(health) || 0, 65, 100),
    shield: 50,
    shieldOn: false,
    ignition: 3,
    powered: true,
    gear: 0,
    airborne: true,
    auto: false,
    impact: 0,
    kills: 0,
  };
}

export function spaceStageComplete(chapter, stage, stageKills) {
  return stageKills >= spaceStageEnemies(chapter, stage).length;
}

/** Remaining targets across the current stage and everything after it. */
export function spaceRemaining(chapter, stage, stageKills) {
  const stages = spaceMission(chapter).stages;
  let remaining = 0;
  for (let i = stage; i < stages.length; i++) {
    const born = i === stage ? Math.max(0, stageKills) : 0;
    remaining += Math.max(0, stages[i].enemies.length - born);
  }
  return remaining;
}

export function spaceScore(defeatedScore, hull) {
  return Math.max(0, Math.round(Math.max(0, defeatedScore) + Math.max(0, hull) * 5));
}

/** Builds the checkpoint payload for a stage entry. */
export function spaceCheckpoint(chapter, stage, { health = 100, elapsed = 0 } = {}) {
  const stages = spaceMission(chapter).stages;
  const safeStage = clamp(Number.isInteger(stage) ? stage : 0, 0, stages.length - 1);
  let defeatedScore = 0;
  let enemiesDefeated = 0;
  for (let i = 0; i < safeStage; i++) {
    for (const type of stages[i].enemies) {
      defeatedScore += spaceEnemyScore(type);
      enemiesDefeated += 1;
    }
  }
  return {
    ...startPoint(chapter, safeStage),
    altitude: spaceMission(chapter).altitude,
    health: clamp(Number(health) || 0, 65, 100),
    elapsed,
    enemiesDefeated,
    defeatedScore,
  };
}

// Relative to the formation. Hard limits keep targets in the forward hemisphere.
export function manoeuvre(m, controls, dt) {
  const damping = Math.exp(-(controls.stop ? 9 : m.assisted ? 3 : 0) * dt);
  const thrust = (controls.boost ? 105 : 54) * dt;
  for (let i = 0; i < 3; i++) {
    const axis = i === 0 ? controls.strafe : i === 1 ? controls.lift : controls.throttle;
    const v = clamp(m.velocity[i] * damping + (controls.stop ? 0 : axis * thrust), -38, 38);
    const next = m.offset[i] + v * dt;
    m.offset[i] = clamp(next, i === 2 ? -35 : -18, i === 2 ? 54 : 18);
    m.velocity[i] = next === m.offset[i] ? v : 0;
  }
}

export const ECLIPSE_PARTS = Object.freeze([
  { label: 'Port battery', x: -24, y: 3, z: -55, floor: 0.84 },
  { label: 'Starboard battery', x: 24, y: 3, z: -55, floor: 0.68 },
  { label: 'Port generator', x: -10, y: -3, z: -45, floor: 0.52 },
  { label: 'Starboard generator', x: 10, y: -3, z: -45, floor: 0.36 },
  { label: 'Reactor', x: 0, y: 0, z: -7, floor: 0 },
]);

export function eclipsePhase(part, offset) {
  if (part < 4) return 'defence';
  if (part === 4) return offset[2] >= 33 && Math.hypot(offset[0], offset[1]) < 11 ? 'reactor' : 'approach';
  return offset[2] > 0 ? 'escape' : 'clear';
}
