/**
 * INCURSION 2227 — lightweight collision math shared by gameplay systems.
 * Colliders are axis-aligned boxes: { minX, maxX, minZ, maxZ, minY, maxY }.
 * Pure functions only; safe to import in Node tests.
 */

export function clamp(value, min, max) {
  return Math.min(max, Math.max(min, value));
}

export function moveToward(current, target, maxDelta) {
  const delta = target - current;
  if (Math.abs(delta) <= maxDelta) return target;
  return current + Math.sign(delta) * maxDelta;
}

/**
 * Resolves a vertical cylinder (circle in XZ) against one AABB footprint.
 * Mutates `position` ({ x, z }) and returns the hit normal axis, if any.
 */
export function resolveCircleAabb(position, radius, box) {
  const closestX = clamp(position.x, box.minX, box.maxX);
  const closestZ = clamp(position.z, box.minZ, box.maxZ);
  const dx = position.x - closestX;
  const dz = position.z - closestZ;
  const distSq = dx * dx + dz * dz;
  const r2 = radius * radius;

  if (distSq >= r2) return null;

  if (distSq > 1e-10) {
    const dist = Math.sqrt(distSq);
    const push = radius - dist;
    position.x += (dx / dist) * push;
    position.z += (dz / dist) * push;
    // Dominant axis determines which velocity component should stop.
    return Math.abs(dx) >= Math.abs(dz) ? (dx >= 0 ? 'x+' : 'x-') : dz >= 0 ? 'z+' : 'z-';
  }

  // Centre is inside the box (should be rare): exit through the nearest face.
  const left = position.x - box.minX;
  const right = box.maxX - position.x;
  const back = position.z - box.minZ;
  const front = box.maxZ - position.z;
  const min = Math.min(left, right, back, front);
  if (min === left) {
    position.x = box.minX - radius;
    return 'x-';
  }
  if (min === right) {
    position.x = box.maxX + radius;
    return 'x+';
  }
  if (min === back) {
    position.z = box.minZ - radius;
    return 'z-';
  }
  position.z = box.maxZ + radius;
  return 'z+';
}

/**
 * 3D slab test: does the segment a→b intersect the AABB expanded by `pad`?
 */
export function segmentIntersectsAabb3D(ax, ay, az, bx, by, bz, box, pad = 0) {
  const dx = bx - ax;
  const dy = by - ay;
  const dz = bz - az;
  let tMin = 0;
  let tMax = 1;

  const axes = [
    [ax, dx, box.minX - pad, box.maxX + pad],
    [ay, dy, (box.minY ?? 0) - pad, (box.maxY ?? 6) + pad],
    [az, dz, box.minZ - pad, box.maxZ + pad],
  ];

  for (const [origin, dir, min, max] of axes) {
    if (Math.abs(dir) < 1e-9) {
      if (origin < min || origin > max) return false;
      continue;
    }
    const inv = 1 / dir;
    let t1 = (min - origin) * inv;
    let t2 = (max - origin) * inv;
    if (t1 > t2) {
      const tmp = t1;
      t1 = t2;
      t2 = tmp;
    }
    if (t1 > tMin) tMin = t1;
    if (t2 < tMax) tMax = t2;
    if (tMin > tMax) return false;
  }
  return true;
}

/**
 * Returns the smallest fraction t in [0, 1] where origin + offset*t enters
 * any padded collider, or null when the whole camera boom is clear.
 */
export function cameraBoomFraction(origin, offset, colliders, pad = 0.24) {
  let minT = null;
  const ox = origin.x;
  const oy = origin.y;
  const oz = origin.z;
  for (const box of colliders) {
    const dx = offset.x;
    const dy = offset.y;
    const dz = offset.z;
    const axes = [
      [ox, dx, box.minX - pad, box.maxX + pad],
      [oy, dy, (box.minY ?? 0) - pad, (box.maxY ?? 6) + pad],
      [oz, dz, box.minZ - pad, box.maxZ + pad],
    ];
    let tMin = 0;
    let tMax = 1;
    let miss = false;
    for (const [o, d, min, max] of axes) {
      if (Math.abs(d) < 1e-9) {
        if (o < min || o > max) {
          miss = true;
          break;
        }
        continue;
      }
      const inv = 1 / d;
      let t1 = (min - o) * inv;
      let t2 = (max - o) * inv;
      if (t1 > t2) {
        const tmp = t1;
        t1 = t2;
        t2 = tmp;
      }
      if (t1 > tMin) tMin = t1;
      if (t2 < tMax) tMax = t2;
      if (tMin > tMax) {
        miss = true;
        break;
      }
    }
    if (miss) continue;
    if (tMin <= 0) continue; // origin inside the padded box: ignore, player is hugging cover
    if (minT === null || tMin < minT) minT = tMin;
  }
  return minT;
}

/** First collider hit by a 3D segment, or null. */
export function firstColliderHit(ax, ay, az, bx, by, bz, colliders, pad = 0) {
  for (const box of colliders) {
    if (segmentIntersectsAabb3D(ax, ay, az, bx, by, bz, box, pad)) return box;
  }
  return null;
}

/**
 * Ray (origin + normalized direction, parameter 0..maxDist) against one AABB.
 * Returns the entry distance or null. An origin already inside returns 0.
 */
export function raycastAabb(ox, oy, oz, dx, dy, dz, maxDist, box, pad = 0) {
  let tMin = 0;
  let tMax = maxDist;

  const mins = [box.minX - pad, (box.minY ?? 0) - pad, box.minZ - pad];
  const maxs = [box.maxX + pad, (box.maxY ?? 6) + pad, box.maxZ + pad];
  const origins = [ox, oy, oz];
  const dirs = [dx, dy, dz];

  for (let i = 0; i < 3; i += 1) {
    const d = dirs[i];
    const o = origins[i];
    if (Math.abs(d) < 1e-9) {
      if (o < mins[i] || o > maxs[i]) return null;
      continue;
    }
    const inv = 1 / d;
    let t1 = (mins[i] - o) * inv;
    let t2 = (maxs[i] - o) * inv;
    if (t1 > t2) {
      const tmp = t1;
      t1 = t2;
      t2 = tmp;
    }
    if (t1 > tMin) tMin = t1;
    if (t2 < tMax) tMax = t2;
    if (tMin > tMax) return null;
  }
  return tMin;
}

/** Nearest collider along a finite ray, or null: { t, box }. */
export function nearestColliderHit(ox, oy, oz, dx, dy, dz, maxDist, colliders, pad = 0) {
  let bestT = Infinity;
  let bestBox = null;
  for (const box of colliders) {
    const t = raycastAabb(ox, oy, oz, dx, dy, dz, maxDist, box, pad);
    if (t !== null && t < bestT) {
      bestT = t;
      bestBox = box;
    }
  }
  return bestBox ? { t: bestT, box: bestBox } : null;
}

/**
 * Ray against a sphere; returns nearest positive entry distance or null.
 * Used for drone hit tests and aim-assist candidate selection.
 */
export function raycastSphere(ox, oy, oz, dx, dy, dz, maxDist, cx, cy, cz, radius) {
  const mx = ox - cx;
  const my = oy - cy;
  const mz = oz - cz;
  const b = mx * dx + my * dy + mz * dz;
  const c = mx * mx + my * my + mz * mz - radius * radius;
  if (c > 0 && b > 0) return null;
  const disc = b * b - c;
  if (disc < 0) return null;
  const sqrt = Math.sqrt(disc);
  let t = -b - sqrt;
  if (t < 0) t = -b + sqrt;
  if (t < 0 || t > maxDist) return null;
  return t;
}

/** Squared distance from point to segment p1→p2 in 3D; used for projectile hits. */
export function pointSegmentDistanceSq(px, py, pz, ax, ay, az, bx, by, bz) {
  const abx = bx - ax;
  const aby = by - ay;
  const abz = bz - az;
  const apx = px - ax;
  const apy = py - ay;
  const apz = pz - az;
  const denom = abx * abx + aby * aby + abz * abz;
  const t = denom > 1e-9 ? clamp((apx * abx + apy * aby + apz * abz) / denom, 0, 1) : 0;
  const cx = ax + abx * t;
  const cy = ay + aby * t;
  const cz = az + abz * t;
  const dx = px - cx;
  const dy = py - cy;
  const dz = pz - cz;
  return dx * dx + dy * dy + dz * dz;
}

/** Converts normalized -1..1 screen coords to NDC; helper for aim/input math. */
export function normalize2D(x, z) {
  const length = Math.hypot(x, z);
  if (length < 1e-6) return { x: 0, z: 0, length: 0 };
  return { x: x / length, z: z / length, length: Math.min(1, length) };
}
