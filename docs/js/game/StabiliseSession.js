/**
 * INCURSION 2227 — Phase 4 "TWO EARTHS" stabilisation session (chapter 8).
 * Flies STRATOS-X1 between two Earths while the pilot holds each of three
 * rift anchors in the reticle and fires to charge its stabiliser. A 75-second
 * clock and periodic rift surges create two distinct failure states
 * ('collapse' on timeout, 'lost' on hull depletion), both driven by the pure
 * StabiliseRules module.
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
  STABILISE_ANCHORS,
  STABILISE_ALTITUDE,
  STABILISE_BRIEFS,
  STABILISE_CHAPTER,
  approachCore, coreEncounter,
  STABILISE_TITLES,
  createStabiliseRun,
  stabiliseCheckpoint,
  stabiliseLost,
  stabiliseScore,
  stepStabilise,
} from './StabiliseRules.js';

const STEP = 1 / 60;
const ANCHOR_POSITIONS = [
  new T.Vector3(-46, 18, 150),
  new T.Vector3(52, -16, 160),
  new T.Vector3(0, 26, 190),
];
const ANCHOR_COLORS = [0x5be9ff, 0xffa044, 0xe37bff];

export class StabiliseSession {
  constructor(renderer, profile, options) {
    Object.assign(this, options);
    this.chapter = STABILISE_CHAPTER;
    this.totalEnemies = STABILISE_ANCHORS;
    this.difficulty = options?.settings?.difficulty || 'standard';
    this.scene = new T.Scene();
    this.scene.environment = options.environment;
    this.camera = new T.PerspectiveCamera(70, 1, 0.08, 2400);
    this.sky = buildSkyAndLights(this.scene, { ...profile, shadows: false });
    this.plane = new Stratos(profile.tier);
    this.scene.add(this.plane.root);
    this.world = new FlightWorld(this.scene, this.sky, profile);
    this.effects = new Effects(this.scene, { maxParticles: 160 });
    this._look = new T.Vector3();
    this._dir = new T.Vector3();
    this._v = new T.Vector3();
    this._aimPoint = new T.Vector3();
    this.eye = new T.Vector3();

    // FlightWorld already draws the home Earth. Reuse the existing sky sphere.
    this.mirrorEarth = this.sky.planet;
    this.mirrorEarth.material.uniforms.seed.value = 37;
    this.carrier = new T.Group();
    const hull = new T.MeshStandardMaterial({ color: 0x49617a, metalness: 0.65, roughness: 0.32 });
    const vents = new T.MeshBasicMaterial({ color: 0xff4831, toneMapped: false });
    const wing = new T.ConeGeometry(2.6, 11, 5);
    const port = new T.BoxGeometry(3.5, 0.48, 0.6);
    for (const side of [-1, 1]) {
      const blade = new T.Mesh(wing, hull);
      blade.position.x = side * 3;
      blade.rotation.z = -side * 1.2;
      const slit = new T.Mesh(port, vents);
      slit.position.set(side * 3, 0, -2.1);
      this.carrier.add(blade, slit);
    }
    this.payload = new T.Mesh(new T.OctahedronGeometry(2.1), new T.MeshBasicMaterial({ color: 0x77ffed, toneMapped: false }));
    this.marker = new T.Vector3();
    this.links = new T.LineLoop(new T.BufferGeometry().setFromPoints(ANCHOR_POSITIONS),
      new T.LineBasicMaterial({ color: 0x7aefff, toneMapped: false }));
    this.scene.add(this.carrier, this.payload, this.links);

    // Rift seam between the two worlds (thin glowing torus).
    this.rift = new T.Mesh(
      new T.TorusGeometry(38, 0.32, 6, 64),
      new T.MeshBasicMaterial({ color: 0x9f6bff, transparent: true, opacity: 0.55, toneMapped: false, depthWrite: false }),
    );
    this.rift.position.set(18, 8, 300);
    this.rift.rotation.set(0.4, 0.3, 0.2);
    this.scene.add(this.rift);

    this.anchors = ANCHOR_POSITIONS.map((pos, i) => this._buildAnchor(pos, ANCHOR_COLORS[i], i));
    this.trace = new T.Mesh(
      new T.SphereGeometry(0.55, 6, 5),
      new T.MeshBasicMaterial({ color: 0x9ff4ff, toneMapped: false }),
    );
    this.trace.visible = false;
    this.scene.add(this.trace);
    this.reset(options.checkpoint || startPoint(STABILISE_CHAPTER));
  }

  _buildAnchor(pos, color, index) {
    const group = new T.Group();
    group.position.copy(pos);
    const ringMat = new T.MeshBasicMaterial({ color, toneMapped: false, transparent: true, opacity: 0.9 });
    const ring = new T.Mesh(new T.TorusGeometry(6.2, 0.24, 6, 36), ringMat);
    const inner = new T.Mesh(new T.TorusGeometry(3.4, 0.16, 6, 28), ringMat);
    const coreMat = new T.MeshBasicMaterial({ color, toneMapped: false });
    const core = new T.Mesh(new T.OctahedronGeometry(1.9, 0), coreMat);
    const beamMat = new T.MeshBasicMaterial({ color, transparent: true, opacity: 0.32, toneMapped: false, depthWrite: false });
    const beam = new T.Mesh(new T.CylinderGeometry(0.45, 1.6, 42, 8, 1, true), beamMat);
    beam.position.y = 21;
    group.add(ring, inner, core, beam);
    this.scene.add(group);
    return { group, ring, inner, core, ringMat, coreMat, beam, pos: pos.clone(), index, locked: false, ndc: new T.Vector3(0, 0, 2), visible: true, pulse: 0 };
  }

  reset(cp) {
    const stage = clamp(Number.isInteger(cp?.waveIndex) ? cp.waveIndex : 0, 0, STABILISE_ANCHORS - 1);
    const health = Math.max(65, Number(cp?.health) || 100);
    this.run = createStabiliseRun(stage, { difficulty: this.difficulty });
    this.duration = this.run.timeLeft;
    // Keep viable pulse windows even after a last-second checkpoint.
    if (stage && Number.isFinite(cp?.seconds)) {
      this.run.timeLeft = clamp(cp.seconds, (3-stage)*18, this.duration);
    }
    this.core = coreEncounter();
    this.recoil = stage * 6;
    this.contact = false;
    this.heading = this.hostileTime = this.dilation = this.dilationCd = 0;
    this.reversal = this.shieldAge = 0;
    this.absorbed = stage > 0 && cp?.absorbed === true;
    this.run.anchors = stage;
    this.f = {
      stage,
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
      hull: health,
      shield: 50,
      shieldOn: false,
      ignition: 3,
      powered: true,
      gear: 0,
      airborne: true,
      auto: false,
      impact: 0,
    };
    this.elapsed = Number(cp?.elapsed) || 0;
    this.cockpit = false;
    this.finished = false;
    this.paused = false;
    this.accumulator = 0;
    this.time = 0;
    this.reveal = 0;
    this.fireCd = 0;
    this.surge = 6.2;
    this.warning = false;
    this.aligned = false;
    this.resultOutcome = null;
    this.lastRadio = null;
    this.effects.reset();
    this.world.reset();
    this.anchors.forEach((a, i) => { a.locked = i < stage; a.pulse = 0; a.visible = i >= stage; this._syncAnchor(a); });
    this._syncStages();
    this.waveCheckpoint = { ...stabiliseCheckpoint(stage, { health, elapsed: this.elapsed }),
      seconds:this.run.timeLeft, absorbed:this.absorbed };
    this.onCheckpoint?.(this.waveCheckpoint);
    this._announce();
    this._radio(0);
    this.present(0);
  }

  _syncAnchor(a) {
    const active = !a.locked && a.index === this.run.anchors;
    a.group.visible = true;
    a.ringMat.opacity = a.locked ? 0.18 : active ? 0.92 : 0.36;
    a.beam.visible = active;
    a.core.rotation.set(0.4 + this.time * 0.3, this.time * 0.6, 0);
  }

  _syncStages() {
    for (const a of this.anchors) this._syncAnchor(a);
  }

  _announce() {
    const stage = clamp(this.run.anchors, 0, STABILISE_ANCHORS - 1);
    this.onWaveStart?.({
      label: 'TWO EARTHS',
      count: STABILISE_ANCHORS,
      title: STABILISE_TITLES[stage],
      brief: STABILISE_BRIEFS[stage],
    });
  }

  _radio(index) {
    const line = radioLine(this.chapter, index);
    if (!line) return;
    this.lastRadio = line;
    this.onRadio?.(line);
  }

  resize(w, h) {
    this.camera.aspect = w / h;
    this.camera.updateProjectionMatrix();
  }
  setReducedMotion(on) { this.reducedMotion = on; }
  setPaused(value) { this.paused = value; }
  setDifficulty(value) { this.difficulty = value || 'standard'; }
  retryCheckpoint() { this.reset(this.waveCheckpoint); }
  restartMission() { this.reset(startPoint(STABILISE_CHAPTER)); }

  _currentAnchor() {
    return this.anchors[this.run.anchors] || this.anchors[STABILISE_ANCHORS - 1];
  }

  update(dt) {
    if (this.finished || this.paused) return;
    const input = this.input, k = input.keys, actions = input.actions, f = this.f;
    if (this.reveal && actions.has('KeyT')) this.reveal = 4;
    if (actions.has('KeyZ') || input.jumpQueued) this.cockpit = !this.cockpit;
    if (actions.has('KeyH')) f.auto = !f.auto;
    if (!this.reveal && actions.has('KeyV') && this.dilationCd <= 0) {
      this.dilation = 4;
      this.dilationCd = 15;
      this.effects.spawnRing(0, 0, 18, { startScale: 12, endScale: 1, duration: 1, color: 0xab77ff });
      this.audio?.playLock();
    }
    if (!this.reveal && actions.has('KeyG') && f.charge >= 40 && this.reversal <= 0) {
      f.charge -= 40;
      this.reversal = 2;
      this.core.attack += 2;
      this.effects.spawnRing(0, 0, 18, { startScale: 1, endScale: 22, duration: 1, color: 0xffae55 });
      this.audio?.playExplosion(true);
    }
    const look = input.consumeLook();
    const c = {
      pitch: clamp(Number(k.has('ArrowUp')) - Number(k.has('ArrowDown')) - input.joyY - look.dy * 0.07, -1, 1),
      bank: clamp(Number(k.has('KeyD') || k.has('ArrowRight')) - Number(k.has('KeyA') || k.has('ArrowLeft')) + input.joyX + look.dx * 0.06, -1, 1),
      throttle: Number(k.has('KeyW')) - Number(k.has('KeyS')),
      brake: k.has('KeyS'),
      boost: k.has('ShiftLeft') || k.has('ShiftRight') || k.has('KeyB'),
      shield: input.shieldHeld,
      fire: input.fireHeld,
    };
    input.consumePresses();
    actions.clear();
    this.accumulator += Math.min(0.1, dt);
    while (this.accumulator >= STEP && !this.finished) {
      this.accumulator -= STEP;
      this.time += STEP;
      this.elapsed += STEP;
      if (!this.reveal) {
        fly(f, c, STEP);
        this.heading = clamp(this.heading - c.bank * STEP * 0.78, -0.65, 0.65);
        this.shieldAge = f.shieldOn ? this.shieldAge + STEP : 0;
        this.dilationCd = Math.max(0, this.dilationCd - STEP);
        this.dilation = Math.max(0, this.dilation - STEP);
        this.reversal = Math.max(0, this.reversal - STEP);
        this.hostileTime += STEP * (this.dilation ? 0.22 : 1);
      }
      f.altitude = STABILISE_ALTITUDE;
      if (f.auto && !c.pitch) f.pitch += (0 - f.pitch) * Math.min(1, STEP * 2.4);
      if (this.reveal <= 0) {
        const anchor = this._currentAnchor();
        const core = this.core;
        const marker = core.captured ? anchor.ndc : this.marker;
        const aimOk = marker.z < 1 && marker.z > -1
          && Math.abs(marker.x) < (this.difficulty === 'cadet' ? 0.29 : 0.19) && Math.abs(marker.y) < 0.21;
        this.aligned = aimOk;
        const firing = Boolean(c.fire);
        this.fireCd = Math.max(0, this.fireCd - STEP);
        const event = approachCore(core, STEP, aimOk, f.speed, firing && this.fireCd <= 0);
        const p = this.payload.position;
        if (event === 'destroyed') {
          this.effects.explosion(p.x, p.y, p.z, { reinforced: true });
          this.audio?.playExplosion(true);
        } else if (event === 'collected') {
          this.audio?.playLock();
          this.effects.spawnRing(0, 0, 10, { startScale: 1, endScale: 8, duration: 0.5, color: 0x77ffed });
        }
        if (core.hits && (core.attack -= STEP * (this.dilation ? 0.22 : 1)) <= 0) {
          core.attack = 4;
          this.effects.spawnTracer(p.x, p.y, p.z, 0, 0, 0, { enemy: true });
          strike(f, scaleIncoming(6, this.difficulty));
          this.audio?.playPlayerHit();
        }
        if (firing && aimOk && this.fireCd <= 0) {
          this.fireCd = 0.12;
          const target = core.captured ? anchor.group.position : p;
          this.effects.spawnTracer(this.camera.position.x, this.camera.position.y - 0.3, this.camera.position.z + 1.8,
            target.x, target.y, target.z, { enemy: false });
          this.audio?.playRifle();
        } else if (firing && this.fireCd <= 0) {
          this.fireCd = 0.12;
          this._aimPoint.set(0, 0, -120).applyMatrix4(this.camera.matrixWorld);
          this.effects.spawnTracer(this.camera.position.x, this.camera.position.y - 0.3, this.camera.position.z + 1.8,
            this._aimPoint.x, this._aimPoint.y, this._aimPoint.z, { enemy: false });
          this.audio?.playRifle();
        }
        const before = this.run.anchors;
        const stepResult = stepStabilise(this.run, STEP, { aligned: aimOk && core.range <= 90, firing, overdrive: this.absorbed });
        if (this.run.anchors > before) {
          this.core = coreEncounter();
          this.recoil += 6;
          const locked = this.anchors[before];
          locked.locked = true;
          locked.pulse = 0.001;
          this.effects.explosion(locked.pos.x, locked.pos.y, locked.pos.z, { reinforced: true });
          this.effects.spawnRing(locked.pos.x, locked.pos.y, locked.pos.z, { startScale: 2, endScale: 16, duration: 0.8, color: ANCHOR_COLORS[before] });
          this.audio?.playLock();
          this.audio?.playExplosion(true);
          this._syncStages();
          if (this.run.outcome !== 'stabilised') {
            this.waveCheckpoint = { ...stabiliseCheckpoint(this.run.anchors, { health: f.hull, elapsed: this.elapsed }),
              seconds:this.run.timeLeft, absorbed:this.absorbed };
            this.onCheckpoint?.(this.waveCheckpoint);
            this._announce();
            this.onRadio?.({ who: 'STRATOS-X1', text: 'Another hunter slipped through the gateway. Track the next core.' });
          }
        }
        // Rift surges: telegraph, then hit through shield or hull.
        this.surge -= STEP;
        this.warning = this.surge < 1.25;
        if (this.surge <= 0) {
          this.surge = 6.4;
          if (this.reveal <= 0) {
            if (f.shieldOn && this.shieldAge <= 1.25) {
              this.absorbed = true;
              f.charge = Math.min(100, f.charge + 30);
              this.effects.spawnRing(0, 2, 10, { startScale: 15, endScale: 1, duration: 0.8, color: 0x63ffa2 });
              this.audio?.playLock();
            } else strike(f, scaleIncoming(15, this.difficulty));
            this.audio?.playPlayerHit();
            this.effects.spawnRing(0, 2, 10, { startScale: 2, endScale: 10, duration: 0.5, color: 0x9f6bff });
          }
        }
        if (stepResult === 'stabilised') {
          this.resultOutcome = 'stabilised';
          this.onRadio?.({ who:'STRATOS-X1', text:'Final pulse confirmed. The worlds are separating.' });
          this.reveal = 0.001;
          this.audio?.playVictory?.();
        } else if (stepResult === 'collapse') {
          this.resultOutcome = 'collapse';
          this.onRadio?.({ who:'COMMAND', text:'The network is down. We have atmospheric contact.' });
          this.reveal = 0.001;
          break;
        }
        if (!f.hull && !this.reveal && !this.finished) {
          stabiliseLost(this.run);
          this.resultOutcome = 'lost';
          this._finish(false, 'lost');
          break;
        }
      } else {
        this.reveal += STEP;
        if (this.reveal > 1.4 && !this.contact) {
          this.contact = true;
          if (this.resultOutcome === 'collapse') {
            this.audio?.playExplosion(true);
            this.effects.explosion(0, 22, 138, { reinforced: true });
            this.effects.spawnRing(0, 22, 138, { startScale: 2, endScale: 105, duration: 2, color: 0xff8448 });
          } else this.onRadio?.({ who: 'COMMAND', text: 'Both worlds are clear. NEXUS escaped through the gate. Return to Meridian.' });
        }
        if (this.reveal >= 4) this._finish(this.resultOutcome === 'stabilised', this.resultOutcome);
      }
    }
    this.effects.update(dt);
    if (!this.finished) this.audio?.flight(f);
    this.present(dt);
  }

  present(dt) {
    const f = this.f;
    const c = this.camera, root = this.plane.root;
    const power = (f.ignition / 3) * (f.boost ? 1.6 : 0.3 + f.speed / 440);
    root.rotation.set(-f.pitch, this.heading, -f.bank, 'YXZ');
    this.plane.pose(f.gear, 0, power, f.bank, f, this.fireCd || 0);
    if (this.cockpit) this.eye.set(0, 1.29, 2.17).applyQuaternion(root.quaternion);
    else {
      this.eye.set(0, 3.8, -15).applyQuaternion(root.quaternion);
      this.eye.x *= 0.45;
    }
    if (this.reveal > 0) {
      const blend = Math.min(1, this.reveal * 0.7);
      this.eye.lerp(this._v.set(10, 6, -24), blend);
    }
    if (dt && !this.cockpit) c.position.lerp(this.eye, 1 - Math.exp(-dt * 9));
    else c.position.copy(this.eye);
    const yaw = this.heading;
    const cp = Math.cos(f.pitch), sp = Math.sin(f.pitch);
    this._dir.set(Math.sin(yaw) * cp, sp, Math.cos(yaw) * cp).normalize();
    if (this.reveal > 0) {
      const blend = Math.min(1, this.reveal * 0.7);
      this._dir.lerp(this._v.set(0, 0.14, 0.99).normalize(), blend).normalize();
    }
    c.up.set(Math.sin(-f.bank) * 0.42, 1, 0);
    this._look.copy(c.position).add(this._dir);
    c.lookAt(this._look);
    c.fov = (this.cockpit ? 78 : 64) + f.speed * 0.022;
    c.updateProjectionMatrix();
    c.updateMatrixWorld(true);

    // Anchor placement relative to the moving world, with gentle drift.
    const t = this.time;
    for (const a of this.anchors) {
      const drift = Math.sin(t * 0.35 + a.index * 2.1) * 3.2;
      a.group.position.set(a.pos.x + drift, a.pos.y + Math.cos(t * 0.42 + a.index) * 2.2, a.pos.z);
      const active = !a.locked && a.index === this.run.anchors;
      const s = a.locked ? 0.7 : active ? 1 + Math.sin(t * 3.2) * 0.045 : 0.86;
      a.group.scale.setScalar(s);
      a.ring.rotation.z = t * 0.5 + a.index;
      a.inner.rotation.x = t * 0.8;
      a.core.rotation.y = t * 0.9;
      if (a.pulse > 0) {
        a.pulse += dt;
        if (a.pulse > 1.5) { a.pulse = 0; }
      }
      a.ndc.copy(a.group.position).project(c);
      a.visible = a.group.visible && a.ndc.z < 1 && a.ndc.z > -1;
      if (a.beam.visible) {
        a.beam.material.opacity = 0.24 + (this.aligned ? 0.28 + this.run.progress * 0.2 : 0.05);
        a.beam.scale.x = a.beam.scale.z = 1 + this.run.progress * 0.6;
      }
    }

    const core = this.core;
    const target = this._currentAnchor().group.position;
    this.payload.visible = !core.captured && !this.reveal;
    this.carrier.visible = core.hits > 0 && !this.reveal;
    this.payload.position.copy(target).multiplyScalar(Math.max(12, core.distance) / target.z);
    if (core.hits) this.payload.position.x += Math.sin(this.hostileTime * 1.1) * 8;
    if (core.hits) this.payload.position.multiplyScalar(1 + 0.35 * Math.sin(this.reversal * Math.PI / 2));
    this.payload.rotation.y = t * 2;
    this.payload.scale.setScalar(Math.min(1, core.distance / 70));
    this.carrier.position.copy(this.payload.position);
    this.carrier.rotation.z = Math.sin(this.hostileTime * 1.1) * 0.35;
    this.marker.copy(this.payload.position).project(c);

    this.world.present(f, t, this.reducedMotion);
    this.sky.update(this.reducedMotion ? 0 : t);
    // Camera-relative celestial spheres have radius 42 at unit scale.
    // The two limbs meet at x = 84, just after the countdown ends.
    const lost = this.resultOutcome === 'collapse';
    const opening = Math.min(1, this.reveal / 4);
    const pressure = 1 - this.run.timeLeft / this.duration;
    this.recoil = Math.max(0, this.recoil - dt * 1.5);
    const gap = lost ? 4 - opening * 12 : 40 - 36 * pressure + this.recoil + opening * opening * 56;
    const home = this.world.earth;
    home.position.set(-84 - gap, 28, 190);
    this.mirrorEarth.position.set(84 + gap, 28, 190);
    home.scale.setScalar(2);
    this.mirrorEarth.scale.setScalar(2);
    this.links.visible = this.resultOutcome === 'stabilised';
    this.rift.position.set(0, 28, 190);
    this.rift.scale.setScalar(lost ? 1 + opening * 4 : 1 - opening);
    this.rift.material.color.setHex(lost ? 0xff7537 : this.links.visible ? 0x72ffee : 0x9f6bff);
    this.rift.material.opacity = 0.42 + pressure * 0.32;
    this.rift.rotation.z = t * 0.08;
    const repulsion = 75 * Math.sin(this.reversal * Math.PI / 2);
    for (const rock of this.world.rocks) {
      const i = rock.id;
      rock.position.x = Math.sin(i * 2.2 + t * 0.16) * (60 + opening * 110 + repulsion);
      rock.position.y = 16 + Math.cos(i + t * 0.3) * (18 + pressure * 20 + opening * 65);
      rock.position.z = 118 + i % 7 * 17;
    }
    for (const station of this.world.stations.children) {
      const sign = Math.sign(station.position.x);
      station.rotation.z = sign * (0.4 + (1 - opening) * pressure * Math.sin(t) + (lost ? opening * 6 : 0));
      station.position.y = 6 + sign * (5 + (lost ? opening * 80 : 0));
    }
  }

  _finish(won, outcome) {
    if (this.finished) return;
    this.finished = true;
    this.audio?.stopFlight();
    const run = this.run;
    const score = stabiliseScore({ anchors: run.anchors, timeLeft: run.timeLeft, hull: this.f.hull });
    const result = {
      outcome: won ? 'victory' : 'defeat',
      chapter: STABILISE_CHAPTER,
      stabiliseOutcome: outcome,
      healthRemaining: this.f.hull,
      score,
      defeatedScore: run.anchors * 420,
      timeSeconds: this.elapsed,
      enemiesDefeated: run.anchors,
      healthBonus: Math.round(this.f.hull * 4),
      timeBonus: Math.round(run.timeLeft * 8),
      anchors: run.anchors,
      timeLeft: run.timeLeft,
      kind: 'stabilise',
    };
    const cp = won ? null : this.waveCheckpoint;
    this.onResult?.(result, { checkpoint: cp });
  }

  getHudState() {
    const f = this.f, run = this.run;
    const anchor = this._currentAnchor();
    let objective;
    const core = this.core;
    const task = core.hits ? 'FIRE AT CARRIER · ' + core.hits
      : !core.captured ? 'STEER INTO CORE · ' + Math.ceil(core.distance) + ' m'
      : core.range > 90 ? 'APPROACH ANCHOR · ' + Math.ceil(core.range) + ' m'
      : (this.absorbed && run.stage === 2 ? 'OVERDRIVE · FIRE ' : 'HOLD FIRE · BEAM ') + Math.round(run.progress * 100) + '%';
    if (this.reveal > 0) objective = run.outcome === 'collapse' ? 'Atmospheric contact · Network lost' : 'Rift anchors locked · Space is stabilising';
    else if (this.warning) objective = `Rift surge inbound · Hold E to shield · ${Math.ceil(run.timeLeft)}s`;
    else if (run.outcome) objective = run.outcome === 'collapse' ? 'Stabilisation window collapsed' : 'Hull lost';
    else if (!core.captured || core.range > 90) objective = task;
    else if (this.aligned) objective = `Stabilised ${Math.round(run.progress * 100)}% · Keep firing on the anchor`;
    else objective = `Aim at ${STABILISE_TITLES[run.stage]} · Hold fire to stabilise`;
    const ndc = this.reveal ? null : core.captured ? anchor.ndc : this.marker;

    return {
      chapter: STABILISE_CHAPTER, flight: f, kind: 'stabilise',
      objective,
      waveLabel: `TWO EARTHS · ${STABILISE_TITLES[run.stage]}`,
      enemiesRemaining: STABILISE_ANCHORS - run.anchors,
      enemiesDefeated: run.anchors,
      totalEnemies: STABILISE_ANCHORS,
      elapsed: this.elapsed,
      health: f.hull, maxHealth: 100, energy: f.charge, maxEnergy: 100,
      shield: f.shield, maxShield: 50, shieldActive: f.shieldOn,
      shockwaveCooldown: 0, shockwaveCooldownMax: 1, shockwaveReady: false,
      damageFlash: f.impact, lowHealth: f.hull < 25,
      touchMode: this.input.touchMode, pointerLocked: true,
      warning: Boolean(this.warning),
      target: ndc, range: anchor.visible ? anchor.pos.length() : 0, lock: run.progress,
      weapon: this.reversal ? 'Gravity reversal' : this.dilation ? 'Time dilation'
        : this.absorbed && run.stage === 2 ? 'Continuum overdrive'
        : (core.captured ? 'Beam' : 'Cannon') + ' · G Reverse 40 · V Slow ' + (Math.ceil(this.dilationCd) || 'ready'),
      crosshairTarget: this.aligned,
      wheel: false, boss: null,
      stabilise: {
        task,
        timeLeft: run.timeLeft,
        progress: run.progress,
        anchors: run.anchors,
        total: STABILISE_ANCHORS,
        aligned: this.aligned,
        outcome: run.outcome,
      },
    };
  }

  getDebugInfo() {
    const run = this.run;
    return {
      wave: run.stage + 1,
      sim: `stabilise · anchors ${run.anchors}/${STABILISE_ANCHORS} · ${run.timeLeft.toFixed(1)}s · progress ${(run.progress * 100).toFixed(0)}% · ${run.outcome || 'running'}`,
      player: `${Math.round(this.f.altitude)} m`,
      hp: this.f.hull,
    };
  }

  dispose() {
    this.audio?.stopFlight();
    this.world.dispose();
    this.sky.dispose();
    this.plane.dispose();
    this.effects.dispose();
    const resources = new Set();
    this.scene.traverse((o) => {
      if (o.geometry) resources.add(o.geometry);
      if (o.material) resources.add(o.material);
    });
    for (const resource of resources) resource.dispose();
    this.scene.clear();
  }
}
