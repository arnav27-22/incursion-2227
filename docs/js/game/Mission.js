/**
 * INCURSION 2227 — "FIRST CONTACT" mission rules.
 * Three waves defend a fictional research headquarters. Pure state, no DOM.
 */
import { clamp } from './Collision.js';
import { DRONE_SPECS } from './DroneBrain.js';

export const MISSION_NAME = 'FIRST CONTACT';
export const MISSION_TIME_BONUS_WINDOW = 300;
export const HEALTH_SCORE_MULTIPLIER = 5;
export const TIME_BONUS_PER_SECOND = 2;

/**
 * Spawn coordinates are in open streets/plaza around the HQ so drones never
 * materialise inside solid buildings. Different `from` labels give each wave
 * a distinct attack direction.
 */
export const MISSION_WAVES = Object.freeze([
  Object.freeze({
    index: 0,
    label: 'WAVE 1',
    title: 'Open assault',
    brief: 'Two Incursion Drones converging from the north gate and the east flank.',
    enemies: Object.freeze([
      Object.freeze({ type: 'basic', from: 'north', x: -3, y: 4.5, z: 1 }),
      Object.freeze({ type: 'basic', from: 'east', x: 24, y: 4.6, z: -8 }),
    ]),
  }),
  Object.freeze({
    index: 1,
    label: 'WAVE 2',
    title: 'Three-axis pressure',
    brief: 'Three drones attack from the south, east and west flanks.',
    enemies: Object.freeze([
      Object.freeze({ type: 'basic', from: 'south', x: 0, y: 4.9, z: -41 }),
      Object.freeze({ type: 'basic', from: 'east', x: 25, y: 4.5, z: -2 }),
      Object.freeze({ type: 'basic', from: 'west', x: -25, y: 4.7, z: -2 }),
    ]),
  }),
  Object.freeze({
    index: 2,
    label: 'WAVE 3',
    title: 'Reinforced core',
    brief: 'A reinforced drone leads two escorts. Break the core.',
    enemies: Object.freeze([
      Object.freeze({ type: 'reinforced', from: 'north', x: 0, y: 5.2, z: 6 }),
      Object.freeze({ type: 'basic', from: 'west', x: -25, y: 4.6, z: -32 }),
      Object.freeze({ type: 'basic', from: 'east', x: 25, y: 4.8, z: -32 }),
    ]),
  }),
]);

export function totalEnemiesInWaves(waves = MISSION_WAVES) {
  return waves.reduce((sum, wave) => sum + wave.enemies.length, 0);
}

/**
 * Calculated mission score. Every term is shown in the results screen.
 *   enemy score + remaining health × 5 + max(0, 300 − floor(seconds)) × 2
 */
export function computeScore({ defeatedScore = 0, healthRemaining = 0, elapsedSeconds = 0 } = {}) {
  const base = Math.max(0, Number(defeatedScore) || 0);
  const health = clamp(Number(healthRemaining) || 0, 0, 100);
  const seconds = Math.max(0, Number(elapsedSeconds) || 0);
  const healthBonus = Math.round(health * HEALTH_SCORE_MULTIPLIER);
  const timeBonus =
    Math.max(0, MISSION_TIME_BONUS_WINDOW - Math.floor(seconds)) * TIME_BONUS_PER_SECOND;
  return Math.floor(base + healthBonus + timeBonus);
}

export function formatMissionTime(seconds) {
  const safe = Math.max(0, Number(seconds) || 0);
  const whole = Math.floor(safe);
  const minutes = Math.floor(whole / 60);
  const rest = whole % 60;
  return `${String(minutes).padStart(2, '0')}:${String(rest).padStart(2, '0')}`;
}

export class MissionState {
  constructor(waves = MISSION_WAVES) {
    this.waves = waves;
    this.reset();
  }

  reset() {
    this.waveIndex = 0;
    this.elapsed = 0;
    this.enemiesDefeated = 0;
    this.reinforcements = 0;
    this.defeatedScore = 0;
    this.state = 'active';
    this.waveJustChanged = false;
  }

  get wave() {
    return this.waves[this.waveIndex];
  }

  get waveCount() {
    return this.waves.length;
  }

  get waveNumber() {
    return this.waveIndex + 1;
  }

  get totalEnemies() {
    return totalEnemiesInWaves(this.waves) + (this.reinforcements || 0);
  }

  get isVictory() {
    return this.state === 'victory';
  }

  get isDefeat() {
    return this.state === 'defeat';
  }

  get isActive() {
    return this.state === 'active';
  }

  /** Restores an in-progress wave checkpoint. Returns true when valid. */
  restoreCheckpoint(checkpoint) {
    const waveIndex = Number(checkpoint?.waveIndex);
    if (!Number.isInteger(waveIndex) || waveIndex < 0 || waveIndex >= this.waves.length) {
      return false;
    }
    this.waveIndex = waveIndex;
    this.elapsed = Math.max(0, Number(checkpoint.elapsed) || 0);
    this.enemiesDefeated = Math.max(0, Math.floor(Number(checkpoint.enemiesDefeated) || 0));
    this.defeatedScore = Math.max(0, Math.floor(Number(checkpoint.defeatedScore) || 0));
    this.state = 'active';
    this.waveJustChanged = false;
    return true;
  }

  advance(dt) {
    if (!this.isActive) return;
    const step = clamp(Number.isFinite(dt) ? dt : 0, 0, 0.1);
    this.elapsed += step;
  }

  recordKill(type) {
    const spec = DRONE_SPECS[type] || DRONE_SPECS.basic;
    this.enemiesDefeated += 1;
    this.defeatedScore += spec.score;
    return spec.score;
  }

  fail() {
    if (!this.isActive) return;
    this.state = 'defeat';
  }

  /**
   * Called by the game once every spawned drone in the current wave is dead.
   * Returns { waveCompleted, nextWaveIndex, victory }.
   */
  completeWave() {
    if (!this.isActive) {
      return { waveCompleted: false, nextWaveIndex: this.waveIndex, victory: this.isVictory };
    }
    const completed = this.waveIndex;
    if (this.waveIndex >= this.waves.length - 1) {
      this.state = 'victory';
      return { waveCompleted: true, nextWaveIndex: completed, victory: true };
    }
    this.waveIndex += 1;
    this.waveJustChanged = true;
    return { waveCompleted: true, nextWaveIndex: this.waveIndex, victory: false };
  }

  /** Persistent checkpoint payload for the start of the current wave. */
  makeCheckpoint(playerSnapshot = {}) {
    return {
      waveIndex: this.waveIndex,
      health: clamp(Number(playerSnapshot.health) || 0, 0, 100),
      energy: clamp(Number(playerSnapshot.energy) || 0, 0, 100),
      shield: clamp(Number(playerSnapshot.shield) || 0, 0, 50),
      elapsed: this.elapsed,
      enemiesDefeated: this.enemiesDefeated,
      defeatedScore: this.defeatedScore,
    };
  }

  buildResult({ healthRemaining = 0 } = {}) {
    const health = clamp(Number(healthRemaining) || 0, 0, 100);
    return {
      outcome: this.isVictory ? 'victory' : 'defeat',
      timeSeconds: this.elapsed,
      enemiesDefeated: this.enemiesDefeated,
      healthRemaining: health,
      score: computeScore({
        defeatedScore: this.defeatedScore,
        healthRemaining: health,
        elapsedSeconds: this.elapsed,
      }),
      defeatedScore: this.defeatedScore,
      healthBonus: Math.round(health * HEALTH_SCORE_MULTIPLIER),
      timeBonus:
        Math.max(0, MISSION_TIME_BONUS_WINDOW - Math.floor(this.elapsed)) * TIME_BONUS_PER_SECOND,
    };
  }
}
