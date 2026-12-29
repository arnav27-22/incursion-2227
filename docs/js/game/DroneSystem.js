import { Walker } from './Walker.js';
/**
 * INCURSION 2227 — hostile drone wave manager, steering and projectiles.
 * Combines the pure DroneBrain state machine with lightweight steering,
 * raycast line-of-sight checks and pooled plasma projectiles. No navigation
 * mesh, physics engine or DOM access.
 */
import * as THREE from '../../vendor/three/three.module.min.js';
import { DroneBrain } from './DroneBrain.js';
import { DroneModel, createDroneAssets } from './DroneModel.js';
import {
  clamp,
  nearestColliderHit,
  pointSegmentDistanceSq,
  raycastSphere,
  resolveCircleAabb,
} from './Collision.js';

const MAX_PROJECTILES = 18;
const MAX_TELEGRAPHS = 6;
const ARENA_LIMIT = 58;

function wrapAngle(angle) {
  while (angle > Math.PI) angle -= Math.PI * 2;
  while (angle < -Math.PI) angle += Math.PI * 2;
  return angle;
}

export class DroneSystem {
  constructor({ colliders = [], arenaHalf = ARENA_LIMIT, onEvent = null, enemyHpScale = 1 } = {}) {
    this.colliders = colliders;
    this.arenaHalf = arenaHalf;
    this.onEvent = typeof onEvent === 'function' ? onEvent : () => {};
    this.enemyHpScale = Math.max(0.25, Number(enemyHpScale) || 1);
    this.group = new THREE.Group();
    this.group.name = 'DroneSystem';
    this.assets = createDroneAssets();
    this.drones = [];
    this._nextId = 1;
    this._nextHitSequence = 1;

    // Shared projectile resources.
    this._projectileGeometry = new THREE.CylinderGeometry(0.055, 0.055, 0.9, 6);
    this._projectileGeometry.rotateX(Math.PI / 2);
    this._projectileMaterial = new THREE.MeshBasicMaterial({
      color: 0xff6a33,
      toneMapped: false,
      transparent: true,
      opacity: 0.96,
    });
    this._projectileCoreMaterial = new THREE.MeshBasicMaterial({
      color: 0xffd0a0,
      toneMapped: false,
      transparent: true,
      opacity: 0.9,
    });

    this.projectiles = [];
    for (let i = 0; i < MAX_PROJECTILES; i += 1) {
      const mesh = new THREE.Mesh(this._projectileGeometry, this._projectileMaterial);
      mesh.visible = false;
      mesh.frustumCulled = true;
      const core = new THREE.Mesh(this._projectileGeometry, this._projectileCoreMaterial);
      core.scale.set(0.42, 0.42, 0.72);
      mesh.add(core);
      this.group.add(mesh);
      this.projectiles.push({
        active: false,
        mesh,
        x: 0, y: 0, z: 0,
        prevX: 0, prevY: 0, prevZ: 0,
        vx: 0, vy: 0, vz: 0,
        radius: 0.32,
        damage: 10,
        life: 0,
        originX: 0,
        originZ: 0,
      });
    }

    // Telegraph beams (pooled): visible wind-up laser sight.
    this._telegraphGeometry = new THREE.BoxGeometry(0.045, 0.045, 1);
    this._telegraphMaterial = new THREE.MeshBasicMaterial({
      color: 0xff5a2a,
      transparent: true,
      opacity: 0.6,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
      toneMapped: false,
    });
    this.telegraphBeams = [];
    for (let i = 0; i < MAX_TELEGRAPHS; i += 1) {
      const mesh = new THREE.Mesh(this._telegraphGeometry, this._telegraphMaterial);
      mesh.visible = false;
      mesh.frustumCulled = false;
      this.group.add(mesh);
      this.telegraphBeams.push(mesh);
    }

    // Preallocated scratch vectors (no per-frame allocation in hot paths).
    this._v1 = new THREE.Vector3();
    this._v2 = new THREE.Vector3();
    this._v3 = new THREE.Vector3();
    this._playerChest = { x: 0, y: 1.15, z: 0 };
  }

  get aliveCount() {
    let count = 0;
    for (const drone of this.drones) if (drone.alive) count += 1;
    return count;
  }

  get activeList() {
    return this.drones;
  }

  /** True when any drone is in its visible attack wind-up. */
  get incomingTelegraphs() {
    let count = 0;
    for (const drone of this.drones) {
      if (drone.alive && drone.brain.state === 'telegraph') count += 1;
    }
    return count;
  }

  _emit(type, payload) {
    this.onEvent(type, payload);
  }

  clearAll() {
    for (const drone of this.drones) {
      this.group.remove(drone.model.group);
      drone.model.disposeParts?.();
    drone.model.coreMaterial.dispose();
      drone.model.glowMaterial.dispose();
    }
    this.drones.length = 0;
    for (const projectile of this.projectiles) {
      projectile.active = false;
      projectile.mesh.visible = false;
    }
    for (const beam of this.telegraphBeams) beam.visible = false;
  }

  /** Spawns a complete wave from its mission definition. */
  spawnWave(wave) {
    if(!wave.support){this.clearAll();this._nextId = 1;}
    for (const enemy of wave.enemies) {
      const id = `d${wave.index + 1}-${this._nextId++}`;
      const brain = new DroneBrain({ type: enemy.type, id, repositionDir: this._nextId % 2 === 0 ? 1 : -1, hpScale: this.enemyHpScale });
      const ground=['spectre','stalker','architect','colossus','temporal','hunter','sentinel','titan','atlas','bulwark','nexus'].includes(enemy.type);
      const model = ground ? new Walker(enemy.type, { hpScale: this.enemyHpScale }) : new DroneModel(this.assets, enemy.type);
      if(enemy.type==='scout'){model.group.scale.setScalar(.69);model.radius*=.7;}
      const altitude = Number(enemy.y) || (ground ? model.scale*1.17 : 4.6);
      const drone = {
        id,
        type: enemy.type,
        melee:['spectre','stalker','hunter','temporal'].includes(enemy.type),
        repairTimer:1.5, ward:0,
        fixed:enemy.fixed, ground,
        from: enemy.from || 'unknown',
        brain,
        spec: brain.spec,
        model,
        x: enemy.x,
        y: altitude,
        z: enemy.z,
        baseY: altitude,
        homeX: enemy.x,
        homeZ: enemy.z,
        radius: model.radius * 0.86,
        alive: true,
        yaw: 0,
        vx: 0,
        vz: 0,
        tiltX: 0,
        tiltZ: 0,
        patrolAngle: this._nextId * 1.3,
        detourSign: this._nextId % 2 === 0 ? 1 : -1,
        detourTimer: 0,
        fireSide: 0,
        stuckTimer: 0,
        lastX: enemy.x,
        lastZ: enemy.z,
        hasLOS: false,
      };
      model.group.position.set(drone.x, drone.y, drone.z);
      this.group.add(model.group);
      this.drones.push(drone);
      this._emit('enemySpawn', { drone });
    }
  }

  /** Ray/sphere nearest hostile hit test for player shots. */
  findShotTarget(ox, oy, oz, dx, dy, dz, maxDist) {
    let best = null;
    let bestT = maxDist;
    for (const drone of this.drones) {
      if (!drone.alive) continue;
      if(drone.model.guardian){
        drone.model.nodes.forEach((node,i)=>{
          if(!drone.model.guardian.exposed(i))return;
          const v=node.getWorldPosition(this._v2);
          const t=raycastSphere(ox,oy,oz,dx,dy,dz,bestT,v.x,v.y,v.z,.86);
          if(t!==null && t<bestT){
            bestT=t;best={drone,component:i,t,x:ox+dx*t,y:oy+dy*t,z:oz+dz*t};
          }
        });
        continue;
      }
      const t = raycastSphere(ox, oy, oz, dx, dy, dz, bestT, drone.x, drone.y, drone.z, drone.model.radius * 1.08);
      if (t !== null && t >= 0 && t < bestT) {
        bestT = t;
        const facing = -dx*Math.sin(drone.yaw) - dz*Math.cos(drone.yaw);
        best = {
          component: drone.model.guard ? (facing > .45 ? 'front' : facing < -.45 ? 'rear' : null) : null,
          drone,
          t,
          x: ox + dx * t,
          y: oy + dy * t,
          z: oz + dz * t,
        };
      }
    }
    return best;
  }

  /** Nearest drone centre within an angular cone, used for optional touch aim assist. */
  findAimAssistTarget(ox, oy, oz, dx, dy, dz, maxDist, maxAngleRadians = 0.13) {
    let best = null;
    let bestScore = Infinity;
    const cosLimit = Math.cos(maxAngleRadians);
    for (const drone of this.drones) {
      if (!drone.alive) continue;
      const vx = drone.x - ox;
      const vy = drone.y - oy;
      const vz = drone.z - oz;
      const dist = Math.hypot(vx, vy, vz);
      if (dist < 1 || dist > maxDist) continue;
      const dot = (vx * dx + vy * dy + vz * dz) / dist;
      if (dot < cosLimit) continue;
      // Prefer the most centred target, with a mild preference for nearer drones.
      const score = (1 - dot) * 60 + dist * 0.02;
      if (score < bestScore) {
        bestScore = score;
        best = { drone, dist };
      }
    }
    return best;
  }

  /** Applies one damage instance with duplicate-hit protection. */
  damageDrone(drone, amount, hitId = null, component = null) {
    if (!drone || !drone.alive) {
      return { applied: false, destroyed: false, damage: 0, hp: 0 };
    }
    const boss=drone.model.guardian;
    if(boss){
      if(drone.brain.processedHits.has(String(hitId)))return {applied:false,destroyed:false};
      const phase=boss.phase;
      amount=boss.hit(component,amount);
      if(boss.phase!==phase)this._emit('stageBreak',{drone,phase:boss.phase});
    }
    if (component === 'front' && drone.model.guard?.visible) amount *= .27;
    if (component === 'rear' && drone.model.guard) amount *= 1.8;
    const result = drone.brain.takeDamage(amount, hitId);
    if (result.applied) {
      this._emit('enemyHit', {
        drone,
        amount: result.damage,
        x: drone.x,
        y: drone.y,
        z: drone.z,
        destroyed: result.destroyed,
      });
      if (result.destroyed) this._destroyDrone(drone);
    }
    return result;
  }

  /** Radial Q shockwave: hits each drone at most once per wave ID. */
  applyShockwave(playerX, playerY, playerZ, radius, damage, waveId) {
    const hits = [];
    const chestY = playerY + 1.15;
    for (const drone of [...this.drones]) {
      if (!drone.alive) continue;
      const distance = Math.hypot(drone.x - playerX, drone.y - chestY, drone.z - playerZ);
      if (distance > radius) continue;
      // Do not let the shockwave pass through solid geometry.
      const dx = drone.x - playerX;
      const dy = drone.y - chestY;
      const dz = drone.z - playerZ;
      const len = Math.hypot(dx, dy, dz) || 1;
      const blocked = nearestColliderHit(
        playerX,
        chestY,
        playerZ,
        dx / len,
        dy / len,
        dz / len,
        Math.max(0, len - 0.9),
        this.colliders,
      );
      if (blocked) continue;
      const hitId = `shock-${waveId}-${drone.id}`;
      const result = this.damageDrone(drone, damage, hitId);
      hits.push({ drone, result });
    }
    return hits;
  }

  _destroyDrone(drone) {
    if (!drone.alive) return;
    drone.alive = false;
    this.group.remove(drone.model.group);
    drone.model.disposeParts?.();
    drone.model.coreMaterial.dispose();
    drone.model.glowMaterial.dispose();
    const index = this.drones.indexOf(drone);
    if (index >= 0) this.drones.splice(index, 1);
    this._emit('enemyDestroyed', {
      id: drone.id,
      type: drone.type,
      x: drone.x,
      y: drone.y,
      z: drone.z,
    });
  }

  _spawnProjectile(drone, player) {
    let slot = null;
    for (const projectile of this.projectiles) {
      if (!projectile.active) {
        slot = projectile;
        break;
      }
    }
    if (!slot) return;

    const side = drone.fireSide;
    drone.fireSide = (drone.fireSide + 1) % 2;
    drone.model.group.updateMatrixWorld(true);
    drone.model.getMuzzleWorldPosition(side, this._v1);

    // Lead the player slightly so strafing is rewarded, without making shots unfair.
    const targetX = player.x + (player.vx || 0) * 0.14;
    const targetY = player.y + 1.08;
    const targetZ = player.z + (player.vz || 0) * 0.14;
    const dx = targetX - this._v1.x;
    const dy = targetY - this._v1.y;
    const dz = targetZ - this._v1.z;
    const len = Math.hypot(dx, dy, dz) || 1;
    const speed = drone.spec.projectileSpeed;

    slot.active = true;
    slot.x = this._v1.x;
    slot.y = this._v1.y;
    slot.z = this._v1.z;
    slot.prevX = slot.x;
    slot.prevY = slot.y;
    slot.prevZ = slot.z;
    slot.vx = (dx / len) * speed;
    slot.vy = (dy / len) * speed;
    slot.vz = (dz / len) * speed;
    slot.radius = drone.spec.projectileRadius;
    slot.damage = drone.spec.attackDamage;
    slot.life = 3.2;
    slot.originX = drone.x;
    slot.originZ = drone.z;
    slot.mesh.visible = true;
    slot.mesh.position.set(slot.x, slot.y, slot.z);
    slot.mesh.scale.setScalar(drone.type === 'reinforced' ? 1.35 : 1);
    this._v2.set(slot.x + slot.vx, slot.y + slot.vy, slot.z + slot.vz);
    slot.mesh.lookAt(this._v2);
    this._emit('enemyFire', {
      drone,
      x: slot.x,
      y: slot.y,
      z: slot.z,
    });
  }

  _hasLineOfSight(x, y, z, tx, ty, tz) {
    const dx = tx - x;
    const dy = ty - y;
    const dz = tz - z;
    const dist = Math.hypot(dx, dy, dz);
    if (dist < 0.001) return true;
    const hit = nearestColliderHit(x, y, z, dx / dist, dy / dist, dz / dist, dist - 0.15, this.colliders);
    return !hit;
  }

  _moveDrone(drone, desiredVx, desiredVz, dt) {
    const speed = Math.hypot(desiredVx, desiredVz);
    if (speed < 0.0001) {
      drone.vx *= 0.8;
      drone.vz *= 0.8;
      return;
    }
    // Blend steering slightly for a smooth flight feel.
    const blend = 1 - Math.exp(-dt * 7);
    drone.vx += (desiredVx - drone.vx) * blend;
    drone.vz += (desiredVz - drone.vz) * blend;
    drone.x += drone.vx * dt;
    drone.z += drone.vz * dt;

    let collided = false;
    for (let pass = 0; pass < 2; pass += 1) {
      for (const box of this.colliders) {
        // Drones hover above low cover; only tall volumes deflect flight.
        if ((box.minY||0)>drone.y+drone.radius || (box.maxY ?? 6) < drone.y - 0.45) continue;
        const hit = resolveCircleAabb(drone, drone.radius, box);
        if (hit) collided = true;
      }
    }
    // Arena boundary.
    const limit = this.arenaHalf - drone.radius;
    if (drone.x < -limit) {
      drone.x = -limit;
      drone.vx = Math.max(0, drone.vx);
      collided = true;
    } else if (drone.x > limit) {
      drone.x = limit;
      drone.vx = Math.min(0, drone.vx);
      collided = true;
    }
    if (drone.z < -limit) {
      drone.z = -limit;
      drone.vz = Math.max(0, drone.vz);
      collided = true;
    } else if (drone.z > limit) {
      drone.z = limit;
      drone.vz = Math.min(0, drone.vz);
      collided = true;
    }
    if (collided && drone.detourTimer <= 0) {
      drone.detourSign = -drone.detourSign || 1;
      drone.detourTimer = 0.85;
    }
  }

  /**
   * Fixed-step simulation. player: { x, y, z, vx, vz, alive }.
   * Returns the number of player damage events emitted this step.
   */
  update(dt, elapsed, player) {
    const step = clamp(Number.isFinite(dt) ? dt : 0, 0, 0.05);
    const chestY = (player.y || 0) + 1.15;
    this._playerChest.x = player.x;
    this._playerChest.y = chestY;
    this._playerChest.z = player.z;
    let beamIndex = 0;
    let maxTelegraph = 0;

    for (const drone of this.drones) {
      if (!drone.alive) continue;
      drone.detourTimer = Math.max(0, drone.detourTimer - step);

      const toPlayerX = player.x - drone.x;
      const toPlayerZ = player.z - drone.z;
      const horizontalDistance = Math.hypot(toPlayerX, toPlayerZ);
      const dx3 = player.x - drone.x;
      const dy3 = chestY - drone.y;
      const dz3 = player.z - drone.z;
      const distance = Math.hypot(dx3, dy3, dz3);
      const dirX = horizontalDistance > 0.001 ? toPlayerX / horizontalDistance : 0;
      const dirZ = horizontalDistance > 0.001 ? toPlayerZ / horizontalDistance : 1;
      const hasLOS = this._hasLineOfSight(drone.x, drone.y, drone.z, player.x, chestY, player.z);
      drone.hasLOS = hasLOS;

      const field=this.field;
      const slow=field?.gravity>0 && Math.hypot(drone.x-field.x,drone.z-field.z)<9;
      drone.stun=Math.max(0,(drone.stun||0)-step);
      const rate=drone.stun?0:slow?.22:1;
      const brain = drone.brain;
      const previousState = brain.state;
      const action = brain.update(step*rate, {
        distance,
        hasLineOfSight: hasLOS,
        playerAlive: player.alive !== false,
      });

      const state = brain.state;
      if (drone.type === 'architect') {
        drone.ward = Math.max(0,drone.ward-step);
        drone.repairTimer -= step*rate;
        if (drone.repairTimer <= 0) {
          drone.repairTimer = 5;
          drone.ward = 2;
          const ally = this.drones.find(d => d !== drone && d.alive && !d.model.guardian &&
            d.brain.hp < d.brain.maxHp && Math.hypot(d.x-drone.x,d.z-drone.z)<22 &&
            this._hasLineOfSight(drone.x,drone.y,drone.z,d.x,d.y,d.z));
          if (ally) {
            ally.brain.hp = Math.min(ally.brain.maxHp,ally.brain.hp+25);
            this._emit('repair',{drone,ally});
          }
        }
      }
      if (drone.model.guard) drone.model.guard.visible = drone.type==='architect'
        ? drone.ward>0 : state!=='telegraph' && state!=='damaged' && !drone.stun;
      if (drone.type==='spectre') {
        const hidden = state==='approach' || state==='reposition';
        drone.model.glowMaterial.opacity = hidden ? .21 : 1;
        drone.model.glowMaterial.depthWrite = !hidden;
      }
      if (state === 'telegraph' && previousState !== state) this._emit('enemyAlert', { drone });
      const spec = drone.spec;
      const moveSpeed = spec.speed;
      let vx = 0;
      let vz = 0;
      let facePlayer = true;

      // Perpendicular strafing vector (right-hand side of player→drone).
      const tangentX = -dirZ;
      const tangentZ = dirX;
      const detourX = drone.detourSign * tangentX;
      const detourZ = drone.detourSign * tangentZ;
      const detourActive = drone.detourTimer > 0;

      switch (state) {
        case 'patrol': {
          facePlayer = false;
          drone.patrolAngle += step * 0.45;
          const targetX = drone.homeX + Math.cos(drone.patrolAngle) * 2.4;
          const targetZ = drone.homeZ + Math.sin(drone.patrolAngle) * 2.4;
          const px = targetX - drone.x;
          const pz = targetZ - drone.z;
          const pl = Math.hypot(px, pz) || 1;
          vx = (px / pl) * moveSpeed * 0.28;
          vz = (pz / pl) * moveSpeed * 0.28;
          break;
        }
        case 'detect':
          vx = tangentX * moveSpeed * 0.14 * drone.detourSign;
          vz = tangentZ * moveSpeed * 0.14 * drone.detourSign;
          break;
        case 'approach': {
          const range = spec.preferredRange;
          if (distance > range) {
            vx = dirX * moveSpeed;
            vz = dirZ * moveSpeed;
          } else if (distance < range - 3.0) {
            vx = -dirX * moveSpeed * 0.7;
            vz = -dirZ * moveSpeed * 0.7;
          } else {
            vx = tangentX * moveSpeed * 0.42 * drone.brain.repositionDir;
            vz = tangentZ * moveSpeed * 0.42 * drone.brain.repositionDir;
          }
          if (detourActive) {
            vx += detourX * moveSpeed * 0.95;
            vz += detourZ * moveSpeed * 0.95;
          }
          break;
        }
        case 'aim':
          vx = tangentX * moveSpeed * 0.2 * drone.brain.repositionDir;
          vz = tangentZ * moveSpeed * 0.2 * drone.brain.repositionDir;
          break;
        case 'telegraph':
        case 'attack':
          // Hold mostly still during wind-up and recoil so the shot is readable.
          vx = tangentX * moveSpeed * 0.07 * drone.brain.repositionDir;
          vz = tangentZ * moveSpeed * 0.07 * drone.brain.repositionDir;
          break;
        case 'reposition': {
          const dir = brain.repositionDir;
          vx = tangentX * moveSpeed * 0.95 * dir;
          vz = tangentZ * moveSpeed * 0.95 * dir;
          if (distance > spec.preferredRange + 4.5) {
            vx += dirX * moveSpeed * 0.7;
            vz += dirZ * moveSpeed * 0.7;
          } else if (distance < spec.preferredRange - 3.5) {
            vx -= dirX * moveSpeed * 0.55;
            vz -= dirZ * moveSpeed * 0.55;
          }
          if (detourActive) {
            vx += detourX * moveSpeed * 0.9;
            vz += detourZ * moveSpeed * 0.9;
          }
          break;
        }
        case 'damaged':
          // Knock-back hop.
          vx = -dirX * moveSpeed * 0.7 + tangentX * moveSpeed * 0.2 * drone.detourSign;
          vz = -dirZ * moveSpeed * 0.7 + tangentZ * moveSpeed * 0.2 * drone.detourSign;
          facePlayer = true;
          break;
        default:
          break;
      }

      if(drone.type==='scout' && state==='approach'){
        vx+=tangentX*4*brain.repositionDir; vz+=tangentZ*4*brain.repositionDir;
      }
      if(drone.type==='sentinel' && state==='reposition'){
        let best=16;
        for(const box of this.colliders){
          if(box.label!=='vault')continue;
          const x=(box.minX+box.maxX)/2-drone.x-dirX*1.6;
          const z=(box.minZ+box.maxZ)/2-drone.z-dirZ*1.6;
          const len=Math.hypot(x,z);
          if(len<best){best=len;vx=x;vz=z;}
        }
      }
      if(drone.melee && state==='attack'){
        vx=dirX*10;vz=dirZ*10;
      }
      if(!drone.fixed)this._moveDrone(drone,vx*rate,vz*rate,step);

      // Stuck detection: if a moving state isn't making progress, flip detour
      // and force a reposition so no drone can remain jammed indefinitely.
      if (state === 'approach' || state === 'reposition') {
        const moved = Math.hypot(drone.x - drone.lastX, drone.z - drone.lastZ);
        if (moved < Math.max(0.002, moveSpeed * step * 0.16)) {
          drone.stuckTimer += step;
          if (drone.stuckTimer > 1.15) {
            drone.detourSign = -drone.detourSign || 1;
            drone.detourTimer = 1.2;
            drone.stuckTimer = 0;
            if (brain.state === 'approach') {
              brain._enter('reposition');
              brain.repositionDir = drone.detourSign;
            }
          }
        } else {
          drone.stuckTimer = 0;
        }
      } else {
        drone.stuckTimer = 0;
      }
      drone.lastX = drone.x;
      drone.lastZ = drone.z;

      // Yaw toward player when attacking/tracking, otherwise toward travel.
      let targetYaw = drone.yaw;
      if (facePlayer) {
        targetYaw = Math.atan2(toPlayerX, toPlayerZ);
      } else if (Math.hypot(drone.vx, drone.vz) > 0.2) {
        targetYaw = Math.atan2(drone.vx, drone.vz);
      }
      drone.yaw += wrapAngle(targetYaw - drone.yaw) * (1 - Math.exp(-step * (state === 'telegraph' ? 10 : 5.5)));

      // Local velocity for banking animation.
      const cos = Math.cos(drone.yaw);
      const sin = Math.sin(drone.yaw);
      const localX = drone.vx * cos - drone.vz * sin;
      const localZ = drone.vx * sin + drone.vz * cos;
      const speedNorm = Math.max(1, moveSpeed);
      const tiltTargetZ = clamp(-localX / speedNorm, -1, 1) * 0.42;
      const tiltTargetX = clamp(localZ / speedNorm, -1, 1) * 0.24;
      const tiltBlend = 1 - Math.exp(-step * 6);
      drone.tiltZ += (tiltTargetZ - drone.tiltZ) * tiltBlend;
      drone.tiltX += (tiltTargetX - drone.tiltX) * tiltBlend;

      // Keep altitude stable; reinforced unit hovers a little higher.
      const altitudeTarget = drone.ground ? drone.baseY+(state==='attack' && drone.melee ? .9 : 0) : drone.baseY + (state === 'telegraph' ? 0.25 : 0) + (state === 'detect' ? 0.35 : 0);
      drone.y += (altitudeTarget - drone.y) * (1 - Math.exp(-step * 3.5));

      // Sync model transform and visuals.
      drone.model.group.position.set(drone.x, drone.y, drone.z);
      drone.model.group.rotation.y = drone.yaw;
      const telegraph = brain.telegraphProgress;
      if(distance<36 || state==='telegraph' || Math.floor(elapsed*60)%3===0)drone.model.update(step, elapsed, {
        name: state,
        pitch: Math.atan2(-dy3, horizontalDistance),
        critical: brain.hp <= spec.maxHp * 0.4,
        distant: distance > 24,
        telegraph,
        tiltX: drone.tiltX,
        tiltZ: drone.tiltZ,
        moving: Math.hypot(drone.vx, drone.vz) > 0.5,
      });

      // Telegraph laser sight + core pulse.
      if (state === 'telegraph' && hasLOS && player.alive !== false) {
        maxTelegraph = Math.max(maxTelegraph, telegraph);
        if (beamIndex < this.telegraphBeams.length) {
          const beam = this.telegraphBeams[beamIndex++];
          beam.visible = true;
          drone.model.getMuzzleWorldPosition(drone.fireSide, this._v1);
          this._v2.set(player.x, chestY, player.z);
          const len = this._v1.distanceTo(this._v2);
          beam.position.copy(this._v1).add(this._v2).multiplyScalar(0.5);
          beam.lookAt(this._v2);
          beam.scale.set(1 + telegraph * 1.2, 1 + telegraph * 1.2, len);
        }
      }

      if (action === 'fire' && player.alive !== false && hasLOS) {
        if(drone.melee){
          if(distance<5)this._emit('playerHit',{x:player.x,y:chestY,z:player.z,amount:spec.attackDamage,originX:drone.x,originZ:drone.z});
        }else {
          this._spawnProjectile(drone, player);
          if (drone.type==='colossus' && drone.model.guardian.phase > 0) {
            this._spawnProjectile(drone,{...player,x:player.x + (drone.fireSide ? 2 : -2)});
          }
        }
      } else if (action === 'fire' && !hasLOS) {
        // Safety net: never fire through solid geometry even if LOS was lost
        // on the exact transition frame. Brain has already moved to attack.
        this._emit('enemyFireAborted', { drone });
      }
    }

    for (let i = beamIndex; i < this.telegraphBeams.length; i += 1) {
      this.telegraphBeams[i].visible = false;
    }
    this._telegraphMaterial.opacity = 0.28 + maxTelegraph * 0.58;

    this._updateProjectiles(step, player, chestY);
  }

  _updateProjectiles(step, player, chestY) {
    const playerAlive = player.alive !== false;
    const invulnerable = Boolean(player.invulnerable);
    for (const projectile of this.projectiles) {
      if (!projectile.active) continue;
      projectile.life -= step;
      if (projectile.life <= 0) {
        this._deactivateProjectile(projectile);
        continue;
      }
      projectile.prevX = projectile.x;
      projectile.prevY = projectile.y;
      projectile.prevZ = projectile.z;
      projectile.x += projectile.vx * step;
      projectile.y += projectile.vy * step;
      projectile.z += projectile.vz * step;

      const sx = projectile.x - projectile.prevX;
      const sy = projectile.y - projectile.prevY;
      const sz = projectile.z - projectile.prevZ;
      const stepLen = Math.hypot(sx, sy, sz) || 0.0001;
      const dirX = sx / stepLen;
      const dirY = sy / stepLen;
      const dirZ = sz / stepLen;

      // World collision first (buildings, barriers, vehicles, pylons).
      const worldHit = nearestColliderHit(
        projectile.prevX,
        projectile.prevY,
        projectile.prevZ,
        dirX,
        dirY,
        dirZ,
        stepLen,
        this.colliders,
      );
      let worldT = worldHit ? worldHit.t : Infinity;

      // Player hit: sphere at torso height; dodge i-frames pass through safely.
      let playerT = null;
      if (playerAlive && !invulnerable) {
        const t = raycastSphere(
          projectile.prevX,
          projectile.prevY,
          projectile.prevZ,
          dirX,
          dirY,
          dirZ,
          Math.min(stepLen, worldT),
          player.x,
          (player.y || 0) + 1.05,
          player.z,
          0.78,
        );
        if (t !== null) playerT = t;
      }

      if (playerT !== null && playerT <= stepLen && playerT <= worldT) {
        const hitX = projectile.prevX + sx * (playerT / stepLen);
        const hitY = projectile.prevY + sy * (playerT / stepLen);
        const hitZ = projectile.prevZ + sz * (playerT / stepLen);
        this._emit('playerHit', {
          amount: projectile.damage,
          x: hitX,
          y: hitY,
          z: hitZ,
          originX: projectile.originX,
          originZ: projectile.originZ,
        });
        this._deactivateProjectile(projectile);
        continue;
      }

      if (worldHit) {
        const hx = projectile.prevX + sx * (worldT / stepLen);
        const hy = projectile.prevY + sy * (worldT / stepLen);
        const hz = projectile.prevZ + sz * (worldT / stepLen);
        this._emit('projectileImpact', { x: hx, y: hy, z: hz });
        this._deactivateProjectile(projectile);
        continue;
      }

      if (Math.abs(projectile.x) > 72 || Math.abs(projectile.z) > 72 || projectile.y < 0.05 || projectile.y > 42) {
        this._deactivateProjectile(projectile);
        continue;
      }

      projectile.mesh.position.set(projectile.x, projectile.y, projectile.z);
    }
  }

  _deactivateProjectile(projectile) {
    projectile.active = false;
    projectile.mesh.visible = false;
  }

  /** Closest dying/distant drone hum distance for audio, or Infinity. */
  nearestDistanceTo(x, z) {
    let best = Infinity;
    for (const drone of this.drones) {
      if (!drone.alive) continue;
      const d = Math.hypot(drone.x - x, drone.z - z);
      if (d < best) best = d;
    }
    return best;
  }

  dispose() {
    this.clearAll();
    for (const projectile of this.projectiles) this.group.remove(projectile.mesh);
    for (const beam of this.telegraphBeams) this.group.remove(beam);
    this._projectileGeometry.dispose();
    this._projectileMaterial.dispose();
    this._projectileCoreMaterial.dispose();
    this._telegraphGeometry.dispose();
    this._telegraphMaterial.dispose();
    for (const geometry of this.assets.geometries) geometry.dispose();
    for (const material of Object.values(this.assets.sharedMaterials)) material.dispose();
    this.group.clear();
  }
}
