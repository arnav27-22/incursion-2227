/**
 * INCURSION 2227 — Phase 4 "TWO EARTHS" stabilisation rules (pure).
 * Chapter 8 / Mission 09: a 75-second orbital stabilisation run. Three rift
 * anchors must be held in the reticle while firing. Success closes the rift;
 * running out of time collapses both Earths; losing the hull is a separate
 * defeat. No DOM or Three.js imports.
 */
import { clamp } from './Collision.js';
import { startPoint } from './Campaign.js';

export const STABILISE_CHAPTER = 8;
export const STABILISE_ALTITUDE = 520000;
export const STABILISE_DURATION = 75;
export const STABILISE_ANCHORS = 3;
export const STABILISE_HOLD = 4.2;
export const STABILISE_STAGE_COUNT = STABILISE_ANCHORS;
export const STABILISE_TITLES = Object.freeze([
  'Anchor A · North rift',
  'Anchor B · Equatorial seam',
  'Anchor C · Mirror core',
]);
export const STABILISE_BRIEFS = Object.freeze([
  'Fire on the carrier. Steer into its core, then hold fire on the anchor.',
  'New carrier inbound. Collect its core and link the second anchor.',
  'Break the last carrier. Bring the final core to the mirror anchor.',
]);

export function stabiliseState(stage = 0, { health = 100, savedAnchors = 0 } = {}) {
  const safeStage = clamp(Number.isInteger(stage) ? stage : 0, 0, STABILISE_STAGE_COUNT - 1);
  return {
    stage: safeStage,
    altitude: STABILISE_ALTITUDE,
    speed: 220,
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
    anchors: clamp(Math.max(safeStage, Number(savedAnchors) || 0), 0, STABILISE_ANCHORS),
  };
}

/** Creates a mutable run state used by the session and tests. */
export function createStabiliseRun(stage = 0, { difficulty = "standard" } = {}) {
  const safeStage = clamp(Number.isInteger(stage) ? stage : 0, 0, STABILISE_STAGE_COUNT - 1);
  return {
    stage: safeStage,
    anchors: safeStage,
    progress: 0,
    timeLeft: difficulty === "cadet" ? 100 : STABILISE_DURATION,
    outcome: null,
  };
}

/**
 * Advances the 75-second stabilisation clock.
 * Returns null, 'anchor' (one anchor just locked), or a terminal outcome:
 * 'stabilised' (success) or 'collapse' (timeout failure).
 */
export function stepStabilise(run, dt, { aligned = false, firing = false, overdrive = false } = {}) {
  if (!run || run.outcome) return run?.outcome ?? null;
  const step = clamp(Number(dt) || 0, 0, 0.1);
  run.timeLeft = Math.max(0, run.timeLeft - step);
  if (aligned && firing) {
    run.progress = Math.min(1, run.progress + step * (overdrive && run.stage === 2 ? 1.75 : 1) / STABILISE_HOLD);
    if (run.progress >= 1) {
      run.progress = 0;
      run.anchors += 1;
      if (run.anchors >= STABILISE_ANCHORS) {
        run.outcome = 'stabilised';
        return run.outcome;
      }
      run.stage = Math.min(STABILISE_STAGE_COUNT - 1, run.anchors);
      return 'anchor';
    }
  } else {
    run.progress = Math.max(0, run.progress - step * 0.35);
  }
  if (run.timeLeft <= 0) {
    run.outcome = 'collapse';
    return run.outcome;
  }
  return null;
}

/** Marks a hull loss; only meaningful while the run is not yet resolved. */
export function stabiliseLost(run) {
  if (!run || run.outcome) return run?.outcome ?? null;
  run.outcome = 'lost';
  return run.outcome;
}

/** Final score: anchors + remaining time + hull, all shown on results. */
export function stabiliseScore({ anchors = 0, timeLeft = 0, hull = 0 } = {}) {
  return Math.max(0, Math.round(
    Math.max(0, anchors) * 420 + Math.max(0, timeLeft) * 8 + Math.max(0, hull) * 4,
  ));
}

export function stabiliseCheckpoint(stage, { health = 100, elapsed = 0 } = {}) {
  const safeStage = clamp(Number.isInteger(stage) ? stage : 0, 0, STABILISE_STAGE_COUNT - 1);
  return {
    ...startPoint(STABILISE_CHAPTER, safeStage),
    altitude: STABILISE_ALTITUDE,
    health: clamp(Number(health) || 0, 65, 100),
    elapsed,
    enemiesDefeated: safeStage,
    defeatedScore: safeStage * 420,
  };
}

/** Pursuit, magnetic capture and beam range in a moving frame. The core
 * waits for the pilot, so losing the target never consumes a finite drop.
 */
export function coreEncounter() {
  return { hits: 8, distance: 125, captured: false, range: 160, attack: 4 };
}

export function approachCore(core, dt, aligned, speed, shot) {
  if (!aligned) return;
  const travel = Math.max(0, speed) * dt * 0.16;
  if (core.hits > 0) {
    if (shot && --core.hits === 0) return 'destroyed';
  } else if (!core.captured) {
    core.distance = Math.max(0, core.distance - travel);
    if (!core.distance) {
      core.captured = true;
      return 'collected';
    }
  } else core.range = Math.max(90, core.range - travel);
}
