/**
 * INCURSION 2227 — AEGIS-7 CHARACTER INSPECTION viewer.
 * Player-facing turntable opened from the main menu (and ?debug=character).
 * Shows the procedural AEGIS-7 exo-frame and VK-7 pulse rifle with front, rear,
 * left, right, three-quarter and 360° orbit cameras, animation pose previews,
 * helmet/weapon focus, material inspection and adjustable camera distance.
 */
import * as THREE from '../../vendor/three/three.module.min.js';
import { AegisModel } from './AegisModel.js';
import { AegisAnimator } from './AegisAnimator.js';
import { CyborgAnimator, loadCyborgModel } from './CyborgModel.js';
import { applyEnvironment } from '../utilities/environment.js';
import { createCanvas2D, canvasToTexture } from '../utilities/textures.js';

const VIEW_ANGLES = Object.freeze({
  front: 0,
  right: Math.PI / 2,
  rear: Math.PI,
  left: -Math.PI / 2,
  quarter: 0.64,
});

export const CHARACTER_VIEWS = Object.freeze(['front', 'rear', 'left', 'right', 'quarter', 'orbit']);
export const CHARACTER_POSES = Object.freeze(['idle', 'walk', 'run', 'aim', 'shield', 'jump', 'defeat', 'weapon']);
export const CHARACTER_FOCUS = Object.freeze(['full', 'helmet', 'weapon']);
export const CHARACTER_MATERIALS = Object.freeze(['full', 'clay', 'metal', 'wire']);

const DEFAULT_DISTANCE = 4.85;
const NARROW_DISTANCE = 6.4;
const MIN_DISTANCE = 2.2;
const MAX_DISTANCE = 8.2;

function shortestAngle(from, to) {
  let delta = (to - from) % (Math.PI * 2);
  if (delta > Math.PI) delta -= Math.PI * 2;
  if (delta < -Math.PI) delta += Math.PI * 2;
  return delta;
}

export class CharacterViewer {
  constructor(renderer, profile, { reducedMotion = false, environment = null, avatar = 'aegis' } = {}) {
    this.renderer = renderer;
    this.profile = profile;
    this.reducedMotion = Boolean(reducedMotion);
    this.avatarKind = 'aegis';
    this._avatarTarget = 'aegis';
    this._avatarToken = 0;
    this._disposed = false;
    this.scene = new THREE.Scene();
    this.scene.background = new THREE.Color(0x050a13);
    this.scene.fog = new THREE.Fog(0x050a13, 13, 30);
    this.camera = new THREE.PerspectiveCamera(34, 1, 0.1, 80);
    this.angle = VIEW_ANGLES.quarter;
    this.targetAngle = VIEW_ANGLES.quarter;
    this.orbit = false;
    this.poseMode = 'idle';
    this.focus = 'full';
    this.materialMode = 'full';
    this.weaponVisible = true;
    this.distance = null;
    this.elapsed = 0;
    this.previewState = {
      speed: 0, sprinting: false, aiming: false, shield: false, defeated: false,
      grounded: true, vy: 0, localX: 0, localZ: 0, recoil: 0, damage: 0, landed: false,
      weaponInspect: false,
    };
    this._geometries = [];
    this._materials = [];
    this._textures = [];
    this._target = new THREE.Vector3(0, 1.06, 0);
    this._desiredTarget = new THREE.Vector3(0, 1.06, 0);

    applyEnvironment(this.scene, environment, profile);

    const tier = profile?.tier || 'medium';
    this.model = new AegisModel({ quality: tier, textureSize: profile?.textureSize });
    this.model.root.position.set(0, 0.14, 0);
    this.scene.add(this.model.root);
    this.animator = new AegisAnimator(this.model, { reducedMotion });

    this._meshOriginals = new Map();
    this.model.root.traverse((object) => {
      if (object.isMesh) this._meshOriginals.set(object, object.material);
    });
    this._overrides = {};

    this._buildStage();
    this._updateCamera(0, true);
    if (avatar === 'cyborg') this.setAvatar('cyborg');
  }

  /** Swap the inspected avatar live; keeps camera/pose/material settings. */
  setAvatar(kind) {
    const target = kind === 'cyborg' ? 'cyborg' : 'aegis';
    if (target === this._avatarTarget) return;
    this._avatarTarget = target;
    const token = ++this._avatarToken;
    if (target === 'aegis') {
      const model = new AegisModel({ quality: this.profile?.tier || 'medium', textureSize: this.profile?.textureSize });
      this._installAvatar(model, new AegisAnimator(model, { reducedMotion: this.reducedMotion }), 'aegis');
      return;
    }
    loadCyborgModel()
      .then((model) => {
        if (this._disposed || token !== this._avatarToken) {
          model.dispose();
          return;
        }
        this._installAvatar(model, new CyborgAnimator(model, { reducedMotion: this.reducedMotion }), 'cyborg');
      })
      .catch((error) => {
        if (token === this._avatarToken) this._avatarTarget = this.avatarKind;
        console.warn('[INCURSION 2227] Security Cyborg avatar failed to load; keeping AEGIS-7:', error);
      });
  }

  _installAvatar(model, animator, kind) {
    const previous = this.model;
    const position = previous?.root.position.clone();
    previous?.root.removeFromParent();
    previous?.dispose();
    this.model = model;
    this.animator = animator;
    this.avatarKind = kind;
    if (position) model.root.position.copy(position);
    this.scene.add(model.root);
    this._meshOriginals = new Map();
    model.root.traverse((object) => {
      if (object.isMesh) this._meshOriginals.set(object, object.material);
    });
    this._applyMaterialMode();
    this._applyWeaponVisibility();
  }

  _track(geometry) {
    this._geometries.push(geometry);
    return geometry;
  }

  _material(material) {
    this._materials.push(material);
    return material;
  }

  _buildBackdrop() {
    // Soft studio gradient behind the turntable so the dark armour reads in silhouette.
    const backdrop = createCanvas2D(256, 256);
    if (backdrop) {
      const g = backdrop.context;
      const grad = g.createRadialGradient(128, 70, 6, 128, 128, 190);
      grad.addColorStop(0, '#27425f');
      grad.addColorStop(0.42, '#122131');
      grad.addColorStop(1, '#04080f');
      g.fillStyle = grad;
      g.fillRect(0, 0, 256, 256);
      // Faint warm horizon band on the sun side.
      const warm = g.createLinearGradient(0, 150, 256, 190);
      warm.addColorStop(0, 'rgba(255,138,66,0)');
      warm.addColorStop(0.5, 'rgba(255,138,66,0.20)');
      warm.addColorStop(1, 'rgba(255,138,66,0)');
      g.fillStyle = warm;
      g.fillRect(0, 138, 256, 62);
      // Horizontal scan lines like a hangar display.
      g.fillStyle = 'rgba(140,200,255,0.045)';
      for (let y = 0; y < 256; y += 6) g.fillRect(0, y, 256, 1);
      const tex = canvasToTexture(backdrop.canvas, { name: 'inspection-backdrop' });
      this._textures.push(tex);
      this.scene.background = tex;
    }
  }

  _buildStage() {
    this._buildBackdrop();

    // Lighting: warm sunset key, cool sky fill and cyan rim.
    const hemi = new THREE.HemisphereLight(0xbcd6ff, 0x1f1611, 0.95);
    this.scene.add(hemi);
    const key = new THREE.DirectionalLight(0xffdcb4, 3.1);
    key.position.set(-3.6, 5.2, 4.4);
    key.target.position.set(0, 1, 0);
    this.scene.add(key.target);
    if (this.profile?.shadows) {
      key.castShadow = true;
      const size = Math.max(512, Math.min(2048, this.profile.shadowMapSize || 1024));
      key.shadow.mapSize.set(size, size);
      key.shadow.camera.left = -2.6;
      key.shadow.camera.right = 2.6;
      key.shadow.camera.top = 3.4;
      key.shadow.camera.bottom = -1.2;
      key.shadow.camera.near = 1;
      key.shadow.camera.far = 16;
      key.shadow.bias = -0.0006;
      key.shadow.normalBias = 0.025;
      key.shadow.radius = this.profile.shadowType === 'pcfsoft' ? 3 : 1.5;
    }
    this.scene.add(key);
    this.keyLight = key;
    const rim = new THREE.DirectionalLight(0x58d6ff, 2.5);
    rim.position.set(3.6, 3.2, -4.2);
    rim.target.position.set(0, 1.1, 0);
    this.scene.add(rim.target);
    this.scene.add(rim);
    const warm = new THREE.PointLight(0xff7a22, 10, 8, 2);
    warm.position.set(1.9, 0.7, -2.1);
    this.scene.add(warm);
    const fill = new THREE.PointLight(0x6fb4ff, 5, 9, 2);
    fill.position.set(-2.4, 1.8, 2.8);
    this.scene.add(fill);

    // Glossy hangar floor.
    const floorMat = this._material(
      new THREE.MeshStandardMaterial({ color: 0x0c1520, roughness: 0.42, metalness: 0.62, envMapIntensity: 0.75 }),
    );
    const floor = new THREE.Mesh(this._track(new THREE.CircleGeometry(16, 56)), floorMat);
    floor.rotation.x = -Math.PI / 2;
    floor.receiveShadow = true;
    this.scene.add(floor);

    // Raised platform rings.
    const pedestalMat = this._material(new THREE.MeshStandardMaterial({ color: 0x1a2533, roughness: 0.4, metalness: 0.8 }));
    const pedestal = new THREE.Mesh(this._track(new THREE.CylinderGeometry(1.18, 1.32, 0.14, 48)), pedestalMat);
    pedestal.position.y = 0.07;
    pedestal.receiveShadow = true;
    this.scene.add(pedestal);

    const innerMat = this._material(new THREE.MeshStandardMaterial({ color: 0x0d141d, roughness: 0.5, metalness: 0.6 }));
    const inner = new THREE.Mesh(this._track(new THREE.CylinderGeometry(0.88, 0.9, 0.02, 40)), innerMat);
    inner.position.y = 0.145;
    inner.receiveShadow = true;
    this.scene.add(inner);

    const ringMat = this._material(new THREE.MeshBasicMaterial({ color: 0x39e6ff, toneMapped: false }));
    const ring = new THREE.Mesh(this._track(new THREE.TorusGeometry(1.35, 0.02, 8, 72)), ringMat);
    ring.rotation.x = Math.PI / 2;
    ring.position.y = 0.148;
    this.scene.add(ring);
    this.ring = ring;

    const orangeMat = this._material(new THREE.MeshBasicMaterial({ color: 0xff7a1a, toneMapped: false }));
    const arc = new THREE.Mesh(this._track(new THREE.TorusGeometry(1.86, 0.014, 8, 72, Math.PI * 0.72)), orangeMat);
    arc.rotation.x = Math.PI / 2;
    arc.rotation.z = 0.4;
    arc.position.y = 0.03;
    this.scene.add(arc);
    this.arc = arc;

    // Outer floor ring + tick marks to read rotation.
    const outerMat = this._material(new THREE.MeshBasicMaterial({ color: 0x2c5f88, toneMapped: false }));
    const outer = new THREE.Mesh(this._track(new THREE.TorusGeometry(2.35, 0.012, 6, 96)), outerMat);
    outer.rotation.x = Math.PI / 2;
    outer.position.y = 0.02;
    this.scene.add(outer);
    const tickGeo = new THREE.BoxGeometry(0.045, 0.012, 0.42);
    const tickMat = this._material(new THREE.MeshBasicMaterial({ color: 0xffb36b, toneMapped: false }));
    for (let i = 0; i < 12; i += 1) {
      const tick = new THREE.Mesh(tickGeo, tickMat);
      const a = (i / 12) * Math.PI * 2;
      tick.position.set(Math.sin(a) * 2.07, 0.026, Math.cos(a) * 2.07);
      tick.rotation.y = a;
      tick.scale.z = i === 0 ? 1.9 : 0.7;
      this.scene.add(tick);
    }
    this._geometries.push(tickGeo);
  }

  // ---- Public controls -------------------------------------------------------

  setView(view) {
    if (view === 'orbit') {
      this.orbit = true;
      return;
    }
    if (Object.prototype.hasOwnProperty.call(VIEW_ANGLES, view)) {
      this.orbit = false;
      this.targetAngle = VIEW_ANGLES[view];
    }
  }

  setPose(pose) {
    if (CHARACTER_POSES.includes(pose)) {
      this.poseMode = pose;
      if (pose !== 'weapon' && this.focus === 'weapon') this.focus = 'full';
    }
  }

  setFocus(focus) {
    if (!CHARACTER_FOCUS.includes(focus)) return;
    this.focus = focus;
    if (focus === 'weapon') this.poseMode = 'weapon';
    else if (this.poseMode === 'weapon') this.poseMode = 'idle';
  }

  setMaterialMode(mode) {
    if (!CHARACTER_MATERIALS.includes(mode)) return;
    this.materialMode = mode;
    this._applyMaterialMode();
  }

  setWeaponVisible(visible) {
    this.weaponVisible = Boolean(visible);
    this._applyWeaponVisibility();
  }

  setDistance(distance) {
    const value = Number(distance);
    if (!Number.isFinite(value)) return;
    this.distance = Math.min(MAX_DISTANCE, Math.max(MIN_DISTANCE, value));
  }

  setReducedMotion(reducedMotion) {
    this.reducedMotion = Boolean(reducedMotion);
    this.animator.setReducedMotion(reducedMotion);
  }

  resize(width, height) {
    this.camera.aspect = Math.max(1, width) / Math.max(1, height);
    if (this.distance === null) this.distance = this.camera.aspect < 0.82 ? NARROW_DISTANCE : DEFAULT_DISTANCE;
    // Leave the left-hand controls clear, or reserve the lower third on phones.
    const portrait = width < 680 && height > width;
    this.camera.setViewOffset(width, height, portrait ? 0 : -Math.min(185, width * 0.16),
      portrait ? height * 0.155 : 0, width, height);
    this.camera.updateProjectionMatrix();
  }

  _applyWeaponVisibility() {
    if (typeof this.model.setPrimaryWeaponVisible === 'function') this.model.setPrimaryWeaponVisible(this.weaponVisible);
    else if (this.model.groups.Weapon) this.model.groups.Weapon.visible = this.weaponVisible;
  }

  _applyMaterialMode() {
    const mode = this.materialMode;
    let override = this._overrides[mode] || null;
    if (mode !== 'full' && !override) {
      if (mode === 'clay') {
        override = this._material(new THREE.MeshStandardMaterial({ color: 0xb9b4ab, roughness: 0.82, metalness: 0.02 }));
      } else if (mode === 'metal') {
        override = this._material(new THREE.MeshStandardMaterial({ color: 0xcfd6e0, roughness: 0.16, metalness: 1, envMapIntensity: 1.6 }));
      } else if (mode === 'wire') {
        override = this._material(
          new THREE.MeshBasicMaterial({ color: 0x7fe4ff, wireframe: true, transparent: true, opacity: 0.75, toneMapped: false }),
        );
      }
      this._overrides[mode] = override;
    }
    for (const [mesh, original] of this._meshOriginals) {
      mesh.material = mode === 'full' || !override ? original : override;
    }
  }

  // ---- Frame update ------------------------------------------------------------

  _updateCamera(dt, snap = false) {
    if (this.orbit) {
      this.angle += dt * (this.reducedMotion ? 0.16 : 0.52);
    } else {
      const delta = shortestAngle(this.angle, this.targetAngle);
      this.angle += delta * (snap ? 1 : 1 - Math.exp(-dt * 5.5));
    }

    const narrow = this.camera.aspect < 0.82;
    const base = narrow ? NARROW_DISTANCE : DEFAULT_DISTANCE;
    const user = this.distance;
    let distance = user ?? base;
    const targetY = 1.14;

    if (this.focus === 'helmet') {
      if (this.avatarKind === 'cyborg') {
        this._desiredTarget.set(0, 1.72, 0.05);
        this.model.root.localToWorld(this._desiredTarget);
      } else {
        this._desiredTarget.set(0, 0.15, 0.035);
        this.model.groups.Helmet.localToWorld(this._desiredTarget);
      }
      distance = (user ?? base) * 0.21;
    } else if (this.focus === 'weapon') {
      if (this.avatarKind === 'cyborg') {
        this._desiredTarget.set(0.16, 1.34, 0.34);
        this.model.root.localToWorld(this._desiredTarget);
      } else {
        this._desiredTarget.set(0, 0.04, 0.22);
        this.model.groups.Weapon.localToWorld(this._desiredTarget);
      }
      distance = (user ?? base) * (narrow ? 0.52 : 0.27);
    } else {
      this._desiredTarget.set(0, targetY, 0);
    }

    const ease = snap ? 1 : 1 - Math.exp(-dt * 7);
    this._target.lerp(this._desiredTarget, ease);

    const height = this._target.y + (this.focus === 'full' ? 0.1 : 0.04);
    this.camera.position.set(
      this._target.x + Math.sin(this.angle) * distance,
      height,
      this._target.z + Math.cos(this.angle) * distance,
    );
    this.camera.lookAt(this._target);
  }

  update(dt) {
    const step = Math.min(Math.max(Number(dt) || 0, 0), 0.1);
    this.elapsed += step;

    const state = this.previewState;
    state.speed = state.vy = state.localZ = state.recoil = 0;
    state.sprinting = state.aiming = state.shield = state.defeated = state.weaponInspect = false;
    state.grounded = true;
    if (this.poseMode === 'walk') {
      state.speed = 4.4;
      state.localZ = 4.4;
    } else if (this.poseMode === 'run') {
      state.speed = 7.2;
      state.localZ = 7.2;
      state.sprinting = true;
    } else if (this.poseMode === 'aim') {
      state.aiming = true;
      state.recoil = 0.34 + Math.sin(this.elapsed * 3.2) * 0.12;
    } else if (this.poseMode === 'shield') {
      state.shield = true;
    } else if (this.poseMode === 'defeat') {
      state.defeated = true;
    } else if (this.poseMode === 'jump') {
      state.grounded = false;
      state.vy = 2.2;
    } else if (this.poseMode === 'weapon') {
      state.aiming = true;
      state.weaponInspect = true;
      state.recoil = 0.06;
    }
    this.animator.update(step, state);
    this._applyWeaponVisibility();
    this.model.root.updateMatrixWorld(true);

    this.arc.rotation.z = 0.4 + this.elapsed * (this.reducedMotion ? 0.08 : 0.3);
    const pulse = 0.78 + Math.sin(this.elapsed * 1.6) * 0.12;
    this.ring.material.color.setRGB(0.22 * pulse, 0.9 * pulse, 1.0 * pulse);
    this._updateCamera(step);
  }

  render(renderer) {
    renderer.render(this.scene, this.camera);
  }

  dispose() {
    this._disposed = true;
    this._avatarToken += 1;
    this.keyLight.dispose();
    this.model.dispose();
    for (const geometry of new Set(this._geometries)) geometry.dispose();
    for (const material of new Set(this._materials)) material.dispose();
    for (const texture of new Set(this._textures)) texture.dispose();
    this.scene.clear();
  }
}
