/**
 * INCURSION 2227 — procedural AEGIS-7 exo-frame (Phase 1 runtime model).
 * Original geometry built in code from chamfered/tapered BufferGeometry shells.
 * Visual direction follows the creator-supplied references/Incursion-Suit.png:
 * worn ivory ceramic plates, carbon undersuit, copper visor, orange diagonal
 * markings and cyan helmet/jetpack illumination.
 *
 * One reusable hierarchy with the named groups listed in AEGIS_GROUP_NAMES.
 */
import * as THREE from '../../vendor/three/three.module.min.js';

export const AEGIS_GROUP_NAMES = Object.freeze([
  'Root',
  'Pelvis',
  'Spine',
  'Chest',
  'Neck',
  'Helmet',
  'LeftShoulder',
  'RightShoulder',
  'LeftUpperArm',
  'RightUpperArm',
  'LeftForearm',
  'RightForearm',
  'LeftHand',
  'RightHand',
  'LeftThigh',
  'RightThigh',
  'LeftShin',
  'RightShin',
  'LeftFoot',
  'RightFoot',
  'Jetpack',
  'Weapon',
]);

const COLORS = Object.freeze({
  ivory: 0xe9e1d0,
  ivoryShade: 0xc7bda9,
  carbon: 0x151a21,
  carbonSoft: 0x272e38,
  gunmetal: 0x454e5a,
  orange: 0xff7a1a,
  visor: 0xff8a3c,
  cyan: 0x39e6ff,
  black: 0x090c11,
});

/**
 * Chamfered, tapered octagonal prism centered on the Y axis.
 * Top and bottom rectangles can differ in width/depth, producing the layered,
 * beveled armor silhouettes used throughout the suit.
 */
export function createTaperedArmorGeometry({
  topWidth = 0.2,
  bottomWidth = topWidth,
  topDepth = 0.2,
  bottomDepth = topDepth,
  height = 0.2,
  chamfer = 0.025,
} = {}) {
  const h = height / 2;
  const ring = (w, d, y) => {
    const c = Math.min(chamfer, w * 0.32, d * 0.32);
    const hw = w / 2;
    const hd = d / 2;
    return [
      [-hw + c, y, -hd],
      [hw - c, y, -hd],
      [hw, y, -hd + c],
      [hw, y, hd - c],
      [hw - c, y, hd],
      [-hw + c, y, hd],
      [-hw, y, hd - c],
      [-hw, y, -hd + c],
    ];
  };

  const bottom = ring(bottomWidth, bottomDepth, -h);
  const top = ring(topWidth, topDepth, h);
  const positions = [];
  const pushTri = (a, b, c) => {
    positions.push(...a, ...b, ...c);
  };
  const pushQuad = (a, b, c, d) => {
    pushTri(a, b, c);
    pushTri(a, c, d);
  };

  // Sides (outward-facing winding)
  for (let i = 0; i < 8; i += 1) {
    const next = (i + 1) % 8;
    pushQuad(bottom[i], top[i], top[next], bottom[next]);
  }
  // Caps: bottom faces -Y, top faces +Y.
  for (let i = 1; i < 7; i += 1) {
    pushTri(bottom[0], bottom[i], bottom[i + 1]);
    pushTri(top[0], top[i + 1], top[i]);
  }

  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geometry.computeVertexNormals();
  geometry.computeBoundingSphere();
  geometry.computeBoundingBox();
  return geometry;
}

export function createAegisMaterials() {
  const standard = (color, options = {}) =>
    new THREE.MeshStandardMaterial({ color, roughness: 0.55, metalness: 0.2, ...options });
  return {
    ivory: standard(COLORS.ivory, { roughness: 0.46, metalness: 0.16 }),
    ivoryShade: standard(COLORS.ivoryShade, { roughness: 0.58, metalness: 0.18 }),
    carbon: standard(COLORS.carbon, { roughness: 0.72, metalness: 0.38 }),
    carbonSoft: standard(COLORS.carbonSoft, { roughness: 0.64, metalness: 0.44 }),
    gunmetal: standard(COLORS.gunmetal, { roughness: 0.38, metalness: 0.78 }),
    orange: standard(COLORS.orange, {
      roughness: 0.42,
      metalness: 0.2,
      emissive: 0x471500,
      emissiveIntensity: 0.35,
    }),
    visor: standard(COLORS.visor, {
      roughness: 0.16,
      metalness: 0.5,
      emissive: 0xff6215,
      emissiveIntensity: 1.25,
    }),
    cyan: standard(COLORS.cyan, {
      roughness: 0.3,
      metalness: 0.1,
      emissive: 0x21c9ee,
      emissiveIntensity: 2.1,
    }),
    black: standard(COLORS.black, { roughness: 0.8, metalness: 0.3 }),
  };
}

export class AegisModel {
  constructor() {
    this.root = new THREE.Group();
    this.root.name = 'Root';
    this.groups = { Root: this.root };
    this.userData = { height: 1.9 };
    this.materials = createAegisMaterials();
    this._geometries = [];
    this._muzzle = null;

    this._build();
    this.root.traverse((object) => {
      if (object.geometry) this._geometries.push(object.geometry);
    });
  }

  _geom(params) {
    return createTaperedArmorGeometry(params);
  }

  _mesh(parent, geometry, material, x = 0, y = 0, z = 0, rx = 0, ry = 0, rz = 0) {
    const mesh = new THREE.Mesh(geometry, material);
    mesh.position.set(x, y, z);
    mesh.rotation.set(rx, ry, rz);
    mesh.frustumCulled = true;
    parent.add(mesh);
    return mesh;
  }

  _group(name, parent, x = 0, y = 0, z = 0) {
    const group = new THREE.Group();
    group.name = name;
    group.position.set(x, y, z);
    parent.add(group);
    this.groups[name] = group;
    return group;
  }

  _build() {
    const M = this.materials;
    const root = this.root;

    // ---- Pelvis and utility belt -----------------------------------------
    const pelvis = this._group('Pelvis', root, 0, 0.98, 0);
    this._mesh(pelvis, this._geom({ topWidth: 0.31, bottomWidth: 0.27, topDepth: 0.21, bottomDepth: 0.19, height: 0.17 }), M.carbon, 0, 0.06, 0);
    this._mesh(pelvis, this._geom({ topWidth: 0.34, bottomWidth: 0.32, topDepth: 0.24, bottomDepth: 0.22, height: 0.075, chamfer: 0.035 }), M.ivoryShade, 0, 0.12, 0.005);
    this._mesh(pelvis, this._geom({ topWidth: 0.4, bottomWidth: 0.4, topDepth: 0.285, bottomDepth: 0.285, height: 0.068, chamfer: 0.03 }), M.carbonSoft, 0, 0.045, 0);
    // Belt buckle + front pouches, side pouches, rear pouches.
    this._mesh(pelvis, this._geom({ topWidth: 0.075, bottomWidth: 0.065, topDepth: 0.03, bottomDepth: 0.03, height: 0.062, chamfer: 0.01 }), M.orange, 0, 0.045, 0.148);
    this._mesh(pelvis, this._geom({ topWidth: 0.085, bottomWidth: 0.08, topDepth: 0.07, bottomDepth: 0.062, height: 0.115, chamfer: 0.016 }), M.ivory, -0.105, -0.005, 0.155, 0.08, 0, 0.03);
    this._mesh(pelvis, this._geom({ topWidth: 0.085, bottomWidth: 0.08, topDepth: 0.07, bottomDepth: 0.062, height: 0.115, chamfer: 0.016 }), M.ivory, 0.105, -0.005, 0.155, 0.08, 0, -0.03);
    this._mesh(pelvis, this._geom({ topWidth: 0.075, bottomWidth: 0.07, topDepth: 0.12, bottomDepth: 0.105, height: 0.12, chamfer: 0.016 }), M.carbonSoft, -0.195, 0.0, 0.01);
    this._mesh(pelvis, this._geom({ topWidth: 0.075, bottomWidth: 0.07, topDepth: 0.12, bottomDepth: 0.105, height: 0.12, chamfer: 0.016 }), M.carbonSoft, 0.195, 0.0, 0.01);
    this._mesh(pelvis, this._geom({ topWidth: 0.09, bottomWidth: 0.085, topDepth: 0.06, bottomDepth: 0.055, height: 0.1, chamfer: 0.014 }), M.ivoryShade, -0.09, 0.0, -0.155);
    this._mesh(pelvis, this._geom({ topWidth: 0.09, bottomWidth: 0.085, topDepth: 0.06, bottomDepth: 0.055, height: 0.1, chamfer: 0.014 }), M.ivoryShade, 0.09, 0.0, -0.155);

    // ---- Legs --------------------------------------------------------------
    this._buildLeg('Left', -1, pelvis, M);
    this._buildLeg('Right', 1, pelvis, M);

    // ---- Spine / chest -----------------------------------------------------
    const spine = this._group('Spine', pelvis, 0, 0.15, 0);
    this._mesh(spine, this._geom({ topWidth: 0.29, bottomWidth: 0.25, topDepth: 0.2, bottomDepth: 0.18, height: 0.18 }), M.carbonSoft, 0, 0.055, 0);
    this._mesh(spine, this._geom({ topWidth: 0.105, bottomWidth: 0.095, topDepth: 0.035, bottomDepth: 0.03, height: 0.14, chamfer: 0.01 }), M.ivory, 0, 0.055, 0.108);
    this._mesh(spine, this._geom({ topWidth: 0.12, bottomWidth: 0.1, topDepth: 0.04, bottomDepth: 0.035, height: 0.04, chamfer: 0.01 }), M.orange, 0, 0.115, 0.112);

    const chest = this._group('Chest', spine, 0, 0.16, 0);
    // Core rib cage + layered front/back ceramic shells.
    this._mesh(chest, this._geom({ topWidth: 0.42, bottomWidth: 0.32, topDepth: 0.25, bottomDepth: 0.21, height: 0.29, chamfer: 0.05 }), M.carbon, 0, 0.12, 0);
    this._mesh(chest, this._geom({ topWidth: 0.185, bottomWidth: 0.14, topDepth: 0.075, bottomDepth: 0.06, height: 0.21, chamfer: 0.022 }), M.ivory, -0.1, 0.13, 0.135, -0.06, 0.06, 0.02);
    this._mesh(chest, this._geom({ topWidth: 0.185, bottomWidth: 0.14, topDepth: 0.075, bottomDepth: 0.06, height: 0.21, chamfer: 0.022 }), M.ivory, 0.1, 0.13, 0.135, -0.06, -0.06, -0.02);
    this._mesh(chest, this._geom({ topWidth: 0.115, bottomWidth: 0.09, topDepth: 0.055, bottomDepth: 0.045, height: 0.12, chamfer: 0.016 }), M.carbonSoft, 0, 0.12, 0.142);
    this._mesh(chest, this._geom({ topWidth: 0.05, bottomWidth: 0.045, topDepth: 0.035, bottomDepth: 0.03, height: 0.055, chamfer: 0.009 }), M.cyan, 0, 0.145, 0.176);
    this._mesh(chest, this._geom({ topWidth: 0.09, bottomWidth: 0.11, topDepth: 0.04, bottomDepth: 0.035, height: 0.038, chamfer: 0.01 }), M.orange, 0.095, 0.03, 0.15, 0, 0, -0.22);
    // Collar / neck guard
    this._mesh(chest, this._geom({ topWidth: 0.25, bottomWidth: 0.21, topDepth: 0.2, bottomDepth: 0.19, height: 0.085, chamfer: 0.04 }), M.ivoryShade, 0, 0.285, -0.015);
    this._mesh(chest, this._geom({ topWidth: 0.16, bottomWidth: 0.14, topDepth: 0.055, bottomDepth: 0.05, height: 0.07, chamfer: 0.016 }), M.ivory, 0, 0.265, 0.115, -0.2, 0, 0);
    // Back shell + shoulder blades
    this._mesh(chest, this._geom({ topWidth: 0.34, bottomWidth: 0.25, topDepth: 0.075, bottomDepth: 0.065, height: 0.24, chamfer: 0.03 }), M.ivoryShade, 0, 0.12, -0.135);
    this._mesh(chest, this._geom({ topWidth: 0.1, bottomWidth: 0.08, topDepth: 0.05, bottomDepth: 0.05, height: 0.15, chamfer: 0.015 }), M.orange, -0.105, 0.15, -0.165, 0.06, 0, -0.3);
    this._mesh(chest, this._geom({ topWidth: 0.1, bottomWidth: 0.08, topDepth: 0.05, bottomDepth: 0.05, height: 0.15, chamfer: 0.015 }), M.orange, 0.105, 0.15, -0.165, 0.06, 0, 0.3);
    // Abdominal side plates
    this._mesh(chest, this._geom({ topWidth: 0.06, bottomWidth: 0.05, topDepth: 0.15, bottomDepth: 0.13, height: 0.15, chamfer: 0.016 }), M.ivoryShade, -0.2, 0.03, 0.01);
    this._mesh(chest, this._geom({ topWidth: 0.06, bottomWidth: 0.05, topDepth: 0.15, bottomDepth: 0.13, height: 0.15, chamfer: 0.016 }), M.ivoryShade, 0.2, 0.03, 0.01);

    // ---- Neck and helmet ---------------------------------------------------
    const neck = this._group('Neck', chest, 0, 0.33, 0.01);
    this._mesh(neck, this._geom({ topWidth: 0.115, bottomWidth: 0.13, topDepth: 0.12, bottomDepth: 0.13, height: 0.09, chamfer: 0.035 }), M.carbon, 0, 0.025, 0);
    const helmet = this._group('Helmet', neck, 0, 0.065, 0.01);
    // Main shell, crown, jaw and visor.
    this._mesh(helmet, this._geom({ topWidth: 0.225, bottomWidth: 0.245, topDepth: 0.265, bottomDepth: 0.275, height: 0.255, chamfer: 0.06 }), M.ivory, 0, 0.115, -0.005);
    this._mesh(helmet, this._geom({ topWidth: 0.165, bottomWidth: 0.2, topDepth: 0.2, bottomDepth: 0.225, height: 0.075, chamfer: 0.045 }), M.ivoryShade, 0, 0.265, -0.02);
    this._mesh(helmet, this._geom({ topWidth: 0.04, bottomWidth: 0.05, topDepth: 0.2, bottomDepth: 0.22, height: 0.035, chamfer: 0.015 }), M.orange, 0, 0.307, -0.025, -0.06, 0, 0);
    this._mesh(helmet, this._geom({ topWidth: 0.19, bottomWidth: 0.16, topDepth: 0.2, bottomDepth: 0.17, height: 0.105, chamfer: 0.04 }), M.carbonSoft, 0, 0.015, 0.045);
    this._mesh(helmet, this._geom({ topWidth: 0.175, bottomWidth: 0.155, topDepth: 0.045, bottomDepth: 0.035, height: 0.078, chamfer: 0.018 }), M.visor, 0, 0.12, 0.138);
    // Visor frame / brow
    this._mesh(helmet, this._geom({ topWidth: 0.2, bottomWidth: 0.19, topDepth: 0.05, bottomDepth: 0.04, height: 0.035, chamfer: 0.014 }), M.ivoryShade, 0, 0.178, 0.132, 0.14, 0, 0);
    this._mesh(helmet, this._geom({ topWidth: 0.165, bottomWidth: 0.15, topDepth: 0.045, bottomDepth: 0.04, height: 0.035, chamfer: 0.012 }), M.carbon, 0, 0.058, 0.143);
    this._mesh(helmet, this._geom({ topWidth: 0.09, bottomWidth: 0.08, topDepth: 0.035, bottomDepth: 0.03, height: 0.045, chamfer: 0.012 }), M.ivory, 0, 0.01, 0.143);
    // Ear modules, cyan strips and rear vents.
    for (const side of [-1, 1]) {
      this._mesh(helmet, this._geom({ topWidth: 0.045, bottomWidth: 0.05, topDepth: 0.13, bottomDepth: 0.14, height: 0.13, chamfer: 0.02 }), M.carbonSoft, side * 0.135, 0.1, 0.0);
      this._mesh(helmet, this._geom({ topWidth: 0.014, bottomWidth: 0.014, topDepth: 0.03, bottomDepth: 0.03, height: 0.13, chamfer: 0.005 }), M.cyan, side * 0.152, 0.11, 0.005, 0, 0, 0);
      this._mesh(helmet, this._geom({ topWidth: 0.055, bottomWidth: 0.045, topDepth: 0.035, bottomDepth: 0.03, height: 0.09, chamfer: 0.01 }), M.orange, side * 0.12, 0.2, 0.07, -0.35, side * 0.35, side * 0.5);
      this._mesh(helmet, this._geom({ topWidth: 0.045, bottomWidth: 0.035, topDepth: 0.035, bottomDepth: 0.03, height: 0.07, chamfer: 0.01 }), M.carbon, side * 0.062, 0.085, -0.142);
    }

    // ---- Arms --------------------------------------------------------------
    this._buildArm('Left', -1, chest, M);
    this._buildArm('Right', 1, chest, M);

    // ---- Twin rear propulsion units ---------------------------------------
    const jetpack = this._group('Jetpack', chest, 0, 0.14, -0.235);
    this._mesh(jetpack, this._geom({ topWidth: 0.24, bottomWidth: 0.28, topDepth: 0.13, bottomDepth: 0.11, height: 0.3, chamfer: 0.035 }), M.carbonSoft, 0, 0.04, -0.035);
    this._mesh(jetpack, this._geom({ topWidth: 0.085, bottomWidth: 0.1, topDepth: 0.08, bottomDepth: 0.07, height: 0.25, chamfer: 0.025 }), M.ivoryShade, 0, 0.06, -0.105);
    this._mesh(jetpack, this._geom({ topWidth: 0.05, bottomWidth: 0.04, topDepth: 0.035, bottomDepth: 0.03, height: 0.13, chamfer: 0.01 }), M.orange, 0, 0.1, -0.15);
    const nozzleGeometry = new THREE.CylinderGeometry(0.052, 0.075, 0.12, 8, 1, true);
    const glowGeometry = new THREE.CylinderGeometry(0.046, 0.046, 0.018, 8);
    for (const side of [-1, 1]) {
      const x = side * 0.125;
      this._mesh(jetpack, this._geom({ topWidth: 0.115, bottomWidth: 0.135, topDepth: 0.16, bottomDepth: 0.14, height: 0.31, chamfer: 0.035 }), M.ivory, x, 0.05, -0.095);
      this._mesh(jetpack, this._geom({ topWidth: 0.07, bottomWidth: 0.075, topDepth: 0.055, bottomDepth: 0.05, height: 0.25, chamfer: 0.018 }), M.carbonSoft, x, 0.04, 0.0);
      // Cyan light bars visible from behind and sides.
      this._mesh(jetpack, this._geom({ topWidth: 0.022, bottomWidth: 0.022, topDepth: 0.025, bottomDepth: 0.025, height: 0.18, chamfer: 0.007 }), M.cyan, x - side * 0.008, 0.07, -0.182);
      this._mesh(jetpack, this._geom({ topWidth: 0.018, bottomWidth: 0.018, topDepth: 0.035, bottomDepth: 0.035, height: 0.16, chamfer: 0.006 }), M.cyan, x + side * 0.071, 0.07, -0.08);
      this._mesh(jetpack, this._geom({ topWidth: 0.075, bottomWidth: 0.085, topDepth: 0.07, bottomDepth: 0.065, height: 0.07, chamfer: 0.022 }), M.gunmetal, x, -0.145, -0.08);
      this._mesh(jetpack, nozzleGeometry, M.black, x, -0.225, -0.08);
      this._mesh(jetpack, glowGeometry, M.cyan, x, -0.288, -0.08);
    }

    // ---- Energy rifle (child of RightHand) --------------------------------
    const weapon = this._group('Weapon', this.groups.RightHand, 0.015, -0.075, 0.055);
    weapon.rotation.set(0.04, 0, 0);
    this._weaponBaseZ = weapon.position.z;
    const barrelGeometry = new THREE.CylinderGeometry(0.026, 0.034, 0.4, 8);
    barrelGeometry.rotateX(Math.PI / 2);
    this._mesh(weapon, this._geom({ topWidth: 0.085, bottomWidth: 0.095, topDepth: 0.3, bottomDepth: 0.34, height: 0.125, chamfer: 0.028 }), M.carbonSoft, 0, 0.015, 0.16, Math.PI / 2, 0, 0);
    this._mesh(weapon, this._geom({ topWidth: 0.07, bottomWidth: 0.08, topDepth: 0.19, bottomDepth: 0.22, height: 0.075, chamfer: 0.022 }), M.ivory, 0, 0.075, 0.17, Math.PI / 2, 0, 0);
    this._mesh(weapon, this._geom({ topWidth: 0.045, bottomWidth: 0.04, topDepth: 0.16, bottomDepth: 0.2, height: 0.06, chamfer: 0.015 }), M.orange, 0, 0.0, 0.1, Math.PI / 2, 0, 0);
    this._mesh(weapon, barrelGeometry, M.gunmetal, 0, 0.03, 0.5);
    this._mesh(weapon, new THREE.CylinderGeometry(0.04, 0.04, 0.055, 8).rotateX(Math.PI / 2), M.orange, 0, 0.03, 0.69);
    this._mesh(weapon, new THREE.CylinderGeometry(0.028, 0.028, 0.065, 8).rotateX(Math.PI / 2), M.cyan, 0, 0.03, 0.715);
    // Energy cell + cyan coils on both sides.
    this._mesh(weapon, this._geom({ topWidth: 0.05, bottomWidth: 0.055, topDepth: 0.12, bottomDepth: 0.12, height: 0.12, chamfer: 0.018 }), M.cyan, 0.077, 0.025, 0.23, 0, 0, 0);
    this._mesh(weapon, this._geom({ topWidth: 0.05, bottomWidth: 0.055, topDepth: 0.12, bottomDepth: 0.12, height: 0.12, chamfer: 0.018 }), M.cyan, -0.077, 0.025, 0.23, 0, 0, 0);
    // Grip and stock.
    this._mesh(weapon, this._geom({ topWidth: 0.055, bottomWidth: 0.06, topDepth: 0.075, bottomDepth: 0.07, height: 0.15, chamfer: 0.018 }), M.carbon, 0, -0.095, 0.02, 0.22, 0, 0);
    this._mesh(weapon, this._geom({ topWidth: 0.07, bottomWidth: 0.085, topDepth: 0.17, bottomDepth: 0.16, height: 0.105, chamfer: 0.022 }), M.ivoryShade, 0, 0.02, -0.085);
    this._mesh(weapon, this._geom({ topWidth: 0.035, bottomWidth: 0.045, topDepth: 0.05, bottomDepth: 0.055, height: 0.055, chamfer: 0.012 }), M.carbon, 0, 0.12, 0.14);
    this._mesh(weapon, this._geom({ topWidth: 0.03, bottomWidth: 0.03, topDepth: 0.03, bottomDepth: 0.03, height: 0.04, chamfer: 0.008 }), M.cyan, 0, 0.158, 0.14);

    const muzzle = new THREE.Object3D();
    muzzle.name = 'Muzzle';
    muzzle.position.set(0, 0.03, 0.75);
    weapon.add(muzzle);
    this._muzzle = muzzle;
    this.groups.Weapon = weapon;
  }

  _buildLeg(sideName, side, pelvis, M) {
    const upperName = `${sideName}Thigh`;
    const shinName = `${sideName}Shin`;
    const footName = `${sideName}Foot`;
    const thigh = this._group(upperName, pelvis, side * 0.145, -0.075, 0);
    this._mesh(thigh, this._geom({ topWidth: 0.155, bottomWidth: 0.125, topDepth: 0.17, bottomDepth: 0.14, height: 0.32, chamfer: 0.032 }), M.carbon, 0, -0.2, 0);
    this._mesh(thigh, this._geom({ topWidth: 0.17, bottomWidth: 0.15, topDepth: 0.135, bottomDepth: 0.115, height: 0.27, chamfer: 0.035 }), M.ivory, 0, -0.17, 0.045, 0.03, 0, 0);
    this._mesh(thigh, this._geom({ topWidth: 0.06, bottomWidth: 0.045, topDepth: 0.04, bottomDepth: 0.035, height: 0.22, chamfer: 0.012 }), M.orange, side * 0.088, -0.17, 0.02, 0.03, 0, side * 0.36);
    this._mesh(thigh, this._geom({ topWidth: 0.11, bottomWidth: 0.095, topDepth: 0.055, bottomDepth: 0.05, height: 0.16, chamfer: 0.018 }), M.ivoryShade, 0, -0.21, -0.085);

    const shin = this._group(shinName, thigh, 0, -0.43, 0);
    this._mesh(shin, this._geom({ topWidth: 0.12, bottomWidth: 0.09, topDepth: 0.125, bottomDepth: 0.105, height: 0.37, chamfer: 0.028 }), M.carbon, 0, -0.2, 0);
    this._mesh(shin, this._geom({ topWidth: 0.15, bottomWidth: 0.115, topDepth: 0.12, bottomDepth: 0.095, height: 0.17, chamfer: 0.03 }), M.ivory, 0, -0.015, 0.075, -0.12, 0, 0);
    this._mesh(shin, this._geom({ topWidth: 0.125, bottomWidth: 0.105, topDepth: 0.115, bottomDepth: 0.1, height: 0.25, chamfer: 0.026 }), M.ivory, 0, -0.21, 0.045, 0.055, 0, 0);
    this._mesh(shin, this._geom({ topWidth: 0.05, bottomWidth: 0.035, topDepth: 0.04, bottomDepth: 0.03, height: 0.24, chamfer: 0.01 }), M.orange, side * 0.068, -0.2, 0.045, 0.06, 0, side * 0.3);
    this._mesh(shin, this._geom({ topWidth: 0.085, bottomWidth: 0.075, topDepth: 0.055, bottomDepth: 0.05, height: 0.1, chamfer: 0.016 }), M.carbonSoft, 0, -0.33, 0.055);
    this._mesh(shin, this._geom({ topWidth: 0.045, bottomWidth: 0.04, topDepth: 0.03, bottomDepth: 0.03, height: 0.045, chamfer: 0.008 }), M.cyan, 0, -0.33, 0.09);

    const foot = this._group(footName, shin, 0, -0.405, 0);
    this._mesh(foot, this._geom({ topWidth: 0.145, bottomWidth: 0.16, topDepth: 0.29, bottomDepth: 0.31, height: 0.07, chamfer: 0.035 }), M.carbon, 0, -0.045, 0.075);
    this._mesh(foot, this._geom({ topWidth: 0.135, bottomWidth: 0.15, topDepth: 0.2, bottomDepth: 0.22, height: 0.085, chamfer: 0.03 }), M.ivory, 0, 0.0, 0.085);
    this._mesh(foot, this._geom({ topWidth: 0.145, bottomWidth: 0.155, topDepth: 0.085, bottomDepth: 0.095, height: 0.07, chamfer: 0.022 }), M.orange, 0, -0.005, 0.185);
    this._mesh(foot, this._geom({ topWidth: 0.135, bottomWidth: 0.145, topDepth: 0.12, bottomDepth: 0.13, height: 0.075, chamfer: 0.028 }), M.carbonSoft, 0, -0.04, 0.075);
  }

  _buildArm(sideName, side, chest, M) {
    const shoulder = this._group(`${sideName}Shoulder`, chest, side * 0.255, 0.205, 0);
    // Layered pauldron; flares slightly outward.
    this._mesh(shoulder, this._geom({ topWidth: 0.19, bottomWidth: 0.215, topDepth: 0.245, bottomDepth: 0.23, height: 0.15, chamfer: 0.052 }), M.ivory, side * 0.055, 0.035, 0, 0, 0, side * -0.16);
    this._mesh(shoulder, this._geom({ topWidth: 0.16, bottomWidth: 0.185, topDepth: 0.22, bottomDepth: 0.2, height: 0.075, chamfer: 0.04 }), M.ivoryShade, side * 0.072, -0.055, 0, 0, 0, side * -0.22);
    this._mesh(shoulder, this._geom({ topWidth: 0.05, bottomWidth: 0.038, topDepth: 0.035, bottomDepth: 0.03, height: 0.18, chamfer: 0.012 }), M.orange, side * 0.02, 0.03, 0.122, 0, 0, side * 0.62);
    this._mesh(shoulder, this._geom({ topWidth: 0.035, bottomWidth: 0.028, topDepth: 0.115, bottomDepth: 0.1, height: 0.13, chamfer: 0.01 }), M.orange, side * 0.15, 0.01, 0.01, 0, 0, side * 0.5);
    this._mesh(shoulder, this._geom({ topWidth: 0.05, bottomWidth: 0.04, topDepth: 0.035, bottomDepth: 0.03, height: 0.08, chamfer: 0.012 }), M.cyan, side * 0.1, 0.105, -0.04, 0.25, 0, side * 0.38);
    this._mesh(shoulder, this._geom({ topWidth: 0.085, bottomWidth: 0.075, topDepth: 0.1, bottomDepth: 0.09, height: 0.055, chamfer: 0.02 }), M.carbonSoft, 0, -0.07, 0);

    const upper = this._group(`${sideName}UpperArm`, shoulder, 0, -0.02, 0);
    this._mesh(upper, this._geom({ topWidth: 0.11, bottomWidth: 0.095, topDepth: 0.12, bottomDepth: 0.105, height: 0.26, chamfer: 0.028 }), M.carbon, 0, -0.14, 0);
    this._mesh(upper, this._geom({ topWidth: 0.115, bottomWidth: 0.095, topDepth: 0.125, bottomDepth: 0.105, height: 0.15, chamfer: 0.028 }), M.ivory, side * 0.015, -0.12, 0.005);
    this._mesh(upper, this._geom({ topWidth: 0.04, bottomWidth: 0.032, topDepth: 0.035, bottomDepth: 0.03, height: 0.11, chamfer: 0.01 }), M.orange, side * 0.062, -0.12, 0.01, 0, 0, side * 0.28);

    const forearm = this._group(`${sideName}Forearm`, upper, 0, -0.285, 0);
    this._mesh(forearm, this._geom({ topWidth: 0.092, bottomWidth: 0.078, topDepth: 0.1, bottomDepth: 0.09, height: 0.255, chamfer: 0.024 }), M.carbon, 0, -0.13, 0);
    this._mesh(forearm, this._geom({ topWidth: 0.135, bottomWidth: 0.115, topDepth: 0.145, bottomDepth: 0.12, height: 0.2, chamfer: 0.035 }), M.ivory, 0, -0.135, 0.01);
    this._mesh(forearm, this._geom({ topWidth: 0.052, bottomWidth: 0.04, topDepth: 0.04, bottomDepth: 0.035, height: 0.17, chamfer: 0.011 }), M.orange, side * 0.067, -0.13, 0.015, 0, 0, side * 0.32);
    this._mesh(forearm, this._geom({ topWidth: 0.07, bottomWidth: 0.06, topDepth: 0.035, bottomDepth: 0.03, height: 0.055, chamfer: 0.01 }), M.cyan, 0, -0.15, 0.083);
    this._mesh(forearm, this._geom({ topWidth: 0.105, bottomWidth: 0.1, topDepth: 0.11, bottomDepth: 0.1, height: 0.05, chamfer: 0.025 }), M.carbonSoft, 0, -0.255, 0);

    const hand = this._group(`${sideName}Hand`, forearm, 0, -0.28, 0);
    this._mesh(hand, this._geom({ topWidth: 0.08, bottomWidth: 0.075, topDepth: 0.095, bottomDepth: 0.085, height: 0.115, chamfer: 0.02 }), M.carbon, 0, -0.06, 0.008);
    this._mesh(hand, this._geom({ topWidth: 0.09, bottomWidth: 0.08, topDepth: 0.055, bottomDepth: 0.05, height: 0.065, chamfer: 0.016 }), M.ivoryShade, side * 0.005, -0.04, -0.04);
    // Segmented fingers (gloved, dark).
    for (let i = 0; i < 3; i += 1) {
      this._mesh(hand, this._geom({ topWidth: 0.022, bottomWidth: 0.019, topDepth: 0.07, bottomDepth: 0.062, height: 0.026, chamfer: 0.007 }), M.carbonSoft, -0.027 + i * 0.027, -0.123, 0.02);
    }
  }

  get muzzle() {
    return this._muzzle;
  }

  /** World position of the rifle muzzle. Requires world matrices to be current. */
  getMuzzleWorldPosition(target) {
    return this._muzzle.getWorldPosition(target);
  }

  dispose() {
    const geometries = new Set(this._geometries);
    for (const geometry of geometries) geometry.dispose();
    for (const material of Object.values(this.materials)) material.dispose();
    this.root.clear();
  }
}
