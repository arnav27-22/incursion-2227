/**
 * INCURSION 2227 — Phase 3 space-combat sessions (chapters 6 and 7:
 * TIDAL GAUNTLET and ECLIPSE LINE). Reuses the STRATOS-X1 model, flight
 * physics, orbital backdrop and Effects pool, then layers five enemy classes,
 * three selectable guns, homing missiles, ion shield and quantum drive on top
 * of the pure SpaceRules module.
 */
import * as T from '../../vendor/three/three.module.min.js';
import { buildSkyAndLights } from './City.js';
import { Effects } from './Effects.js';
import { Stratos } from './Stratos.js';
import { eclipseHull } from './Eclipse.js';
import { manoeuvre, ECLIPSE_PARTS, eclipsePhase } from './SpaceRules.js';
import { fly, strike } from './FlightPhysics.js';
import { startPoint } from './Campaign.js';
import { clamp } from './Collision.js';
import { FlightWorld } from './FlightWorld.js';
import { energyTransport } from './Convoy.js';
import { scaleIncoming, difficultySpec } from './Difficulty.js';
import { radioLine, radioLines } from './Radio.js';
import {
  SPACE_CHAPTERS,
  SPACE_ENEMIES,
  SPACE_GUNS,
  SPACE_MISSIONS,
  spaceCheckpoint,
  spaceEnemyScore,
  spaceMission,
  spaceRemaining,
  spaceScore,
  spaceStageEnemies,
  spaceStageCount,
  spaceTotalTargets,
} from './SpaceRules.js';

const STEP = 1 / 60;
const BOLT_SPEED = 96;
const MISSILE_SPEED = 190;
const MISSILE_COOLDOWN = 4.5;
const MISSILE_COST = 18;

/** Procedural low-poly silhouettes for the five space enemy classes. */
function buildEnemyMesh(type) {
  if (type === 'ECLIPSE') return eclipseHull();
  const spec = SPACE_ENEMIES[type] || SPACE_ENEMIES.VIPER;
  const group = new T.Group();
  group.name = `space-enemy-${type}`;
  const hull = new T.MeshStandardMaterial({ color: 0x232c3e, metalness: 0.72, roughness: 0.38 });
  const plate = new T.MeshStandardMaterial({ color: 0x3d4d67, metalness: 0.62, roughness: 0.44 });
  const dark = new T.MeshStandardMaterial({ color: 0x0f141d, metalness: 0.6, roughness: 0.55 });
  const glow = new T.MeshBasicMaterial({ color: spec.color, toneMapped: false });
  const add = (geo, mat, x, y, z, rx = 0, ry = 0, rz = 0) => {
    const mesh = new T.Mesh(geo, mat);
    mesh.position.set(x, y, z);
    mesh.rotation.set(rx, ry, rz);
    group.add(mesh);
    return mesh;
  };
  if (type === 'VIPER') {
    add(new T.ConeGeometry(0.52, 3.6, 5), hull, 0, 0, 1.2, Math.PI / 2);
    add(new T.BoxGeometry(4.2, 0.16, 1.2), plate, 0, 0.05, -0.3, 0, 0, 0.16);
    add(new T.BoxGeometry(4.2, 0.16, 1.2), plate, 0, -0.05, -0.3, 0, 0, -0.16);
    add(new T.SphereGeometry(0.44, 6, 5), glow, 0, 0, 2.25);
    add(new T.ConeGeometry(0.3, 1.4, 5), dark, 0, 0, -1.55, -Math.PI / 2);
  } else if (type === 'WRAITH') {
    add(new T.BoxGeometry(0.9, 0.55, 4.2), hull, 0, 0, 0);
    for (const s of [-1, 1]) {
      add(new T.BoxGeometry(0.36, 0.3, 3.2), plate, s * 1.55, 0.1, -0.3, 0, s * 0.42);
      add(new T.BoxGeometry(1.9, 0.14, 0.6), plate, s * 1.05, 0, 0.5, 0, 0, s * 0.3);
      add(new T.SphereGeometry(0.34, 6, 5), glow, s * 2.3, 0.1, 0.95);
    }
    add(new T.SphereGeometry(0.5, 6, 5), glow, 0, 0.05, 1.9);
    add(new T.ConeGeometry(0.42, 1.6, 5), dark, 0, 0, -2.2, -Math.PI / 2);
  } else if (type === 'BASTION') {
    add(new T.BoxGeometry(3.2, 1.4, 4.4), hull, 0, 0, 0);
    add(new T.BoxGeometry(5.4, 0.4, 1.6), plate, 0, 0.7, 0.2);
    add(new T.BoxGeometry(1.4, 1.8, 3.6), plate, 0, 0.9, -0.4);
    for (const s of [-1, 1]) {
      add(new T.CylinderGeometry(0.62, 0.62, 3.8, 8), dark, s * 2.1, -0.1, 0.6, Math.PI / 2);
      add(new T.TorusGeometry(0.95, 0.14, 6, 16), glow, s * 2.9, 0, 1.5, 0, Math.PI / 2);
      add(new T.SphereGeometry(0.34, 6, 5), glow, s * 2.9, 0, 2.2);
    }
    group.userData.shield = add(new T.SphereGeometry(4.3,16,10),
      new T.MeshBasicMaterial({color:0x7cbdff, transparent:true, opacity:.22, depthWrite:false}),0,0,.4);
    group.userData.turret = add(new T.TorusGeometry(1.5, 0.12, 6, 20), glow, 0, 0, 2.1);
  } else if (type === 'REAPER') {
    add(new T.BoxGeometry(1.9, 1.1, 6.2), hull, 0, 0, 0.2);
    add(new T.ConeGeometry(0.85, 2.6, 6), plate, 0, 0, 4.3, Math.PI / 2);
    for (const s of [-1, 1]) {
      add(new T.BoxGeometry(2.9, 0.34, 2.4), plate, s * 2.1, 0.1, -0.6, 0, 0, s * 0.2);
      add(new T.CylinderGeometry(0.3, 0.3, 3.4, 7), dark, s * 1.05, -0.45, 2.6, Math.PI / 2);
      add(new T.SphereGeometry(0.42, 6, 5), glow, s * 1.05, -0.45, 4.35);
      add(new T.BoxGeometry(0.5, 1.4, 2.2), dark, s * 2.6, 0.4, -1.8);
    }
    add(new T.SphereGeometry(0.62, 7, 6), glow, 0, 0.35, 2.4);
    group.userData.bays = [];
    for (const side of [-1,1]) {
      group.userData.bays.push(add(new T.BoxGeometry(2.8,1.9,7), plate,side*3.2,-.4,-.5));
      add(new T.BoxGeometry(2.55,1.24,.15), dark,side*3.2,-.4,3.03);
      add(new T.BoxGeometry(2.42,.12,.17), glow,side*3.2,-.93,3.05);
    }
  }
  group.scale.setScalar(Math.max(0.8, spec.radius * 0.92));
  return group;
}

export class SpaceSession {
  constructor(renderer, profile, options) {
    Object.assign(this, options);
    const requested = Number(options?.chapter);
    this.chapter = SPACE_CHAPTERS.includes(requested) ? requested : 6;
    this.mission = spaceMission(this.chapter);
    this.totalEnemies = spaceTotalTargets(this.chapter);
    this.difficulty = options?.settings?.difficulty || 'standard';
    this.enemyHpScale = difficultySpec(this.difficulty).enemyHp;
    this.scene = new T.Scene();
    this.scene.environment = options.environment;
    this.camera = new T.PerspectiveCamera(70, 1, 0.08, 2400);
    this.sky = buildSkyAndLights(this.scene, { ...profile, shadows: false });
    this.plane = new Stratos(profile.tier);
    this.scene.add(this.plane.root);
    this.world = new FlightWorld(this.scene, this.sky, profile);
    this.effects = new Effects(this.scene, { maxParticles: 180 });
    if (this.chapter === 6) {
      this.transport = energyTransport();
      this.scene.add(this.transport);
    }
    this.enemyGroup = new T.Group();
    this.scene.add(this.enemyGroup);
    this._look = new T.Vector3();
    this._dir = new T.Vector3();
    this._v = new T.Vector3();
    this._muzzle = new T.Vector3();
    this._aimPoint = new T.Vector3();
    this.eye = new T.Vector3();

    this.missile = new T.Mesh(
      new T.SphereGeometry(0.6, 7, 6),
      new T.MeshBasicMaterial({ color: 0x67ffff, toneMapped: false }),
    );
    this.missile.visible = false;
    this.scene.add(this.missile);
    this.missileTarget = null;
    this.missileActive = false;

    // Pooled enemy plasma bolts.
    const boltGeo = new T.SphereGeometry(0.62, 6, 5);
    this.boltMaterials = {};
    this.bolts = [];
    for (let i = 0; i < 14; i++) {
      const mesh = new T.Mesh(boltGeo, new T.MeshBasicMaterial({ color: 0xff8a3c, toneMapped: false }));
      mesh.visible = false;
      this.scene.add(mesh);
      this.bolts.push({ mesh, active: false, pos: new T.Vector3(), vel: new T.Vector3(), damage: 0, life: 0 });
    }
    this.bolts.forEach((b, i) => { b.color = i % 2 ? 0xff8a3c : 0xff476b; });
    this.enemies = [];
    this.reset(options.checkpoint || startPoint(this.chapter));
  }

  // ---- Setup / reset --------------------------------------------------------

  _clearEnemies() {
    for (const enemy of this.enemies) {
      this.enemyGroup.remove(enemy.mesh);
      enemy.mesh.traverse((o) => {
        if (o.isInstancedMesh) o.dispose();
        o.geometry?.dispose();
        o.material?.dispose();
      });
    }
    this.enemies = [];
  }

  _spawnStage() {
    this._clearEnemies();
    if (this.transport) {
      this.cargo = 100;
      this.transport.visible = this.f.stage >= 2;
      this.transport.userData.lights.color.setHex(0x42fff8);
      if (this.transport.visible) this.onRadio?.({who:'HELIX',text:'Protect our cells. Hold shield when the red bolts reach us.'});
    }
    this.motion.offset.fill(0);
    this.motion.velocity.fill(0);
    this.capital = null;
    this.missiles = 4;
    this.novas = 5;
    this.heat = this.impulse = this.railCharge = 0;
    this.overheated = false;
    this.pendingMissile = this.pendingImpulse = false;
    const types = spaceStageEnemies(this.chapter, this.f.stage);
    const count = types.length;
    types.forEach((type, i) => {
      const spec = SPACE_ENEMIES[type];
      const mesh = buildEnemyMesh(type);
      this.enemyGroup.add(mesh);
      const hp = Math.max(1, Math.round(spec.hp * this.enemyHpScale));
      const enemy = {
        type,
        spec,
        hp,
        maxHp: hp,
        mesh,
        alive: true,
        seed: 1.3 + i * 2.17 + this.f.stage * 1.31,
        dir: i % 2 ? 1 : -1,
        lane: (i - (count - 1) / 2) * (spec.orbitAmp > 0 ? 12 : 20),
        laneY: (i % 2 ? 1 : -1) * (spec.orbitAmp > 0 ? 5 : 8) * (i >= 2 ? 1.4 : 1),
        pos: new T.Vector3(),
        ndc: new T.Vector3(0, 0, 2),
        visible: false,
        charging: 0,
        warned: false,
        fireTimer: 2.4 + i * 1.15,
        hitFlash: 0,
        phase: i * 1.7,
      };
      enemy.disabled = 0;
      if (type === 'BASTION') enemy.barrier = 45;
      if (type === 'ECLIPSE') {
        this.capital = enemy;
        enemy.part = 0;
        enemy.mode = 'defence';
        enemy.escape = 10;
      }
      this.enemies.push(enemy);
    });
    // Launch the two counted escorts from the carrier bays, preserving stage totals.
    if (this.enemies[0]?.type === 'REAPER') {
      for (const ship of this.enemies) {
        if (ship.type === 'VIPER') {
          ship.host = this.enemies[0];
          ship.launch = ship.dir > 0 ? 1.8 : 3.4;
        }
      }
    }
    this.primary = null;
    this.lock = 0;
    this.lockTarget = null;
    this.fireCd = 0;
    this.missileCd = 0;
    this.missileActive = false;
    this.missile.visible = false;
    this.missileTarget = null;
    this.hitMarker = 0;
    this.hitMarkerKill = false;
    this.warning = false;
    this.reveal = 0;
    for (const bolt of this.bolts) {
      bolt.active = false;
      bolt.mesh.visible = false;
    }
  }

  reset(cp) {
    const stages = spaceStageCount(this.chapter);
    const stage = clamp(Number.isInteger(cp?.waveIndex) ? cp.waveIndex : 0, 0, stages - 1);
    const base = spaceCheckpoint(this.chapter, stage, { health: cp?.health ?? 100, elapsed: cp?.elapsed ?? 0 });
    this.motion = { offset: new Float64Array(3), velocity: new Float64Array(3), assisted: true };
    this.f = {
      stage,
      altitude: this.mission.altitude,
      speed: 215,
      throttle: 0.72,
      pitch: 0,
      yaw: 0,
      bank: 0,
      x: 0,
      z: 0,
      climb: 0,
      charge: 100,
      hull: Math.max(65, Number(cp?.health) || 100),
      shield: 50,
      shieldOn: false,
      ignition: 3,
      powered: true,
      gear: 0,
      airborne: true,
      auto: false,
      impact: 0,
    };
    this.defeated = Number.isInteger(cp?.enemiesDefeated) ? cp.enemiesDefeated : base.enemiesDefeated;
    this.defeatedScore = Number.isFinite(cp?.defeatedScore) ? cp.defeatedScore : base.defeatedScore;
    this.elapsed = Number(cp?.elapsed) || 0;
    this.cockpit = false;
    this.finished = false;
    this.paused = false;
    this.accumulator = 0;
    this.time = 0;
    this.reveal = 0;
    this.gunSlot = 0;
    this.alertCd = 0;
    this.lastRadio = null;
    this.effects.reset();
    this.world.reset();
    this._clearEnemies();
    this._spawnStage();
    if (this.capital && [2,4].includes(cp?.part)) {
      const boss = this.capital;
      boss.part = cp.part;
      boss.hp = Math.round(boss.maxHp * ECLIPSE_PARTS[boss.part - 1].floor);
      for (let i = 0; i < boss.part; i++) boss.mesh.userData.nodes[i].visible = false;
      boss.mode = eclipsePhase(boss.part, this.motion.offset);
    }
    this.save();
    if (!this.transport?.visible) this._radio(0);
    this.present(0);
  }

  _radio(index) {
    const lines = radioLines(this.chapter);
    if (!lines.length) return;
    this.lastRadio = radioLine(this.chapter, index);
    this.onRadio?.(this.lastRadio);
  }

  save() {
    this.waveCheckpoint = {
      ...(this.capital?.part ? { part:this.capital.part } : {}),
      ...spaceCheckpoint(this.chapter, this.f.stage, { health: this.f.hull, elapsed: this.elapsed }),
      enemiesDefeated: this.defeated,
      defeatedScore: this.defeatedScore,
    };
    this.onCheckpoint?.(this.waveCheckpoint);
    const stage = this.mission.stages[this.f.stage];
    this.onWaveStart?.({
      label: this.mission.name,
      count: this.mission.stages.length,
      title: `${stage.title} · ${stage.name}`,
      brief: stage.brief,
    });
  }

  _enterStage() {
    this._spawnStage();
    this.save();
    const last = this.mission.stages.length - 1;
    if (this.f.stage === last && !this.transport?.visible) this._radio(1);
    else if (this.f.stage === 1) this._radio(Math.min(1, radioLines(this.chapter).length - 1));
  }

  resize(w, h) {
    this.camera.aspect = w / h;
    this.camera.updateProjectionMatrix();
  }
  setReducedMotion(on) { this.reducedMotion = on; }
  setPaused(value) { this.paused = value; }
  setDifficulty(value) {
    this.difficulty = value || 'standard';
    this.enemyHpScale = difficultySpec(this.difficulty).enemyHp;
  }
  retryCheckpoint() { this.reset(this.waveCheckpoint); }
  restartMission() { this.reset(startPoint(this.chapter)); }

  // ---- Combat helpers -------------------------------------------------------

  _damageEnemy(enemy, amount, { quiet = false } = {}) {
    if (!enemy || !enemy.alive) return;
    if (enemy === this.capital) {
      if (enemy.mode !== 'defence' && enemy.mode !== 'reactor') return;
      const floor = Math.round(ECLIPSE_PARTS[enemy.part].floor * enemy.maxHp);
      enemy.hp = Math.max(floor, enemy.hp - amount);
      if (enemy.hp === floor) {
        enemy.mesh.userData.nodes[enemy.part++].visible = false;
        this.effects.explosion(enemy.pos.x, enemy.pos.y, enemy.pos.z, { reinforced: true });
        this.audio?.playExplosion(true);
        this.lock = 0;
        enemy.mode = eclipsePhase(enemy.part, this.motion.offset);
        if (enemy.part === 2 || enemy.part === 4) {
          this.waveCheckpoint = { ...this.waveCheckpoint, part:enemy.part,
            elapsed:this.elapsed, health:Math.max(65,this.f.hull) };
          this.onCheckpoint?.(this.waveCheckpoint);
        }
        if (!floor) return; // Award kill once the pilot clears the blast radius.
      }
    } else {
      if (enemy.barrier && !enemy.disabled && enemy.fireTimer > 1) {
        const absorbed = Math.min(enemy.barrier, amount);
        enemy.barrier -= absorbed;
        amount -= absorbed;
        this.effects.spawnRing(enemy.pos.x,enemy.pos.y,enemy.pos.z,{startScale:1,endScale:11,duration:.35,color:0x77bdff});
      }
      const damage = enemy.cloaked ? 0.35 : enemy.type === 'WRAITH' && enemy.fireTimer > 3.7 ? 1.65 : 1;
      enemy.hp -= amount * damage;
    }
    enemy.hitFlash = 0.12;
    this.hitMarker = 0.16;
    this.hitMarkerKill = enemy.hp <= 0;
    if (!quiet) this.audio?.playHitConfirm();
    if (enemy.hp <= 0) this._killEnemy(enemy);
  }

  _killEnemy(enemy) {
    if (!enemy.alive) return;
    enemy.alive = false;
    enemy.hp = 0;
    enemy.mesh.visible = false;
    const big = enemy.type === 'ECLIPSE';
    this.effects.explosion(enemy.pos.x, enemy.pos.y, enemy.pos.z, { reinforced: true });
    this.audio?.playExplosion(true);
    this.audio?.playTerminal?.();
    if (big) this.effects.spawnRing(enemy.pos.x, enemy.pos.y, enemy.pos.z, { startScale: 3, endScale: 18, duration: 0.8 });
    this.defeated += 1;
    this.defeatedScore += spaceEnemyScore(enemy.type);
    if (this.primary === enemy) this.primary = null;
    if (this.missileTarget === enemy) this.missileTarget = null;
  }

  _spawnBolt(enemy, spread = 0) {
    const slot = this.bolts.find((b) => !b.active);
    if (!slot) return;
    const spec = enemy.spec;
    slot.active = true;
    slot.damage = spec.damage;
    slot.life = 2.8;
    slot.pos.copy(enemy.pos);
    slot.escort = this.transport?.visible && spread !== 0;
    const destination = slot.escort ? this.transport.position : this.camera.position;
    this._v.copy(destination).sub(enemy.pos).normalize();
    if (spread && !slot.escort) {
      this._v.x += spread * 0.06;
      this._v.y += spread * 0.04;
      this._v.normalize();
    }
    slot.vel.copy(this._v).multiplyScalar(BOLT_SPEED);
    slot.mesh.material.color.setHex(spread ? 0xff476b : 0xff8a3c);
    slot.mesh.position.copy(slot.pos);
    slot.mesh.visible = true;
    this.effects.spawnTracer(enemy.pos.x, enemy.pos.y, enemy.pos.z,
      destination.x, destination.y, destination.z, { enemy: true });
  }

  _updateEnemies(dt) {
    const camera = this.camera;
    let best = null;
    let bestScore = Infinity;
    let anyCharging = false;
    for (const enemy of this.enemies) {
      if (!enemy.alive) continue;
      enemy.hitFlash = Math.max(0, enemy.hitFlash - dt);
      const spec = enemy.spec;
      const t = this.time;
      const [x, y, z] = this.motion.offset;
      if (enemy === this.capital) {
        const { nodes, ring } = enemy.mesh.userData;
        enemy.mode = eclipsePhase(enemy.part, this.motion.offset);
        enemy.mesh.position.set(-x, -y, 113 - z);
        ring.rotation.z = t * 0.4;
        if (enemy.mode === 'clear') {
          enemy.pos.copy(enemy.mesh.position);
          this._killEnemy(enemy);
          continue;
        }
        if (enemy.mode === 'escape') {
          enemy.escape -= dt;
          if (enemy.escape <= 0) this.f.hull = 0;
          enemy.mesh.rotation.z = (10 - enemy.escape) * 0.03;
          continue;
        }
        const point = ECLIPSE_PARTS[enemy.part];
        enemy.pos.set(point.x - x, point.y - y, 113 - z + point.z);
        nodes[enemy.part].material.color.setHex(enemy.mode === 'approach' ? 0x744380 : 0xff993c);
      } else {
        if (!enemy.disabled) enemy.phase += dt;
        const angle = enemy.seed + enemy.phase * spec.orbit * enemy.dir;
        const dist = spec.range + Math.sin(enemy.phase * spec.weave + enemy.seed) * 24;
        const lat = Math.sin(angle) * Math.max(0, spec.orbitAmp) + Math.sin(enemy.phase * spec.weave * 0.7 + enemy.seed) * 6 + enemy.lane;
        const vert = Math.sin(enemy.phase * spec.wave + enemy.seed * 1.3) * Math.max(4, spec.orbitAmp * 0.34) + enemy.laneY;
        enemy.pos.set(lat - x, vert + 2 - y, dist - z + enemy.disabled * 6);
        if (enemy.type === 'WRAITH') {
          enemy.cloaked = enemy.fireTimer > 1.2 && enemy.fireTimer < 3.6 && !enemy.disabled;
          for (const part of enemy.mesh.children) part.visible = !enemy.cloaked || part.material.isMeshBasicMaterial;
        }
        if (enemy.host) {
          enemy.launch -= dt;
          if (!enemy.host.alive || enemy.launch <= -1.65) enemy.host = null;
          else {
            const blend = T.MathUtils.smoothstep(-enemy.launch,0,1.65);
            enemy.pos.lerp(this._v.copy(enemy.host.pos).setX(enemy.host.pos.x + enemy.dir * 6), 1-blend);
            if (enemy.launch > 0) {
              enemy.mesh.visible = enemy.visible = false;
              continue;
            }
          }
        }
        if (enemy.type === 'BASTION') {
          enemy.mesh.userData.shield.visible = enemy.barrier > 0 && !enemy.disabled && enemy.fireTimer > 1;
          enemy.mesh.userData.turret.rotation.y = Math.sin(enemy.phase * 2) * .64;
        } else if (enemy.type === 'REAPER') {
          enemy.mesh.userData.bays[0].rotation.z = enemy.hp < enemy.maxHp*.5 ? .34 : 0;
        }
        enemy.mesh.position.copy(enemy.pos);
        enemy.mesh.lookAt(camera.position);
        enemy.mesh.rotation.z += Math.sin(t * 2.1 + enemy.seed) * 0.02;
      }
      enemy.ndc.copy(enemy.pos).project(camera);
      enemy.visible = enemy.ndc.z < 1 && Math.abs(enemy.ndc.x) < 1.35 && Math.abs(enemy.ndc.y) < 1.35;
      enemy.mesh.visible = enemy === this.capital || enemy.visible;
      if (!enemy.visible) continue;

      // Visual telegraph: engine core swells while charging.
      enemy.charging = enemy.fireTimer < 1.05 ? 1 - enemy.fireTimer / 1.05 : 0;
      if (enemy.charging > 0) anyCharging = true;

      const score = enemy.ndc.x * enemy.ndc.x + enemy.ndc.y * enemy.ndc.y;
      if (score < bestScore) {
        bestScore = score;
        best = enemy;
      }
      if (enemy !== this.capital) enemy.mesh.scale.setScalar(Math.max(0.8, spec.radius * 0.92) * (1 + enemy.hitFlash * 1.6 + (enemy.charging > 0.6 ? 0.06 * Math.sin(t * 40) : 0)));
    }
    this.primary = best;
    // Lock builds while the primary target sits inside the reticle cone.
    const lockable = best && Math.abs(best.ndc.x) < 0.24 && Math.abs(best.ndc.y) < 0.22;
    const before = this.lock;
    if (this.lockTarget !== best) {
      this.lockTarget = best;
      if (before > 0.2) this.lock = Math.max(0, before - dt * 1.6);
    }
    this.lock = clamp(this.lock + (lockable ? 1.05 : -1.7) * dt, 0, 1);
    if (before < 1 && this.lock === 1) this.audio?.playLock();
    this.warning = anyCharging || this.bolts.some((b) => b.active);
  }

  _gunAimOk(enemy, gun) {
    if (!enemy || !enemy.alive || !enemy.visible) return false;
    if (gun.id === 'rail') return this.lock >= 1 || (Math.abs(enemy.ndc.x) < 0.075 && Math.abs(enemy.ndc.y) < 0.09);
    if (gun.id === 'arc') return Math.abs(enemy.ndc.x) < 0.36 && Math.abs(enemy.ndc.y) < 0.38;
    return Math.abs(enemy.ndc.x) < 0.2 && Math.abs(enemy.ndc.y) < 0.2;
  }

  _fireGun(gun) {
    let hits = [];
    if (gun.id === 'arc') {
      hits = this.enemies.filter((e) => e.alive && e.visible
        && Math.abs(e.ndc.x) < 0.36 && Math.abs(e.ndc.y) < 0.38
        && e.ndc.x * e.ndc.x + e.ndc.y * e.ndc.y < 0.34).slice(0, 3);
      this.audio?.playArc();
    } else {
      const target = this.primary;
      if (target && this._gunAimOk(target, gun)) hits = [target];
      if (gun.id === 'rail') this.audio?.playBeam();
      else this.audio?.playRifle();
    }
    this._muzzle.copy(this.camera.position);
    let tx, ty, tz;
    if (hits.length) {
      for (const enemy of hits) this._damageEnemy(enemy, gun.damage);
      tx = hits[0].pos.x; ty = hits[0].pos.y; tz = hits[0].pos.z;
    } else {
      this._aimPoint.set(0, 0, -110).applyMatrix4(this.camera.matrixWorld);
      tx = this._aimPoint.x; ty = this._aimPoint.y; tz = this._aimPoint.z;
    }
    this.effects.spawnTracer(this._muzzle.x, this._muzzle.y - 0.35, this._muzzle.z + 1.6, tx, ty, tz, { enemy: false });
    if (gun.id === 'arc') this.effects.spawnRing(tx, ty, tz, { startScale: 2, endScale: 32, duration: 0.5, color: 0xcc72ff });
    if (gun.id === 'rail') this.effects.spawnRing(tx, ty, tz, { startScale: 0.4, endScale: 3.2, duration: 0.26, color: 0x9fe8ff });
  }

  _launchMissile() {
    if (this.primary?.mode === 'approach' || !this.missiles || this.missileCd > 0 || this.lock < 1 || !this.primary || this.f.charge < MISSILE_COST) return;
    this.missiles--;
    this.f.charge -= MISSILE_COST;
    this.missileCd = MISSILE_COOLDOWN;
    this.missileTarget = this.primary;
    this.missileActive = true;
    this.missile.visible = true;
    this.missile.position.copy(this.camera.position);
    this._dir.set(0, 0, -1).applyQuaternion(this.camera.quaternion);
    this.missile.position.addScaledVector(this._dir, 2.4);
    this.audio?.playDodge();
  }

  _stepBolts(dt) {
    for (const bolt of this.bolts) {
      if (!bolt.active) continue;
      bolt.pos.addScaledVector(bolt.vel, dt);
      bolt.life -= dt;
      bolt.mesh.position.copy(bolt.pos);
      if (bolt.escort && bolt.pos.distanceToSquared(this.transport.position) < 16) {
        const protectedNow = this.f.shieldOn;
        if (protectedNow) this.f.shield = Math.max(0,this.f.shield-5);
        else this.cargo = Math.max(0,this.cargo - scaleIncoming(bolt.damage,this.difficulty));
        this.transport.userData.lights.color.setHex(this.cargo < 40 ? 0xff611c : 0x42fff8);
        this.effects.spawnRing(bolt.pos.x,bolt.pos.y,bolt.pos.z,{startScale:1,endScale:8,duration:.52,color:protectedNow?0x62ffff:0xff6322});
        if (!this.cargo) this.effects.explosion(19,-3,52,{reinforced:true});
        bolt.active = bolt.mesh.visible = false;
        continue;
      }
      if (!bolt.escort && bolt.pos.distanceToSquared(this.camera.position) < 7.3) {
        strike(this.f, scaleIncoming(bolt.damage, this.difficulty));
        this.audio?.playPlayerHit();
        this.effects.spawnRing(bolt.pos.x, bolt.pos.y, bolt.pos.z, { startScale: 0.4, endScale: 3.2, duration: 0.3, color: 0xff6a3c });
        bolt.active = false;
        bolt.mesh.visible = false;
        continue;
      }
      if (bolt.life <= 0 || bolt.pos.z < -30) {
        bolt.active = false;
        bolt.mesh.visible = false;
      }
    }
  }

  combat(dt, c) {
    if (this.reveal > 0) return;
    this.fireCd = Math.max(0, this.fireCd - dt);
    this.missileCd = Math.max(0, this.missileCd - dt);
    this.alertCd = Math.max(0, this.alertCd - dt);

    // Enemy attack timers and telegraphs.
    for (const enemy of this.enemies) {
      if (!enemy.alive) continue;
      enemy.disabled = Math.max(0, enemy.disabled - dt);
      if (enemy.launch > 0 || enemy.disabled || enemy.mode === 'escape') continue;
      enemy.fireTimer -= dt;
      if (enemy.fireTimer < 1.05 && !enemy.warned) {
        enemy.warned = true;
        if (this.alertCd <= 0) {
          this.audio?.playDroneAlert();
          this.alertCd = 0.8;
        }
      }
      if (enemy.fireTimer <= 0) {
        enemy.fireTimer = this.difficulty === 'veteran'
          ? enemy.spec.fireEvery * .82 + (enemy.dir > 0 ? .4 : 0)
          : enemy.spec.fireEvery + (enemy.seed % 1) * .9;
        if (enemy.type === 'REAPER' && enemy.hp < enemy.maxHp*.5) enemy.fireTimer *= .65;
        enemy.warned = false;
        this._spawnBolt(enemy, 0);
        if (enemy.spec.shots > 1 && !(enemy.part >= 2)) this._spawnBolt(enemy, enemy.dir);
      }
    }

    // Player guns.
    const gun = SPACE_GUNS[this.gunSlot] || SPACE_GUNS[0];
    this.impulse = Math.max(0, this.impulse - dt);
    this.heat = Math.max(0, this.heat - dt * 22);
    if (this.heat < 25) this.overheated = false;
    if (c.impulse && !this.impulse && this.f.charge >= 35) {
      this.impulse = 8;
      this.f.charge -= 35;
      for (const enemy of this.enemies) if (enemy !== this.capital) enemy.disabled = 2.5;
      for (const bolt of this.bolts) bolt.active = bolt.mesh.visible = false;
      this.effects.spawnRing(0, 0, 24, { startScale: 1, endScale: 96, duration: 0.7 });
      this.audio?.playArc();
    }
    this.railCharge = c.fire && gun.id === 'rail' ? Math.min(1, this.railCharge + dt * 2.5) : 0;
    const ready = gun.id === 'pulse' ? !this.overheated : gun.id === 'rail' ? this.railCharge === 1 : this.novas > 0;
    if (ready && c.fire && this.fireCd <= 0) {
      if (this.f.charge >= gun.energy) {
        this.f.charge -= gun.energy;
        this.fireCd = gun.cooldown;
        if (gun.id === 'pulse') {
          this.heat = Math.min(100, this.heat + 7);
          this.overheated = this.heat >= 100;
        }
        if (gun.id === 'arc') this.novas--;
        this.railCharge = 0;
        this._fireGun(gun);
      } else if (this.alertCd <= 0) {
        this.audio?.playShieldBreak?.();
        this.alertCd = 0.5;
      }
    }
    if (c.missile) this._launchMissile();

    // Homing missile flight.
    if (this.missileActive) {
      if (!this.missileTarget || !this.missileTarget.alive) {
        this.missileTarget = this.enemies.find((e) => e.alive) || null;
      }
      if (!this.missileTarget) {
        this.missileActive = false;
        this.missile.visible = false;
      } else {
        this._v.copy(this.missileTarget.pos).sub(this.missile.position);
        const dist = this._v.length();
        if (dist < 6) {
          this._damageEnemy(this.missileTarget, 76);
          this.effects.explosion(this.missile.position.x, this.missile.position.y, this.missile.position.z, { reinforced: false });
          this.audio?.playExplosion(false);
          this.missileActive = false;
          this.missile.visible = false;
        } else {
          this.missile.position.addScaledVector(this._v.normalize(), Math.min(dist, MISSILE_SPEED * dt));
        }
      }
    }

    this._stepBolts(dt);
  }

  update(dt) {
    if (this.finished || this.paused) return;
    const input = this.input, k = input.keys, actions = input.actions, f = this.f;
    if (actions.has('KeyZ') || input.jumpQueued) this.cockpit = !this.cockpit;
    if (actions.has('KeyH')) this.motion.assisted = !this.motion.assisted;
    if (actions.has('Digit1')) this.gunSlot = 0;
    if (actions.has('Digit2')) this.gunSlot = 1;
    if (actions.has('Digit3')) this.gunSlot = 2;
    const look = input.consumeLook();
    const c = {
      pitch: clamp(Number(k.has('ArrowUp')) - Number(k.has('ArrowDown')) - input.joyY - look.dy * 0.07, -1, 1),
      bank: clamp(Number(k.has('KeyD') || k.has('ArrowRight')) - Number(k.has('KeyA') || k.has('ArrowLeft')) + input.joyX + look.dx * 0.06, -1, 1),
      throttle: Number(k.has('KeyW')) - Number(k.has('KeyS')),
      brake: k.has('KeyS'),
      impulse: actions.has('KeyG'),
      strafe: Number(k.has('KeyA')) - Number(k.has('KeyD')),
      lift: Number(k.has('KeyV')) - Number(k.has('KeyC')),
      stop: k.has('KeyR'),
      boost: k.has('ShiftLeft') || k.has('ShiftRight') || k.has('KeyB'),
      shield: input.shieldHeld,
      fire: input.fireHeld,
      missile: actions.has('KeyQ') || input.shockQueued,
    };
    this.pendingMissile ||= c.missile;
    this.pendingImpulse ||= c.impulse;
    input.consumePresses();
    actions.clear();
    this.accumulator += Math.min(0.1, dt);
    while (this.accumulator >= STEP && !this.finished) {
      this.accumulator -= STEP;
      this.time += STEP;
      this.elapsed += STEP;
      f.auto = false;
      fly(f, c, STEP);
      f.auto = this.motion.assisted;
      manoeuvre(this.motion, c, STEP);
      if (this.capital && this.capital.part < 4) this.motion.offset[2] = Math.min(8, this.motion.offset[2]);
      f.altitude = this.mission.altitude;
      if (f.auto && !c.pitch) f.pitch += (0 - f.pitch) * Math.min(1, STEP * 2.4);
      c.missile = this.pendingMissile;
      this.pendingMissile = false;
      c.impulse = this.pendingImpulse;
      this.pendingImpulse = false;
      this._updateEnemies(STEP);
      this.combat(STEP, c);
      if (this.hitMarker > 0) this.hitMarker = Math.max(0, this.hitMarker - STEP);
      if (!f.hull || this.cargo === 0) {
        this.finish(false);
        break;
      }
      const cleared = this.enemies.length > 0 && this.enemies.every((e) => !e.alive);
      if (this.reveal > 0) {
        this.reveal += STEP;
        if (this.reveal > 2.6) this.finish(true);
      } else if (cleared && !this.finished) {
        if (f.stage < this.mission.stages.length - 1) {
          f.stage += 1;
          this._enterStage();
        } else {
          this.reveal = 0.001;
          this.audio?.playVictory?.();
        }
      }
    }
    this.effects.update(dt);
    this.audio?.flight(f);
    this.present(dt);
  }

  present(dt) {
    const f = this.f, c = this.camera, root = this.plane.root;
    const power = (f.ignition / 3) * (f.boost ? 1.6 : 0.3 + f.speed / 440);
    root.rotation.set(-f.pitch, 0, -f.bank, 'YXZ');
    this.plane.pose(f.gear, 0, power, f.bank, f, this.fireCd || 0);
    if (this.cockpit) this.eye.set(0, 1.29, 2.17).applyQuaternion(root.quaternion);
    else {
      this.eye.set(0, 3.8, -15).applyQuaternion(root.quaternion);
      this.eye.x *= 0.45;
    }
    if (this.reveal > 0) {
      const blend = Math.min(1, this.reveal * 0.6);
      this.cockpit = false;
      this.eye.lerp(this._v.set(12, 7, -26), blend);
    }
    if (dt && !this.cockpit) c.position.lerp(this.eye, 1 - Math.exp(-dt * 9));
    else c.position.copy(this.eye);
    const yaw = -f.bank * 0.62;
    const cp = Math.cos(f.pitch), sp = Math.sin(f.pitch);
    this._dir.set(Math.sin(yaw) * cp, sp, Math.cos(yaw) * cp).normalize();
    if (this.reveal > 0) {
      const blend = Math.min(1, this.reveal * 0.6);
      this._dir.lerp(this._v.set(0, -0.08, 1).normalize(), blend).normalize();
    }
    c.up.set(Math.sin(-f.bank) * 0.42, 1, 0);
    this._look.copy(c.position).add(this._dir);
    c.lookAt(this._look);
    c.fov = (this.cockpit ? 78 : 64) + f.speed * 0.022;
    c.updateProjectionMatrix();
    c.updateMatrixWorld(true);

    if (!this.finished || this.reveal > 0) this._updateEnemies(0);
    this.world.present(f, this.time, this.reducedMotion);
    this.sky.update(this.reducedMotion ? 0 : this.time);
  }

  finish(won) {
    if (this.finished) return;
    this.finished = true;
    this.audio?.stopFlight();
    const score = spaceScore(this.defeatedScore, this.f.hull);
    const result = {
      outcome: won ? 'victory' : 'defeat',
      chapter: this.chapter,
      healthRemaining: this.f.hull,
      score,
      defeatedScore: this.defeatedScore,
      timeSeconds: this.elapsed,
      enemiesDefeated: this.defeated,
      healthBonus: Math.round(this.f.hull * 5),
      timeBonus: 0,
      kind: 'space', transportLost:this.cargo === 0,
    };
    this.onResult?.(result, { checkpoint: won ? null : this.waveCheckpoint });
  }

  getHudState() {
    const f = this.f;
    const stage = this.mission.stages[f.stage];
    const gun = SPACE_GUNS[this.gunSlot] || SPACE_GUNS[0];
    const alive = this.enemies.filter((e) => e.alive).length;
    const stageKills = this.enemies.length - alive;
    const remaining = spaceRemaining(this.chapter, f.stage, stageKills);
    let objective;
    if (this.reveal > 0) objective = 'Final target destroyed · Stand clear';
    else if (alive === 0) objective = 'Stage clear';
    else if (this.lock >= 1 && this.primary) objective = `Locked on ${this.primary.spec.label} · Fire or Q missile`;
    else if (this.primary) objective = `Track ${this.primary.spec.label} · A/D yaw, arrows pitch, 1/2/3 guns`;
    else objective = 'Steer the nose toward the hostile formation';
    if (this.transport?.visible && !this.reveal) {
      const danger = this.bolts.some(b=>b.active && b.escort);
      objective = 'Helix '+Math.ceil(this.cargo)+'% · '+(danger ? 'Incoming · Hold shield' : 'Protect transport · '+alive+' hostiles');
    }
    const boss = this.capital?.alive ? this.capital : null;
    if (boss?.mode === 'approach') objective = Math.hypot(...this.motion.offset.subarray(0, 2)) >= 11
      ? 'Centre the ship · A/D lateral, C/V vertical' : 'Hold W / thrust into the reactor trench';
    else if (boss?.mode === 'escape') objective = `Reverse out · Hold S / reverse · ${Math.ceil(boss.escape)}s`;
    else if (boss) objective = `Destroy ${ECLIPSE_PARTS[boss.part].label} · Fire or Q missile`;
    if (this.primary?.barrier && this.primary.mesh.userData.shield.visible)
      objective += ' · Barrier '+Math.ceil(this.primary.barrier);
    const ammo = gun.id === 'pulse' ? this.overheated ? 'COOLING' : Math.round(this.heat) + '% heat'
      : gun.id === 'rail' ? Math.round(this.railCharge * 100) + '%' : this.novas + ' left';
    const ndc = this.primary ? this.primary.ndc : null;
    return {
      chapter: this.chapter, flight: f, kind: 'space',
      objective,
      waveLabel: `${stage.title} · ${stage.name}`,
      enemiesRemaining: remaining, enemiesDefeated: this.defeated, totalEnemies: this.totalEnemies,
      elapsed: this.elapsed, health: f.hull, maxHealth: 100, energy: f.charge, maxEnergy: 100,
      shield: f.shield, maxShield: 50, shieldActive: f.shieldOn,
      shockwaveCooldown: this.missileCd, shockwaveCooldownMax: MISSILE_COOLDOWN,
      shockwaveReady: this.missiles > 0 && this.primary?.mode !== 'approach' && !this.missileCd && this.lock >= 1 && f.charge >= MISSILE_COST,
      damageFlash: f.impact, lowHealth: f.hull < 25,
      hitMarker: this.hitMarker, hitMarkerKill: this.hitMarkerKill,
      touchMode: this.input.touchMode, pointerLocked: true,
      warning: Boolean(this.warning || this.bolts.some((b) => b.active)),
      target: ndc, range: this.primary ? this.primary.pos.length() : 0, lock: this.lock,
      weapon: `${gun.name} · ${ammo} · Q×${this.missiles} G ${this.impulse ? Math.ceil(this.impulse)+'s' : 'RDY'}`,
      crosshairTarget: this.lock >= 1 || (this.primary && this._gunAimOk(this.primary, gun)),
      wheel: false, boss: boss && { name: 'ECLIPSE', phaseName: boss.mode, remaining: boss.hp, total: boss.maxHp },
      gunSlot: this.gunSlot,
    };
  }

  getDebugInfo() {
    const gun = SPACE_GUNS[this.gunSlot] || SPACE_GUNS[0];
    const alive = this.enemies.filter((e) => e.alive).length;
    return {
      wave: this.f.stage + 1,
      sim: `space ${this.chapter} · ${gun.id} · alive ${alive} · defeated ${this.defeated} · lock ${this.lock.toFixed(2)}`,
      player: `${Math.round(this.f.altitude)} m`,
      hp: this.f.hull,
    };
  }

  dispose() {
    this.audio?.stopFlight();
    this._clearEnemies();
    this.world.dispose();
    this.sky.dispose();
    this.plane.dispose();
    this.effects.dispose();
    this.scene.traverse((o) => {
      o.geometry?.dispose();
      o.material?.dispose();
    });
    this.scene.clear();
  }
}
