/**
 * INCURSION 2227 — Phase 3 orbital combat rules (pure, DOM/Three-free).
 * Chapter 5 "ORBITAL INTERCEPT": four stages flying STRATOS-X1 in low orbit
 * against the incursion carrier screen — two interceptor waves, then two shield
 * nodes and finally the carrier core.
 */
import { clamp } from './Collision.js';

export const ORBIT_CHAPTER = 5;
export const ORBIT_ALTITUDE = 420000;
export const ORBIT_STAGE_COUNT = 4;
export const ORBIT_INTERCEPTORS = 5;
export const ORBIT_CORES = 3;
export const ORBIT_TOTAL = ORBIT_INTERCEPTORS + ORBIT_CORES;
/** Cumulative interceptor kills required to finish stages 0 and 1. */
export const ORBIT_KILL_GOALS = Object.freeze([2, 5, 5, 5]);
/** Cumulative carrier cores required to finish stages 2 and 3. */
export const ORBIT_CORE_GOALS = Object.freeze([0, 0, 2, 3]);
export const ORBIT_STAGE_TITLES = Object.freeze([
  'Orbital approach', 'Picket line', 'Shield nodes', 'Core strike',
]);
export const ORBIT_STAGE_NAMES = Object.freeze([
  'Break the picket line', 'Clear the carrier screen', 'Destroy the shield nodes', 'Destroy the carrier core',
]);
export const ORBIT_STAGE_BRIEFS = Object.freeze([
  'W / S throttle · arrows pitch · A / D bank · Shift boost',
  'Hold the fighter in the reticle to lock · fire · Q missile · E shield',
  'Two glowing shield nodes sit on the carrier bow. Line up and fire, or spend a Q missile on a full lock.',
  'The core is exposed. Break it before the carrier can jump.',
]);

/**
 * Pure orbital flight state for a checkpoint stage.
 * `savedKills` is the cumulative interceptor count from a checkpoint; it is
 * floored to the stage's entry value and capped at the total interceptor count.
 */
export function orbitalState(stage = 0, { health = 100, savedKills = 0 } = {}) {
  const safeStage = clamp(Number.isInteger(stage) ? stage : 0, 0, ORBIT_STAGE_COUNT - 1);
  const kills = Math.min(ORBIT_INTERCEPTORS, Math.max(Number(savedKills) || 0, safeStage >= 2 ? ORBIT_KILL_GOALS[1] : safeStage === 1 ? ORBIT_KILL_GOALS[0] : 0));
  const cores = safeStage >= 3 ? ORBIT_CORE_GOALS[2] : 0;
  return {
    stage: safeStage,
    altitude: ORBIT_ALTITUDE,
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
    kills,
    cores,
  };
}

/** True once the stage objective has been met. */
export function orbitalStageComplete(stage, kills, cores) {
  if (stage === 0 || stage === 1) return kills >= ORBIT_KILL_GOALS[stage];
  if (stage === 2) return cores >= ORBIT_CORE_GOALS[2];
  return cores >= ORBIT_CORE_GOALS[3];
}

/** Remaining hostile count for the HUD (interceptors + carrier cores). */
export function orbitalRemaining(kills, cores) {
  return Math.max(0, ORBIT_TOTAL - Math.max(0, kills) - Math.max(0, cores));
}

/** Score arithmetic shared by checkpoint and final result. */
export function orbitalScore(kills, cores, hull) {
  return Math.max(0, Math.round(Math.max(0, kills) * 240 + Math.max(0, cores) * 500 + Math.max(0, hull) * 5));
}
