/**
 * INCURSION 2227 — development-only AEGIS-7 character inspection viewer.
 * Opened with ?debug=character. Supports front, rear, left, right and 360°
 * orbit cameras plus animation pose previews. Never shown in normal gameplay.
 */
import * as THREE from '../../vendor/three/three.module.min.js';
import { AegisModel } from './AegisModel.js';
import { AegisAnimator } from './AegisAnimator.js';

const VIEW_ANGLES = {
  front: 0,
  right: Math.PI / 2,
  rear: Math.PI,
  left: -Math.PI / 2,
};

function shortestAngle(from, to) {
  let delta = (to - from) % (Math.PI * 2);
  if (delta > Math.PI) delta -= Math.PI * 2;
  if (delta < -Math.PI) delta += Math.PI * 2;
  return delta;
}

export class CharacterViewer {
  constructor(renderer, profile, { reducedMotion = false } = {}) {
    this.renderer = renderer;
    this.profile = profile;
    this.reducedMotion = Boolean(reducedMotion);
    this.scene = new THREE.Scene();
    this.scene.background = new THREE.Color(0x040914);
    this.scene.fog = new THREE.Fog(0x040914, 9, 20);
    this.camera = new THREE.PerspectiveCamera(34, 1, 0.1, 60);
    this.angle = 0;
    this.targetAngle = 0;
    this.orbit = false;
    this.poseMode = 'idle';
    this.elapsed = 0;
    this._geometries = [];
    this._materials = [];
    this._textures = [];

    this.model = new AegisModel();
    this.model.root.position.set(0, 0.14, 0);
    this.scene.add(this.model.root);
    this.animator = new AegisAnimator(this.model, { reducedMotion });

    this._buildStage();
    this._updateCamera(0, true);
  }

  _track(geometry) {
    this._geometries.push(geometry);
    return geometry;
  }

  _buildStage() {
    // Lighting: warm key, cyan rim, soft fill.
    const hemi = new THREE.HemisphereLight(0xc7d9ff, 0x1c1714, 1.3);
    this.scene.add(hemi);
    const key = new THREE.DirectionalLight(0xffe0bd, 2.7);
    key.position.set(2.8, 4.2, 4.6);
    this.scene.add(key);
    const rim = new THREE.DirectionalLight(0x54dcff, 2.1);
    rim.position.set(-3.2, 2.5, -3.8);
    this.scene.add(rim);
    const warm = new THREE.PointLight(0xff7a1a, 8, 7, 2);
    warm.position.set(1.6, 0.6, -1.8);
    this.scene.add(warm);

    const floorMat = new THREE.MeshStandardMaterial({ color: 0x0b1420, roughness: 0.52, metalness: 0.55 });
    const floor = new THREE.Mesh(this._track(new THREE.CircleGeometry(5.4, 48)), floorMat);
    floor.rotation.x = -Math.PI / 2;
    this.scene.add(floor);
    this._materials.push(floorMat);

    const pedestalMat = new THREE.MeshStandardMaterial({ color: 0x1b2531, roughness: 0.42, metalness: 0.72 });
    const pedestal = new THREE.Mesh(this._track(new THREE.CylinderGeometry(1.22, 1.38, 0.14, 40)), pedestalMat);
    pedestal.position.y = 0.07;
    this.scene.add(pedestal);
    this._materials.push(pedestalMat);

    const ringMat = new THREE.MeshBasicMaterial({ color: 0x39e6ff, toneMapped: false });
    const ring = new THREE.Mesh(this._track(new THREE.TorusGeometry(1.34, 0.022, 8, 56)), ringMat);
    ring.rotation.x = Math.PI / 2;
    ring.position.y = 0.145;
    this.scene.add(ring);
    this._materials.push(ringMat);
    this.ring = ring;

    const orangeMat = new THREE.MeshBasicMaterial({ color: 0xff7a1a, toneMapped: false });
    const arc = new THREE.Mesh(this._track(new THREE.TorusGeometry(1.82, 0.016, 8, 56, Math.PI * 0.72)), orangeMat);
    arc.rotation.x = Math.PI / 2;
    arc.rotation.z = 0.4;
    arc.position.y = 0.03;
    this.scene.add(arc);
    this._materials.push(orangeMat);
    this.arc = arc;

    // Position markers on the floor help read front/rear orientation.
    const tickMat = new THREE.MeshBasicMaterial({ color: 0xffb36b, toneMapped: false });
    const tickGeo = this._track(new THREE.BoxGeometry(0.045, 0.012, 0.42));
    const tick = new THREE.Mesh(tickGeo, tickMat);
    tick.position.set(0, 0.03, 2.05);
    this.scene.add(tick);
    this._materials.push(tickMat);

    // Contact shadow blob under the feet.
    const shadowCanvas = document.createElement('canvas');
    shadowCanvas.width = 64;
    shadowCanvas.height = 64;
    const ctx = shadowCanvas.getContext('2d');
    if (ctx) {
      const gradient = ctx.createRadialGradient(32, 32, 3, 32, 32, 31);
      gradient.addColorStop(0, 'rgba(0,0,0,0.72)');
      gradient.addColorStop(1, 'rgba(0,0,0,0)');
      ctx.fillStyle = gradient;
      ctx.fillRect(0, 0, 64, 64);
    }
    const shadowTex = new THREE.CanvasTexture(shadowCanvas);
    this._textures.push(shadowTex);
    const shadowMat = new THREE.MeshBasicMaterial({ map: shadowTex, transparent: true, opacity: 0.75, depthWrite: false });
    const shadow = new THREE.Mesh(this._track(new THREE.PlaneGeometry(1.55, 1.55)), shadowMat);
    shadow.rotation.x = -Math.PI / 2;
    shadow.position.y = 0.148;
    this.scene.add(shadow);
    this._materials.push(shadowMat);
  }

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
    if (['idle', 'walk', 'run', 'aim', 'shield', 'defeat', 'jump'].includes(pose)) {
      this.poseMode = pose;
    }
  }

  setReducedMotion(reducedMotion) {
    this.reducedMotion = Boolean(reducedMotion);
    this.animator.setReducedMotion(reducedMotion);
  }

  resize(width, height) {
    this.camera.aspect = Math.max(1, width) / Math.max(1, height);
    this.camera.updateProjectionMatrix();
  }

  _updateCamera(dt, snap = false) {
    if (this.orbit) {
      this.angle += dt * (this.reducedMotion ? 0.18 : 0.55);
    } else {
      const delta = shortestAngle(this.angle, this.targetAngle);
      this.angle += delta * (snap ? 1 : 1 - Math.exp(-dt * 5.5));
    }
    const distance = this.camera.aspect < 0.85 ? 6.3 : 4.9;
    const height = this.camera.aspect < 0.85 ? 1.25 : 1.12;
    this.camera.position.set(Math.sin(this.angle) * distance, height, Math.cos(this.angle) * distance);
    this.camera.lookAt(0, 1.03, 0);
  }

  update(dt) {
    const step = Math.min(Math.max(dt, 0), 0.1);
    this.elapsed += step;
    this._updateCamera(step);

    const state = {
      speed: 0,
      sprinting: false,
      aiming: false,
      shield: false,
      defeated: false,
      grounded: true,
      vy: 0,
      localX: 0,
      localZ: 0,
      recoil: 0,
      damage: 0,
      landed: false,
    };
    if (this.poseMode === 'walk') {
      state.speed = 4.4;
      state.localZ = 4.4;
    } else if (this.poseMode === 'run') {
      state.speed = 7.2;
      state.localZ = 7.2;
      state.sprinting = true;
    } else if (this.poseMode === 'aim') {
      state.aiming = true;
      state.recoil = 0.28 + Math.sin(this.elapsed * 3.2) * 0.12;
    } else if (this.poseMode === 'shield') {
      state.shield = true;
    } else if (this.poseMode === 'defeat') {
      state.defeated = true;
    } else if (this.poseMode === 'jump') {
      state.grounded = false;
      state.vy = 2.2;
    }
    this.animator.update(step, state);
    this.arc.rotation.z = 0.4 + this.elapsed * (this.reducedMotion ? 0.1 : 0.32);
    this.ring.material.color.setHex(0x39e6ff);
  }

  render(renderer) {
    renderer.render(this.scene, this.camera);
  }

  dispose() {
    this.model.dispose();
    for (const geometry of this._geometries) geometry.dispose();
    for (const material of this._materials) material.dispose();
    for (const texture of this._textures) texture.dispose();
    this.scene.clear();
  }
}
