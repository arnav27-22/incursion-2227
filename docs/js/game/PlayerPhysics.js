/**
 * INCURSION 2227 — deterministic player movement physics.
 * XZ circle-vs-box collisions, jumping/gravity, acceleration, sprint and dodge.
 * World-space movement input is supplied by the controller; this module has no
 * DOM/Three.js dependency so it can be unit-tested in Node.
 */
import { clamp, resolveCircleAabb } from './Collision.js';
import { PLAYER_STATS } from './PlayerState.js';

const flatFloor = () => 0;

/** Directional impulse applied only to penetrating hits, before collision resolution. */
export function applyKnockback(state, fromX, fromZ, damage) {
  const dx = state.x - fromX;
  const dz = state.z - fromZ;
  const distance = Math.hypot(dx, dz);
  if (!(distance > 1e-5) || !(damage > 0)) return;
  const impulse = Math.min(2.8, damage * .16) / distance;
  state.vx += dx * impulse;
  state.vz += dz * impulse;
}

export const PLAYER_RADIUS = 0.42;
export const ARENA_HALF = 59;
export const PHYSICS_DEFAULTS = Object.freeze({
  gravity: 21,
  jumpVelocity: 7.4,
  groundAccel: 30,
  groundDecel: 26,
  airControl: 0.45,
  dodgeSpeed: 12.5,
  dodgeDuration: 0.22,
  dodgeCooldown: 0.85,
  dodgeInvulnerability: 0.34,
});

export function createPlayerPhysicsState() {
  return {
    x: 0,
    y: 0,
    z: -17,
    vx: 0,
    vy: 0,
    vz: 0,
    grounded: true,
    dodgeTimer: 0,
    dodgeCooldown: 0,
    invulnerableTimer: 0,
    landedImpact: 0,
    hitWall: false,
    dodgeCount: 0,
  };
}

export function resetPlayerPhysics(state, { x = 0, y = 0, z = -17 } = {}) {
  state.x = x;
  state.y = y;
  state.z = z;
  state.vx = 0;
  state.vy = 0;
  state.vz = 0;
  state.grounded = true;
  state.dodgeTimer = 0;
  state.dodgeCooldown = 0;
  state.invulnerableTimer = 0;
  state.landedImpact = 0;
  state.hitWall = false;
  return state;
}

/**
 * Advances one fixed simulation step.
 * input: { moveX, moveZ, sprint, jump, dodge, dodgeX, dodgeZ }
 *   moveX/moveZ are world-space intent on the XZ plane (not camera-relative).
 * options: { colliders, arenaHalf, radius, surfaceHeightAt, stats, constants }
 */
export function stepPlayerPhysics(state, input, dt, options = {}) {
  const stats = options.stats || PLAYER_STATS;
  const c = options.constants || PHYSICS_DEFAULTS;
  const radius = options.radius ?? PLAYER_RADIUS;
  const arenaHalf = options.arenaHalf ?? ARENA_HALF;
  const colliders = options.colliders || [];
  const surfaceHeightAt =
    typeof options.surfaceHeightAt === 'function' ? options.surfaceHeightAt : flatFloor;
  const step = clamp(Number.isFinite(dt) ? dt : 0, 0, 0.05);

  state.hitWall = false;
  state.landedImpact = 0;
  state.dodgeCooldown = Math.max(0, state.dodgeCooldown - step);
  state.invulnerableTimer = Math.max(0, state.invulnerableTimer - step);

  const rawX = Number(input?.moveX) || 0;
  const rawZ = Number(input?.moveZ) || 0;
  const intentLength = Math.hypot(rawX, rawZ);
  let dirX = 0;
  let dirZ = 0;
  let strength = 0;
  if (intentLength > 0.001) {
    strength = Math.min(1, intentLength);
    dirX = rawX / intentLength;
    dirZ = rawZ / intentLength;
  }

  // Dodge burst gives brief invulnerability and overrides normal acceleration.
  if (input?.dodge && state.dodgeCooldown <= 0 && state.grounded && state.dodgeTimer <= 0) {
    let dodgeDirX = Number(input.dodgeX) || 0;
    let dodgeDirZ = Number(input.dodgeZ) || 0;
    if (Math.hypot(dodgeDirX, dodgeDirZ) < 0.01) {
      dodgeDirX = dirX;
      dodgeDirZ = dirZ;
    }
    const len = Math.hypot(dodgeDirX, dodgeDirZ) || 1;
    state.vx = (dodgeDirX / len) * c.dodgeSpeed;
    state.vz = (dodgeDirZ / len) * c.dodgeSpeed;
    state.dodgeTimer = c.dodgeDuration;
    state.dodgeCooldown = c.dodgeCooldown;
    state.invulnerableTimer = c.dodgeInvulnerability;
    state.dodgeCount += 1;
  }

  const maxSpeed = (input?.sprint ? stats.sprintSpeed : stats.walkSpeed) * strength;
  const desiredVx = dirX * maxSpeed;
  const desiredVz = dirZ * maxSpeed;

  if (state.dodgeTimer > 0) {
    state.dodgeTimer = Math.max(0, state.dodgeTimer - step);
  } else {
    const hasInput = strength > 0.01;
    const rate = hasInput ? c.groundAccel : c.groundDecel;
    const control = state.grounded ? 1 : c.airControl;
    // Limit total acceleration rather than allowing faster diagonal starts.
    const dx = desiredVx - state.vx;
    const dz = desiredVz - state.vz;
    const blend = Math.min(1, rate * control * step / (Math.hypot(dx, dz) || 1));
    state.vx += dx * blend;
    state.vz += dz * blend;
  }

  // Jump only from grounded state; no double jump.
  if (input?.jump && state.grounded) {
    state.vy = c.jumpVelocity;
    state.grounded = false;
  }

  // Horizontal integration + collisions, run twice so corners resolve cleanly.
  state.x += state.vx * step;
  state.z += state.vz * step;

  for (let pass = 0; pass < 2; pass += 1) {
    for (const box of colliders) {
      // Ignore low kerbs/props that player can step over (height <= 0.35 m).
      if (box.label === "vault" && state.y >= box.maxY - .12) continue;
      if ((box.minY ?? 0) > state.y + 1.94 || (box.maxY ?? 6) <= 0.35) continue;
      const hit = resolveCircleAabb(state, radius, box);
      if (!hit) continue;
      state.hitWall = true;
      if (hit === 'x+' || hit === 'x-') state.vx = 0;
      if (hit === 'z+' || hit === 'z-') state.vz = 0;
    }
  }

  const limit = arenaHalf - radius;
  if (state.x < -limit) {
    state.x = -limit;
    if (state.vx < 0) state.vx = 0;
    state.hitWall = true;
  } else if (state.x > limit) {
    state.x = limit;
    if (state.vx > 0) state.vx = 0;
    state.hitWall = true;
  }
  if (state.z < -limit) {
    state.z = -limit;
    if (state.vz < 0) state.vz = 0;
    state.hitWall = true;
  } else if (state.z > limit) {
    state.z = limit;
    if (state.vz > 0) state.vz = 0;
    state.hitWall = true;
  }

  // Vertical integration with a flat/elevated floor lookup.
  const ground = surfaceHeightAt(state.x, state.z);
  if (state.grounded && state.vy <= 0) {
    if (Math.abs(ground - state.y) <= 0.3) {
      state.y = ground;
      state.vy = 0;
      state.grounded = true;
    } else if (ground > state.y + 0.3) {
      // Wall-like step: stay at current height (no climbing onto roofs).
      state.grounded = true;
      state.vy = 0;
    } else {
      // Walked off a raised surface.
      state.grounded = false;
    }
  }

  if (!state.grounded || state.vy > 0) {
    state.y += (state.vy - .5 * c.gravity * step) * step;
    state.vy -= c.gravity * step;
    if (state.y <= ground) {
      if (!state.grounded) {
        state.landedImpact = Math.max(0, -state.vy);
      }
      state.y = ground;
      state.vy = 0;
      state.grounded = true;
    } else {
      state.grounded = false;
    }
  }

  return state;
}

export function playerSpeed(state) {
  return Math.hypot(state.vx, state.vz);
}
