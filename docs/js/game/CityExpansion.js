import * as T from '../../vendor/three/three.module.min.js';

/**
 * Procedural city density pass for the 120 m district.
 *
 * The creator-supplied CityRig 2.1 archive was Cinema 4D-only and its GFX-HUB
 * licence forbids redistribution, so none of its geometry or textures are used.
 * Its dense, neon-lit street direction informed these original procedural
 * additions instead: facade neon boards, overhead skybridges, rooftop holo
 * rings, deeper distant skyline silhouettes and (chapter 0) street stalls.
 *
 * Everything added here is generated from canvas or primitive geometry and is
 * either batched by City._batchDistrict or registered as a spinner.
 */

const BOARD_FONT = 'Bahnschrift, "Arial Narrow", "Segoe UI", sans-serif';
const MONO_FONT = '"Cascadia Mono", Consolas, "Segoe UI", monospace';

function texture(city, canvas) {
  const map = new T.CanvasTexture(canvas);
  map.colorSpace = T.SRGBColorSpace;
  map.anisotropy = Math.min(4, city._maxAnisotropy || 1);
  map.needsUpdate = true;
  city._textures.push(map);
  return map;
}

function fitText(g, text, maxWidth, maxSize, family, weight = 700) {
  let size = maxSize;
  g.font = `${weight} ${size}px ${family}`;
  const width = g.measureText(text).width;
  if (width > maxWidth) {
    size = Math.max(12, Math.floor(size * maxWidth / width));
    g.font = `${weight} ${size}px ${family}`;
  }
  return size;
}

/** 1024 × 384 illuminated facade board. */
function makeBoard(city, title, sub, accent) {
  const canvas = document.createElement('canvas');
  canvas.width = 1024;
  canvas.height = 384;
  const g = canvas.getContext('2d');
  if (!g) return null;
  const bg = g.createLinearGradient(0, 0, 0, 384);
  bg.addColorStop(0, '#0a1828');
  bg.addColorStop(0.55, '#06101d');
  bg.addColorStop(1, '#030911');
  g.fillStyle = bg;
  g.fillRect(0, 0, 1024, 384);
  // Scanline texture keeps the board reading as an emitter rather than paint.
  g.fillStyle = 'rgba(120, 220, 255, 0.035)';
  for (let y = 0; y < 384; y += 8) g.fillRect(0, y, 1024, 2);
  g.strokeStyle = accent;
  g.lineWidth = 7;
  g.strokeRect(4, 4, 1016, 376);
  g.strokeStyle = 'rgba(243, 234, 216, 0.35)';
  g.lineWidth = 2;
  g.strokeRect(20, 20, 984, 344);
  // Corner brackets.
  g.fillStyle = accent;
  g.fillRect(20, 20, 74, 10);
  g.fillRect(20, 20, 10, 56);
  g.fillRect(930, 20, 74, 10);
  g.fillRect(994, 20, 10, 56);
  g.fillRect(20, 354, 74, 10);
  g.fillRect(20, 308, 10, 56);
  g.fillRect(930, 354, 74, 10);
  g.fillRect(994, 308, 10, 56);

  g.textAlign = 'center';
  g.textBaseline = 'middle';
  g.fillStyle = '#f3ead8';
  fitText(g, title, 850, 118, BOARD_FONT);
  g.fillText(title, 512, 150);
  g.fillStyle = accent;
  g.fillRect(312, 236, 400, 4);
  g.fillStyle = '#9cefff';
  fitText(g, sub, 820, 34, MONO_FONT, 600);
  g.fillText(sub, 512, 288);
  // Small technical ticks along the top edge.
  g.fillStyle = 'rgba(243, 234, 216, 0.5)';
  for (let i = 0; i < 14; i++) g.fillRect(132 + i * 56, 44, 18, 4);
  return texture(city, canvas);
}

/** 256 × 1024 vertical blade sign with stacked letters. */
function makeBlade(city, word, accent) {
  const canvas = document.createElement('canvas');
  canvas.width = 256;
  canvas.height = 1024;
  const g = canvas.getContext('2d');
  if (!g) return null;
  const bg = g.createLinearGradient(0, 0, 256, 0);
  bg.addColorStop(0, '#071322');
  bg.addColorStop(0.5, '#0d2136');
  bg.addColorStop(1, '#050d17');
  g.fillStyle = bg;
  g.fillRect(0, 0, 256, 1024);
  g.strokeStyle = accent;
  g.lineWidth = 8;
  g.strokeRect(5, 5, 246, 1014);
  g.fillStyle = accent;
  g.fillRect(22, 22, 212, 8);
  g.fillRect(22, 994, 212, 8);
  g.fillRect(22, 22, 8, 980);
  g.fillRect(226, 22, 8, 980);

  g.textAlign = 'center';
  g.textBaseline = 'middle';
  const letters = [...word];
  const step = Math.min(190, 900 / letters.length);
  const size = Math.min(168, Math.floor(step * 0.86));
  g.font = `700 ${size}px ${BOARD_FONT}`;
  letters.forEach((letter, index) => {
    const y = 1024 / 2 + (index - (letters.length - 1) / 2) * step;
    g.fillStyle = 'rgba(0,0,0,0.55)';
    g.fillText(letter, 131, y + 5);
    g.fillStyle = index % 2 ? '#f3ead8' : accent;
    g.fillText(letter, 128, y);
  });
  return texture(city, canvas);
}

// Facade boards sit flush on the plaza-facing walls of the fixed BUILDINGS list.
const BOARDS = [
  { title: 'NEON DISTRICT', sub: 'SECTOR 07  ·  OPEN ALL HOURS', accent: '#39e6ff', x: -30.82, y: 15.6, z: -27, ry: Math.PI / 2, w: 7.6, h: 2.85 },
  { title: 'ORBITAL TRANSIT', sub: 'STRATOS-X1  ·  LAUNCH WINDOW 23:40', accent: '#ff7a1a', x: 31.82, y: 19.2, z: -28, ry: -Math.PI / 2, w: 8.2, h: 3.05 },
  { title: 'HELIOS ARMS', sub: 'VK-7  ·  ARC-12  ·  NOVA', accent: '#39e6ff', x: 31.82, y: 13.4, z: -4, ry: -Math.PI / 2, w: 7.2, h: 2.7 },
  { title: 'AEGIS DEFENCE', sub: 'GRID NODE 03  ·  SIGNAL STABLE', accent: '#ff7a1a', x: 31.82, y: 22, z: 23, ry: -Math.PI / 2, w: 8.6, h: 3.2 },
  { title: 'BLACKOUT PROTOCOL', sub: 'EMERGENCY SHELTERS BELOW', accent: '#ff7a1a', x: -14, y: 28, z: -44.32, ry: 0, w: 12, h: 4.5 },
  { title: 'KEEP THE LIGHTS ON', sub: 'CIVIL DEFENCE  ·  DISTRICT 07', accent: '#39e6ff', x: 12, y: 18.2, z: -43.82, ry: 0, w: 10, h: 3.75 },
];

const BLADES = [
  { word: 'NOVA', accent: '#ff7a1a', x: -32.28, y: 23.5, z: 4.2, ry: Math.PI / 2, w: 2.15, h: 8.6 },
  { word: 'AEGIS', accent: '#39e6ff', x: 32.28, y: 24.5, z: 27.5, ry: -Math.PI / 2, w: 2.0, h: 8.0 },
];

// Overhead transit bridges span the plaza between west and east blocks.
const BRIDGES = [
  { z: -24, y: 13.2, width: 3.6, height: 1.7, accent: 'cyanGlow' },
  { z: 18, y: 15.6, width: 3.2, height: 1.6, accent: 'orangeGlow' },
];

// Deeper silhouettes outside the 90 m ring of DISTANT_BUILDINGS.
const TOWERS = [
  { x: -120, z: -70, w: 24, d: 22, h: 112, style: 'glassBlue' },
  { x: -118, z: 40, w: 20, d: 20, h: 88, style: 'steel' },
  { x: -104, z: 96, w: 22, d: 22, h: 120, style: 'glassWarm' },
  { x: -44, z: 118, w: 20, d: 20, h: 84, style: 'glassBlue' },
  { x: 16, z: 126, w: 26, d: 22, h: 132, style: 'steel' },
  { x: 66, z: 112, w: 20, d: 20, h: 94, style: 'glassWarm' },
  { x: 116, z: 62, w: 24, d: 22, h: 126, style: 'glassBlue' },
  { x: 124, z: 4, w: 20, d: 22, h: 76, style: 'concrete' },
  { x: 118, z: -64, w: 22, d: 22, h: 108, style: 'steel' },
  { x: 72, z: -118, w: 20, d: 20, h: 90, style: 'glassBlue' },
  { x: 8, z: -124, w: 24, d: 22, h: 118, style: 'glassWarm' },
  { x: -64, z: -116, w: 22, d: 20, h: 96, style: 'steel' },
];

const RINGS = [
  { x: -14, y: 41.4, z: -51.5, r: 5.0, mat: 'cyanGlow', speed: 0.5 },
  { x: 44, y: 40.8, z: 23, r: 4.2, mat: 'orangeGlow', speed: -0.42 },
  { x: -43, y: 44.9, z: 50, r: 4.6, mat: 'cyanGlow', speed: 0.36 },
];

const STALLS = [
  { x: -25.4, z: -27, tint: 0 },
  { x: -25.4, z: -8, tint: 1 },
  { x: -25.5, z: 15, tint: 0 },
  { x: 25.4, z: -27, tint: 1 },
  { x: 25.4, z: -8, tint: 0 },
  { x: 25.5, z: 16, tint: 1 },
];

const HOLO_PILLARS = [
  { x: -19, z: -37, tint: 0 },
  { x: 19, z: -37, tint: 1 },
  { x: -19, z: 33, tint: 1 },
  { x: 19, z: 33, tint: 0 },
];

export function buildCityExpansion(city, chapter = 0) {
  const M = city.materials;
  const root = city.root;
  if (!M || !root) return;

  // ---- Neon facade boards and vertical blades ----
  for (const spec of BOARDS) {
    const map = makeBoard(city, spec.title, spec.sub, spec.accent);
    if (!map) continue;
    const group = new T.Group();
    group.name = 'neon-board';
    group.position.set(spec.x, spec.y, spec.z);
    group.rotation.y = spec.ry;
    root.add(group);
    city._mesh(group, new T.BoxGeometry(spec.w + 0.55, spec.h + 0.55, 0.26), M.dark, 0, 0, -0.16);
    city._mesh(group, new T.BoxGeometry(spec.w + 0.16, 0.12, 0.34), M.metal, 0, spec.h / 2 + 0.36, -0.14);
    city._mesh(group, new T.BoxGeometry(spec.w + 0.16, 0.12, 0.34), M.metal, 0, -spec.h / 2 - 0.36, -0.14);
    const panel = new T.Mesh(
      new T.PlaneGeometry(spec.w, spec.h),
      new T.MeshBasicMaterial({ map, toneMapped: false, side: T.DoubleSide }),
    );
    group.add(panel);
    // Arm brackets back into the wall.
    for (const side of [-1, 1]) {
      city._mesh(group, new T.BoxGeometry(0.16, 0.16, 0.9), M.metal, side * (spec.w / 2 - 0.4), spec.h / 2 + 0.2, -0.55);
    }
  }
  for (const spec of BLADES) {
    const map = makeBlade(city, spec.word, spec.accent);
    if (!map) continue;
    const group = new T.Group();
    group.name = 'neon-blade';
    group.position.set(spec.x, spec.y, spec.z);
    group.rotation.y = spec.ry;
    root.add(group);
    city._mesh(group, new T.BoxGeometry(spec.w + 0.34, spec.h + 0.34, 0.22), M.dark, 0, 0, -0.13);
    city._mesh(group, new T.BoxGeometry(spec.w + 0.1, 0.1, 0.3), M.metal, 0, spec.h / 2 + 0.26, -0.12);
    city._mesh(group, new T.BoxGeometry(spec.w + 0.1, 0.1, 0.3), M.metal, 0, -spec.h / 2 - 0.26, -0.12);
    const panel = new T.Mesh(
      new T.PlaneGeometry(spec.w, spec.h),
      new T.MeshBasicMaterial({ map, toneMapped: false, side: T.DoubleSide }),
    );
    group.add(panel);
  }

  // ---- Overhead skybridges (high above gameplay height, no ground collider) ----
  for (const bridge of BRIDGES) {
    const length = 63.4;
    const { y, z, width, height } = bridge;
    const group = new T.Group();
    group.name = 'skybridge';
    root.add(group);
    city._mesh(group, new T.BoxGeometry(length, height, width), M.ivoryDim, 0, y, z);
    city._mesh(group, new T.BoxGeometry(length + 0.4, 0.2, width + 0.55), M.dark, 0, y + height / 2 + 0.1, z);
    city._mesh(group, new T.BoxGeometry(length + 0.4, 0.22, width + 0.4), M.roofLight, 0, y - height / 2 - 0.11, z);
    // Glazing bands on both faces plus a continuous light seam underneath.
    for (const face of [-1, 1]) {
      city._mesh(group, new T.BoxGeometry(length * 0.9, height * 0.44, 0.07), M.glassDark, 0, y + 0.08, z + face * (width / 2 + 0.04));
      city._mesh(group, new T.BoxGeometry(length * 0.86, 0.07, 0.1), M[bridge.accent], 0, y - height / 2 - 0.2, z + face * (width / 2 + 0.16));
    }
    // Mullions break the span into readable bays.
    for (let x = -length / 2 + 4.2; x <= length / 2 - 4.2; x += 4.2) {
      for (const face of [-1, 1]) {
        city._mesh(group, new T.BoxGeometry(0.14, height * 0.92, 0.1), M.metal, x, y, z + face * (width / 2 + 0.08));
      }
    }
    // Terminal piers where the bridge meets the tower walls.
    for (const side of [-1, 1]) {
      city._mesh(group, new T.BoxGeometry(1.1, height + 1.4, width + 0.5), M.roof, side * (length / 2 - 0.5), y, z);
    }
    // Rooftop condenser boxes along the deck.
    for (const ox of [-22, -8, 6, 20]) {
      city._mesh(group, new T.BoxGeometry(1.5, 0.5, 1.0), M.roofLight, ox, y + height / 2 + 0.42, z);
    }
  }

  // ---- Rooftop holo rings (animated via City's spinner list) ----
  for (const spot of RINGS) {
    const ringA = new T.Mesh(new T.TorusGeometry(spot.r, 0.17, 6, 30), M[spot.mat]);
    ringA.position.set(spot.x, spot.y, spot.z);
    ringA.rotation.x = 0.42;
    root.add(ringA);
    city.spinners.push({ mesh: ringA, speedY: spot.speed, speedZ: 0 });
    const ringB = new T.Mesh(new T.TorusGeometry(spot.r * 0.66, 0.11, 6, 24), M[spot.mat === 'cyanGlow' ? 'orangeGlow' : 'cyanGlow']);
    ringB.position.set(spot.x, spot.y + 0.15, spot.z);
    ringB.rotation.x = -0.55;
    root.add(ringB);
    city.spinners.push({ mesh: ringB, speedY: -spot.speed * 1.3, speedZ: 0 });
    city._mesh(root, new T.OctahedronGeometry(0.75), M[spot.mat], spot.x, spot.y + 0.2, spot.z);
  }

  // ---- Deeper distant skyline ----
  for (const tower of TOWERS) {
    city._mesh(root, new T.BoxGeometry(tower.w, tower.h, tower.d), M.facades[tower.style], tower.x, tower.h / 2, tower.z);
    city._mesh(root, new T.BoxGeometry(tower.w + 0.8, 1.0, tower.d + 0.8), M.roof, tower.x, tower.h + 0.5, tower.z);
    city._mesh(root, new T.BoxGeometry(tower.w * 0.32, 4.5, tower.d * 0.32), M.roofLight, tower.x - tower.w * 0.18, tower.h + 3.1, tower.z + tower.d * 0.14);
    const mastH = 8 + (Math.abs(Math.round(tower.x * 3 + tower.z)) % 9);
    city._mesh(root, new T.CylinderGeometry(0.16, 0.3, 1, 6), M.metal, tower.x + tower.w * 0.24, tower.h + 0.6 + mastH / 2, tower.z - tower.d * 0.2).scale.y = mastH;
    city._mesh(root, new T.BoxGeometry(0.6, 0.6, 0.6), M[tower.h > 100 ? 'beaconOrange' : 'beaconCyan'], tower.x + tower.w * 0.24, tower.h + 0.9 + mastH, tower.z - tower.d * 0.2);
    if (tower.h > 95) {
      city._mesh(root, new T.BoxGeometry(tower.w * 0.5, 0.22, 0.22), M[tower.style === 'steel' ? 'cyanGlow' : 'orangeGlow'], tower.x, tower.h - 2.2, tower.z + tower.d / 2 + 0.1);
    }
  }

  // ---- Street-level market stalls (chapter 0 / menu district only) ----
  if (chapter === 0) {
    for (const stall of STALLS) {
      const group = new T.Group();
      group.name = 'street-stall';
      group.position.set(stall.x, 0, stall.z);
      root.add(group);
      const accent = stall.tint ? 'orangeGlow' : 'cyanGlow';
      const stripes = 4;
      const w = 3.5, d = 2.9;
      for (let i = 0; i < stripes; i++) {
        city._mesh(group, new T.BoxGeometry(w / stripes, 0.14, d), i % 2 ? M.ivoryDim : M[stall.tint ? 'orange' : 'ivory'], -w / 2 + (i + 0.5) * w / stripes, 2.86, 0, 0, 0, i % 2 ? 0 : 0);
      }
      city._mesh(group, new T.BoxGeometry(w, 0.12, 0.08), M[accent], 0, 2.76, d / 2 + 0.02);
      for (const sx of [-1, 1]) for (const sz of [-1, 1]) {
        city._mesh(group, new T.BoxGeometry(0.1, 2.8, 0.1), M.metal, sx * (w / 2 - 0.08), 1.4, sz * (d / 2 - 0.08));
      }
      city._mesh(group, new T.BoxGeometry(w * 0.82, 0.95, 1.0), M.dark, 0, 0.48, d / 2 - 0.62);
      city._mesh(group, new T.BoxGeometry(w * 0.82, 0.1, 1.06), M.concrete, 0, 0.98, d / 2 - 0.62);
      for (let c = 0; c < 3; c++) {
        city._mesh(group, new T.BoxGeometry(0.62, 0.36 + c * 0.08, 0.55), c % 2 ? M.metal : M.roofLight, -0.95 + c * 0.95, 1.22 + c * 0.04, d / 2 - 0.55);
      }
      city._mesh(group, new T.BoxGeometry(w * 0.6, 0.07, 0.5), M[accent], 0, 0.72, -d / 2 + 0.44);
      city._addContactShadow(group, 0, 0, w + 1.2, d + 1.2, 0.72);
      city.addCollider(stall.x - w / 2, stall.x + w / 2, stall.z - d / 2, stall.z + d / 2, 3.0, 0, 'stall');
    }
  }

  // ---- Vertical holo pillars along the outer lanes (chapters 1 and 3) ----
  if (chapter === 1 || chapter === 3) {
    for (const pillar of HOLO_PILLARS) {
      const group = new T.Group();
      group.name = 'holo-pillar';
      group.position.set(pillar.x, 0, pillar.z);
      root.add(group);
      const tint = pillar.tint ? 'orange' : 'cyan';
      const glow = pillar.tint ? 'orangeGlow' : 'cyanGlow';
      city._mesh(group, new T.BoxGeometry(0.7, 0.3, 0.7), M.metal, 0, 0.15, 0);
      city._mesh(group, new T.BoxGeometry(0.22, 5.2, 0.22), M.dark, 0, 2.7, 0);
      city._mesh(group, new T.BoxGeometry(0.3, 0.16, 0.3), M[glow], 0, 5.36, 0);
      for (let i = 0; i < 3; i++) {
        const shard = city._mesh(group, new T.OctahedronGeometry(0.34 - i * 0.06), M[tint], 0, 3.9 + i * 0.62, 0, 0, Math.PI / 4, 0);
        shard.scale.set(1, 2.2, 1);
      }
      city._mesh(group, new T.BoxGeometry(1.5, 0.1, 1.5), M.concrete, 0, 0.05, 0);
      city._addContactShadow(group, 0, 0, 2.4, 2.4, 0.66);
      city.addCollider(pillar.x - 0.4, pillar.x + 0.4, pillar.z - 0.4, pillar.z + 0.4, 5.4, 0, 'holo-pillar');
    }
  }
}
