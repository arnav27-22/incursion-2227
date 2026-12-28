/**
 * INCURSION 2227 — "Incursion Drone" procedural model.
 * Dark metallic armor, crimson illuminated core, mechanical wings, rotating
 * sensor ring, twin weapon emitters and thruster glow. Static geometry and
 * base materials are shared through DroneAssets; only emissive state materials
 * are cloned per drone so telegraphs pulse independently.
 */
import * as THREE from '../../vendor/three/three.module.min.js';
import { createTaperedArmorGeometry } from './AegisModel.js';

import { mergeTransformed } from '../utilities/geometry.js';

function geo(params) {
  return createTaperedArmorGeometry(params);
}

export function createDroneAssets() {
  const geometries = [];
  const track = (g) => {
    geometries.push(g);
    return g;
  };

  const sharedMaterials = {
    alloy: new THREE.MeshStandardMaterial({ vertexColors: true, metalness: 0.6, roughness: 0.35 }),
    armor: new THREE.MeshStandardMaterial({ color: 0x1d222b, roughness: 0.4, metalness: 0.82 }),
    armorMid: new THREE.MeshStandardMaterial({ color: 0x343d49, roughness: 0.45, metalness: 0.72 }),
    gunmetal: new THREE.MeshStandardMaterial({ color: 0x56616e, roughness: 0.32, metalness: 0.86 }),
    black: new THREE.MeshStandardMaterial({ color: 0x090c11, roughness: 0.72, metalness: 0.4 }),
    orange: new THREE.MeshStandardMaterial({
      color: 0xff7a1a,
      roughness: 0.4,
      metalness: 0.35,
      emissive: 0xc64f00,
      emissiveIntensity: 0.8,
    }),
  };

  const geometry = {
    hull: track(new THREE.OctahedronGeometry(0.52, 0)),
    hullTop: track(geo({ topWidth: 0.5, bottomWidth: 0.7, topDepth: 0.72, bottomDepth: 0.86, height: 0.2, chamfer: 0.09 })),
    hullTopReinforced: track(geo({ topWidth: 0.62, bottomWidth: 0.84, topDepth: 0.86, bottomDepth: 1.02, height: 0.28, chamfer: 0.1 })),
    plateFront: track(geo({ topWidth: 0.42, bottomWidth: 0.3, topDepth: 0.16, bottomDepth: 0.12, height: 0.16, chamfer: 0.045 })),
    core: track(new THREE.SphereGeometry(0.2, 12, 8)),
    coreHousing: track(new THREE.TorusGeometry(0.27, 0.045, 8, 20)),
    sensorRing: track(new THREE.TorusGeometry(0.62, 0.032, 6, 28)),
    sensorRingReinforced: track(new THREE.TorusGeometry(0.76, 0.045, 6, 28)),
    lensHousing: track(new THREE.CylinderGeometry(0.11, 0.15, 0.16, 8)),
    lens: track(new THREE.SphereGeometry(0.085, 10, 7)),
    wing: track(geo({ topWidth: 0.92, bottomWidth: 0.56, topDepth: 0.16, bottomDepth: 0.34, height: 0.065, chamfer: 0.03 })),
    wingArmor: track(geo({ topWidth: 0.42, bottomWidth: 0.36, topDepth: 0.36, bottomDepth: 0.3, height: 0.08, chamfer: 0.035 })),
    wingTip: track(geo({ topWidth: 0.5, bottomWidth: 0.3, topDepth: 0.34, bottomDepth: 0.2, height: 0.055, chamfer: 0.028 })),
    fin: track(geo({ topWidth: 0.05, bottomWidth: 0.12, topDepth: 0.46, bottomDepth: 0.34, height: 0.34, chamfer: 0.025 })),
    emitter: track(new THREE.CylinderGeometry(0.065, 0.095, 0.46, 8)),
    emitterRing: track(new THREE.TorusGeometry(0.105, 0.026, 6, 14)),
    thruster: track(new THREE.CylinderGeometry(0.09, 0.13, 0.26, 8)),
    thrusterGlow: track(new THREE.SphereGeometry(0.1, 8, 6)),
    pylon: track(new THREE.BoxGeometry(0.12, 0.12, 0.78)),
    extraArmor: track(geo({ topWidth: 0.8, bottomWidth: 0.95, topDepth: 0.28, bottomDepth: 0.34, height: 0.12, chamfer: 0.05 })),
    extraHorn: track(geo({ topWidth: 0.08, bottomWidth: 0.2, topDepth: 0.42, bottomDepth: 0.52, height: 0.2, chamfer: 0.035 })),
  };

  return { geometries, sharedMaterials, geometry, batches: new Map() };
}

let droneIdCounter = 0;

export class DroneModel {
  /**
   * @param {ReturnType<typeof createDroneAssets>} assets
   * @param {'basic'|'reinforced'} type
   */
  constructor(assets, type = 'basic') {
    this.assets = assets;
    this.type = type;
    this.radius = type === 'reinforced' ? 1.24 : type === 'reaver' ? 1.38 : 0.98;
    this.phase = (droneIdCounter++ * 1.618) % 6.283;
    this.group = new THREE.Group();
    this.group.name = `drone-${type}`;
    this.visual = new THREE.Group();
    this.group.add(this.visual);
    this._time = 0;
    this._flap = 0;
    this._sweep = 0;
    this._tiltX = 0;
    this._tiltZ = 0;
    this._dying = 0;
    const reaver = type === 'reaver';

    this.coreMaterial = new THREE.MeshStandardMaterial({
      color: reaver ? 0xb44dff : 0xff3b47,
      roughness: 0.25,
      metalness: 0.25,
      emissive: reaver ? 0x7a1fff : 0xff1830,
      emissiveIntensity: 2.3,
    });
    this.glowMaterial = new THREE.MeshStandardMaterial({
      color: reaver ? 0xff5cf0 : 0xff7a1a,
      roughness: 0.35,
      metalness: 0.3,
      emissive: reaver ? 0xc637ff : 0xff4f12,
      emissiveIntensity: 1.5,
    });
    this.lensMaterial = this.coreMaterial;

    this._build();
    this._applyScale = type === 'reinforced' ? 1.18 : reaver ? 1.34 : 1;
    this.visual.scale.setScalar(this._applyScale);
  }

  _add(parent, geometry, material, x = 0, y = 0, z = 0, rx = 0, ry = 0, rz = 0) {
    const mesh = new THREE.Mesh(geometry, material);
    mesh.position.set(x, y, z);
    mesh.rotation.set(rx, ry, rz);
    parent.add(mesh);
    return mesh;
  }

  // Each independent pivot keeps a single static alloy mesh. Muzzles and
  // animated lights retain their own transforms, shared batches live for a mission.
  _batch(group, part) {
    const { batches, sharedMaterials, geometries } = this.assets;
    const key = this.type + '/' + part;
    const pieces = group.children.filter(m => m.isMesh && m.material !== this.coreMaterial && m.material !== this.glowMaterial);
    if (!batches.has(key)) {
      for (const piece of pieces) piece.updateMatrix();
      const geometry = mergeTransformed(pieces);
      const colors = new Float32Array(geometry.attributes.position.count * 3);
      let offset = 0;
      for (const piece of pieces) {
        const count = piece.geometry.index?.count ?? piece.geometry.attributes.position.count;
        for (let i = 0; i < count; i++, offset += 3) piece.material.color.toArray(colors, offset);
      }
      geometry.setAttribute('color', new THREE.BufferAttribute(colors, 3));
      geometries.push(geometry);
      batches.set(key, geometry);
    }
    group.remove(...pieces);
    this._add(group, batches.get(key), sharedMaterials.alloy);
  }

  _build() {
    const G = this.assets.geometry;
    const M = this.assets.sharedMaterials;
    const V = this.visual;
    const reinforced = this.type === 'reinforced' || this.type === 'reaver';

    // Fuselage: faceted dark hull with layered dorsal armor.
    const hull = this._add(V, G.hull, M.armor, 0, 0, 0);
    hull.scale.set(1.02, 0.56, 1.28);
    if (reinforced) {
      this._add(V, G.hullTopReinforced, M.armorMid, 0, 0.22, 0);
      this._add(V, G.extraArmor, M.orange, 0, 0.36, -0.08);
      for (const side of [-1, 1]) {
        this._add(V, G.extraHorn, M.armorMid, side * 0.5, 0.22, -0.18, 0, 0, side * 0.55);
      }
    } else {
      this._add(V, G.hullTop, M.armorMid, 0, 0.2, 0);
    }
    this._add(V, G.plateFront, M.armorMid, 0, 0.17, 0.39, 0.12, 0, 0);
    this._add(V, G.fin, M.armor, 0, 0.34, -0.5, -0.2, 0, 0);

    // Crimson core set into a metal housing at the nose.
    this._add(V, G.coreHousing, M.gunmetal, 0, -0.01, 0.46, 0.06, 0, 0);
    const core = this._add(V, G.core, this.coreMaterial, 0, -0.01, 0.48);
    core.scale.set(1, 0.92, 0.72);
    this._coreMesh = core;
    // Secondary rear vents.
    this._add(V, G.coreHousing, this.glowMaterial, 0, -0.02, -0.54, 0, 0, 0).scale.set(0.62, 0.62, 0.62);

    // Rotating sensor ring + forward sensor lens.
    this.sensorRing = new THREE.Group();
    this.sensorRing.position.set(0, 0.02, 0.04);
    V.add(this.sensorRing);
    this._add(this.sensorRing, reinforced ? G.sensorRingReinforced : G.sensorRing, M.gunmetal, 0, 0, 0, Math.PI / 2, 0, 0);
    this._add(this.sensorRing, reinforced ? G.sensorRingReinforced : G.sensorRing, this.glowMaterial, 0, 0, 0, Math.PI / 2.35, 0.5, 0).scale.setScalar(0.86);
    this._add(V, G.lensHousing, M.armorMid, 0, 0.24, 0.34, Math.PI / 2 - 0.2, 0, 0);
    this._add(V, G.lens, this.lensMaterial, 0, 0.275, 0.4);

    // One linked gun cradle tracks the target vertically under the fuselage.
    this.cradle = new THREE.Group();
    this.cradle.position.set(0, -0.13, 0.08);
    V.add(this.cradle);
    const bridge = this._add(this.cradle, G.pylon, M.gunmetal, 0, 0, 0, 0, Math.PI / 2);
    bridge.scale.z = 1.46;
    // Mechanical wings on pivots.
    this.wings = [];
    for (const side of [-1, 1]) {
      const pivot = new THREE.Group();
      pivot.position.set(side * 0.36, 0.08, -0.02);
      V.add(pivot);
      this._add(pivot, G.wing, M.armorMid, side * 0.42, 0.04, -0.02, 0, 0, side * -0.06);
      this._add(pivot, G.wingArmor, M.armor, side * 0.36, 0.09, 0.0, 0, 0, side * -0.06);
      this._add(pivot, G.wingTip, M.armor, side * 0.87, 0.02, -0.08, 0, side * -0.22, side * 0.12);
      this._add(pivot, G.wingArmor, M.orange, side * 0.22, 0.135, 0.02).scale.set(0.42, 0.4, 0.42);
      // Canted paired rudders, turbine cowls and staggered vent fins.
      this._add(pivot, G.fin, M.gunmetal, side * 0.87, 0.12, -0.16, -0.5, 0, side * -0.55);
      this._add(pivot, G.thruster, M.gunmetal, side * 0.18, -0.04, -0.3, Math.PI / 2).scale.set(1.5, 1.8, 1.5);
      for (let j = 0; j < 4; j++) {
        this._add(pivot, G.pylon, M.black, side * (0.29 + j * 0.06), 0.116, -0.04, 0, side * 0.32).scale.set(0.19, 0.16, 0.27);
      }
      if (reinforced) {
        this._add(pivot, G.extraHorn, M.gunmetal, side * 0.68, 0.12, 0.05, 0.2, 0, -side * 0.35).scale.set(1.4, 1.8, 1.25);
        this._add(pivot, G.fin, M.orange, side * 0.79, -0.15, -0.06, 0.15, 0, side * 0.6);
      }
      // Weapon emitter pod under each wing.
      const mount = side * 0.55;
      this._add(this.cradle, G.emitter, M.black, mount, 0, 0.27, Math.PI / 2);
      this._add(this.cradle, G.lensHousing, M.armorMid, mount, 0, 0.08, Math.PI / 2);
      this._add(this.cradle, G.emitterRing, M.gunmetal, mount, 0, 0.21);
      this._add(this.cradle, G.emitterRing, this.glowMaterial, mount, 0, 0.47);
      const muzzle = new THREE.Object3D();
      muzzle.position.set(mount, 0, 0.51);
      this.cradle.add(muzzle);
      this.wings.push({ side, pivot, muzzle });
      this._add(pivot, G.lens, M.orange, side * 0.96, 0.03, -0.16).scale.setScalar(0.45);
      this._add(pivot, G.thruster, M.black, side * 0.18, -0.04, -0.5, Math.PI / 2);
      this._add(pivot, G.thrusterGlow, this.glowMaterial, side * 0.18, -0.04, -0.65).scale.set(0.72, 0.72, 1.54);
      this._batch(pivot, 'wing' + side);
    }
    this._batch(V, 'hull');
    this._batch(this.cradle, 'cradle');
  }

  /** World-space muzzle position for one emitter (sideIndex 0 or 1). */
  getMuzzleWorldPosition(sideIndex, target) {
    return this.wings[sideIndex % 2].muzzle.getWorldPosition(target);
  }

  /**
   * Animates hover, wing flap, sensor rotation and state-driven glow.
   * state: { name, telegraph, tiltX, tiltZ, moving }
   */
  update(dt, elapsed, state = {}) {
    const step = Math.min(Math.max(dt, 0), 0.1);
    this._time += step;
    const name = state.name || 'patrol';
    const telegraph = Math.min(1, Math.max(0, Number(state.telegraph) || 0));
    const active = name !== 'destroyed';
    this.visual.visible = active;

    // Smooth hover bob + banking from steering.
    const bob = active ? Math.sin(this._time * 2.3 + this.phase) * 0.11 + Math.sin(this._time * 4.7 + this.phase) * 0.025 : 0;
    this.visual.position.y += (bob - this.visual.position.y) * (1 - Math.exp(-step * 9));
    const targetTiltX = Math.min(0.45, Math.max(-0.45, Number(state.tiltX) || 0));
    const targetTiltZ = Math.min(0.55, Math.max(-0.55, Number(state.tiltZ) || 0));
    const tiltBlend = 1 - Math.exp(-step * 7);
    this._tiltX += (targetTiltX - this._tiltX) * tiltBlend;
    this._tiltZ += (targetTiltZ - this._tiltZ) * tiltBlend;
    this.visual.rotation.x = this._tiltX;
    this.visual.rotation.z = this._tiltZ;

    // Wing flap speed scales with state; telegraph sweeps wings forward.
    const aiming = name === 'aim' || name === 'telegraph' || name === 'attack';
    const flapRate = name === 'reposition' ? 16 : aiming ? 8 : 12;
    const flapAmp = name === 'damaged' ? 0.04 : aiming ? 0.06 : 0.13;
    this._flap = Math.sin(this._time * flapRate + this.phase) * flapAmp;
    const targetSweep = aiming ? -0.32 : name === 'damaged' ? 0.28 : 0;
    this._sweep += (targetSweep - this._sweep) * (1 - Math.exp(-step * 6));
    for (const wing of this.wings) {
      wing.pivot.rotation.z = wing.side * (0.09 + this._flap) + this._sweep * wing.side;
      wing.pivot.rotation.x = aiming ? 0.1 : 0.02;
    }

    const barrelAngle = aiming ? (state.pitch || 0) - this._tiltX : 0.12;
    this.cradle.rotation.x += (barrelAngle - this.cradle.rotation.x) * (1 - Math.exp(-step * 12));
    this.cradle.position.z = name === 'attack' ? -0.015 : 0.08;
    if (state.critical) this.wings[0].pivot.rotation.z += 0.38;
    this.sensorRing.visible = !state.distant;
    // Rotating sensor ring and pulsing lights.
    this.sensorRing.rotation.y += step * (aiming ? 7.5 : 2.2);
    this.sensorRing.rotation.x = Math.sin(this._time * 1.4 + this.phase) * 0.08;
    const pulse = 0.86 + Math.sin(this._time * 5.2 + this.phase) * 0.14;
    let intensity = 2.2 * pulse;
    const reaver = this.type === 'reaver';
    let colorHex = state.critical ? 0xff4800 : reaver ? 0x9a3cff : 0xff1830;
    let glowHex = reaver ? 0xc637ff : 0xff4f12;
    if (name === 'damaged') {
      const flicker = Math.sin(this._time * 44 + this.phase) > 0 ? 0.25 : 1;
      intensity *= flicker;
    }
    if (telegraph > 0) {
      intensity = 2.4 + telegraph * 5.2;
      colorHex = telegraph > 0.6 ? 0xffb15e : 0xff5a2a;
      glowHex = 0xffa23f;
      this._coreMesh.scale.setScalar(1 + telegraph * 0.22);
    } else {
      this._coreMesh.scale.setScalar(1 + (pulse - 0.86) * 0.25);
    }
    this.coreMaterial.emissiveIntensity = intensity;
    this.coreMaterial.emissive.setHex(colorHex);
    this.glowMaterial.emissiveIntensity = 1.35 + (telegraph > 0 ? telegraph * 3.2 : 0) + (name === 'damaged' ? -0.6 : 0);
    this.glowMaterial.emissive.setHex(glowHex);
  }
}
