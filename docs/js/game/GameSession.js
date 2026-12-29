import { Descent } from './Descent.js';
import { operations, beginObjective, objectiveReady, navigation } from './Operations.js';
import { Arsenal, Gear, ARMS, clearLine } from './Arsenal.js';
/**
 * INCURSION 2227 — "FIRST CONTACT" playable mission session.
 * Owns the 120 m district, AEGIS-7 avatar, third-person camera, wave logic,
 * combat resolution, pooled effects and HUD snapshot generation.
 * Simulation runs on a fixed 1/60 s step; presentation (camera, animation,
 * particles) is updated once per rendered frame.
 */
import * as THREE from '../../vendor/three/three.module.min.js';
import { City } from './City.js';
import { AegisModel } from './AegisModel.js';
import { AegisAnimator } from './AegisAnimator.js';
import { CyborgAnimator, loadCyborgModel } from './CyborgModel.js';
import { PlayerState, PLAYER_STATS } from './PlayerState.js';
import {
  ARENA_HALF,
  PLAYER_RADIUS,
  applyKnockback,
  createPlayerPhysicsState,
  playerSpeed,
  resetPlayerPhysics,
  stepPlayerPhysics,
} from './PlayerPhysics.js';
import { MissionState } from './Mission.js';
import { DroneSystem } from './DroneSystem.js';
import { prewarmWalkerTypes } from './Walker.js';
import { scaleIncoming, difficultySpec } from './Difficulty.js';
import { radioLine } from './Radio.js';
import { Effects, EFFECT_PALETTE } from './Effects.js';
import {
  cameraBoomFraction,
  clamp,
  nearestColliderHit,
  resolveCircleAabb,
} from './Collision.js';

export const FIXED_STEP = 1 / 60;
export const RIFLE = Object.freeze({
  damage: 20,
  cooldown: 0.16,
  range: 72,
  hipSpread: 0.0085,
});
export const SHOCKWAVE = Object.freeze({
  radius: 7.2,
  damage: 45,
});
export const PLAYER_SPAWN = Object.freeze({ x: 0, y: 0, z: -17, yaw: 0 });
const CAMERA_MIN_PITCH = -0.32;
const CAMERA_MAX_PITCH = 1.02;
const WAVE_DELAY = 2.35;
const VICTORY_DELAY = 1.15;
const DEFEAT_DELAY = 1.05;

function wrapAngle(angle) {
  while (angle > Math.PI) angle -= Math.PI * 2;
  while (angle < -Math.PI) angle += Math.PI * 2;
  return angle;
}

function shortestAngle(from, to) {
  return wrapAngle(to - from);
}

export class GameSession {
  /**
   * @param {THREE.WebGLRenderer} renderer
   * @param {object} profile quality profile
   * @param {object} options
   */
  constructor(renderer, profile, options = {}) {
    this.renderer = renderer;
    this.profile = profile;
    this.input = options.input;
    this.audio = options.audio || null;
    this.settings = options.settings || {};
    this._getSettings = typeof options.getSettings === 'function' ? options.getSettings : () => this.settings;
    this.reducedMotion = Boolean(options.reducedMotion);
    this.checkpoint = options.checkpoint || null;
    this.chapter = this.checkpoint?.chapter ?? 0;

    this.onShoulderChange = options.onShoulderChange;
    this.onWaveStart = typeof options.onWaveStart === 'function' ? options.onWaveStart : () => {};
    this.onWaveClear = typeof options.onWaveClear === 'function' ? options.onWaveClear : () => {};
    this.onCheckpoint = typeof options.onCheckpoint === 'function' ? options.onCheckpoint : () => {};
    this.onResult = typeof options.onResult === 'function' ? options.onResult : () => {};
    this.onKill = typeof options.onKill === 'function' ? options.onKill : () => {};
    this.onPlayerDamaged = typeof options.onPlayerDamaged === 'function' ? options.onPlayerDamaged : () => {};
    this.onRadio = typeof options.onRadio === 'function' ? options.onRadio : () => {};
    this._suit = this.settings.suit === 'mk2' ? 'mk2' : 'standard';
    this._radioSent = new Set();

    // ---- World ------------------------------------------------------------
    this.city = new City(renderer, profile, { chapter:this.chapter, reducedMotion: this._isReducedMotion(), environment: options.environment });
    this.scene = this.city.scene;
    if (this.chapter === 12) {
      // Borrow the existing sky textures and sphere geometry for the last shot.
      const primary = this.city.sky.planet;
      this.twin = primary.clone();
      this.twin.material = primary.material.clone();
      this.twin.material.uniforms = { ...primary.material.uniforms, seed:{ value:37 } };
      this.twin.visible = false;
      this.scene.add(this.twin);
    }
    this.colliders = this.city.colliders;

    const maxParticles = profile.tier === 'high' ? 320 : profile.tier === 'medium' ? 250 : 200;
    this.effects = new Effects(this.scene, { maxParticles: Math.round(maxParticles * (profile.particleScale ?? 1)) });
    this.drones = new DroneSystem({
      colliders: this.colliders,
      arenaHalf: ARENA_HALF,
      enemyHpScale: difficultySpec(this.settings.difficulty || 'standard').enemyHp,
      onEvent: (type, payload) => this._onDroneEvent(type, payload),
    });
    this.scene.add(this.drones.group);

    // ---- AEGIS-7 avatar ---------------------------------------------------
    this.playerModel = new AegisModel({ quality: profile?.tier || 'medium', textureSize: profile.textureSize, suit: this._suit });
    this.scene.add(this.playerModel.root);
    this.animator = new AegisAnimator(this.playerModel, { reducedMotion: this._isReducedMotion() });
    this._avatarKind = 'aegis';
    this._avatarTarget = 'aegis';
    this._avatarToken = 0;
    this._disposed = false;
    this._buildAvatarExtras();
    if (this.settings.avatar === 'cyborg') this.setAvatar('cyborg');
    this.arms = new Arsenal();
    this.gear = new Gear(this);

    // ---- Camera -----------------------------------------------------------
    const baseFov = this._resolveBaseFov();
    this.camera = new THREE.PerspectiveCamera(baseFov, 1, 0.08, 280);
    this.camYaw = PLAYER_SPAWN.yaw + Math.PI;
    this.camPitch = 0.015;
    this.baseFov = baseFov;
    this.currentFov = baseFov;
    this.shoulderSide = this.settings.shoulderSide === 'left' ? -1 : 1;
    this.shoulderBlend = this.shoulderSide;
    this._lookIdle = 0;
    this._recentering = false;
    this._recenterTarget = this.camYaw;
    this._shake = 0;
    this._shakeTime = 0;

    // ---- State ------------------------------------------------------------
    this.player = new PlayerState();
    this.physics = createPlayerPhysicsState();
    this.mission = new MissionState(operations(this.chapter));
    // Pre-build walker geometry for this chapter's roster at load so first
    // spawns never pay the geometry-merge cost mid-frame (frame profiling:
    // GHOST PROTOCOL previously hitched 100-150 ms on wave activation).
    prewarmWalkerTypes(this.mission.waves.flatMap(w => w.enemies.map(e => e.type)));
    this.modelYaw = PLAYER_SPAWN.yaw;
    this.waveActive = false;
    this.waveCheckpoint = null;
    this.nextWaveTimer = 0;
    this.victoryTimer = 0;
    this.defeatTimer = 0;
    this.pendingOutcome = null;
    this.finished = false;
    this.result = null;
    this.accumulator = 0;
    this.visualTime = 0;
    this.fireCooldown = 0;
    this.fireFacingTimer = 0;
    this.recoil = 0;
    this.shieldFlash = 0;
    this.damageFlash = 0;
    this.hitMarkerTimer = 0;
    this.hitMarkerKill = false;
    this.lowHealthBeepTimer = 0;
    this.crosshairTarget = false;
    this.shotSequence = 0;
    this.shockwaveSequence = 0;
    this._spreadSeed = 0x2227;
    this.movingRecently = false;
    this.damageIndicators = { front: 0, right: 0, back: 0, left: 0 };
    this.pending = { jump: false, dodge: false, shockwave: false, recenter: false, switchShoulder: false };
    this._wasLanded = false;
    this._lastAimHeld = false;

    // Preallocated scratch objects.
    this._v1 = new THREE.Vector3();
    this._v2 = new THREE.Vector3();
    this._v3 = new THREE.Vector3();
    this._aimBlend = 0;
    this._landingDip = 0;
    this._pivot = new THREE.Vector3();
    this._offset = new THREE.Vector3();
    this._camPos = new THREE.Vector3();
    this._camDir = new THREE.Vector3();
    this._aimPoint = new THREE.Vector3();
    this._shotDir = new THREE.Vector3();
    this._camRight = new THREE.Vector3();
    this._camUp = new THREE.Vector3();
    this._muzzlePos = new THREE.Vector3();
    this._lookTarget = new THREE.Vector3();

    const width = renderer.domElement.clientWidth || (typeof window !== 'undefined' ? window.innerWidth : 1280);
    const height = renderer.domElement.clientHeight || (typeof window !== 'undefined' ? window.innerHeight : 720);
    this.resize(width, height);

    this._resetRun();
    if (this.checkpoint) this._applyCheckpoint(this.checkpoint);
    this._beginWave();
    this._startDescent();
  }

  _startDescent() {
    if (this.chapter === 9 && this.mission.waveIndex === 0 && !this._isReducedMotion()) {
      this.descent = new Descent(this);
    }
  }

  _isReducedMotion() {
    return Boolean(this.reducedMotion || this._getSettings().reducedMotion);
  }

  /**
   * Switch the player avatar live ("aegis" procedural exo-frame or "cyborg" glTF).
   * The glTF download is async; the current avatar stays active until it resolves,
   * and a load failure leaves AEGIS-7 in place so gameplay never blocks on the asset.
   */
  setAvatar(kind) {
    const target = kind === 'cyborg' ? 'cyborg' : 'aegis';
    if (target === this._avatarTarget) return;
    this._avatarTarget = target;
    const token = ++this._avatarToken;
    if (target === 'aegis') {
      const model = new AegisModel({ quality: this.profile?.tier || 'medium', textureSize: this.profile?.textureSize, suit: this._suit });
      this._installAvatar(model, new AegisAnimator(model, { reducedMotion: this._isReducedMotion() }), 'aegis');
      return;
    }
    loadCyborgModel()
      .then((model) => {
        if (this._disposed || token !== this._avatarToken) {
          model.dispose();
          return;
        }
        this._installAvatar(model, new CyborgAnimator(model, { reducedMotion: this._isReducedMotion() }), 'cyborg');
      })
      .catch((error) => {
        if (token === this._avatarToken) this._avatarTarget = this._avatarKind;
        console.warn('[INCURSION 2227] Security Cyborg avatar failed to load; keeping AEGIS-7:', error);
      });
  }

  /** Live difficulty update: scales enemy hull for waves spawned from here on. */
  setDifficulty(difficulty) {
    this.drones.enemyHpScale = difficultySpec(difficulty || 'standard').enemyHp;
  }

  /** Cosmetic MK-II suit (obsidian plate, cyan visor). Purely visual. */
  setSuit(suit) {
    const next = suit === 'mk2' ? 'mk2' : 'standard';
    if (next === this._suit) return;
    this._suit = next;
    if (this._avatarKind === 'aegis' && this._avatarTarget === 'aegis') {
      const model = new AegisModel({ quality: this.profile?.tier || 'medium', textureSize: this.profile?.textureSize, suit: next });
      this._installAvatar(model, new AegisAnimator(model, { reducedMotion: this._isReducedMotion() }), 'aegis');
    }
  }

  _installAvatar(model, animator, kind) {
    const previous = this.playerModel;
    for (const flame of this._jetFlames || []) flame.removeFromParent();
    previous?.root.removeFromParent();
    previous?.dispose();
    this.playerModel = model;
    this.animator = animator;
    this._avatarKind = kind;
    this.scene.add(model.root);
    const jetpack = model.groups?.Jetpack;
    if (jetpack) {
      for (const flame of this._jetFlames || []) jetpack.add(flame);
    }
    this.gear?.attach(this);
    this._syncAvatar(0);
  }

  setReducedMotion(reducedMotion) {
    this.reducedMotion = Boolean(reducedMotion);
    const effective = this._isReducedMotion();
    this.city.setReducedMotion(effective);
    this.animator.setReducedMotion(effective);
  }

  _buildAvatarExtras() {
    // Contact shadow blob.
    const shadowGeo = new THREE.PlaneGeometry(1.9, 1.9);
    this._shadowMesh = new THREE.Mesh(shadowGeo, this.city.materials.contactShadow);
    this._shadowMesh.rotation.x = -Math.PI / 2;
    this._shadowMesh.position.set(PLAYER_SPAWN.x, 0.075, PLAYER_SPAWN.z);
    this._shadowMesh.renderOrder = 0;
    this.scene.add(this._shadowMesh);

    // Cyan energy shield shell around the suit.
    this.shieldGroup = new THREE.Group();
    this.shieldGroup.name = 'Aegis-Energy-Shield';
    this.shieldGroup.visible = false;
    this._shieldGeometry = new THREE.SphereGeometry(1.18, 20, 14);
    this._shieldMaterial = new THREE.ShaderMaterial({
      uniforms: { strength: { value: 0 }, tick: { value: 0 } },
      vertexShader: `varying float edge;
        varying vec3 local;
        void main(){
          vec4 v = modelViewMatrix * vec4(position,1.);
          local = position;
          edge = 1. - abs(dot(normalize(normalMatrix * normal),normalize(-v.xyz)));
          gl_Position = projectionMatrix * v;
        }`,
      fragmentShader: `varying float edge;
        varying vec3 local;
        uniform float strength, tick;
        void main(){
          float rim = pow(max(0.,edge),2.2);
          float wave = pow(.5+.5*cos(10.*local.y-tick+sin(6.*local.x)),12.);
          gl_FragColor=vec4(mix(vec3(.035,.51,.92),vec3(.58,1.,1.),rim),
            .018 + rim*.85 + wave*.13 + strength*.25);
        }`,
      transparent: true,
      opacity: 0.12,
      side: THREE.DoubleSide,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
      toneMapped: false,
    });
    this._shieldWireMaterial = new THREE.MeshBasicMaterial({
      color: 0x9cefff,
      transparent: true,
      opacity: 0.16,
      wireframe: true,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
      toneMapped: false,
    });
    const shell = new THREE.Mesh(this._shieldGeometry, this._shieldMaterial);
    const wire = new THREE.Mesh(this._shieldGeometry, this._shieldWireMaterial);
    wire.scale.setScalar(1.035);
    this.shieldGroup.add(shell, wire);
    this.shieldGroup.renderOrder = 3;
    this.scene.add(this.shieldGroup);

    // Jetpack exhaust flames shown while airborne / dodging.
    this._jetGeometry = new THREE.ConeGeometry(0.058, 0.42, 8, 1, true);
    this._jetGeometry.rotateX(Math.PI);
    this._jetMaterial = new THREE.MeshBasicMaterial({
      color: 0x74efff,
      transparent: true,
      opacity: 0.82,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
      toneMapped: false,
    });
    this._jetFlames = [];
    const jetpack = this.playerModel.groups.Jetpack;
    for (const side of [-1, 1]) {
      const flame = new THREE.Mesh(this._jetGeometry, this._jetMaterial);
      flame.position.set(side * 0.125, -0.5, -0.08);
      flame.visible = false;
      jetpack.add(flame);
      this._jetFlames.push(flame);
    }
  }

  // ---- Lifecycle ----------------------------------------------------------

  resize(width, height) {
    const w = Math.max(1, Number(width) || 1);
    const h = Math.max(1, Number(height) || 1);
    this.camera.aspect = w / h;
    this.camera.updateProjectionMatrix();
    this.effects.setViewportHeight(this.renderer.domElement.height || 720);
  }

  _resetRun() {
    this.descent?.dispose(this);
    this.descent = null;
    this.finalPulse = false;
    if (this.twin) {
      this.twin.visible = false;
      const planet = this.city.sky.planet;
      planet.position.set(-44,50,148);
      planet.scale.setScalar(1);
      planet.material.uniforms.space.value = 0;
    }
    this.nexusPhase = 0;
    if (this.city.restoreLight) this.city.restoreLight.intensity = 0;
    this.playerModel.root.visible=true;
    this.arms.reset();
    this.counter = { last:'', jam:'', left:0, shield:false };
    this.gear.orb.visible = false;
    this.restoring=true;
    this.mission.reset();
    this.player.reset();
    resetPlayerPhysics(this.physics, PLAYER_SPAWN);
    this.modelYaw = PLAYER_SPAWN.yaw;
    this.camYaw = PLAYER_SPAWN.yaw + Math.PI;
    this.camPitch = 0.015;
    this._aimBlend = 0;
    this._landingDip = 0;
    this.currentFov = this.baseFov;
    this.camera.fov = this.baseFov;
    this.camera.updateProjectionMatrix();
    this._lookIdle = 0;
    this._recentering = false;
    this._shake = 0;
    this.fireCooldown = 0;
    this.fireFacingTimer = 0;
    this.recoil = 0;
    this.shieldFlash = 0;
    this.damageFlash = 0;
    this.hitMarkerTimer = 0;
    this.hitMarkerKill = false;
    this.lowHealthBeepTimer = 0;
    this.crosshairTarget = false;
    this.waveActive = false;
    this.nextWaveTimer = 0;
    this.victoryTimer = 0;
    this.defeatTimer = 0;
    this.pendingOutcome = null;
    this.finished = false;
    this.result = null;
    this.accumulator = 0;
    this.damageIndicators.front = 0;
    this.damageIndicators.right = 0;
    this.damageIndicators.back = 0;
    this.damageIndicators.left = 0;
    this.pending.jump = false;
    this.pending.dodge = false;
    this.pending.shockwave = false;
    this.pending.recenter = false;
    this.pending.switchShoulder = false;
    this.movingRecently = false;
    this._radioSent = new Set();
    this.drones.clearAll();
    this.effects.reset();
    this.animator.reset();
    if (this.shieldGroup) this.shieldGroup.visible = false;
    if (this.audio) this.audio.updateDroneHum(false, 0);
    this._syncAvatar(0);
    this._updateCamera(0);
  }

  _applyCheckpoint(checkpoint) {
    if (!checkpoint) return false;
    if (!this.mission.restoreCheckpoint(checkpoint)) return false;
    if (this.chapter === 12 && checkpoint.waveIndex === 3) this.nexusPhase = checkpoint.nexusPhase || 0;
    this.player.reset({
      health: checkpoint.health,
      energy: checkpoint.energy,
      shield: checkpoint.shield,
    });
    return true;
  }

  _emitCheckpoint() {
    this.waveCheckpoint = {...this.mission.makeCheckpoint(this.player.snapshot()),chapter:this.chapter};
    if (this.nexusPhase) this.waveCheckpoint.nexusPhase = this.nexusPhase;
    this.onCheckpoint({ ...this.waveCheckpoint });
  }

  _emitRadio(index) {
    const line = radioLine(this.chapter, index);
    if (!line || this._radioSent.has(index)) return;
    this._radioSent.add(index);
    this.onRadio(line);
  }

  _beginWave() {
    const wave = this.mission.wave;
    this.waveActive = true;
    this.nextWaveTimer = 0;
    this.pending.jump = false;
    this.pending.dodge = false;
    this.pending.shockwave = false;
    this.drones.enemyHpScale = difficultySpec(this._getSettings().difficulty || 'standard').enemyHp;
    if(this.chapter)beginObjective(this,this.restoring);
    else this.drones.spawnWave(wave);
    this.restoring=false;
    this._emitCheckpoint();
    const info = {
      index: wave.index,
      label: wave.label,
      title: wave.title,
      brief: wave.brief,
      number: this.mission.waveNumber,
      count: this.mission.waveCount,
      enemies: wave.enemies.length,
    };
    this.onWaveStart(info);
    if (wave.index === 0) this._emitRadio(0);
    else if (wave.index === this.mission.waveCount - 1) this._emitRadio(1);
    if (this.audio) this.audio.playWaveStart();
  }

  /** Restores the start-of-wave checkpoint after a defeat or from pause. */
  retryCheckpoint() {
    const phase = this.nexusPhase;
    const cp = this.waveCheckpoint ? { ...this.waveCheckpoint } : null;
    this._resetRun();
    if (cp) this._applyCheckpoint(cp);
    this.nexusPhase = phase;
    this._beginWave();
  }

  /** Starts the whole mission again from Wave 1. */
  restartMission() {
    this._resetRun();
    this._beginWave();
    this._startDescent();
  }

  setPaused(paused) {
    this.paused = Boolean(paused);
    if (this.paused && this.audio) this.audio.updateDroneHum(false, 0);
  }

  _emitSound(name, ...args) {
    if (!this.audio) return;
    const fn = this.audio[name];
    if (typeof fn === 'function') fn.apply(this.audio, args);
  }

  // ---- Per-frame update ---------------------------------------------------

  update(dt) {
    if (this.paused || this.finished) return;
    const stepDt = clamp(Number.isFinite(dt) ? dt : 0, 0, 0.1);

    if (this.descent) {
      const skip = this.input?.consumePresses().jump || this.input?.actions.has('KeyT');
      this.input?.consumeLook();
      this.input?.actions.clear();
      if (skip || this._isReducedMotion() || this.descent.update(this, stepDt)) {
        this.descent.dispose(this);
        this.descent = null;
        this._emitRadio(1);
      }
      return;
    }

    // Presses are latched until a fixed step consumes them.
    if (this.input) {
      const presses = this.input.consumePresses();
      if (presses.jump) this.pending.jump = true;
      if (presses.dodge) this.pending.dodge = true;
      if (presses.shockwave) this.pending.shockwave = true;
      if (presses.recenter) this.pending.recenter = true;
      if (presses.switchShoulder) this.pending.switchShoulder = true;
    }
    this._applyLook(stepDt);
    // Refresh the camera before simulation so hitscan rays use this frame's aim.
    this._updateCamera(0);

    this.accumulator += stepDt;
    let steps = 0;
    while (this.accumulator >= FIXED_STEP && steps < 5) {
      this._step(FIXED_STEP);
      this.accumulator -= FIXED_STEP;
      steps += 1;
      if (this.finished) break;
    }
    if (steps >= 5) this.accumulator = 0;
    if (!Number.isFinite(this.accumulator)) this.accumulator = 0;
    if (this.finished) return;

    this._updatePresentation(stepDt);
    if (this.chapter === 12 && this.pendingOutcome === 'victory') {
      const recovery = THREE.MathUtils.smoothstep(5.7 - this.victoryTimer, 0, 3.8);
      this.city.restoreLight.intensity = 2.7 * recovery;
      if (!this._isReducedMotion()) {
        this.camera.position.set(0, 3 + recovery * 42, 15 - recovery * 15);
        this.camera.lookAt(0, 2 + recovery * 64, 35 + recovery * 42);
        if (this.victoryTimer <= 1.9) {
          const primary = this.city.sky.planet;
          const distance = 62 + 8 * (1.9 - this.victoryTimer);
          const depth = 185 / Math.min(1, this.camera.aspect);
          primary.material.uniforms.space.value = 1;
          primary.position.set(-distance, 16, depth);
          primary.scale.setScalar(1.42);
          this.twin.position.set(distance, -10, depth);
          this.twin.scale.setScalar(1.24);
          this.twin.visible = true;
          this.camera.position.set(0, 280, 0);
          this.camera.lookAt(0, 280, 1);
        }
      }
    }
  }

  _applyLook(dt) {
    if (!this.input) return;
    const { dx, dy } = this.input.consumeLook();
    const settings = this._getSettings();
    const sensitivity = clamp(Number(settings.mouseSensitivity) || 1, 0.25, 3);
    const base = (this.input.touchMode ? 0.0033 : 0.00215) * sensitivity;
    const canControl = this.pendingOutcome === null && this.player.isAlive;

    if (canControl && (dx !== 0 || dy !== 0)) {
      this.camYaw -= dx * base;
      this.camPitch = clamp(this.camPitch + dy * base * 0.86, CAMERA_MIN_PITCH, CAMERA_MAX_PITCH);
      this._lookIdle = 0;
      this._recentering = false;
    } else {
      this._lookIdle += dt;
    }

    if (this.pending.recenter) {
      this.pending.recenter = false;
      if (canControl) {
        this._recentering = true;
        this._recenterTarget = this.modelYaw + Math.PI;
      }
    }

    if (this.pending.switchShoulder) {
      this.pending.switchShoulder = false;
      // Keep the stored preference in sync so it persists across sessions.
      this.shoulderSide *= -1;
      const nextSide = this.shoulderSide > 0 ? 'right' : 'left';
      if (this.settings.shoulderSide !== nextSide) {
        this.settings = { ...this.settings, shoulderSide: nextSide };
        this.onShoulderChange?.(nextSide);
      }
    }

    if (this._recentering && canControl) {
      const delta = shortestAngle(this.camYaw, this._recenterTarget);
      const blend = 1 - Math.exp(-Math.max(dt, 0.0001) * 8);
      this.camYaw += delta * blend;
      if (Math.abs(delta) < 0.008) this._recentering = false;
    } else if (
      canControl &&
      this._lookIdle > 2.2 &&
      this.movingRecently &&
      this.input &&
      !this.input.aimHeld
    ) {
      // Gentle auto-recenter after a period without camera input while moving.
      const delta = shortestAngle(this.camYaw, this.modelYaw + Math.PI);
      if (Math.abs(delta) > 0.4) {
        this.camYaw += delta * (1 - Math.exp(-Math.max(dt, 0.0001) * 1.15));
      }
    }
    this.camYaw = wrapAngle(this.camYaw);
  }

  _step(dt) {
    const input = this.input;
    const settings = this._getSettings();
    const alive = this.player.isAlive;

    // Decay transient feedback timers.
    this.fireCooldown = Math.max(0, this.fireCooldown - dt);
    this.fireFacingTimer = Math.max(0, this.fireFacingTimer - dt);
    this.recoil *= Math.exp(-dt * 11);
    if (this.recoil < 0.001) this.recoil = 0;
    this.shieldFlash = Math.max(0, this.shieldFlash - dt * 4.2);
    this.damageFlash = Math.max(0, this.damageFlash - dt * 2.4);
    this.hitMarkerTimer = Math.max(0, this.hitMarkerTimer - dt);
    for (const key of ['front', 'right', 'back', 'left']) {
      this.damageIndicators[key] = Math.max(0, this.damageIndicators[key] - dt * 1.35);
    }

    if (this.mission.isActive) this.mission.advance(dt);

    const move = input ? input.getMove() : { forward: 0, strafe: 0, magnitude: 0, sprint: false };
    const aimHeld = Boolean(input && input.aimHeld && alive && this.pendingOutcome === null);
    const fwdX = -Math.sin(this.camYaw);
    const fwdZ = -Math.cos(this.camYaw);
    const rightX = Math.cos(this.camYaw);
    const rightZ = -Math.sin(this.camYaw);
    const intentX = fwdX * move.forward + rightX * move.strafe;
    const intentZ = fwdZ * move.forward + rightZ * move.strafe;
    this.movingRecently = move.magnitude > 0.35;

    const a=this.arms, p=this.physics;
    const counter = this.counter;
    counter.left = Math.max(0, counter.left - dt);
    const shield = !!input?.shieldHeld;
    const power = shield && !counter.shield ? 'Shield' :
      input?.actions.has('KeyG') && !a.fieldCd && this.player.energy >= 35 ? 'Field' :
      input?.actions.has('KeyV') && a.meter >= 100 ? 'Drive' : '';
    counter.shield = shield;
    if (power && this.chapter >= 9 && this.drones.drones.some(d => d.type === 'temporal' &&
        d.alive && Math.hypot(d.x-p.x,d.z-p.z) < 24)) {
      if (power === counter.last && !counter.left) {
        counter.jam = power;
        counter.left = 3;
        counter.last = '';
        this.onRadio?.({ who:'AEGIS-7', text:power+' disrupted by a Temporal Hunter. Alternate powers.' });
      } else if (!counter.left) counter.last = power;
    }
    a.update(dt, input?.fireHeld);
    this.gear.update(this,dt);
    this.interact=false;
    if(p.grounded){a.airDash=false;a.boosted=false;}
    if(input && alive && !this.pendingOutcome){
      for(const key of input.actions){
        if(key.startsWith('Digit')){a.select(Number(key.slice(-1))-1);this._emitSound('playSwitch');}
        if(key==='Tab')a.wheel=!a.wheel;
        if(key==='KeyT')this.interact=true;
        if(key==='KeyC'){
          a.crouched=!a.crouched;
          if(p.grounded && playerSpeed(p)>5 && !p.dodgeCooldown){
            p.dodgeTimer=.48; p.dodgeCooldown=1.15;p.vx*=1.32;p.vz*=1.32;
          }
        }
        if (counter.left && ((key === 'KeyG' && counter.jam === 'Field') ||
            (key === 'KeyV' && counter.jam === 'Drive'))) continue;
        a.ability(key,this);
      }
      input.actions.clear();
    }
    if(a.crouched && move.sprint && !p.dodgeTimer)a.crouched=false;
    if(this.pending.jump)a.crouched=false;
    const mobility=(a.crouched ? .44 : 1)*(a.drive?1.24:1);
    const wantJump = this.pending.jump;
    const wantDodge = this.pending.dodge;
    const wantShock = this.pending.shockwave;
    if (alive && this.pendingOutcome === null) {
      this.pending.jump = false;
      this.pending.dodge = false;
      this.pending.shockwave = false;
    } else {
      this.pending.jump = false;
      this.pending.dodge = false;
      this.pending.shockwave = false;
    }

    if (alive) {
      // --- Movement, collisions, jump and dodge ---------------------------
      let dodgeX = intentX;
      let dodgeZ = intentZ;
      if (Math.hypot(dodgeX, dodgeZ) < 0.05) {
        dodgeX = Math.sin(this.modelYaw);
        dodgeZ = Math.cos(this.modelYaw);
      }
      const dash=wantDodge && !p.dodgeCooldown && (p.grounded || !a.airDash) && this.player.consumeShotEnergy(14);
      if(dash && !p.grounded){
        a.airDash=true;
        const l=Math.hypot(dodgeX,dodgeZ)||1;
        p.vx=13*dodgeX/l;p.vz=13*dodgeZ/l;p.vy=Math.max(0,p.vy);
        p.dodgeTimer=.22;p.dodgeCooldown=.85;p.invulnerableTimer=.24;p.dodgeCount++;
        this._emitSound('playDodge');
      }
      const wasGrounded = this.physics.grounded;
      const prevDodgeCount = this.physics.dodgeCount;
      stepPlayerPhysics(
        this.physics,
        {
          moveX: intentX,
          moveZ: intentZ,
          sprint: move.sprint && !aimHeld,
          jump: wantJump && this.pendingOutcome === null,
          dodge: dash && this.pendingOutcome === null,
          dodgeX,
          dodgeZ,
        },
        dt,
        {
          colliders: this.colliders,
          arenaHalf: ARENA_HALF,
          radius: PLAYER_RADIUS,
          stats: mobility===1 ? PLAYER_STATS : {
            walkSpeed:PLAYER_STATS.walkSpeed*mobility,sprintSpeed:PLAYER_STATS.sprintSpeed*mobility,
          },
        },
      );

      if (wasGrounded && !this.physics.grounded && this.physics.vy > 0) {
        this._emitSound('playJump');
        this.effects.spawnBurst(this.physics.x, this.physics.y + 0.12, this.physics.z, {
          count: 8,
          colors: [EFFECT_PALETTE.cyan, EFFECT_PALETTE.cyanSoft],
          speedMin: 1.2,
          speedMax: 3.4,
          size: 0.17,
          life: 0.3,
          gravity: -0.8,
          drag: 3,
          upBias: -0.55,
        });
      }
      if (this.physics.dodgeCount > prevDodgeCount) {
        this._emitSound('playDodge');
        this._addShake(0.12);
        this.effects.spawnRing(this.physics.x, 0.14, this.physics.z, {
          startScale: 0.45,
          endScale: 2.6,
          duration: 0.32,
          color: 0x39e6ff,
          opacity: 0.6,
          horizontal: true,
        });
      }
      if (this.physics.landedImpact > 2.5) this._wasLanded = true;

      // --- Energy shield ---------------------------------------------------
      const holdShield = !(counter.left && counter.jam === 'Shield') && Boolean(input && input.shieldHeld) && this.pendingOutcome === null;
      const wasRaised = this.player.shieldRaised;
      this.player.setShield(holdShield);
      const becameRaised = this.player.shieldRaised;
      if (!wasRaised && becameRaised) {
        this._emitSound('playShieldOn');
        this.effects.spawnRing(this.physics.x, this.physics.y + 0.16, this.physics.z, {
          startScale: 0.85,
          endScale: 3.0,
          duration: 0.36,
          color: 0x39e6ff,
          opacity: 0.62,
          horizontal: true,
        });
      }
      this.player.update(dt);
      if (becameRaised && !this.player.shieldRaised && holdShield) {
        // Depleted while holding: feedback for a forced collapse.
        this._emitSound('playShieldBreak');
        this._addShake(0.2);
        this.effects.spawnBurst(this.physics.x, this.physics.y + 1.05, this.physics.z, {
          count: 14,
          colors: [EFFECT_PALETTE.cyan, EFFECT_PALETTE.cyanSoft, EFFECT_PALETTE.ivory],
          speedMin: 3,
          speedMax: 7,
          size: 0.2,
          life: 0.36,
          gravity: 1.2,
          drag: 2.6,
        });
      }

      // --- Shockwave ability ------------------------------------------------
      if (wantShock && this.pendingOutcome === null && this.player.tryShockwave()) {
        this._triggerShockwave();
      }

      // --- Facing ----------------------------------------------------------
      let desiredYaw = this.modelYaw;
      const startFacing = aimHeld || this.fireFacingTimer > 0;
      if (aimHeld) desiredYaw = Math.atan2(fwdX, fwdZ);
      else if (move.magnitude > 0.12) desiredYaw = Math.atan2(intentX, intentZ);
      else if (this.fireFacingTimer > 0) desiredYaw = Math.atan2(fwdX, fwdZ);
      const turnRate = startFacing ? 19 : 12.5;
      this.modelYaw = wrapAngle(
        this.modelYaw + shortestAngle(this.modelYaw, desiredYaw) * (1 - Math.exp(-dt * turnRate)),
      );

      // --- Firing -----------------------------------------------------------
      if (
        input &&
        input.fireHeld &&
        this.fireCooldown <= 0 &&
        this.mission.isActive &&
        this.pendingOutcome === null
      ) {
        this._tryFire(aimHeld);
      }

      // --- Low health warning beep -----------------------------------------
      if (this.player.health > 0 && this.player.health <= 25) {
        this.lowHealthBeepTimer -= dt;
        if (this.lowHealthBeepTimer <= 0) {
          this.lowHealthBeepTimer = 1.9;
          this._emitSound('playLowHealth');
        }
      } else {
        this.lowHealthBeepTimer = 0;
      }
    } else {
      this.player.update(dt);
    }

    // --- Drones and hostile projectiles ------------------------------------
    const dronesMayAct = this.pendingOutcome === null && alive;
    this.drones.field=this.arms;
    this.drones.update(dt, this.visualTime, {
      x: this.physics.x,
      y: this.physics.y,
      z: this.physics.z,
      vx: this.physics.vx,
      vz: this.physics.vz,
      alive: dronesMayAct,
      invulnerable: this.physics.invulnerableTimer > 0,
    });

    // --- Wave progression --------------------------------------------------
    if (this.pendingOutcome === null && this.mission.isActive) {
      if (this.waveActive && (this.chapter ? this._objectiveReady() : this.drones.aliveCount === 0)) {
        const finishedWave = this.mission.wave;
        const info = this.mission.completeWave();
        this.waveActive = false;
        this.pending.jump = false;
        this.pending.dodge = false;
        this.pending.shockwave = false;
        if (info.victory) {
          this.pendingOutcome = 'victory';
          this.victoryTimer = this.chapter === 12 ? 5.7 : VICTORY_DELAY;
          this.onWaveClear({ wave: finishedWave, victory: true });
        } else {
          this.nextWaveTimer = this.chapter ? .24 : WAVE_DELAY;
          this.onWaveClear({ wave: finishedWave, victory: false });
        }
      } else if (!this.waveActive && this.nextWaveTimer > 0) {
        this.nextWaveTimer -= dt;
        if (this.nextWaveTimer <= 0) {
          this.nextWaveTimer = 0;
          if (this.pendingOutcome === null && this.player.isAlive) this._beginWave();
        }
      }
    }

    // --- Deferred result transitions ---------------------------------------
    if (this.pendingOutcome === 'victory') {
      if (this.chapter === 12 && this.input?.actions.delete('KeyT')) this.victoryTimer = 0;
      this.victoryTimer -= dt;
      if (this.victoryTimer <= 0) this._finish('victory');
    } else if (this.pendingOutcome === 'defeat') {
      this.defeatTimer -= dt;
      if (this.defeatTimer <= 0) this._finish('defeat');
    }
    void settings;
  }

  _objectiveReady() {
    const started = this.activated;
    const cleared = objectiveReady(this);
    if (!started && this.activated) {
      for (const drone of this.drones.drones) {
        const boss = drone.model.guardian;
        if (!boss) continue;
        // Per-node rounding can differ from rounding the HP total on nonstandard tiers.
        if (drone.type === 'nexus') {
          boss.hp.fill(0, 0, this.nexusPhase * 2);
          if (this.nexusPhase === 1) this._deployNetwork();
        }
        drone.brain.hp = boss.remaining;
      }
    }
    if (!cleared || this.chapter !== 12 || this.mission.waveNumber !== this.mission.waveCount) return cleared;
    if (!this.finalPulse) {
      this.finalPulse = true;
      this.city.marker.position.set(0, 0, 26);
      this.city.marker.visible = true;
      this.onRadio({who:'COMMAND', text:'The machine is rebooting. Trigger the gravity pulse at the centre ring.'});
      return false;
    }
    if (!this.interact || Math.hypot(this.physics.x, this.physics.z - 26) > 3.6) return false;
    this.city.marker.visible = false;
    this.effects.spawnRing(0,.25,26,{endScale:54, duration:2.5});
    this._emitSound('playTerminal');
    this.onRadio({who:'MERIDIAN', text:'We have power. Both worlds are answering.'});
    return true;
  }

  _deployNetwork() {
    this.mission.reinforcements += 2;
    this.drones.spawnWave({support:true, index:3, enemies:[
      {type:'reaver', x:-14, z:34}, {type:'scout', x:14, z:34},
    ]});
  }

  _addShake(amount) {
    const settings = this._getSettings();
    if (!settings.cameraShake || this._isReducedMotion()) return;
    this._shake = Math.min(1.4, Math.max(this._shake, 0) + amount);
  }

  _triggerShockwave() {
    const id = ++this.shockwaveSequence;
    const x = this.physics.x;
    const z = this.physics.z;
    this._emitSound('playShockwave');
    this._addShake(0.42);
    this.effects.spawnRing(x, 0.16, z, {
      startScale: 0.85,
      endScale: SHOCKWAVE.radius * 1.42,
      duration: 0.52,
      color: 0x39e6ff,
      opacity: 0.92,
      horizontal: true,
    });
    this.effects.spawnRing(x, 1.02, z, {
      startScale: 0.8,
      endScale: SHOCKWAVE.radius * 1.08,
      duration: 0.42,
      color: 0x9cefff,
      opacity: 0.55,
      horizontal: false,
    });
    this.effects.spawnBurst(x, 1.05, z, {
      count: 20,
      colors: [EFFECT_PALETTE.cyan, EFFECT_PALETTE.cyanSoft, EFFECT_PALETTE.ivory],
      speedMin: 4,
      speedMax: 9,
      size: 0.22,
      life: 0.36,
      gravity: 0.4,
      drag: 3.2,
      upBias: 0.08,
    });
    const hits = this.drones.applyShockwave(
      this.physics.x,
      this.physics.y,
      this.physics.z,
      SHOCKWAVE.radius,
      SHOCKWAVE.damage,
      id,
    );
    let anyDestroyed = false;
    for (const hit of hits) {
      if (hit.result.destroyed) anyDestroyed = true;
    }
    if (hits.length > 0) {
      this._showHitMarker(anyDestroyed);
      this._emitSound('playHitConfirm');
    }
  }

  _nextSpread() {
    this._spreadSeed = (Math.imul(this._spreadSeed, 1664525) + 1013904223) >>> 0;
    return this._spreadSeed / 4294967296 - 0.5;
  }

  _tryFire(aimHeld) {
    const a=this.arms || new Arsenal();
    if (!a.trigger(this.player)) {
      this.fireCooldown = .04;
      return;
    }
    this.fireCooldown = ARMS[a.index].delay;
    this.fireFacingTimer = 0.7;
    this.recoil = Math.min(1.25, this.recoil + 0.72);
    this.shotSequence += 1;
    const settings = this._getSettings();

    this.camera.getWorldDirection(this._shotDir);
    const origin = this.camera.position;
    const ox = origin.x;
    const oy = origin.y;
    const oz = origin.z;
    let aimAssist = null;

    // Optional touch aim assist: magnetic cone toward the nearest visible drone.
    if (this.input && this.input.touchMode && settings.touchAimAssist !== false) {
      const candidate = this.drones.findAimAssistTarget(
        ox, oy, oz,
        this._shotDir.x, this._shotDir.y, this._shotDir.z,
        RIFLE.range,
        0.15,
      );
      if (candidate) {
        const dx = candidate.drone.x - ox;
        const dy = candidate.drone.y - oy;
        const dz = candidate.drone.z - oz;
        const dist = Math.hypot(dx, dy, dz) || 1;
        const block = nearestColliderHit(ox, oy, oz, dx / dist, dy / dist, dz / dist, dist - 0.8, this.colliders);
        if (!block) {
          this._shotDir.set(dx / dist, dy / dist, dz / dist);
          aimAssist = candidate.drone;
        }
      }
    }

    if (!aimHeld && !aimAssist && a.index!==2) {
      // Deterministic pseudo-random hip-fire spread (no allocations).
      const spread = RIFLE.hipSpread;
      const ox2 = this._nextSpread() * 2 * spread;
      const oy2 = this._nextSpread() * 2 * spread;
      this._camRight.crossVectors(this._shotDir, THREE.Object3D.DEFAULT_UP).normalize();
      this._camUp.crossVectors(this._camRight, this._shotDir).normalize();
      this._shotDir.addScaledVector(this._camRight, ox2).addScaledVector(this._camUp, oy2).normalize();
    }

    // Resolve the reticle first. Trace again from the shoulder through the barrel
    // and from the muzzle to that point, including cover closer than the camera ray.
    const dir = this._shotDir;
    const cover = nearestColliderHit(ox, oy, oz, dir.x, dir.y, dir.z, RIFLE.range, this.colliders);
    const target = this.drones.findShotTarget(ox, oy, oz, dir.x, dir.y, dir.z, cover?.t ?? RIFLE.range);
    this._aimPoint.copy(origin).addScaledVector(dir, target?.t ?? cover?.t ?? RIFLE.range);
    const muzzle = this.playerModel.getMuzzleWorldPosition(this._muzzlePos);
    const p = this.physics;
    dir.set(muzzle.x - p.x, muzzle.y - p.y - 1.42, muzzle.z - p.z);
    const barrelLength = dir.length();
    dir.normalize();
    const blocked = nearestColliderHit(p.x, p.y + 1.42, p.z, dir.x, dir.y, dir.z, barrelLength, this.colliders);
    if (blocked) muzzle.addScaledVector(dir, blocked.t - barrelLength - 0.01);
    dir.subVectors(this._aimPoint, muzzle);
    const reach = Math.min(RIFLE.range, dir.length() + 0.03);
    dir.normalize();
    const worldHit = blocked ? { box: blocked.box, t: 0 } :
      nearestColliderHit(muzzle.x, muzzle.y, muzzle.z, dir.x, dir.y, dir.z, reach, this.colliders);
    const worldT = worldHit?.t ?? reach;
    const droneHit = !blocked && this.drones.findShotTarget(
      muzzle.x, muzzle.y, muzzle.z, dir.x, dir.y, dir.z, worldT,
    );

    if(a.index===4){
      for(const d of [...this.drones.drones]){
        if(!d.alive)continue;
        const dx=d.x-p.x,dz=d.z-p.z;
        const distance=Math.hypot(dx,d.y-p.y-1.25,dz);
        const facing=dx*this._camDir.x+dz*this._camDir.z;
        if(distance>3.8 || facing<.24*distance || !clearLine({x:p.x,y:p.y+1.25,z:p.z},d,this.colliders))continue;
        this.drones.damageDrone(d,a.combo===3?95:54,'blade-'+this.shotSequence);
        this.effects.impactSparks(d.x,d.y,d.z,{enemy:true,count:9});
        this._showHitMarker(!d.alive);
      }
      this._emitSound('playArc');return;
    }
    if(a.index===3){
      if(this.gear.orb.visible){a.ammo++;return;}
      const end=this._aimPoint.copy(muzzle).addScaledVector(dir,droneHit?.t ?? worldT);
      this.gear.launch(this,end);
      this._emitSound('playDodge');return;
    }
    let endX;
    let endY;
    let endZ;
    let hitDrone = false;
    let destroyed = false;

    if (droneHit && droneHit.t <= worldT && (a.index!==1 || droneHit.t<=17)) {
      hitDrone = true;
      endX = droneHit.x;
      endY = droneHit.y;
      endZ = droneHit.z;
      const shotId = `shot-${this.shotSequence}`;
      const primary=droneHit.drone;
      if(a.index===1){
        primary.stun=.72;
        for(const other of [...this.drones.drones]){
          if(!other.alive || other===primary || Math.hypot(primary.x-other.x,primary.y-other.y,primary.z-other.z)>8 ||
            !clearLine(primary,other,this.colliders))continue;
          other.stun=.72;
          this.effects.spawnTracer(primary.x,primary.y,primary.z,other.x,other.y,other.z,{enemy:false});
          this.drones.damageDrone(other,25,shotId);
        }
      }
      const damage=ARMS[a.index].damage*(a.index===2 && primary.brain.hp<primary.spec.maxHp*.5 ? 1.6 : 1);
      const result = this.drones.damageDrone(primary,damage,shotId,droneHit.component);
      destroyed = result.destroyed;
      this.effects.impactSparks(endX, endY, endZ, {
        enemy: true,
        count: destroyed ? 12 : 8,
        dirX: this._shotDir.x,
        dirY: this._shotDir.y,
        dirZ: this._shotDir.z,
      });
      this._showHitMarker(destroyed);
    } else if (worldHit) {
      endX = muzzle.x + this._shotDir.x * worldT;
      endY = muzzle.y + this._shotDir.y * worldT;
      endZ = muzzle.z + this._shotDir.z * worldT;
      this.effects.impactSparks(endX, endY, endZ, {
        enemy: false,
        surface: worldHit.box,
        count: 6,
        dirX: this._shotDir.x,
        dirY: this._shotDir.y,
        dirZ: this._shotDir.z,
      });
      this._emitSound('playImpact');
    } else {
      endX = muzzle.x + this._shotDir.x * reach;
      endY = muzzle.y + this._shotDir.y * reach;
      endZ = muzzle.z + this._shotDir.z * reach;
    }

    this.effects.muzzleFlash(this._muzzlePos.x, this._muzzlePos.y, this._muzzlePos.z, {
      enemy: false,
      scale: aimHeld ? 0.52 : 0.6,
    });
    this.effects.spawnTracer(
      this._muzzlePos.x, this._muzzlePos.y, this._muzzlePos.z,
      endX, endY, endZ,
      { enemy: false },
    );
    this._emitSound(a.index===1?'playArc':a.index===2?'playBeam':'playRifle');
    if (hitDrone) this._emitSound('playHitConfirm');
    this._addShake(aimHeld ? 0.055 : 0.085);
  }

  _showHitMarker(kill) {
    this.hitMarkerTimer = kill ? 0.26 : 0.17;
    this.hitMarkerKill = Boolean(kill);
  }

  _setDamageIndicator(originX, originZ) {
    const dx = originX - this.physics.x;
    const dz = originZ - this.physics.z;
    const fwdX = -Math.sin(this.camYaw);
    const fwdZ = -Math.cos(this.camYaw);
    const rightX = Math.cos(this.camYaw);
    const rightZ = -Math.sin(this.camYaw);
    const f = dx * fwdX + dz * fwdZ;
    const r = dx * rightX + dz * rightZ;
    let dir;
    if (Math.abs(f) >= Math.abs(r)) dir = f >= 0 ? 'front' : 'back';
    else dir = r >= 0 ? 'right' : 'left';
    this.damageIndicators[dir] = 1;
  }

  // ---- Drone events ---------------------------------------------------------

  _onDroneEvent(type, payload) {
    switch (type) {
      case 'playerHit':
        this._handlePlayerHit(payload);
        break;
      case 'stageBreak':
        this._emitSound('playExplosion',true,payload.drone);
        this.effects.explosion(payload.drone.x,payload.drone.y,payload.drone.z,{reinforced:true});
        if (payload.drone?.type === 'nexus') {
          this.nexusPhase = payload.phase;
          if (this.waveCheckpoint) {
            this.waveCheckpoint.nexusPhase = payload.phase;
            this.onCheckpoint({ ...this.waveCheckpoint });
          }
          if (payload.phase === 1) this._deployNetwork();
          this.onRadio({who:'AEGIS',text:payload.phase === 1 ? 'Network reinforcements. Target the lower nodes.' : 'Shield down. Hit the central core.'});
        }
        if (payload.phase === 1 && payload.drone?.type === 'atlas') {
          this.mission.reinforcements += 2;
          this.drones.spawnWave({support:true,index:3,enemies:[
            {type:'scout',x:18,z:20},{type:'scout',x:-18,z:20}]});
        }
        break;
      case 'repair': {
        const {drone, ally} = payload;
        this.effects.spawnTracer(drone.x,drone.y,drone.z,ally.x,ally.y,ally.z,{enemy:false});
        this.effects.spawnRing(ally.x,ally.y,ally.z,{endScale:3,duration:.5,color:0x49ffc2});
        break;
      }
      case 'enemyAlert':
        this._emitSound('playDroneAlert', payload.drone);
        break;
      case 'enemyFire':
        this.effects.muzzleFlash(payload.x, payload.y, payload.z, { enemy: true, scale: 0.5 });
        this._emitSound('playEnemyRifle', payload);
        break;
      case 'projectileImpact':
        this.effects.impactSparks(payload.x, payload.y, payload.z, { enemy: false, count: 4 });
        break;
      case 'enemyDestroyed':
        this._handleDroneDestroyed(payload);
        break;
      default:
        break;
    }
  }

  _handlePlayerHit(payload) {
    if (!this.player.isAlive || !this.mission.isActive || this.pendingOutcome !== null) return;
    const dx=payload.originX-this.physics.x,dz=payload.originZ-this.physics.z;
    const rear=dx*this._camDir.x+dz*this._camDir.z < -.15*Math.hypot(dx,dz);
    if(rear)this.player.setShield(false);
    const wasShielded = this.player.shieldRaised;
    let amount = scaleIncoming(payload.amount, this._getSettings().difficulty || 'standard');
    if(wasShielded && this.arms.index===4)amount*=.5;
    const result = this.player.takeDamage(amount);

    if (wasShielded && result.absorbed > 0) {
      this.shieldFlash = 1;
      this.effects.spawnBurst(payload.x, payload.y, payload.z, {
        count: 9,
        colors: [EFFECT_PALETTE.cyan, EFFECT_PALETTE.cyanSoft, EFFECT_PALETTE.ivory],
        speedMin: 2.6,
        speedMax: 6.5,
        size: 0.2,
        life: 0.32,
        gravity: 1.2,
        drag: 2.8,
      });
      this.effects.spawnRing(this.physics.x, this.physics.y + 1.02, this.physics.z, {
        startScale: 1.35,
        endScale: 2.15,
        duration: 0.26,
        color: 0x9cefff,
        opacity: 0.72,
        horizontal: false,
      });
      if (result.shieldBroken) {
        this._emitSound('playShieldBreak');
        this._addShake(0.3);
        this.effects.spawnRing(this.physics.x, 0.18, this.physics.z, {
          startScale: 1.0,
          endScale: 4.2,
          duration: 0.42,
          color: 0x39e6ff,
          opacity: 0.6,
          horizontal: true,
        });
      } else {
        this._emitSound('playShieldHit');
        this._addShake(0.16);
      }
    }

    if (result.healthDamage > 0) {
      this.damageFlash = 1;
      this._addShake(0.52);
      this._emitSound('playPlayerHit');
      if (payload.originX !== undefined && payload.originZ !== undefined) {
        applyKnockback(this.physics, payload.originX, payload.originZ, result.healthDamage);
        this._setDamageIndicator(payload.originX, payload.originZ);
      }
      this.effects.spawnBurst(payload.x, payload.y, payload.z, {
        count: 8,
        colors: [EFFECT_PALETTE.orange, EFFECT_PALETTE.ivory, EFFECT_PALETTE.crimson],
        speedMin: 2,
        speedMax: 5.5,
        size: 0.18,
        life: 0.32,
        gravity: 2.4,
        drag: 2.8,
      });
    }

    this.onPlayerDamaged(result, payload);

    if (result.died) this._handlePlayerDeath();
  }

  _handlePlayerDeath() {
    if (!this.player.isAlive) {
      this.mission.fail();
      this.pendingOutcome = 'defeat';
      this.defeatTimer = DEFEAT_DELAY;
      this.pending.jump = false;
      this.pending.dodge = false;
      this.pending.shockwave = false;
      this._addShake(0.6);
      this._emitSound('playShieldBreak');
    }
  }

  _handleDroneDestroyed(payload) {
    const reinforced = payload.type === 'reinforced';
    this.effects.explosion(payload.x, payload.y, payload.z, { reinforced });
    this._emitSound('playExplosion', reinforced, payload);
    const dist = Math.hypot(payload.x - this.physics.x, payload.z - this.physics.z);
    this._addShake(reinforced ? 0.5 : 0.34);
    void dist;
    this.arms.meter=Math.min(100,this.arms.meter+25);
    const score = this.mission.recordKill(payload.type);
    this.onKill({ ...payload, score });
  }

  _finish(outcome) {
    if (this.finished) return;
    this.finished = true;
    this.pendingOutcome = null;
    const result = this.mission.buildResult({
      healthRemaining: outcome === 'victory' ? this.player.health : 0,
    });
    this.result = result;
    if (this.audio) this.audio.updateDroneHum(false, 0);
    if (outcome === 'victory') this._emitSound('playVictory');
    else this._emitSound('playDefeat');
    this.onResult(result, {
      outcome,
      checkpoint: outcome === 'defeat' && this.waveCheckpoint ? { ...this.waveCheckpoint } : null,
    });
  }

  // ---- Presentation ---------------------------------------------------------

  _syncAvatar(dt) {
    const p = this.physics;
    const root = this.playerModel.root;
    root.position.set(p.x, p.y, p.z);
    root.rotation.y = this.modelYaw;

    if (this._shadowMesh) {
      this._shadowMesh.position.set(p.x, 0.076, p.z);
      const air = clamp(1 - p.y * 0.35, 0.45, 1);
      this._shadowMesh.scale.setScalar(air);
    }

    if (this.shieldGroup) {
      const raised = this.player.shieldRaised;
      this.shieldGroup.visible = raised;
      if (raised) {
        this.shieldGroup.position.set(p.x, p.y + 1.0, p.z);
        const pulse = Math.sin(this.visualTime * 4.6) * 0.5 + 0.5;
        this._shieldMaterial.uniforms.strength.value = this.shieldFlash;
        this._shieldMaterial.uniforms.tick.value = this._isReducedMotion() ? 0 : this.visualTime * 3;
        this._shieldWireMaterial.opacity = 0.026 + pulse * 0.012 + this.shieldFlash * 0.32;
        const scale = 1 + this.shieldFlash * 0.05;
        this.shieldGroup.scale.set(scale, scale * 1.12, scale);
      }
    }

    if (this._jetFlames) {
      const thrusting = !p.grounded || p.dodgeTimer > 0;
      for (let i = 0; i < this._jetFlames.length; i += 1) {
        const flame = this._jetFlames[i];
        flame.visible = thrusting;
        if (thrusting) {
          const flicker = 0.82 + Math.sin(this.visualTime * 38 + i * 2.1) * 0.18;
          flame.scale.set(1, flicker * (p.dodgeTimer > 0 ? 1.35 : 1.0), 1);
        }
      }
    }
    void dt;
  }

  _resolveBaseFov() {
    const raw = Number(this._getSettings().fov);
    const fov = Number.isFinite(raw) ? clamp(raw, 54, 80) : 64;
    return fov;
  }

  _updateCamera(dt) {
    const step = Math.max(0, Number(dt) || 0);
    const p = this.physics;
    const aim = Boolean(this.input && this.input.aimHeld && this.player.isAlive && this.pendingOutcome === null);
    const baseFov = this._resolveBaseFov();
    this._aimBlend += (Number(aim) - this._aimBlend) * (1 - Math.exp(-step * 13));
    this._landingDip *= Math.exp(-step * 10);
    const targetFov = aim ? baseFov * 0.72 : baseFov;
    if (step > 0) {
      const blend = step > 0 ? 1 - Math.exp(-step * 12) : 1;
      this.currentFov += (targetFov - this.currentFov) * blend;
      if (Math.abs(this.currentFov - this.camera.fov) > 0.01) {
        this.camera.fov = this.currentFov;
        this.camera.updateProjectionMatrix();
      }
    }

    // Blend the shoulder side smoothly when the player switches sides.
    if (step > 0) {
      const blend = 1 - Math.exp(-step * 9);
      this.shoulderBlend += (this.shoulderSide - this.shoulderBlend) * blend;
    }
    const settings = this._getSettings();
    const offsetPref = clamp(Number(settings.shoulderOffset ?? 0.75), 0, 1);

    // Cinematic closer framing: exploration ~4.1 m, aiming ~2.6 m.
    const sprintFactor = p.grounded ? clamp((playerSpeed(p) - 4.4) / (7.2 - 4.4), 0, 1) * 0.35 : 0;
    const dist = THREE.MathUtils.lerp(4.1 + sprintFactor, 2.62, this._aimBlend) + (this.input && this.input.touchMode ? 0.34 : 0);
    const shift = (0.62 + 0.12 * this._aimBlend) * (0.35 + offsetPref * 0.9) * this.shoulderBlend;
    const height = 1.66 - (this.arms.crouched ? .32 : 0) - 0.06 * this._aimBlend - this._landingDip;
    const cosP = Math.cos(this.camPitch);
    const sinP = Math.sin(this.camPitch);
    const rightX = Math.cos(this.camYaw);
    const rightZ = -Math.sin(this.camYaw);
    this._pivot.set(p.x, p.y + height, p.z);
    this._offset.set(rightX * shift, 0, rightZ * shift);
    const sideHit = cameraBoomFraction(this._pivot, this._offset, this.colliders, 0.18);
    this._pivot.addScaledVector(this._offset, sideHit === null ? 1 : Math.max(0, sideHit - 0.05));
    this._offset.set(
      Math.sin(this.camYaw) * cosP * dist,
      sinP * dist + 0.12,
      Math.cos(this.camYaw) * cosP * dist,
    );

    // Camera collision: pull the boom in front of any building that would occlude it.
    const hit = cameraBoomFraction(this._pivot, this._offset, this.colliders, 0.27);
    const fraction = hit === null ? 1 : Math.max(0.14, hit - 0.04);
    this._camPos.copy(this._pivot).addScaledVector(this._offset, fraction);
    if (this._camPos.y < 0.3) this._camPos.y = 0.3;

    // Optional camera shake (suppressed by the setting or reduced motion).
    if (this._shake > 0.001) {
      this._shakeTime += step;
      const scale = settings.cameraShake && !this._isReducedMotion() ? 1 : 0;
      if (scale > 0) {
        const amp = this._shake * 0.085 * scale * fraction;
        this._camPos.x += (Math.sin(this._shakeTime * 61.3) + Math.sin(this._shakeTime * 37.1) * 0.6) * amp;
        this._camPos.y += (Math.sin(this._shakeTime * 53.7 + 1.3) + Math.sin(this._shakeTime * 29.9) * 0.5) * amp;
        this._camPos.z += Math.sin(this._shakeTime * 47.9 + 0.4) * amp * 0.7;
      }
      if (step > 0) {
        this._shake *= Math.exp(-step * 6.4);
        if (this._shake < 0.001) this._shake = 0;
      }
    }

    this.camera.position.copy(this._camPos);
    this._lookTarget.copy(this._pivot);
    this.camera.lookAt(this._lookTarget);
    this.camera.updateMatrixWorld(true);
    this.camera.getWorldDirection(this._camDir);
  }

  _muzzleClear(point) {
    const p = this.physics;
    const m = this.playerModel.getMuzzleWorldPosition(this._muzzlePos);
    const dir = this._shotDir.set(m.x - p.x, m.y - p.y - 1.42, m.z - p.z);
    if (nearestColliderHit(p.x, p.y + 1.42, p.z, dir.x, dir.y, dir.z, 1, this.colliders)) return false;
    dir.subVectors(point, m);
    return !nearestColliderHit(m.x, m.y, m.z, dir.x, dir.y, dir.z, 1, this.colliders);
  }

  _updateAimIndicator() {
    const settings = this._getSettings();
    const origin = this.camera.position;
    const dir = this._camDir;
    const touchAssist = Boolean(this.input && this.input.touchMode && settings.touchAimAssist !== false);
    if (touchAssist) {
      const candidate = this.drones.findAimAssistTarget(
        origin.x, origin.y, origin.z,
        dir.x, dir.y, dir.z,
        RIFLE.range,
        0.15,
      );
      if (!candidate) {
        this.crosshairTarget = false;
        return;
      }
      const dx = candidate.drone.x - origin.x;
      const dy = candidate.drone.y - origin.y;
      const dz = candidate.drone.z - origin.z;
      const distance = Math.hypot(dx, dy, dz) || 1;
      const block = nearestColliderHit(origin.x, origin.y, origin.z, dx / distance, dy / distance, dz / distance, distance - 0.85, this.colliders);
      this.crosshairTarget = !block && this._muzzleClear(candidate.drone);
      return;
    }
    const worldHit = nearestColliderHit(origin.x, origin.y, origin.z, dir.x, dir.y, dir.z, RIFLE.range, this.colliders);
    const worldT = worldHit ? worldHit.t : RIFLE.range;
    const target = this.drones.findShotTarget(origin.x, origin.y, origin.z, dir.x, dir.y, dir.z, Math.min(worldT, RIFLE.range));
    this.crosshairTarget = Boolean(target) && this._muzzleClear(target);
  }

  _updatePresentation(dt) {
    this.visualTime += dt;
    this.gear.sync(this);
    this.city.update(dt, this.visualTime);
    this.effects.update(dt);

    // Model + animation state.
    this._syncAvatar(dt);
    const p = this.physics;
    const speed = playerSpeed(p);
    const cosY = Math.cos(this.modelYaw);
    const sinY = Math.sin(this.modelYaw);
    const localX = p.vx * cosY - p.vz * sinY;
    const localZ = p.vx * sinY + p.vz * cosY;
    const aiming = Boolean(this.input && (this.input.aimHeld || this.fireFacingTimer > 0) && this.player.isAlive);
    const landed = p.landedImpact > 2.5 || this._wasLanded;
    this.animator.update(dt, {
      speed,
      sprinting: speed > PLAYER_STATS.walkSpeed * 1.08,
      aiming,
      shield: this.player.shieldRaised,
      defeated: !this.player.isAlive,
      grounded: p.grounded,
      vy: p.vy,
      localX,
      localZ,
      recoil: Math.min(1.2, this.recoil),
      crouched:this.arms.crouched,
      dodging: p.dodgeTimer > 0,
      discharge: clamp(1 - (PLAYER_STATS.shockwaveCooldown - this.player.shockwaveCooldown) * 2.8, 0, 1),
      damage: clamp(this.player.lastDamageAmount / 26, 0, 1),
      landed,
    });
    this._wasLanded = false;
    if (landed && !this._isReducedMotion()) this._landingDip = 0.09;

    this._updateCamera(dt);
    this._updateAimIndicator();
    if(this.city.hangar?.boarding)this.city.hangar.camera(this);

    // Continuous drone hum follows the nearest hostile.
    if (this.audio) {
      const nearest = this.drones.nearestDistanceTo(p.x, p.z);
      const active = Number.isFinite(nearest) && this.drones.aliveCount > 0 && this.pendingOutcome === null;
      const proximity = active ? clamp(1 - nearest / 28, 0, 1) : 0;
      this.audio.updateWorld(dt, this.physics, this.camera);
      this.audio.updateDroneHum(active, proximity);
    }
  }

  // ---- HUD snapshot ---------------------------------------------------------

  getHudState() {
    const mission = this.mission;
    const wave = mission.wave;
    const alive = this.waveActive ? this.drones.aliveCount : 0;
    const intermission = !this.waveActive && this.nextWaveTimer > 0;
    let objective;
    let waveLabel;
    if (this.pendingOutcome === 'victory') {
      objective = 'All hostiles neutralised · Sector secure';
      waveLabel = `${wave.label} / ${mission.waveCount} · COMPLETE`;
    } else if (this.pendingOutcome === 'defeat') {
      objective = 'AEGIS-7 signal lost';
      waveLabel = `${wave.label} / ${mission.waveCount}`;
    } else if (intermission) {
      objective = 'Sector clear · Next wave inbound';
      waveLabel = `${wave.label} / ${mission.waveCount} · STAND BY`;
    } else {
      objective = `Defend the research HQ · Clear ${wave.label.toLowerCase()}`;
      waveLabel = `${wave.label} / ${mission.waveCount} · ${wave.title.toUpperCase()}`;
    }
    if(this.chapter && !this.pendingOutcome){
      objective=navigation(this);
      waveLabel=wave.title+' · '+mission.waveNumber+'/'+mission.waveCount;
    }
    if (this.descent) {
      objective = 'Emergency descent · T / Jump to skip';
      waveLabel = 'STRATOS-X1 · RE-ENTRY';
    } else if (this.chapter === 12 && this.pendingOutcome === 'victory') {
      objective = 'Two Worlds · Power restored · T to skip';
    } else if (this.finalPulse && !this.pendingOutcome) {
      const distance = Math.hypot(this.physics.x, this.physics.z - 26);
      objective = distance <= 3.6 ? '[T] Trigger the final pulse' : Math.ceil(distance)+' m · Reach the central pulse relay';
      waveLabel = 'NEXUS PRIME · FINAL PULSE';
    }
    const cooldown = this.player.shockwaveCooldown;
    return {
      boss:this.drones.drones.find(d=>d.model&&d.model.guardian)?.model.guardian,
      chapter:this.chapter,weapon:this.arms.label,field:this.arms.fieldCd,drive:this.arms.drive,
      counter:this.counter, meter:this.arms.meter,wheel:this.arms.wheel,
      health: this.player.health,
      maxHealth: PLAYER_STATS.maxHealth,
      energy: this.player.energy,
      maxEnergy: PLAYER_STATS.maxEnergy,
      shield: this.player.shield,
      maxShield: PLAYER_STATS.maxShield,
      shieldActive: this.player.shieldRaised,
      objective,
      waveLabel,
      waveNumber: mission.waveNumber,
      waveCount: mission.waveCount,
      enemiesRemaining: alive,
      enemiesInWave: wave.enemies.length,
      enemiesDefeated: mission.enemiesDefeated,
      totalEnemies: mission.totalEnemies,
      elapsed: mission.elapsed,
      shockwaveCooldown: cooldown,
      shockwaveCooldownMax: PLAYER_STATS.shockwaveCooldown,
      shockwaveReady: cooldown <= 0 && this.player.energy >= PLAYER_STATS.shockwaveEnergyCost,
      lowHealth: this.player.isAlive && this.player.health <= 28,
      damageFlash: this.damageFlash,
      shieldFlash: this.shieldFlash,
      hitMarker: Math.min(1, this.hitMarkerTimer / 0.17),
      hitMarkerKill: this.hitMarkerKill,
      damageIndicators: { ...this.damageIndicators },
      aiming: Boolean(this.input && this.input.aimHeld),
      crosshairTarget: this.crosshairTarget,
      alive: this.player.isAlive,
      intermission,
      pointerLocked: Boolean(this.input && this.input.pointerLocked),
      touchMode: Boolean(this.input && this.input.touchMode),
    };
  }

  getDebugInfo() {
    return {
      wave: `${this.mission.waveNumber}/${this.mission.waveCount}`,
      sim: `${this.waveActive ? 'combat' : this.pendingOutcome || 'intermission'} · drones ${this.drones.aliveCount} · proj ${this.drones.projectiles.filter((p) => p.active).length}`,
      player: `x ${this.physics.x.toFixed(1)} z ${this.physics.z.toFixed(1)} y ${this.physics.y.toFixed(2)} yaw ${this.camYaw.toFixed(2)}`,
      hp: `${Math.round(this.player.health)} / en ${Math.round(this.player.energy)} / sh ${Math.round(this.player.shield)}`,
    };
  }

  dispose() {
    this.descent?.dispose(this);
    this.descent = null;
    this._disposed = true;
    this._avatarToken += 1;
    if (this.audio) this.audio.updateDroneHum(false, 0);
    // Remove and dispose session-owned objects before the city tears down
    // the rest of its scene (keeps shared city materials intact until then).
    if (this._shieldGeometry) this._shieldGeometry.dispose();
    if (this._shieldMaterial) this._shieldMaterial.dispose();
    if (this._shieldWireMaterial) this._shieldWireMaterial.dispose();
    this.shieldGroup?.removeFromParent();

    if (this._jetGeometry) this._jetGeometry.dispose();
    if (this._jetMaterial) this._jetMaterial.dispose();
    for (const flame of this._jetFlames || []) flame.removeFromParent();

    if (this._shadowMesh) {
      this._shadowMesh.removeFromParent();
      this._shadowMesh.geometry.dispose();
    }

    this.drones.dispose();
    this.drones.group.removeFromParent();
    this.effects.dispose();

    this.playerModel.root.removeFromParent();
    this.gear.dispose();
    this.playerModel.dispose();

    this.twin?.removeFromParent();
    this.twin?.material.dispose();
    this.city.dispose();
  }
}
