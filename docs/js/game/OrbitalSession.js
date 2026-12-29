/**
 * INCURSION 2227 — Phase 3 "ORBITAL INTERCEPT" combat session (chapter 5).
 * Reuses the STRATOS-X1 model, flight physics, sky/planet backdrop and world
 * presentation from the atmospheric flight mission, then adds an orbital
 * target layer: interceptor fighters, an incursion carrier with two shield
 * nodes and an exposed core, fixed-step combat and stage checkpoints.
 */
import * as T from '../../vendor/three/three.module.min.js';
import { buildSkyAndLights } from './City.js';
import { Effects } from './Effects.js';
import { Stratos } from './Stratos.js';
import { fly, strike } from './FlightPhysics.js';
import { startPoint } from './Campaign.js';
import { clamp } from './Collision.js';
import { FlightWorld } from './FlightWorld.js';
import { scaleIncoming } from './Difficulty.js';
import { radioLine } from './Radio.js';
import {
  ORBIT_ALTITUDE,
  ORBIT_CHAPTER,
  ORBIT_CORE_GOALS,
  ORBIT_KILL_GOALS,
  ORBIT_STAGE_COUNT,
  ORBIT_STAGE_BRIEFS,
  ORBIT_STAGE_NAMES,
  ORBIT_STAGE_TITLES,
  ORBIT_TOTAL,
  orbitalRemaining,
  orbitalScore,
  orbitalStageComplete,
  orbitalState,
} from './OrbitalRules.js';

const CARRIER_Z = [430, 320, 210, 140];
const NODE_RADIUS = 0.2;

export class OrbitalSession {
  constructor(renderer, profile, options) {
    Object.assign(this, options);
    this.difficulty = options?.settings?.difficulty || 'standard';
    this.chapter = ORBIT_CHAPTER;
    this.totalEnemies = ORBIT_TOTAL;
    this.scene = new T.Scene();
    this.scene.environment = options.environment;
    this.camera = new T.PerspectiveCamera(68, 1, 0.08, 2400);
    this.sky = buildSkyAndLights(this.scene, { ...profile, shadows: false });
    this.plane = new Stratos(profile.tier);
    this.scene.add(this.plane.root);
    this.world = new FlightWorld(this.scene, this.sky, profile);
    this.effects = new Effects(this.scene, { maxParticles: 160 });
    this.look = new T.Vector3(); this.aim = new T.Vector3(); this.eye = new T.Vector3();
    this._proj = new T.Vector3();
    this._nodeAim = [new T.Vector3(), new T.Vector3(), new T.Vector3()];
    this._nodeWorld = [new T.Vector3(), new T.Vector3(), new T.Vector3()];
    this._nodeAimOk = [false, false, false];
    this._targetWorld = new T.Vector3();

    // Interceptor fighter (same silhouette family as the atmospheric pursuers).
    this.enemy = new T.Group();
    const alloy = new T.MeshStandardMaterial({ color: 0x28344b, metalness: 0.7, roughness: 0.35 });
    const red = new T.MeshBasicMaterial({ color: 0xff4324, toneMapped: false });
    for (const s of [-1, 1]) {
      const wing = new T.Mesh(new T.BoxGeometry(5, 0.35, 2), alloy);
      wing.position.x = s * 2.45; wing.rotation.y = s * 0.53; this.enemy.add(wing);
      const motor = new T.Mesh(new T.CylinderGeometry(0.45, 0.68, 3.3, 8), alloy);
      motor.rotation.x = Math.PI / 2; motor.position.x = s * 1.25; this.enemy.add(motor);
      const flare = new T.Mesh(new T.SphereGeometry(0.48, 8, 6), red);
      flare.position.set(s * 1.25, 0, -1.68); this.enemy.add(flare);
    }
    const fin = new T.Mesh(new T.ConeGeometry(1, 6, 6), alloy);
    fin.rotation.x = Math.PI / 2; this.enemy.add(fin);
    this.missile = new T.Mesh(new T.SphereGeometry(0.41, 6, 5), new T.MeshBasicMaterial({ color: 0x67ffff, toneMapped: false }));
    this.bolt = new T.Mesh(new T.SphereGeometry(0.8, 6, 5), red);
    this.boltVelocity = new T.Vector3();
    this.scene.add(this.enemy, this.missile, this.bolt);
    this._buildCarrier();
    this.reset(options.checkpoint || startPoint(ORBIT_CHAPTER));
  }

  _buildCarrier() {
    const carrier = new T.Group();
    carrier.name = 'HiveCarrier';
    const hull = new T.MeshStandardMaterial({ color: 0x1b2333, metalness: 0.74, roughness: 0.42 });
    const plate = new T.MeshStandardMaterial({ color: 0x3a4c66, metalness: 0.62, roughness: 0.48 });
    const dark = new T.MeshStandardMaterial({ color: 0x10151f, metalness: 0.6, roughness: 0.55 });
    const glow = new T.MeshBasicMaterial({ color: 0xff5a1f, toneMapped: false });
    const engine = new T.MeshBasicMaterial({ color: 0x59e6ff, toneMapped: false });
    const box = (w, h, d, m, x, y, z) => {
      const o = new T.Mesh(new T.BoxGeometry(w, h, d), m);
      o.position.set(x, y, z); carrier.add(o); return o;
    };
    // Main spine and layered armour.
    box(46, 12, 84, hull, 0, 0, 0);
    box(36, 6, 30, plate, 0, 8, 16);
    box(12, 6, 20, plate, 0, 13, 24);
    box(20, 5, 18, dark, 0, -8.5, -4);
    box(54, 3, 12, plate, 0, 3, 30);
    // Prow wedge pointing toward the approaching fighter.
    const prow = new T.Mesh(new T.ConeGeometry(11, 34, 4), plate);
    prow.rotation.x = -Math.PI / 2; prow.rotation.y = Math.PI / 4; prow.position.set(0, 0, -58);
    carrier.add(prow);
    // Side pylons, engines and exhaust flares.
    for (const s of [-1, 1]) {
      box(24, 4, 46, plate, s * 33, -1, 6);
      box(6, 5, 30, hull, s * 22, 1, 4);
      for (const dx of [24, 33, 42]) {
        const nozzle = new T.Mesh(new T.CylinderGeometry(3.2, 3.8, 12, 10), dark);
        nozzle.rotation.x = Math.PI / 2; nozzle.position.set(s * dx, -1, 40); carrier.add(nozzle);
        const flare = new T.Mesh(new T.SphereGeometry(2.8, 8, 6), engine);
        flare.position.set(s * dx, -1, 47.5); carrier.add(flare);
      }
    }
    // Bow hangar strips and tower lights.
    box(30, 1.3, 1.2, glow, 0, 4.6, -42.4);
    box(18, 1.0, 1.0, glow, 0, 11.2, 14);
    box(1.2, 1.0, 14, glow, -12, 8.4, 18);
    box(1.2, 1.0, 14, glow, 12, 8.4, 18);
    // Bow sensor fins.
    box(2, 12, 2, dark, -21, 2, -40);
    box(2, 12, 2, dark, 21, 2, -40);
    // Shield nodes (left/right) and final core, mounted on the bow face.
    const node = (radius, color, x, y, z) => {
      const m = new T.Mesh(new T.IcosahedronGeometry(radius, 1),
        new T.MeshBasicMaterial({ color, toneMapped: false }));
      m.position.set(x, y, z); carrier.add(m); return m;
    };
    const nodeA = node(3.1, 0xffb347, -13, 1, -43.8);
    const nodeB = node(3.1, 0xffb347, 13, 1, -43.8);
    const core = node(4.8, 0xff4324, 0, 0, -47);
    // Armour shutter over the core until stage 3, plus node housings.
    const shutter = new T.Mesh(new T.BoxGeometry(14, 14, 4), dark);
    shutter.position.set(0, 0, -43.2); carrier.add(shutter);
    for (const s of [-1, 1]) {
      const ring = new T.Mesh(new T.TorusGeometry(3.9, 0.55, 6, 18), hull);
      ring.position.set(s * 13, 1, -43.4); carrier.add(ring);
    }
    this.carrier = carrier;
    this.cores = [nodeA, nodeB, core];
    this.shutter = shutter;
    this.scene.add(carrier);
  }

  _coreIndex() {
    return this.f.stage === 2 ? Math.min(1, this.coresDestroyed) : 2;
  }

  _syncCarrier() {
    const stage = this.f.stage;
    this.cores[0].visible = stage === 2 && this.coresDestroyed < 1;
    this.cores[1].visible = stage === 2 && this.coresDestroyed < 2;
    this.cores[2].visible = stage >= 3 && this.coresDestroyed < 3;
    this.shutter.visible = stage < 3;
  }

  reset(cp) {
    const stage = clamp(Number.isInteger(cp?.waveIndex) ? cp.waveIndex : 0, 0, ORBIT_STAGE_COUNT - 1);
    const state = orbitalState(stage, { health: cp?.health ?? 100, savedKills: cp?.enemiesDefeated ?? 0 });
    this.relay = { range:180, progress:0, online:stage > 1 };
    this.f = state;
    this.f.hull = Math.max(65, Number(cp?.health) || 100);
    this.kills = state.kills;
    this.coresDestroyed = state.cores;
    this.elapsed = Number(cp?.elapsed) || 0;
    this.cockpit = false;
    this.finished = false; this.paused = false;
    this.lock = 0; this.nodeHp = 0; this.nodeIndex = -1; this.nodeMaxHp = 100;
    this.fireCd = 0; this.missileCd = 0; this.accumulator = 0; this.time = 0;
    this.reveal = 0; this.revealBurst = 0; this.approach = 2.2;
    this.warning = false; this._turretWarning = false; this.attack = 3.4; this._turretSide = 1;
    this.enemy.visible = this.bolt.visible = this.missile.visible = false;
    this.effects.reset(); this.world.reset();
    this._syncCarrier();
    this.save(); this.present(0);
    this.onRadio?.(radioLine(ORBIT_CHAPTER, 0));
  }

  save() {
    const f = this.f;
    const total = this.kills + this.coresDestroyed;
    this.waveCheckpoint = {
      ...startPoint(ORBIT_CHAPTER, f.stage),
      altitude: ORBIT_ALTITUDE,
      health: f.hull,
      elapsed: this.elapsed,
      enemiesDefeated: total,
      defeatedScore: this.kills * 240 + this.coresDestroyed * 500,
    };
    this.onCheckpoint(this.waveCheckpoint);
    this.onWaveStart({
      label: 'ORBITAL INTERCEPT',
      count: ORBIT_STAGE_COUNT,
      title: ORBIT_STAGE_TITLES[f.stage],
      brief: ORBIT_STAGE_BRIEFS[f.stage],
    });
  }

  _enterStage() {
    this.lock = 0; this.nodeHp = 0; this.nodeIndex = -1;
    this.approach = this.f.stage === 1 ? 2.6 : 2.2;
    this.warning = false; this._turretWarning = false; this.attack = 3.6;
    this.enemy.visible = this.bolt.visible = this.missile.visible = false;
    this._syncCarrier();
    this.save();
    if (this.f.stage === 3) this.onRadio?.(radioLine(ORBIT_CHAPTER, 1));
  }

  resize(w, h) { this.camera.aspect = w / h; this.camera.updateProjectionMatrix(); }
  setReducedMotion(on) { this.reducedMotion = on; }
  setPaused(value) { this.paused = value; }
  setDifficulty(value) { this.difficulty = value || 'standard'; }
  retryCheckpoint() { this.reset(this.waveCheckpoint); }
  restartMission() { this.reset(startPoint(ORBIT_CHAPTER)); }

  _fighterCombat(dt, c) {
    const f = this.f, enemy = this.enemy, pos = enemy.position;
    const goal = ORBIT_KILL_GOALS[f.stage];
    if (!enemy.visible && this.kills < goal && (this.approach -= dt) <= 0) {
      enemy.visible = true; this.hp = 100; this.attack = 4.6; this.lock = 0; this.pass = 0;
      this.side = this.kills % 2 ? -1 : 1;
      this.audio?.playDroneAlert();
    }
    if (!enemy.visible) { this.lock = 0; this.missile.visible = false; return; }
    this.pass += dt;
    const range = 96 + Math.cos(this.pass * 0.68) * 36;
    const x = Math.sin(this.pass * 0.87) * 0.31 + this.side * 0.11 + f.bank * 0.37;
    const y = Math.sin(this.pass * 0.61) * 0.13;
    pos.set(x * range, (Math.sin(f.pitch) + y) * range, Math.cos(f.pitch) * range);
    enemy.rotation.z = 0.76 * Math.cos(this.pass * 0.87);
    const before = this.lock;
    this.lock = clamp(this.lock + (Math.abs(x) < 0.34 ? 1 : -2) * dt, 0, 1);
    if (before < 1 && this.lock === 1) this.audio?.playLock();
    if (c.fire && this.fireCd <= 0) {
      this.fireCd = 0.13;
      const hit = this.lock >= 1 || Math.abs(x) < 0.145;
      this.effects.spawnTracer(1, 0.1, 4, hit ? pos.x : 0, hit ? pos.y : Math.sin(f.pitch) * range, pos.z, { enemy: false });
      if (hit) this.hp -= 9;
      this.audio?.playRifle();
    }
    if (c.missile && this.lock === 1 && !this.missileCd) {
      this.missileCd = 5; this.missile.visible = true; this.missile.position.set(-2, -0.5, 1);
      this.audio?.playDodge();
    }
    if (this.missile.visible) {
      this.aim.subVectors(pos, this.missile.position);
      if (this.aim.length() < 5) { this.hp -= 76; this.missile.visible = false; }
      else this.missile.position.addScaledVector(this.aim.normalize(), dt * 198);
    }
    this.attack -= dt;
    if (this.attack < 1.4 && !this._turretWarning) { this.audio?.playDroneAlert(); this._turretWarning = true; }
    if (this.attack <= 0) {
      this.bolt.position.copy(pos);
      this.boltVelocity.copy(pos).negate().multiplyScalar(0.8);
      this.bolt.visible = true; this.attack = 4.8; this._turretWarning = false;
    }
    if (this.hp <= 0) {
      enemy.visible = false; this._turretWarning = false; this.missile.visible = false;
      this.effects.explosion(pos.x, pos.y, pos.z, { reinforced: true });
      this.audio?.playExplosion(true);
      this.kills++; this.approach = 5; this.lock = 0;
    }
  }

  _carrierCombat(dt, c) {
    const f = this.f;
    const goal = f.stage === 2 ? ORBIT_CORE_GOALS[2] : ORBIT_CORE_GOALS[3];
    if (this.coresDestroyed >= goal) return;
    const idx = this._coreIndex();
    const node = this.cores[idx];
    this._targetWorld.copy(this._nodeWorld[idx]);
    if (this.nodeIndex !== idx) { this.nodeIndex = idx; this.nodeHp = this.nodeMaxHp; }
    const ok = this._nodeAimOk[idx];
    const ax = this._nodeAim[idx].x, ay = this._nodeAim[idx].y;
    const inLock = ok && Math.abs(ax) < NODE_RADIUS * 0.8 && Math.abs(ay) < 0.2;
    const before = this.lock;
    this.lock = clamp(this.lock + (inLock ? 1 : -2) * dt, 0, 1);
    if (before < 1 && this.lock === 1) this.audio?.playLock();
    if (c.fire && this.fireCd <= 0) {
      this.fireCd = 0.13;
      const hit = ok && (this.lock >= 1 || (Math.abs(ax) < NODE_RADIUS * 0.55 && Math.abs(ay) < 0.14));
      const tw = this._targetWorld;
      this.effects.spawnTracer(1, 0.1, 4,
        hit ? tw.x : tw.x + (Math.random() - 0.5) * 10,
        hit ? tw.y : tw.y + (Math.random() - 0.5) * 8,
        tw.z, { enemy: false });
      if (hit) this.nodeHp -= 6;
      this.audio?.playRifle();
    }
    if (c.missile && this.lock === 1 && !this.missileCd) {
      this.missileCd = 5; this.missile.visible = true; this.missile.position.set(-2, -0.5, 1);
      this.audio?.playDodge();
    }
    if (this.missile.visible) {
      this.aim.subVectors(this._targetWorld, this.missile.position);
      if (this.aim.length() < 6) { this.nodeHp -= 50; this.missile.visible = false; }
      else this.missile.position.addScaledVector(this.aim.normalize(), dt * 198);
    }
    // Carrier point-defence turrets keep pressure on the pilot during the run.
    this.attack -= dt;
    this.warning = this.attack < 1.2 && this.attack > 0;
    if (this.attack <= 0) {
      const side = this._turretSide = -(this._turretSide || 1);
      this.boltVelocity.set(-side * 3.5, -1.2, -62);
      this.bolt.position.set(side * 13 + f.bank * 12, 2, Math.max(38, (CARRIER_Z[f.stage] - 58)));
      this.bolt.visible = true; this.attack = 3.5;
      this.audio?.playDroneAlert();
    }
    if (this.nodeHp <= 0) {
      node.visible = false; this.missile.visible = false; this.lock = 0; this.nodeHp = 0;
      this.coresDestroyed++;
      const p = this._targetWorld;
      this.effects.explosion(p.x, p.y, p.z, { reinforced: true });
      this.audio?.playExplosion(true);
      if (this.coresDestroyed >= ORBIT_CORE_GOALS[3]) { this.reveal = 0.001; this.revealBurst = 0; }
    }
  }

  combat(dt, c) {
    if (this.reveal) return;
    this.missileCd = Math.max(0, this.missileCd - dt);
    this.fireCd = Math.max(0, this.fireCd - dt);
    if (this.f.stage <= 1) {
      this.warning = this._turretWarning || this.bolt.visible;
      this._fighterCombat(dt, c);
    } else {
      this.warning = Boolean(this.warning) || this.bolt.visible;
      this._carrierCombat(dt, c);
    }
    if (this.bolt.visible) {
      this.bolt.position.addScaledVector(this.boltVelocity, dt);
      this.bolt.position.x += this.f.bank * dt * 21;
      if (this.bolt.position.z <= 1) {
        if (Math.abs(this.bolt.position.x) < 6) strike(this.f, scaleIncoming(16, this.difficulty));
        this.bolt.visible = false;
      }
    }
  }

  update(dt) {
    if (this.finished || this.paused) return;
    const input = this.input, k = input.keys, actions = input.actions, f = this.f;
    if (actions.has('KeyZ') || input.jumpQueued) this.cockpit = !this.cockpit;
    if (actions.has('KeyH')) f.auto = !f.auto;
    const look = input.consumeLook();
    const c = {
      pitch: clamp(Number(k.has('ArrowUp')) - Number(k.has('ArrowDown')) - input.joyY - look.dy * 0.07, -1, 1),
      bank: clamp(Number(k.has('KeyD') || k.has('ArrowRight')) - Number(k.has('KeyA') || k.has('ArrowLeft')) + input.joyX + look.dx * 0.06, -1, 1),
      throttle: Number(k.has('KeyW')) - Number(k.has('KeyS')), brake: k.has('KeyS'),
      boost: k.has('ShiftLeft') || k.has('KeyB'), shield: input.shieldHeld,
      fire: input.fireHeld, missile: actions.has('KeyQ') || input.shockQueued,
    };
    this.pendingMissile ||= c.missile;
    input.consumePresses(); actions.clear();
    this.accumulator += Math.min(0.1, dt);
    const step = 1 / 60;
    while (this.accumulator >= step && !this.finished) {
      this.accumulator -= step; this.time += step; this.elapsed += step;
      fly(f, c, step);
      c.missile = this.pendingMissile; this.pendingMissile = false;
      this.combat(step, c);
      if (!f.hull) { this.finish(false); break; }
      if (f.stage === 1 && this.kills >= ORBIT_KILL_GOALS[1] && !this.relay.online) {
        const relay = this.relay;
        relay.range = Math.max(35, relay.range - f.speed * step * .16);
        if (relay.range <= 60 && (k.has('KeyT') || c.fire)) relay.progress += step;
        if (relay.progress < 2) continue;
        relay.online = true;
        this.audio?.playTerminal();
        this.onRadio?.({who:'RELAY 06',text:'Signal restored. We see another Earth beyond the carrier.'});
      }
      if (orbitalStageComplete(f.stage, this.kills, this.coresDestroyed)) {
        if (f.stage < ORBIT_STAGE_COUNT - 1) {
          f.stage++;
          this._enterStage();
        } else if ((this.reveal += step) > 4.6) {
          this.finish(true);
        }
      }
    }
    this.effects.update(dt);
    this.audio?.flight(f);
    this.present(dt);
  }

  present(dt) {
    const f = this.f, c = this.camera, root = this.plane.root;
    const power = f.ignition / 3 * (f.boost ? 1.6 : 0.3 + f.speed / 440);
    root.rotation.set(-f.pitch, 0, -f.bank, 'YXZ');
    this.plane.pose(f.gear, 0, power, f.bank, f, this.fireCd || 0);
    this.eye.set(0, 1.29, 2.17);
    if (!this.cockpit) this.eye.set(0, 4.1, -16);
    this.eye.applyQuaternion(root.quaternion);
    if (!this.cockpit) this.eye.x *= 0.4;
    if (dt && !this.cockpit) c.position.lerp(this.eye, 1 - Math.exp(-dt * 9));
    else c.position.copy(this.eye);
    this.look.set(0, Math.sin(f.pitch) * 55 + 1, Math.cos(f.pitch) * 55);
    if (this.reveal) {
      const blend = Math.min(1, this.reveal * 0.55);
      this.cockpit = false;
      c.position.lerp(this.eye.set(9, 4, -22), blend);
      this.look.lerp(this.aim.set(-4, 4, 30), blend);
    }
    c.up.set(Math.sin(f.bank) * 0.36, 1, 0);
    c.lookAt(this.look);
    c.fov = (this.cockpit ? 78 : 61) + f.speed * 0.029;
    c.updateProjectionMatrix();

    // Carrier placement stays relative to the STRATOS-X1 heading.
    const rise = this.reveal ? this.reveal * 0.045 : 0;
    this.carrier.position.set(
      Math.sin(this.time * 0.11) * 9 - f.bank * 36,
      8 - Math.sin(f.pitch) * 36 + Math.sin(this.time * 0.27) * 3 - rise * 30,
      CARRIER_Z[f.stage],
    );
    this.carrier.rotation.set(
      Math.sin(this.time * 0.19) * 0.035 + rise,
      -f.bank * 0.22,
      Math.sin(this.time * 0.13) * 0.06 + (this.reveal ? this.reveal * 0.12 : 0),
    );
    const pulse = 0.84 + Math.sin(this.time * 6.2) * 0.16;
    for (const node of this.cores) if (node.visible) node.scale.setScalar(pulse);
    this.carrier.updateMatrixWorld(true);
    for (let i = 0; i < 3; i++) {
      const node = this.cores[i];
      node.getWorldPosition(this._nodeWorld[i]);
      if (node.visible) {
        this._proj.copy(this._nodeWorld[i]).project(c);
        this._nodeAim[i].copy(this._proj);
        this._nodeAimOk[i] = this._proj.z < 1;
      } else {
        this._nodeAimOk[i] = false;
      }
    }

    this.world.present(f, this.time, this.reducedMotion);
    const station = this.world.stations.children[0];
    const linking = f.stage === 1 && this.kills >= ORBIT_KILL_GOALS[1];
    if (linking) station.position.set(-9, 5, this.relay.range);
    else station.position.set(-42,1,128);
    station.material.emissive.setHex(this.relay.online ? 0x0a664d : linking ? 0x963717 : 0);
    this.sky.update(this.reducedMotion ? 0 : this.time);

    // Sustained secondary detonations while the carrier breaks apart.
    if (this.reveal > 0.15) {
      this.revealBurst -= dt || 0;
      if (this.revealBurst <= 0) {
        this.revealBurst = 0.16;
        const a = this.reveal * 3.7;
        this.effects.explosion(
          this.carrier.position.x + Math.sin(a * 2.3) * 32,
          this.carrier.position.y + Math.sin(a * 1.7) * 12,
          this.carrier.position.z + Math.cos(a * 1.9) * 26 - 18,
          { reinforced: true },
        );
        this.audio?.playExplosion(true);
      }
    }

    // Primary aiming target used by the HUD marker and missile lock.
    if (this.enemy.visible) {
      this.aim.copy(this.enemy.position).project(c);
    } else if (f.stage >= 2 && this.coresDestroyed < (f.stage === 2 ? ORBIT_CORE_GOALS[2] : ORBIT_CORE_GOALS[3])) {
      const idx = this._coreIndex();
      if (this._nodeAimOk[idx]) this.aim.copy(this._nodeAim[idx]);
      else this.aim.set(0, 0, 2);
    } else {
      this.aim.set(0, 0, 2);
    }
  }

  finish(won) {
    this.finished = true;
    this.audio?.stopFlight();
    const score = orbitalScore(this.kills, this.coresDestroyed, this.f.hull);
    const result = {
      outcome: won ? 'victory' : 'defeat',
      healthRemaining: this.f.hull,
      score,
      defeatedScore: this.kills * 240 + this.coresDestroyed * 500,
      timeSeconds: this.elapsed,
      enemiesDefeated: this.kills + this.coresDestroyed,
      healthBonus: Math.round(this.f.hull * 5),
      timeBonus: 0,
    };
    this.onResult(result, { checkpoint: won ? null : this.waveCheckpoint });
  }

  getHudState() {
    const f = this.f;
    const remaining = orbitalRemaining(this.kills, this.coresDestroyed);
    let objective;
    if (this.reveal) objective = 'Carrier core detonated · Stand clear';
    else if (f.stage === 1 && this.kills >= ORBIT_KILL_GOALS[1]) {
      objective = this.relay.range > 60 ? 'Reach Relay 06 · '+Math.ceil(this.relay.range)+' m'
        : 'Restore comms · Hold T or fire · '+Math.floor(this.relay.progress*50)+'%';
    }
    else if (f.stage <= 1) {
      objective = this.enemy.visible
        ? (this.lock === 1 ? 'Locked · Fire or Q missile' : 'Hold the fighter in the reticle to lock')
        : `Intercept picket fighters · ${remaining} remaining`;
    } else if (f.stage === 2) {
      objective = `Destroy the carrier shield nodes · ${Math.max(0, 2 - this.coresDestroyed)} left`;
    } else {
      objective = 'Destroy the carrier core';
    }
    const targeting = this.enemy.visible
      || (f.stage >= 2 && this.coresDestroyed < (f.stage === 2 ? ORBIT_CORE_GOALS[2] : ORBIT_CORE_GOALS[3]) && this._nodeAimOk[this._coreIndex()]);
    const idx = this._coreIndex();
    const range = this.enemy.visible
      ? this.enemy.position.length()
      : this._nodeWorld[idx].distanceTo(this.camera.position);
    return {
      chapter: ORBIT_CHAPTER, flight: f, objective,
      waveLabel: ORBIT_STAGE_TITLES[f.stage] + ' · ' + ORBIT_STAGE_NAMES[f.stage],
      enemiesRemaining: remaining, enemiesDefeated: this.kills + this.coresDestroyed, totalEnemies: ORBIT_TOTAL,
      elapsed: this.elapsed, health: f.hull, maxHealth: 100, energy: f.charge, maxEnergy: 100,
      shield: f.shield, maxShield: 50, shieldActive: f.shieldOn,
      shockwaveCooldown: this.missileCd, shockwaveCooldownMax: 5,
      shockwaveReady: !this.missileCd && this.lock === 1,
      damageFlash: f.impact, lowHealth: f.hull < 25,
      touchMode: this.input.touchMode, pointerLocked: true,
      warning: Boolean(this.warning || this.bolt.visible),
      target: targeting ? this.aim : null, range, lock: this.lock,
      weapon: 'X1 · ' + (this.cockpit ? 'Cockpit' : 'Chase'), crosshairTarget: this.lock === 1,
    };
  }

  getDebugInfo() {
    return {
      wave: this.f.stage + 1,
      sim: 'orbital · kills ' + this.kills + ' · cores ' + this.coresDestroyed,
      player: Math.round(this.f.altitude) + ' m', hp: this.f.hull,
    };
  }

  dispose() {
    this.audio?.stopFlight();
    this.world.dispose(); this.sky.dispose(); this.plane.dispose(); this.effects.dispose();
    this.scene.traverse(o => { o.geometry?.dispose(); o.material?.dispose(); });
    this.scene.clear();
  }
}
