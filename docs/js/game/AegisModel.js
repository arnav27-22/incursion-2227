/**
 * INCURSION 2227 — procedural AEGIS-7 exo-frame (Phase 2A reconstruction).
 * Original geometry generated in code: sculpted layered helmet with curved
 * copper visor, anatomical ceramic chest/abdominal plates over a flexible
 * carbon undersuit, rounded pauldrons, articulated bracers, gloved fingers,
 * shaped greaves, mechanical boots, twin-thruster power pack and the VK-7
 * pulse rifle. Visual direction follows the creator-supplied (untracked)
 * references/Incursion-Suit.png. No external models or textures are used.
 *
 * Every animated joint keeps its named group in AEGIS_GROUP_NAMES. Stationary
 * detail inside each group is merged per material so the suit renders in a
 * handful of draw calls per limb instead of dozens of tiny meshes.
 */
import * as THREE from '../../vendor/three/three.module.min.js';
import { GeometryBatch, mergeTransformed } from '../utilities/geometry.js';
import { createArmorTextureSet, createBrushedMetalTexture } from '../utilities/textures.js';

export const AEGIS_GROUP_NAMES = Object.freeze([
  'Root', 'Pelvis', 'Spine', 'Chest', 'Neck', 'Helmet',
  'LeftShoulder', 'RightShoulder', 'LeftUpperArm', 'RightUpperArm',
  'LeftForearm', 'RightForearm', 'LeftHand', 'RightHand',
  'LeftThigh', 'RightThigh', 'LeftShin', 'RightShin',
  'LeftFoot', 'RightFoot', 'Jetpack', 'Weapon',
]);

export const AEGIS_TRIANGLE_BUDGET = Object.freeze({ low: [10000, 18000], medium: [20000, 35000], high: [40000, 60000] });

const QUALITY = Object.freeze({
  low: { level: 0, sphereW: 7, sphereH: 5, radial: 4, bevel: 1, curve: 1, torusSeg: 6, cylinder: 6 },
  medium: { level: 1, sphereW: 12, sphereH: 9, radial: 6, bevel: 1, curve: 1, torusSeg: 12, cylinder: 8 },
  high: { level: 2, sphereW: 18, sphereH: 12, radial: 8, bevel: 2, curve: 2, torusSeg: 18, cylinder: 12 },
});

/** Chamfered tapered prism (kept for DroneModel and Phase 1 geometry tests). */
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
      [-hw + c, y, -hd], [hw - c, y, -hd], [hw, y, -hd + c], [hw, y, hd - c],
      [hw - c, y, hd], [-hw + c, y, hd], [-hw, y, hd - c], [-hw, y, -hd + c],
    ];
  };
  const bottom = ring(bottomWidth, bottomDepth, -h);
  const top = ring(topWidth, topDepth, h);
  const positions = [];
  const pushTri = (a, b, c) => positions.push(...a, ...b, ...c);
  const pushQuad = (a, b, c, d) => { pushTri(a, b, c); pushTri(a, c, d); };
  for (let i = 0; i < 8; i += 1) {
    const next = (i + 1) % 8;
    pushQuad(bottom[i], top[i], top[next], bottom[next]);
  }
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

function roundedRectShape(width, height, radius) {
  const w = Math.max(0.002, width) / 2;
  const h = Math.max(0.002, height) / 2;
  const r = Math.min(Math.max(0.001, radius), w - 0.001, h - 0.001);
  const s = new THREE.Shape();
  s.moveTo(-w + r, -h);
  s.lineTo(w - r, -h);
  s.quadraticCurveTo(w, -h, w, -h + r);
  s.lineTo(w, h - r);
  s.quadraticCurveTo(w, h, w - r, h);
  s.lineTo(-w + r, h);
  s.quadraticCurveTo(-w, h, -w, h - r);
  s.lineTo(-w, -h + r);
  s.quadraticCurveTo(-w, -h, -w + r, -h);
  return s;
}

/** Rounded, bevelled box whose final bounds are width × height × depth. */
function roundedBoxGeometry(width, height, depth, radius = 0.03, q = QUALITY.medium) {
  const r = Math.min(radius, width * 0.42, height * 0.42, depth * 0.42);
  if (r <= 0.003) return new THREE.BoxGeometry(width, height, depth);
  const bevel = r * 0.52;
  const shape = roundedRectShape(width - bevel * 2, height - bevel * 2, Math.max(0.004, r - bevel));
  const geometry = new THREE.ExtrudeGeometry(shape, {
    depth: Math.max(0.002, depth - bevel * 2),
    bevelEnabled: true,
    bevelThickness: bevel,
    bevelSize: bevel,
    bevelSegments: q.bevel,
    curveSegments: q.curve,
  });
  geometry.translate(0, 0, -(depth - bevel * 2) / 2);
  geometry.computeVertexNormals();
  return geometry;
}

function prismGeometry(points, depth, bevel = 0.012, q = QUALITY.medium) {
  const shape = new THREE.Shape();
  points.forEach(([x, y], index) => {
    if (index === 0) shape.moveTo(x, y);
    else shape.lineTo(x, y);
  });
  shape.closePath();
  const geometry = new THREE.ExtrudeGeometry(shape, {
    depth,
    bevelEnabled: bevel > 0,
    bevelThickness: bevel,
    bevelSize: bevel,
    bevelSegments: q.bevel,
    curveSegments: 1,
  });
  geometry.translate(0, 0, -depth / 2);
  geometry.computeVertexNormals();
  return geometry;
}

export function createAegisMaterials(textureSize = 256) {
  const ceramicMaps = createArmorTextureSet(textureSize, { base: '#e7deca', wear: '#8d8374' });
  const accentMaps = createArmorTextureSet(Math.max(128, textureSize >> 1), { base: '#f07418', wear: '#7c3a10', accent: true });
  const brushed = createBrushedMetalTexture(Math.max(128, textureSize >> 1));
  const textures = [];
  for (const maps of [ceramicMaps, accentMaps]) {
    if (maps) textures.push(maps.map, maps.roughnessMap);
  }
  if (brushed) textures.push(brushed);

  const standard = (color, options = {}) => new THREE.MeshStandardMaterial({ color, roughness: 0.5, metalness: 0.25, ...options });
  const materials = {
    ivory: standard(0xf2ead9, {
      roughness: 0.42,
      metalness: 0.2,
      roughnessMap: ceramicMaps?.roughnessMap || null,
      map: ceramicMaps?.map || null,
      envMapIntensity: 0.9,
    }),
    under: standard(0x151a21, { roughness: 0.84, metalness: 0.22, envMapIntensity: 0.45 }),
    metal: standard(0x606a77, {
      roughness: 0.34,
      metalness: 0.86,
      map: brushed || null,
      roughnessMap: ceramicMaps?.roughnessMap || null,
      envMapIntensity: 1.25,
    }),
    accent: standard(0xff7a1a, {
      roughness: 0.46,
      metalness: 0.24,
      map: accentMaps?.map || null,
      roughnessMap: accentMaps?.roughnessMap || null,
      emissive: 0x2b0c00,
      emissiveIntensity: 0.22,
      envMapIntensity: 0.8,
    }),
    visor: standard(0xff8a3c, {
      roughness: 0.1,
      metalness: 0.94,
      emissive: 0xff5a12,
      emissiveIntensity: 0.065,
      envMapIntensity: 1.9,
    }),
    glow: standard(0x39e6ff, {
      roughness: 0.28,
      metalness: 0.15,
      emissive: 0x25c8ee,
      emissiveIntensity: 2.4,
      envMapIntensity: 0.4,
    }),
    black: standard(0x070a0f, { roughness: 0.76, metalness: 0.34, envMapIntensity: 0.35 }),
  };
  // One opaque PBR draw per moving joint. Pack finish coefficients separately
  // from the linear base colour so rubber and titanium retain distinct highlights.
  materials.shell = standard(0xffffff, {
    vertexColors: true, map: ceramicMaps?.map || null,
    roughness: 1, roughnessMap: ceramicMaps?.roughnessMap || null, metalness: 1,
  });
  materials.shell.onBeforeCompile = (shader) => {
    shader.vertexShader = 'attribute vec3 finish; varying vec3 vFinish;\n' +
      shader.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\nvFinish = finish;');
    shader.fragmentShader = 'varying vec3 vFinish;\n' + shader.fragmentShader
      .replace('#include <roughnessmap_fragment>', '#include <roughnessmap_fragment>\nroughnessFactor = mix(vFinish.x, roughnessFactor*vFinish.x, 0.35);')
      .replace('#include <metalnessmap_fragment>', '#include <metalnessmap_fragment>\nmetalnessFactor = vFinish.y;')
      .replace('#include <emissivemap_fragment>', '#include <emissivemap_fragment>\ntotalEmissiveRadiance += vFinish.z * vec3(.015,.62,1.);');
  };
  return { materials, textures };
}

export class AegisModel {
  constructor({ quality = 'medium', textureSize } = {}) {
    this.quality = QUALITY[quality] ? quality : 'medium';
    this.q = QUALITY[this.quality];
    this.root = new THREE.Group();
    this.root.name = 'Root';
    this.groups = { Root: this.root };
    this.userData = { height: 1.96 };
    const { materials, textures } = createAegisMaterials(textureSize || (this.quality === 'low' ? 128 : this.quality === 'medium' ? 256 : 512));
    this.materials = materials;
    this._textures = textures;
    this._geometries = [];
    this._sources = [];
    this._batches = new Map();
    this._muzzle = null;
    this.triangleCount = 0;

    this._build();
    this._finalize();
  }

  // ---- geometry helpers -----------------------------------------------------

  _box(w, h, d, r = 0.03) {
    return roundedBoxGeometry(w, h, d, r, this.q);
  }

  _sphere() {
    return new THREE.SphereGeometry(1, this.q.sphereW, this.q.sphereH);
  }

  _dome(phiLength = Math.PI * 2, thetaLength = Math.PI * 0.56) {
    return new THREE.SphereGeometry(1, this.q.sphereW, Math.max(5, Math.round(this.q.sphereH * 0.7)), 0, phiLength, 0, thetaLength);
  }

  _cyl(rTop, rBottom, height, seg = 0) {
    return new THREE.CylinderGeometry(rTop, rBottom, height, seg || this.q.cylinder, 1);
  }

  _capsule(radius, length) {
    return new THREE.CapsuleGeometry(radius, length, Math.max(3, this.q.bevel + 1), this.q.radial);
  }

  _torus(radius, tube, arc = Math.PI * 2, radial = 0) {
    return new THREE.TorusGeometry(radius, tube, 6, radial || this.q.torusSeg, arc);
  }

  _cone(rTop, rBottom, height, open = false) {
    return new THREE.CylinderGeometry(rTop, rBottom, height, this.q.cylinder, 1, open);
  }

  _prism(points, depth, bevel = 0.012) {
    return prismGeometry(points, depth, bevel, this.q);
  }

  _group(name, parent, x = 0, y = 0, z = 0) {
    const group = new THREE.Group();
    group.name = name;
    group.position.set(x, y, z);
    parent.add(group);
    this.groups[name] = group;
    return group;
  }

  _batch(name) {
    let batch = this._batches.get(name);
    if (!batch) {
      batch = new GeometryBatch();
      this._batches.set(name, batch);
    }
    return batch;
  }

  /** Adds a part to a named joint group. Geometry is merged per material later. */
  _p(groupName, mat, geometry, x = 0, y = 0, z = 0, rx = 0, ry = 0, rz = 0, sx = 1, sy = sx, sz = sx) {
    this._batch(groupName).add(mat, geometry, x, y, z, rx, ry, rz, sx, sy, sz);
    this._sources.push(geometry);
    return geometry;
  }

  _ell(groupName, mat, rx, ry, rz, x = 0, y = 0, z = 0, lrx = 0, lry = 0, lrz = 0) {
    return this._p(groupName, mat, this._sphere(), x, y, z, lrx, lry, lrz, rx, ry, rz);
  }

  _limb(groupName, r, length, x, y, z, rx = 0, rz = 0, mat = 'under') {
    return this._p(groupName, mat, this._capsule(r, length), x, y, z, rx, 0, rz);
  }

  // ---- assembly -------------------------------------------------------------

  _build() {
    const root = this.root;
    this._group('Pelvis', root, 0, 0.98, 0);
    this._buildPelvis();
    this._buildLeg('Left', -1);
    this._buildLeg('Right', 1);
    const pelvis = this.groups.Pelvis;
    this._group('Spine', pelvis, 0, 0.15, 0);
    this._buildSpine();
    const spine = this.groups.Spine;
    this._group('Chest', spine, 0, 0.16, 0);
    this._buildChest();
    const chest = this.groups.Chest;
    this._group('Neck', chest, 0, 0.33, 0.01);
    this._buildNeck();
    const neck = this.groups.Neck;
    this._group('Helmet', neck, 0, 0.065, 0.01);
    this._buildHelmet();
    this._buildArm('Left', -1, chest);
    this._buildArm('Right', 1, chest);
    this._group('Jetpack', chest, 0, 0.14, -0.235);
    this._buildJetpack();
    this._buildWeapon();
  }

  _buildPelvis() {
    const G = 'Pelvis';
    const d = this.q.level > 0;
    this._ell(G, 'under', 0.165, 0.115, 0.125, 0, 0.015, 0);
    this._p(G, 'metal', this._box(0.365, 0.075, 0.265, 0.032), 0, 0.07, 0);
    this._p(G, 'ivory', this._box(0.18, 0.105, 0.065, 0.03), 0, 0.07, 0.126, -0.06);
    this._p(G, 'accent', this._box(0.07, 0.06, 0.035, 0.014), 0, 0.07, 0.157);
    this._p(G, 'glow', this._box(0.018, 0.022, 0.012, 0.004), 0, 0.07, 0.176);
    for (const s of [-1, 1]) {
      // Hip joint and side utility pouches.
      this._ell(G, 'metal', 0.075, 0.075, 0.08, s * 0.148, -0.045, 0);
      this._p(G, 'ivory', this._box(0.088, 0.13, 0.115, 0.03), s * 0.19, -0.005, 0.015, 0, s * 0.08, s * -0.06);
      this._p(G, 'metal', this._box(0.07, 0.035, 0.118, 0.014), s * 0.192, 0.055, 0.015, 0, s * 0.08, s * -0.06);
      this._p(G, 'accent', this._box(0.012, 0.075, 0.05, 0.005), s * 0.233, -0.005, 0.015);
      // Armoured front thigh flaps and rear plates.
      this._p(G, 'ivory', this._box(0.105, 0.12, 0.065, 0.028), s * 0.105, -0.025, 0.12, 0.12, 0, s * 0.06);
      this._p(G, 'metal', this._box(0.085, 0.026, 0.07, 0.012), s * 0.105, 0.03, 0.128, 0.12, 0, s * 0.06);
      this._p(G, 'ivory', this._box(0.105, 0.11, 0.055, 0.026), s * 0.088, 0.0, -0.125, -0.08, 0, s * -0.06);
      if (d) this._p(G, 'accent', this._box(0.055, 0.028, 0.02, 0.007), s * 0.105, -0.07, 0.155, 0.12, 0, s * 0.06);
    }
    // Rear belt counterweight / power bus.
    this._p(G, 'metal', this._box(0.15, 0.09, 0.055, 0.022), 0, 0.06, -0.135);
    this._p(G, 'accent', this._box(0.07, 0.026, 0.025, 0.008), 0, 0.06, -0.168);
  }

  _buildLeg(sideName, side) {
    const pelvis = this.groups.Pelvis;
    const th = `${sideName}Thigh`;
    const sh = `${sideName}Shin`;
    const ft = `${sideName}Foot`;
    this._group(th, pelvis, side * 0.145, -0.075, 0);
    const d = this.q.level > 0;

    // Thigh: flexible undersuit, shaped quad plate, rear hamstring and accent slash.
    this._limb(th, 0.091, 0.243, 0, -0.2, 0);
    this._ell(th, 'under', 0.095, 0.13, 0.105, 0, -0.08, 0);
    this._p(th, 'ivory', this._box(0.155, 0.265, 0.145, 0.058), side * 0.028, -0.175, 0.026, 0.02, side * 0.08, side * -0.045);
    this._p(th, 'ivory', this._box(0.115, 0.135, 0.115, 0.045), side * 0.05, -0.105, 0.022, 0, side * 0.12, side * -0.1);
    this._p(th, 'accent', this._box(0.045, 0.205, 0.028, 0.012), side * 0.088, -0.17, 0.036, 0.02, 0, side * 0.2);
    this._p(th, 'metal', this._box(0.134, 0.239, 0.073, 0.028), 0, -0.19, -0.075);
    this._p(th, 'metal', this._cyl(0.062, 0.062, 0.035, 12), side * 0.09, -0.045, 0, 0, 0, Math.PI / 2);
    this._p(th, 'ivory', this._box(0.095, 0.13, 0.065, 0.03), side * 0.098, -0.25, 0.005, 0.02, 0, side * 0.08);
    if (d) {
      this._p(th, 'metal', this._box(0.032, 0.032, 0.018, 0.008), side * 0.148, -0.25, 0.008, 0, 0, 0);
      this._p(th, 'glow', this._box(0.012, 0.05, 0.012, 0.004), side * 0.148, -0.105, 0.05);
    }

    // Knee + shin.
    this._group(sh, this.groups[th], 0, -0.43, 0);
    this._ell(sh, 'metal', 0.074, 0.07, 0.074, 0, 0, 0);
    this._p(sh, 'ivory', this._box(0.15, 0.15, 0.085, 0.04), 0, -0.012, 0.078, -0.26, 0, 0);
    this._p(sh, 'accent', this._box(0.075, 0.028, 0.03, 0.009), 0, 0.035, 0.122, -0.26, 0, 0);
    this._limb(sh, 0.07, 0.22, 0, -0.215, -0.005);
    this._p(sh, 'ivory', this._box(0.145, 0.3, 0.135, 0.055), 0, -0.205, 0.026, 0.03, 0, 0);
    this._p(sh, 'ivory', this._box(0.088, 0.33, 0.07, 0.032), 0, -0.195, 0.078, 0.055, 0, 0);
    this._p(sh, 'metal', this._box(0.131, 0.231, 0.083, 0.03), 0, -0.195, -0.062, -0.02, 0, 0);
    this._p(sh, 'accent', this._box(0.045, 0.235, 0.028, 0.012), side * 0.062, -0.205, 0.04, 0.04, 0, side * 0.15);
    this._p(sh, 'metal', this._box(0.132, 0.072, 0.125, 0.03), 0, -0.365, 0.01);
    this._p(sh, 'glow', this._box(0.058, 0.026, 0.02, 0.008), 0, -0.285, 0.108, 0.05, 0, 0);
    this._p(sh, 'metal', this._cyl(0.052, 0.052, 0.03, 10), side * 0.085, -0.37, 0.005, 0, 0, Math.PI / 2);
    if (d) {
      this._p(sh, 'accent', this._box(0.02, 0.12, 0.12, 0.008), side * 0.076, -0.19, 0.0);
      this._p(sh, 'metal', this._box(0.055, 0.04, 0.045, 0.012), 0, -0.33, 0.035);
    }

    // Split rear calf shell leaves the actuator visible at the knee.
    this._p(sh, 'ivory', this._box(.125,.17,.045,.018),0,-.18,-.098,-.07);
    this._p(th, 'ivory', this._box(.136,.19,.045,.019),side*.018,-.17,-.099,.03,0,side*.1);
    // Mechanical boot.
    this._group(ft, this.groups[sh], 0, -0.405, 0);
    this._p(ft, 'black', this._box(0.165, 0.055, 0.34, 0.025), 0, -0.088, 0.078);
    this._p(ft, 'under', this._box(0.152, 0.12, 0.3, 0.045), 0, -0.02, 0.068);
    this._p(ft, 'ivory', this._box(0.17, 0.1, 0.145, 0.045), 0, -0.022, 0.192, 0.05, 0, 0);
    this._p(ft, 'accent', this._box(0.158, 0.042, 0.06, 0.015), 0, -0.048, 0.252, 0.05, 0, 0);
    this._p(ft, 'ivory', this._box(0.142, 0.08, 0.17, 0.036), 0, 0.04, 0.085, 0.24, 0, 0);
    this._p(ft, 'metal', this._box(0.138, 0.115, 0.085, 0.03), 0, -0.01, -0.055, -0.14, 0, 0);
    if (d) {
      this._p(ft, 'metal', this._box(0.1, 0.025, 0.06, 0.012), 0, -0.06, 0.265, 0.05, 0, 0);
      for (let i = 0; i < 3; i += 1) {
        this._p(ft, 'black', this._box(0.14, 0.022, 0.032, 0.008), 0, -0.118, 0.14 - i * 0.075);
      }
    }
  }

  _buildSpine() {
    const G = 'Spine';
    this._ell(G, 'under', 0.125, 0.12, 0.1, 0, 0.06, 0);
    this._limb(G, 0.1, 0.06, 0, 0.06, 0);
    // Segmented abdominal plates leave the flexible undersuit visible between rows.
    for (let i = 0; i < 3; i += 1) {
      const y = 0.005 + i * 0.052;
      const w = 0.115 + i * 0.022;
      this._p(G, 'ivory', this._box(w, 0.05, 0.055, 0.022), 0, y, 0.088 + i * 0.007, 0.08);
      this._p(G, 'metal', this._box(w * 0.55, 0.03, 0.02, 0.008), 0, y - 0.024, 0.112 + i * 0.007, 0.08);
    }
    for (const s of [-1, 1]) {
      this._p(G, 'ivory', this._box(0.06, 0.135, 0.145, 0.026), s * 0.132, 0.055, 0.005, 0, 0, s * 0.14);
      this._p(G, 'metal', this._box(0.035, 0.15, 0.155, 0.015), s * 0.107, 0.055, 0.005, 0, 0, s * 0.1);
    }
    // Asymmetric orange lumbar slash.
    this._p(G, 'accent', this._box(0.05, 0.115, 0.025, 0.01), 0.12, 0.075, -0.075, 0, 0, -0.32);
    this._p(G, 'under', this._box(0.2, 0.085, 0.075, 0.03), 0, 0.045, -0.085);
  }

  _buildChest() {
    const G = 'Chest';
    const d = this.q.level > 0;
    // Flexible ribcage base.
    this._ell(G, 'under', 0.195, 0.18, 0.13, 0, 0.12, 0);
    this._p(G, 'under', this._box(0.31, 0.23, 0.22, 0.075), 0, 0.115, -0.005);
    // Layered pectoral plates.
    for (const s of [-1, 1]) {
      this._p(G, 'ivory', this._prism([
        [-0.085, -0.105], [0.07, -0.12], [0.095, -0.02], [0.075, 0.1], [-0.07, 0.115], [-0.1, 0.015],
      ], 0.075, 0.022), s * 0.098, 0.155, 0.108, -0.06, s * 0.13, s * -0.035);
      this._p(G, 'ivory', this._box(0.13, 0.085, 0.05, 0.028), s * 0.092, 0.225, 0.112, -0.2, s * 0.1, s * -0.08);
      this._p(G, 'metal', this._box(0.04, 0.2, 0.05, 0.015), s * 0.19, 0.095, 0.03, 0, 0, s * -0.08);
      this._p(G, 'ivory', this._box(0.065, 0.16, 0.17, 0.03), s * 0.205, 0.015, 0.01, 0, 0, s * 0.1);
      // Collar guards framing the neck seal.
      this._p(G, 'ivory', this._box(0.105, 0.085, 0.12, 0.036), s * 0.1, 0.295, 0.005, 0.08, 0, s * -0.22);
      this._p(G, 'metal', this._box(0.06, 0.03, 0.125, 0.014), s * 0.135, 0.322, 0.0, 0, 0, s * -0.1);
    }
    // Sternum bridge and reactor housing with restrained cyan core.
    this._p(G, 'metal', this._prism([[-0.045, -0.115], [0.045, -0.115], [0.06, 0.07], [0, 0.12], [-0.06, 0.07]], 0.055, 0.016), 0, 0.145, 0.14, -0.03);
    this._p(G, 'glow', this._cyl(0.03, 0.03, 0.022, 12), 0, 0.175, 0.172, Math.PI / 2, 0, 0);
    this._p(G, 'metal', this._torus(0.036, 0.011, Math.PI * 2, 14), 0, 0.175, 0.169);
    this._p(G, 'accent', this._box(0.048, 0.15, 0.03, 0.012), 0.085, 0.095, 0.162, -0.03, 0, -0.62);
    this._p(G, 'accent', this._box(0.05, 0.19, 0.032, 0.012), -0.175, 0.215, 0.045, 0.05, 0, 0.58);
    // Back shell, shoulder blades, orange spine rails.
    this._p(G, 'ivory', this._prism([
      [-0.17, -0.13], [0.17, -0.13], [0.195, 0.03], [0.12, 0.145], [-0.12, 0.145], [-0.195, 0.03],
    ], 0.075, 0.022), 0, 0.125, -0.115);
    for (const s of [-1, 1]) {
      this._p(G, 'ivory', this._box(0.13, 0.15, 0.055, 0.03), s * 0.075, 0.15, -0.158, 0.05, 0, s * 0.06);
      this._p(G, 'accent', this._box(0.042, 0.17, 0.026, 0.012), s * 0.11, 0.12, -0.172, 0.05, 0, s * -0.28);
    }
    // Raised rear collar arc.
    this._p(G, 'metal', this._torus(0.128, 0.032, Math.PI * 1.1, 16), 0, 0.305, -0.025, Math.PI / 2, 0, 0.0);
    if (d) {
      // Under-chest harness, cable clips and status LEDs.
      this._p(G, 'metal', this._box(0.26, 0.038, 0.045, 0.014), 0, 0.01, 0.108, 0.05);
      for (const s of [-1, 1]) {
        this._p(G, 'black', this._box(0.022, 0.06, 0.022, 0.008), s * 0.142, 0.035, 0.112);
        this._p(G, 'glow', this._box(0.014, 0.016, 0.012, 0.005), s * 0.128, 0.238, 0.144);
      }
    }
  }

  _buildNeck() {
    const G = 'Neck';
    this._p(G, 'under', this._cyl(0.055, 0.065, 0.11, 12), 0, 0.02, 0);
    this._p(G, 'metal', this._torus(0.065, 0.018, Math.PI * 2, 16), 0, 0.0, 0, Math.PI / 2, 0, 0);
    this._p(G, 'metal', this._torus(0.06, 0.015, Math.PI * 2, 16), 0, 0.045, 0, Math.PI / 2, 0, 0);
    this._p(G, 'ivory', this._box(0.112, 0.065, 0.06, 0.022), 0, 0.0, 0.06, -0.25);
  }

  _buildHelmet() {
    const G = 'Helmet';
    const d = this.q.level > 0;
    const dd = this.q.level > 1;
    // Sculpted shell: cranium ellipsoid, crown ridge and rear occipital plate.
    this._ell(G, 'ivory', 0.137, 0.17, 0.161, 0, 0.148, -0.012, -0.04);
    this._ell(G, 'ivory', 0.118, 0.092, 0.14, 0, 0.235, -0.035);
    this._p(G, 'ivory', this._box(0.072, 0.062, 0.255, 0.03), 0, 0.298, -0.02, -0.06);
    this._p(G, 'accent', this._box(0.03, 0.012, 0.22, 0.009), 0, 0.319, -0.018, -0.06);
    this._p(G, 'ivory', this._box(0.205, 0.125, 0.095, 0.045), 0, 0.07, -0.105, 0.12);
    this._p(G, 'metal', this._box(0.13, 0.05, 0.04, 0.016), 0, 0.085, -0.152, 0.1);

    // Curved copper-orange reflective visor wrapping the front of the face.
    const visorGeo = new THREE.SphereGeometry(
      1,
      Math.round(this.q.sphereW * 1.15),
      Math.max(8, Math.round(this.q.sphereH * 0.7)),
      Math.PI / 2 - 0.98, 1.96,
      0.94, 0.94,
    );
    this._p(G, 'visor', visorGeo, 0, 0.128, 0.008, 0, 0, 0, 0.158, 0.158, 0.186);
    // Layered brow, cheek frames and chin guard frame the visor.
    this._p(G, 'ivory', this._box(0.225, 0.05, 0.09, 0.026), 0, 0.238, 0.1, 0.28);
    this._p(G, 'ivory', this._box(0.07, 0.036, 0.06, 0.016), 0, 0.222, 0.155, 0.32);
    for (const s of [-1, 1]) {
      this._p(G, 'ivory', this._box(0.06, 0.105, 0.095, 0.026), s * 0.108, 0.13, 0.078, 0.05, s * 0.55, s * 0.12);
      this._p(G, 'accent', this._box(0.022, 0.09, 0.03, 0.009), s * 0.132, 0.225, 0.04, 0.1, s * 0.45, s * 0.42);
    }
    this._p(G, 'ivory', this._box(0.2, 0.095, 0.145, 0.042), 0, 0.035, 0.062, 0.1);
    this._p(G, 'metal', this._box(0.125, 0.05, 0.06, 0.02), 0, 0.006, 0.122, 0.25);
    // Recessed breathing vents in the chin guard.
    for (const s of [-1, 1]) {
      this._p(G, 'black', this._box(0.048, 0.062, 0.028, 0.011), s * 0.052, 0.03, 0.135, 0.16);
      if (d) {
        for (let i = 0; i < 2; i += 1) {
          this._p(G, 'metal', this._box(0.036, 0.009, 0.012, 0.004), s * 0.052, 0.043 - i * 0.022, 0.152, 0.16);
        }
      }
    }

    // Layered comms / ear modules, cyan status strips and rear heat vents.
    for (const s of [-1, 1]) {
      this._p(G, 'metal', this._box(0.072, 0.135, 0.135, 0.028), s * 0.13, 0.142, 0.0, 0, 0, s * -0.05);
      this._p(G, 'ivory', this._box(0.036, 0.105, 0.105, 0.018), s * 0.162, 0.145, -0.008, 0, 0, s * -0.05);
      this._p(G, 'black', this._box(0.03, 0.1, 0.06, 0.012), s * 0.153, 0.05, 0.0);
      this._p(G, 'glow', this._box(0.013, 0.078, 0.022, 0.005), s * 0.181, 0.15, 0.018);
      this._p(G, 'metal', this._box(0.034, 0.06, 0.045, 0.012), s * 0.1, 0.07, -0.152);
      if (d) {
        this._p(G, 'black', this._box(0.012, 0.05, 0.035, 0.005), s * 0.088, 0.07, -0.166);
      }
    }
    // Asymmetric right-side comms antenna and top sensor pod.
    this._p(G, 'metal', this._cyl(0.006, 0.009, 0.17, 6), 0.172, 0.265, -0.05, 0.08, 0, -0.08);
    this._p(G, 'accent', this._box(0.028, 0.04, 0.028, 0.01), 0.165, 0.21, -0.045);
    this._p(G, 'ivory', this._box(0.07, 0.035, 0.085, 0.014), 0, 0.322, 0.065, 0.2);
    if (dd) {
      this._p(G, 'black', this._box(0.045, 0.012, 0.035, 0.004), 0, 0.341, 0.07, 0.2);
    }
  }

  _buildArm(sideName, side, chest) {
    const shoulder = `${sideName}Shoulder`;
    const upper = `${sideName}UpperArm`;
    const fore = `${sideName}Forearm`;
    const hand = `${sideName}Hand`;
    const d = this.q.level > 0;
    this._group(shoulder, chest, side * 0.255, 0.205, 0);

    // Rounded pauldron: joint ball, main dome, layered rim and orange slash.
    this._ell(shoulder, 'under', 0.088, 0.088, 0.092, side * 0.005, -0.015, 0);
    this._ell(shoulder, 'ivory', 0.109, 0.115, 0.135, side * 0.054, 0.035, -0.002, 0, 0, side * -0.14);
    this._p(shoulder, 'ivory', this._box(0.16, 0.115, 0.225, 0.052), side * 0.088, 0.06, -0.005, 0, 0, side * -0.2);
    this._p(shoulder, 'ivory', this._box(0.15, 0.07, 0.205, 0.034), side * 0.106, -0.035, -0.005, 0, 0, side * -0.3);
    this._p(shoulder, 'metal', this._box(0.115, 0.06, 0.175, 0.026), side * 0.02, -0.075, 0.0, 0, 0, side * -0.1);
    this._p(shoulder, 'accent', this._box(0.042, 0.165, 0.032, 0.014), side * 0.106, 0.022, 0.108, 0.08, 0, side * 0.45);
    this._p(shoulder, 'accent', this._box(0.028, 0.095, 0.11, 0.012), side * 0.158, 0.005, -0.012, 0, 0, side * 0.32);
    this._p(shoulder, 'glow', this._box(0.022, 0.026, 0.07, 0.008), side * 0.095, 0.118, 0.02, 0, 0, side * 0.1);
    if (d) {
      this._p(shoulder, 'metal', this._box(0.05, 0.05, 0.05, 0.012), side * 0.155, -0.045, 0.055, 0, 0, side * -0.2);
      this._p(shoulder, 'black', this._box(0.07, 0.022, 0.03, 0.008), side * 0.085, 0.12, -0.085, 0.2, 0, side * -0.1);
    }

    // Upper arm.
    this._group(upper, this.groups[shoulder], 0, -0.02, 0);
    this._limb(upper, 0.058, 0.19, 0, -0.14, 0);
    this._p(upper, 'ivory', this._box(0.108, 0.165, 0.118, 0.042), side * 0.014, -0.13, 0.006, 0.02, 0, side * 0.03);
    this._p(upper, 'metal', this._box(0.085, 0.13, 0.045, 0.024), 0, -0.145, -0.058);
    this._p(upper, 'accent', this._box(0.032, 0.105, 0.03, 0.012), side * 0.068, -0.13, 0.014, 0, 0, side * 0.14);
    if (d) this._p(upper, 'metal', this._box(0.075, 0.03, 0.1, 0.014), 0, -0.225, 0.0);

    // Forearm with articulated elbow, layered bracer and wrist display.
    this._group(fore, this.groups[upper], 0, -0.285, 0);
    this._ell(fore, 'metal', 0.062, 0.062, 0.065, 0, 0, 0);
    this._p(fore, 'ivory', this._box(0.115, 0.105, 0.09, 0.036), 0, 0.006, -0.045, 0.15, 0, 0);
    this._limb(fore, 0.052, 0.18, 0, -0.13, 0);
    this._p(fore, 'ivory', this._box(0.135, 0.21, 0.145, 0.055), 0, -0.135, 0.012, 0.02, 0, 0);
    this._p(fore, 'ivory', this._box(0.12, 0.095, 0.152, 0.038), 0, -0.085, 0.022, 0.02, 0, 0);
    this._p(fore, 'metal', this._box(0.1, 0.15, 0.06, 0.028), 0, -0.15, -0.058);
    this._p(fore, 'accent', this._box(0.036, 0.17, 0.032, 0.012), side * 0.07, -0.135, 0.018, 0.02, 0, side * 0.12);
    this._p(fore, 'metal', this._box(0.078, 0.082, 0.04, 0.016), 0, -0.152, 0.086, -0.06);
    this._p(fore, 'glow', this._box(0.055, 0.048, 0.018, 0.008), 0, -0.15, 0.112, -0.06);
    this._p(fore, 'metal', this._cyl(0.056, 0.058, 0.05, 12), 0, -0.255, 0);
    if (d) {
      this._p(fore, 'accent', this._box(0.02, 0.03, 0.05, 0.006), side * 0.074, -0.085, 0.035);
    }

    // Functional glove with palm, back plate, four segmented fingers and thumb.
    this._group(hand, this.groups[fore], 0, -0.28, 0);
    this._p(hand, 'under', this._box(0.078, 0.09, 0.09, 0.026), 0, -0.045, 0.012);
    this._p(hand, 'ivory', this._box(0.082, 0.075, 0.036, 0.018), 0, -0.035, -0.04, 0.06);
    this._p(hand, 'metal', this._box(0.038, 0.025, 0.07, 0.01), side * 0.032, -0.01, -0.005);
    for (let i = 0; i < 4; i += 1) {
      const fx = -0.027 + i * 0.018;
      const scale = i === 0 || i === 3 ? 0.86 : 1;
      this._p(hand, 'under', this._box(0.0155, 0.06 * scale, 0.022, 0.007), fx, -0.1, 0.026, 0.38, 0, 0);
      this._p(hand, 'under', this._box(0.014, 0.048 * scale, 0.02, 0.006), fx, -0.139, 0.052, 0.9, 0, 0);
      if (d && i < 3) {
        this._p(hand, 'metal', this._box(0.015, 0.018, 0.018, 0.005), fx, -0.08, 0.006, 0.3);
      }
    }
    this._p(hand, 'under', this._box(0.02, 0.062, 0.024, 0.008), -side * 0.048, -0.075, 0.04, 0.55, 0, side * -0.45);
    this._p(hand, 'under', this._box(0.018, 0.048, 0.022, 0.007), -side * 0.056, -0.108, 0.064, 0.95, 0, side * -0.4);
  }

  _buildJetpack() {
    const G = 'Jetpack';
    const d = this.q.level > 0;
    // Central power unit and ceramic spine cover.
    this._p(G, 'metal', this._box(0.235, 0.29, 0.135, 0.045), 0, 0.02, -0.035);
    this._p(G, 'under', this._box(0.2, 0.25, 0.06, 0.028), 0, 0.02, 0.025);
    this._p(G, 'ivory', this._box(0.11, 0.24, 0.075, 0.035), 0, 0.045, -0.105);
    this._p(G, 'accent', this._box(0.048, 0.13, 0.026, 0.011), 0, 0.085, -0.148);
    this._p(G, 'glow', this._box(0.03, 0.022, 0.02, 0.008), 0, -0.04, -0.148);
    this._p(G, 'metal', this._box(0.09, 0.05, 0.095, 0.02), 0, 0.18, -0.05);
    // Twin thruster pods with shaped ceramic cowlings, vents and glow nozzles.
    for (const s of [-1, 1]) {
      const x = s * 0.125;
      this._p(G, 'ivory', this._box(0.105, 0.275, 0.155, 0.044), x, 0.03, -0.062, 0.02, 0, s * 0.02);
      this._p(G, 'metal', this._box(0.09, 0.215, 0.12, 0.03), x, 0.025, 0.006);
      this._p(G, 'metal', this._cyl(0.046, 0.056, 0.075, 10), x, 0.185, -0.055);
      this._p(G, 'black', this._cyl(0.036, 0.036, 0.03, 10), x, 0.212, -0.055);
      this._p(G, 'accent', this._box(0.07, 0.035, 0.04, 0.012), x, 0.145, -0.13);
      this._p(G, 'glow', this._box(0.018, 0.15, 0.022, 0.006), x - s * 0.01, 0.055, -0.142);
      this._p(G, 'glow', this._box(0.018, 0.125, 0.03, 0.006), x + s * 0.058, 0.05, -0.04);
      // Nozzle bell, inner cone and glowing throat.
      this._p(G, 'metal', this._cone(0.052, 0.078, 0.12, true), x, -0.175, -0.06);
      this._p(G, 'black', this._cone(0.04, 0.062, 0.09, true), x, -0.19, -0.06);
      this._p(G, 'glow', this._cyl(0.046, 0.046, 0.018, 12), x, -0.245, -0.06);
      if (d) {
        this._p(G, 'metal', this._box(0.062, 0.05, 0.03, 0.012), x, 0.11, -0.143);
        this._p(G, 'black', this._box(0.034, 0.062, 0.02, 0.008), x, 0.11, -0.16);
      }
    }
    // Asymmetric sensor boom.
    this._p(G, 'metal', this._cyl(0.008, 0.012, 0.25, 6), -0.09, 0.24, -0.085, 0, 0, 0.1);
    this._p(G, 'accent', this._box(0.03, 0.04, 0.03, 0.01), -0.1, 0.335, -0.085);
    this._p(G, 'glow', this._box(0.016, 0.016, 0.016, 0.006), -0.065, 0.305, -0.085);
  }

  _buildWeapon() {
    const G = 'Weapon';
    const d = this.q.level > 0;
    this._group(G, this.groups.RightHand, 0.01, 0.028, 0.028);
    const weapon = this.groups[G];
    weapon.rotation.set(0.04, 0, 0);
    this._weaponBaseZ = weapon.position.z;

    // Receiver, upper housing, top rail and side plates (VK-7 pulse rifle).
    this._p(G, 'metal', this._box(0.086, 0.11, 0.34, 0.026), 0, 0.012, 0.13);
    this._p(G, 'ivory', this._box(0.076, 0.072, 0.3, 0.024), 0, 0.077, 0.15);
    this._p(G, 'metal', this._box(0.044, 0.028, 0.38, 0.01), 0, 0.124, 0.16);
    for (const s of [-1, 1]) {
      this._p(G, 'ivory', this._box(0.026, 0.082, 0.2, 0.014), s * 0.048, 0.048, 0.155);
      this._p(G, 'accent', this._box(0.02, 0.05, 0.145, 0.009), s * 0.061, 0.05, 0.115, 0.48, 0, 0);
      if (d) {
        this._p(G, 'metal', this._box(0.018, 0.024, 0.04, 0.006), s * 0.06, 0.022, 0.225);
        this._p(G, 'metal', this._box(0.016, 0.018, 0.055, 0.006), s * 0.062, 0.078, 0.265);
      }
    }
    // Rail teeth.
    if (d) {
      for (let i = 0; i < 7; i += 1) {
        this._p(G, 'black', this._box(0.05, 0.012, 0.022, 0.004), 0, 0.141, 0.02 + i * 0.045);
      }
    }

    // Barrel shroud, vent cut-outs, inner barrel and accelerator muzzle brake.
    this._p(G, 'metal', this._cyl(0.038, 0.044, 0.36, 12), 0, 0.03, 0.48, Math.PI / 2);
    this._p(G, 'ivory', this._box(0.088, 0.062, 0.23, 0.024), 0, 0.038, 0.44);
    this._p(G, 'accent', this._box(0.094, 0.036, 0.1, 0.014), 0, 0.028, 0.585);
    this._p(G, 'black', this._cyl(0.023, 0.023, 0.3, 10), 0, 0.03, 0.74, Math.PI / 2);
    this._p(G, 'metal', this._cyl(0.041, 0.036, 0.095, 12), 0, 0.03, 0.868, Math.PI / 2);
    this._p(G, 'accent', this._torus(0.042, 0.009, Math.PI * 2, 14), 0, 0.03, 0.845);
    this._p(G, 'glow', this._torus(0.031, 0.007, Math.PI * 2, 14), 0, 0.03, 0.917);
    this._p(G, 'black', this._cyl(0.024, 0.024, 0.012, 10), 0, 0.03, 0.919, Math.PI / 2);
    // Heat vents along the shroud.
    for (const s of [-1, 1]) {
      const vents = d ? 4 : 2;
      for (let i = 0; i < vents; i += 1) {
        this._p(G, 'black', this._box(0.018, 0.018, 0.038, 0.005), s * 0.045, 0.038, 0.43 + i * 0.045, 0, 0, 0);
      }
    }
    this._p(G, 'metal', this._box(0.05, 0.052, 0.16, 0.018), 0, -0.028, 0.49);
    this._p(G, 'accent', this._box(0.026, 0.02, 0.11, 0.007), 0, -0.057, 0.49);

    // Energy chamber: armoured housing, glowing cell, coils and charge indicators.
    this._p(G, 'metal', this._box(0.098, 0.088, 0.15, 0.026), 0, 0.088, 0.275);
    this._p(G, 'glow', this._cyl(0.032, 0.032, 0.115, 12), 0, 0.102, 0.275, Math.PI / 2);
    this._p(G, 'metal', this._torus(0.044, 0.01, Math.PI * 2, 14), 0, 0.102, 0.24, 0, 0, 0);
    this._p(G, 'metal', this._torus(0.044, 0.01, Math.PI * 2, 14), 0, 0.102, 0.31, 0, 0, 0);
    this._p(G, 'ivory', this._box(0.105, 0.026, 0.105, 0.01), 0, 0.141, 0.275);
    for (let i = 0; i < 4; i += 1) {
      this._p(G, 'glow', this._box(0.014, 0.018, 0.018, 0.005), -0.054, 0.062, 0.105 + i * 0.034);
    }

    // Skeleton stock, cheek rest, butt pad and accent stripe.
    this._p(G, 'metal', this._box(0.066, 0.09, 0.17, 0.022), 0, 0.012, -0.07);
    this._p(G, 'ivory', this._box(0.072, 0.05, 0.16, 0.02), 0, 0.07, -0.075);
    this._p(G, 'black', this._box(0.078, 0.165, 0.048, 0.02), 0, -0.008, -0.16, -0.08);
    this._p(G, 'accent', this._box(0.07, 0.028, 0.075, 0.01), 0, 0.005, -0.072);
    this._p(G, 'metal', this._box(0.04, 0.035, 0.085, 0.012), 0, 0.132, -0.085);

    // Grip, trigger guard, trigger and energy magazine.
    this._p(G, 'black', this._box(0.056, 0.135, 0.072, 0.022), 0, -0.095, 0.018, -0.24);
    this._p(G, 'metal', this._box(0.04, 0.016, 0.105, 0.006), 0, -0.058, 0.075, 0.04);
    this._p(G, 'metal', this._box(0.018, 0.045, 0.02, 0.006), 0, -0.05, 0.06, 0.25);
    this._p(G, 'ivory', this._box(0.066, 0.155, 0.095, 0.022), 0, -0.095, 0.15, 0.16);
    this._p(G, 'accent', this._box(0.07, 0.038, 0.06, 0.012), 0, -0.13, 0.172, 0.16);
    this._p(G, 'glow', this._box(0.068, 0.042, 0.018, 0.007), 0, -0.06, 0.19, 0.16);
    this._p(G, 'metal', this._box(0.055, 0.03, 0.03, 0.008), 0, -0.162, 0.175, 0.16);

    // Holo sight with cyan lens, front sight and charging handle.
    this._p(G, 'metal', this._box(0.068, 0.062, 0.095, 0.016), 0, 0.166, 0.17);
    this._p(G, 'glow', this._box(0.043, 0.037, 0.014, 0.006), 0, 0.17, 0.195);
    this._p(G, 'ivory', this._box(0.075, 0.02, 0.1, 0.008), 0, 0.198, 0.17);
    this._p(G, 'metal', this._box(0.03, 0.095, 0.024, 0.008), 0, 0.087, 0.72);
    this._p(G, 'glow', this._box(0.012, 0.014, 0.012, 0.004), 0, 0.134, 0.724);
    this._p(G, 'metal', this._cyl(0.011, 0.011, 0.13, 8), -0.065, 0.072, 0.18, 0, 0, Math.PI / 2);
    if (d) {
      this._p(G, 'metal', this._box(0.03, 0.026, 0.06, 0.008), 0.056, 0.018, 0.02);
      this._p(G, 'accent', this._box(0.024, 0.024, 0.03, 0.006), -0.054, 0.116, 0.025);
      this._p(G, 'metal', this._box(0.075, 0.012, 0.04, 0.005), 0, 0.036, 0.642);
    }

    const muzzle = new THREE.Object3D();
    muzzle.name = 'Muzzle';
    muzzle.position.set(0, 0.03, 0.927);
    weapon.add(muzzle);
    this._muzzle = muzzle;
  }

  _finalize() {
    for (const [name, batch] of this._batches) {
      const group = this.groups[name];
      if (!group) continue;
      const meshes = batch.build(group, this.materials, {
        name: `aegis-${name.toLowerCase()}`,
        castShadow: name !== 'Weapon' ? true : false,
        receiveShadow: true,
      });
      const plates = meshes.filter(mesh => mesh.material !== this.materials.visor);
      const geometry = mergeTransformed(plates);
      const colors = new Float32Array(geometry.attributes.position.count * 3);
      const finishes = new Float32Array(colors.length);
      let offset = 0;
      for (const part of plates) {
        const m = part.material;
        const end = offset + part.geometry.attributes.position.count * 3;
        for (; offset < end; offset += 3) {
          m.color.toArray(colors, offset);
          finishes[offset] = m.roughness;
          finishes[offset + 1] = m.metalness;
          finishes[offset + 2] = m === this.materials.glow ? 2 : 0;
        }
        group.remove(part);
        part.geometry.dispose();
      }
      geometry.setAttribute('color', new THREE.BufferAttribute(colors, 3));
      geometry.setAttribute('finish', new THREE.BufferAttribute(finishes, 3));
      const shell = new THREE.Mesh(geometry, this.materials.shell);
      shell.name = 'AEGIS-' + name;
      shell.castShadow = shell.receiveShadow = true;
      group.add(shell);
      for (const mesh of group.children) {
        if (!mesh.isMesh) continue;
        if (mesh.geometry.attributes.position) {
          this.triangleCount += Math.floor(mesh.geometry.attributes.position.count / 3);
        }
        this._geometries.push(mesh.geometry);
      }
    }
    // Dispose construction source geometries; only merged meshes remain.
    for (const source of new Set(this._sources)) source.dispose();
    this._sources.length = 0;
    this._batches.clear();
    this.groups.Weapon.userData.isWeapon = true;
    this.root.updateMatrixWorld(true);
    const box = new THREE.Box3().setFromObject(this.root);
    this.userData.height = box.max.y - Math.min(0, box.min.y);
  }

  get muzzle() {
    return this._muzzle;
  }

  /** World position of the rifle muzzle. Requires world matrices to be current. */
  getMuzzleWorldPosition(target) {
    return this._muzzle.getWorldPosition(target);
  }

  dispose() {
    for (const geometry of new Set(this._geometries)) geometry.dispose();
    for (const material of Object.values(this.materials)) material.dispose();
    for (const texture of this._textures) texture.dispose();
    this._geometries.length = 0;
    this._textures.length = 0;
    this.root.clear();
  }
}
