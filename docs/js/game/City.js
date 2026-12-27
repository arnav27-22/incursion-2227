/**
 * INCURSION 2227 — bounded 120 m × 120 m futuristic research district.
 * Procedural canvas facade/ground textures, shared materials, instanced
 * street furniture and simple axis-aligned collision footprints separate
 * from the visual meshes.
 *
 * The central landmark is a fictional depiction of an OpenAI research HQ.
 * It is not affiliated with, endorsed by or connected to OpenAI.
 */
import * as THREE from '../../vendor/three/three.module.min.js';
import { createRandom, lerp } from '../utilities/noise.js';

export const CITY_HALF_EXTENT = 60;

const FACADE_STYLES = {
  glassBlue: {
    base: '#071a2b',
    ribs: '#153a54',
    glass: '#0e3149',
    lit: ['#4bc5e8', '#9cefff', '#2a8bb3', '#f2d6a5'],
    litChance: 0.3,
    floor: 26,
    mullion: 10,
  },
  glassWarm: {
    base: '#101c24',
    ribs: '#2e3942',
    glass: '#1a3744',
    lit: ['#ffb974', '#ff8c42', '#ffd9a8', '#6ad3ec'],
    litChance: 0.24,
    floor: 28,
    mullion: 12,
  },
  steel: {
    base: '#10161d',
    ribs: '#28333f',
    glass: '#1b2b39',
    lit: ['#ffbf78', '#81dcf5', '#ff964f', '#e8e1d3'],
    litChance: 0.22,
    floor: 32,
    mullion: 14,
  },
  concrete: {
    base: '#4e5554',
    ribs: '#7b807b',
    glass: '#102332',
    lit: ['#ffd39a', '#ffad67', '#a8e9f8'],
    litChance: 0.34,
    floor: 44,
    mullion: 18,
  },
  hqIvory: {
    base: '#8f8b80',
    ribs: '#ded5c2',
    glass: '#0f2638',
    lit: ['#ffd19c', '#71d9f2', '#ffe9c8'],
    litChance: 0.42,
    floor: 38,
    mullion: 16,
  },
};

const BUILDINGS = [
  { id: 'west-1', x: -44, z: -27, w: 26, d: 18, h: 24, style: 'steel', accent: 'cyan', roof: true },
  { id: 'west-2', x: -45, z: -5, w: 25, d: 20, h: 38, style: 'glassBlue', accent: 'orange', roof: true },
  { id: 'west-3', x: -45, z: 20, w: 24, d: 22, h: 20, style: 'concrete', accent: null, roof: true },
  { id: 'west-4', x: -43, z: 50, w: 26, d: 16, h: 44, style: 'glassWarm', accent: 'cyan', roof: true },
  { id: 'east-1', x: 44, z: -28, w: 24, d: 18, h: 32, style: 'glassBlue', accent: 'cyan', roof: true },
  { id: 'east-2', x: 45, z: -4, w: 26, d: 20, h: 22, style: 'concrete', accent: null, roof: true },
  { id: 'east-3', x: 44, z: 23, w: 24, d: 26, h: 40, style: 'steel', accent: 'orange', roof: true },
  { id: 'east-4', x: 43, z: 51, w: 26, d: 15, h: 30, style: 'glassBlue', accent: 'cyan', roof: true },
  { id: 'south-1', x: -40, z: -51, w: 22, d: 14, h: 30, style: 'glassWarm', accent: 'orange', roof: true },
  { id: 'south-2', x: -14, z: -51.5, w: 16, d: 14, h: 40, style: 'steel', accent: 'cyan', roof: true },
  { id: 'south-3', x: 12, z: -51, w: 16, d: 14, h: 26, style: 'glassBlue', accent: 'cyan', roof: true },
  { id: 'south-4', x: 38, z: -51, w: 22, d: 14, h: 36, style: 'concrete', accent: null, roof: true },
];

const DISTANT_BUILDINGS = [
  { x: -92, z: -32, w: 22, d: 22, h: 78, style: 'glassBlue' },
  { x: -88, z: 8, w: 18, d: 20, h: 102, style: 'steel' },
  { x: -96, z: 54, w: 24, d: 22, h: 64, style: 'glassWarm' },
  { x: -46, z: 92, w: 20, d: 20, h: 86, style: 'glassBlue' },
  { x: -8, z: 94, w: 24, d: 20, h: 118, style: 'steel' },
  { x: 34, z: 96, w: 20, d: 20, h: 72, style: 'glassWarm' },
  { x: 84, z: 72, w: 24, d: 22, h: 96, style: 'glassBlue' },
  { x: 94, z: 22, w: 20, d: 24, h: 70, style: 'concrete' },
  { x: 90, z: -26, w: 22, d: 22, h: 88, style: 'steel' },
  { x: 42, z: -96, w: 22, d: 22, h: 74, style: 'glassBlue' },
  { x: -4, z: -102, w: 24, d: 22, h: 98, style: 'glassWarm' },
  { x: -52, z: -94, w: 20, d: 22, h: 66, style: 'steel' },
];

function createCanvas(width, height) {
  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  const context = canvas.getContext('2d');
  if (!context) throw new Error('Canvas 2D is unavailable for procedural city textures.');
  return { canvas, context };
}

function canvasTexture(canvas, { repeat = false, anisotropy = 1 } = {}) {
  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.anisotropy = anisotropy;
  if (repeat) {
    texture.wrapS = THREE.RepeatWrapping;
    texture.wrapT = THREE.RepeatWrapping;
  }
  texture.needsUpdate = true;
  return texture;
}

function makeFacadeTexture(styleName, size, anisotropy) {
  const style = FACADE_STYLES[styleName];
  const width = size;
  const height = size * 2;
  const { canvas, context } = createCanvas(width, height);
  const random = createRandom(styleName.length * 977 + size);
  const cols = 4;
  const rows = 4;
  const cellW = width / cols;
  const cellH = height / rows;

  context.fillStyle = style.base;
  context.fillRect(0, 0, width, height);

  // Subtle panel variation.
  for (let i = 0; i < 26; i += 1) {
    context.fillStyle = `rgba(255,255,255,${0.012 + random() * 0.022})`;
    context.fillRect(random() * width, random() * height, 8 + random() * 34, 4 + random() * 22);
  }

  for (let row = 0; row < rows; row += 1) {
    for (let col = 0; col < cols; col += 1) {
      const x = col * cellW;
      const y = row * cellH;
      const insetX = Math.max(4, cellW * 0.12);
      const topInset = Math.max(6, cellH * (style.floor / 220));
      const bottomInset = Math.max(5, cellH * 0.15);
      const wx = x + insetX;
      const wy = y + topInset;
      const ww = cellW - insetX * 2;
      const wh = cellH - topInset - bottomInset;
      const lit = random() < style.litChance;
      if (lit) {
        const color = style.lit[Math.floor(random() * style.lit.length)];
        const gradient = context.createLinearGradient(wx, wy, wx, wy + wh);
        gradient.addColorStop(0, color);
        gradient.addColorStop(1, 'rgba(12,24,38,0.72)');
        context.fillStyle = gradient;
        context.fillRect(wx, wy, ww, wh);
        context.fillStyle = 'rgba(255,255,255,0.18)';
        context.fillRect(wx, wy, ww, Math.max(1, wh * 0.12));
      } else {
        const gradient = context.createLinearGradient(wx, wy, wx + ww, wy + wh);
        gradient.addColorStop(0, '#23465e');
        gradient.addColorStop(0.45, style.glass);
        gradient.addColorStop(1, '#06111b');
        context.fillStyle = gradient;
        context.fillRect(wx, wy, ww, wh);
      }
      // Window frame and mullions.
      context.strokeStyle = style.ribs;
      context.lineWidth = Math.max(1, size * 0.012);
      context.strokeRect(wx, wy, ww, wh);
      context.fillStyle = style.ribs;
      context.fillRect(x + col * 0 + cellW / 2 - 1, wy, 2, wh);
      context.globalAlpha = 0.75;
      context.fillRect(wx, wy + wh + 2, ww, Math.max(2, cellH * 0.06));
      context.globalAlpha = 1;
      if (style.mullion > 14) {
        context.fillStyle = style.ribs;
        context.fillRect(x, y, Math.max(2, cellW * 0.07), cellH);
      }
    }
    // Floor slab line.
    context.fillStyle = style.ribs;
    context.globalAlpha = 0.62;
    context.fillRect(0, row * cellH + cellH - 3, width, 3);
    context.globalAlpha = 1;
  }

  // Vertical corner ribs for crisp facade rhythm.
  context.fillStyle = style.ribs;
  context.fillRect(0, 0, 3, height);
  context.fillRect(width - 3, 0, 3, height);

  // Occasional lit office band for variety.
  context.globalAlpha = 0.16;
  for (let i = 0; i < 5; i += 1) {
    context.fillStyle = style.lit[Math.floor(random() * style.lit.length)];
    context.fillRect(0, Math.floor(random() * rows) * cellH + cellH * 0.3, width, Math.max(2, cellH * 0.08));
  }
  context.globalAlpha = 1;

  return canvasTexture(canvas, { repeat: true, anisotropy });
}

function makeGroundTexture(kind, anisotropy) {
  const size = 256;
  const { canvas, context } = createCanvas(size, size);
  const random = createRandom(kind.length * 1777 + 42);
  if (kind === 'plaza') {
    context.fillStyle = '#424952';
    context.fillRect(0, 0, size, size);
    for (let i = 0; i < 180; i += 1) {
      const v = 54 + Math.floor(random() * 28);
      context.fillStyle = `rgba(${v},${v + 4},${v + 9},0.28)`;
      context.fillRect(random() * size, random() * size, 3 + random() * 18, 2 + random() * 10);
    }
    context.strokeStyle = 'rgba(12,18,26,0.55)';
    context.lineWidth = 3;
    for (let i = 0; i <= 4; i += 1) {
      const p = (i / 4) * size;
      context.beginPath();
      context.moveTo(p, 0);
      context.lineTo(p, size);
      context.stroke();
      context.beginPath();
      context.moveTo(0, p);
      context.lineTo(size, p);
      context.stroke();
    }
    context.strokeStyle = 'rgba(210,205,190,0.1)';
    context.lineWidth = 1;
    for (let i = 0; i <= 4; i += 1) {
      const p = (i / 4) * size + 3;
      context.beginPath();
      context.moveTo(p, 0);
      context.lineTo(p, size);
      context.stroke();
      context.beginPath();
      context.moveTo(0, p);
      context.lineTo(size, p);
      context.stroke();
    }
  } else if (kind === 'road') {
    context.fillStyle = '#161d26';
    context.fillRect(0, 0, size, size);
    for (let i = 0; i < 500; i += 1) {
      const v = 26 + Math.floor(random() * 26);
      context.fillStyle = `rgba(${v},${v + 5},${v + 12},0.42)`;
      context.fillRect(random() * size, random() * size, 1 + random() * 4, 1 + random() * 3);
    }
    context.strokeStyle = 'rgba(4,8,12,0.4)';
    context.lineWidth = 2;
    context.strokeRect(1, 1, size - 2, size - 2);
  } else {
    // Sidewalk / raised border slabs.
    context.fillStyle = '#596168';
    context.fillRect(0, 0, size, size);
    for (let i = 0; i < 90; i += 1) {
      const v = 76 + Math.floor(random() * 24);
      context.fillStyle = `rgba(${v},${v + 3},${v + 6},0.25)`;
      context.fillRect(random() * size, random() * size, 4 + random() * 20, 2 + random() * 6);
    }
    context.strokeStyle = 'rgba(18,24,31,0.62)';
    context.lineWidth = 4;
    for (let i = 0; i <= 2; i += 1) {
      const p = (i / 2) * size;
      context.beginPath();
      context.moveTo(p, 0);
      context.lineTo(p, size);
      context.stroke();
      context.beginPath();
      context.moveTo(0, p);
      context.lineTo(size, p);
      context.stroke();
    }
  }
  return canvasTexture(canvas, { repeat: true, anisotropy });
}

function makeSignTexture(anisotropy) {
  const { canvas, context } = createCanvas(1024, 256);
  // Opaque sign plate so the lettering stays legible from across the plaza.
  const bg = context.createLinearGradient(0, 0, 0, 256);
  bg.addColorStop(0, 'rgba(7,15,26,0.96)');
  bg.addColorStop(1, 'rgba(3,8,16,0.98)');
  context.fillStyle = bg;
  context.fillRect(0, 0, 1024, 256);
  context.strokeStyle = '#ff7a1a';
  context.lineWidth = 6;
  context.strokeRect(3, 3, 1018, 250);
  context.fillStyle = '#39e6ff';
  context.fillRect(38, 34, 8, 188);
  context.fillRect(978, 34, 8, 188);

  context.textAlign = 'center';
  context.textBaseline = 'middle';
  context.fillStyle = '#f3ead8';
  context.font = '700 92px Bahnschrift, "Arial Narrow", "Segoe UI", sans-serif';
  context.fillText('OPENAI RESEARCH HQ', 512, 104);
  context.fillStyle = '#9cefff';
  context.font = '600 27px "Cascadia Mono", Consolas, "Segoe UI", monospace';
  context.fillText('FICTIONAL DEPICTION  ·  NOT AFFILIATED WITH OPENAI', 512, 196);
  return canvasTexture(canvas, { anisotropy });
}

function makeContactShadowTexture() {
  const { canvas, context } = createCanvas(64, 64);
  const gradient = context.createRadialGradient(32, 32, 3, 32, 32, 31);
  gradient.addColorStop(0, 'rgba(0,0,0,0.72)');
  gradient.addColorStop(0.55, 'rgba(0,0,0,0.34)');
  gradient.addColorStop(1, 'rgba(0,0,0,0)');
  context.fillStyle = gradient;
  context.fillRect(0, 0, 64, 64);
  return canvasTexture(canvas);
}

function makeLampGlowTexture() {
  const { canvas, context } = createCanvas(64, 64);
  const gradient = context.createRadialGradient(32, 32, 0, 32, 32, 32);
  gradient.addColorStop(0, 'rgba(255,214,160,1)');
  gradient.addColorStop(0.25, 'rgba(255,170,90,0.65)');
  gradient.addColorStop(1, 'rgba(255,140,60,0)');
  context.fillStyle = gradient;
  context.fillRect(0, 0, 64, 64);
  return canvasTexture(canvas);
}

function createBuildingGeometry(width, height, depth, tileWidth = 6, tileHeight = 12.8) {
  const geometry = new THREE.BoxGeometry(width, height, depth);
  const uv = geometry.attributes.uv;
  for (let i = 0; i < uv.count; i += 1) {
    const face = Math.floor(i / 4);
    const u = uv.getX(i);
    const v = uv.getY(i);
    if (face === 0 || face === 1) {
      uv.setXY(i, u * (depth / tileWidth), v * (height / tileHeight));
    } else if (face === 4 || face === 5) {
      uv.setXY(i, u * (width / tileWidth), v * (height / tileHeight));
    } else {
      uv.setXY(i, u * (width / tileWidth), v * (depth / tileWidth));
    }
  }
  uv.needsUpdate = true;
  return geometry;
}

const SKY_VERTEX = /* glsl */ `
  varying vec3 vDirection;
  void main() {
    vDirection = normalize(position);
    gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
  }
`;

const SKY_FRAGMENT = /* glsl */ `
  varying vec3 vDirection;
  uniform vec3 uZenith;
  uniform vec3 uHorizon;
  uniform vec3 uSunColor;
  uniform vec3 uSunDirection;
  void main() {
    vec3 dir = normalize(vDirection);
    float height = clamp(dir.y, 0.0, 1.0);
    vec3 color = mix(uHorizon, uZenith, smoothstep(0.0, 0.62, height));
    float sun = pow(max(dot(dir, normalize(uSunDirection)), 0.0), 22.0);
    float haze = pow(max(dot(dir, normalize(uSunDirection)), 0.0), 4.0) * 0.22;
    color += uSunColor * (sun * 0.9 + haze);
    gl_FragColor = vec4(color, 1.0);
  }
`;

export class City {
  /**
   * @param {THREE.WebGLRenderer} renderer
   * @param {object} profile quality profile
   * @param {{ reducedMotion?: boolean }} options
   */
  constructor(renderer, profile, { reducedMotion = false } = {}) {
    this.renderer = renderer;
    this.profile = profile;
    this.reducedMotion = Boolean(reducedMotion);
    this.colliders = [];
    this.spinners = [];
    this.beacons = [];
    this.root = new THREE.Group();
    this.root.name = 'City';
    this.scene = new THREE.Scene();
    this.scene.background = new THREE.Color(0x07111d);
    this.scene.fog = new THREE.Fog(0x142536, 52, 165);
    this.scene.add(this.root);

    this._maxAnisotropy = Math.max(1, Math.min(4, renderer.capabilities.getMaxAnisotropy()));
    this._textureSize = profile.tier === 'low' ? 128 : 256;

    this._buildSkyAndLights();
    this._buildTexturesAndMaterials();
    this._buildGround();
    this._buildHq();
    this._buildBuildings();
    this._buildDistantSkyline();
    this._buildStreetFurniture();
    this._buildCoverAndVehicles();
    this._buildEnergyInstallations();
  }

  setReducedMotion(reducedMotion) {
    this.reducedMotion = Boolean(reducedMotion);
  }

  addCollider(minX, maxX, minZ, maxZ, maxY = 8, minY = 0, label = 'solid') {
    const collider = { minX, maxX, minZ, maxZ, minY, maxY, label };
    this.colliders.push(collider);
    return collider;
  }

  _buildSkyAndLights() {
    const skyMaterial = new THREE.ShaderMaterial({
      vertexShader: SKY_VERTEX,
      fragmentShader: SKY_FRAGMENT,
      uniforms: {
        uZenith: { value: new THREE.Color(0x040b17) },
        uHorizon: { value: new THREE.Color(0x31465c) },
        uSunColor: { value: new THREE.Color(0xffa25c) },
        uSunDirection: { value: new THREE.Vector3(-0.52, 0.24, -0.82).normalize() },
      },
      side: THREE.BackSide,
      depthWrite: false,
      fog: false,
      toneMapped: false,
    });
    this._skyMaterial = skyMaterial;
    const sky = new THREE.Mesh(new THREE.SphereGeometry(190, 24, 12), skyMaterial);
    sky.name = 'sky-dome';
    sky.frustumCulled = false;
    this.scene.add(sky);

    const hemisphere = new THREE.HemisphereLight(0x9bc4f2, 0x1c1a1b, 1.25);
    this.scene.add(hemisphere);
    const sun = new THREE.DirectionalLight(0xffd2a3, 2.35);
    sun.position.set(-34, 46, -40);
    sun.target.position.set(0, 0, 2);
    this.scene.add(sun);
    this.scene.add(sun.target);
    const rim = new THREE.DirectionalLight(0x4bd7ff, 0.48);
    rim.position.set(30, 18, 24);
    this.scene.add(rim);
    this._sunLight = sun;
  }

  _buildTexturesAndMaterials() {
    this._textures = [];
    const anisotropy = this._maxAnisotropy;
    const facades = {};
    for (const styleName of Object.keys(FACADE_STYLES)) {
      const map = makeFacadeTexture(styleName, this._textureSize, anisotropy);
      this._textures.push(map);
      facades[styleName] = new THREE.MeshStandardMaterial({
        map,
        emissiveMap: map,
        emissive: 0xffffff,
        emissiveIntensity: styleName === 'hqIvory' ? 0.42 : 0.38,
        roughness: styleName.startsWith('glass') ? 0.3 : 0.62,
        metalness: styleName.startsWith('glass') ? 0.5 : 0.24,
      });
    }

    const groundPlaza = makeGroundTexture('plaza', anisotropy);
    const groundRoad = makeGroundTexture('road', anisotropy);
    const groundSide = makeGroundTexture('sidewalk', anisotropy);
    const sign = makeSignTexture(anisotropy);
    this._textures.push(groundPlaza, groundRoad, groundSide, sign);
    this._signTexture = sign;
    this.contactShadowTexture = makeContactShadowTexture();
    this._lampGlowTexture = makeLampGlowTexture();
    this._textures.push(this.contactShadowTexture, this._lampGlowTexture);

    this.materials = {
      facades,
      roof: new THREE.MeshStandardMaterial({ color: 0x1a2028, roughness: 0.9, metalness: 0.28 }),
      roofLight: new THREE.MeshStandardMaterial({ color: 0x3c444d, roughness: 0.78, metalness: 0.35 }),
      metal: new THREE.MeshStandardMaterial({ color: 0x2a323c, roughness: 0.55, metalness: 0.6 }),
      ivory: new THREE.MeshStandardMaterial({ color: 0xd7cfbd, roughness: 0.56, metalness: 0.18 }),
      ivoryDim: new THREE.MeshStandardMaterial({ color: 0x9c968a, roughness: 0.72, metalness: 0.16 }),
      concrete: new THREE.MeshStandardMaterial({ color: 0x6e7272, roughness: 0.92, metalness: 0.04 }),
      dark: new THREE.MeshStandardMaterial({ color: 0x0c1118, roughness: 0.72, metalness: 0.42 }),
      glassDark: new THREE.MeshStandardMaterial({
        color: 0x0b2133,
        roughness: 0.16,
        metalness: 0.72,
        emissive: 0x0d2e46,
        emissiveIntensity: 0.65,
      }),
      orange: new THREE.MeshStandardMaterial({
        color: 0xff7a1a,
        roughness: 0.4,
        metalness: 0.25,
        emissive: 0xd45500,
        emissiveIntensity: 0.65,
      }),
      cyan: new THREE.MeshStandardMaterial({
        color: 0x39e6ff,
        roughness: 0.3,
        metalness: 0.12,
        emissive: 0x22c9ee,
        emissiveIntensity: 2.1,
      }),
      windowGlow: new THREE.MeshBasicMaterial({ color: 0xffcf91, toneMapped: false }),
      cyanGlow: new THREE.MeshBasicMaterial({ color: 0x67edff, toneMapped: false }),
      orangeGlow: new THREE.MeshBasicMaterial({ color: 0xff9a4d, toneMapped: false }),
      roadTexture: new THREE.MeshStandardMaterial({ map: groundRoad, roughness: 0.94, metalness: 0.06 }),
      plazaTexture: new THREE.MeshStandardMaterial({ map: groundPlaza, roughness: 0.9, metalness: 0.08 }),
      sidewalkTexture: new THREE.MeshStandardMaterial({ map: groundSide, roughness: 0.92, metalness: 0.05 }),
      laneMark: new THREE.MeshBasicMaterial({ color: 0xc7c2b3, transparent: true, opacity: 0.66 }),
      laneWarm: new THREE.MeshBasicMaterial({ color: 0xffa24c, transparent: true, opacity: 0.7 }),
      sign: new THREE.MeshBasicMaterial({ map: sign, toneMapped: false }),
      beaconCyan: new THREE.MeshBasicMaterial({ color: 0x7df0ff, toneMapped: false }),
      beaconOrange: new THREE.MeshBasicMaterial({ color: 0xffa45a, toneMapped: false }),
      contactShadow: new THREE.MeshBasicMaterial({
        map: this.contactShadowTexture,
        color: 0x000000,
        transparent: true,
        opacity: 0.78,
        depthWrite: false,
      }),
      lampGlow: new THREE.SpriteMaterial({
        map: this._lampGlowTexture,
        color: 0xffd3a0,
        transparent: true,
        opacity: 0.78,
        depthWrite: false,
        blending: THREE.AdditiveBlending,
        toneMapped: false,
      }),
      energySheet: new THREE.MeshBasicMaterial({
        color: 0x39e6ff,
        transparent: true,
        opacity: 0.14,
        side: THREE.DoubleSide,
        depthWrite: false,
        blending: THREE.AdditiveBlending,
        toneMapped: false,
      }),
    };
  }

  _mesh(parent, geometry, material, x = 0, y = 0, z = 0, rx = 0, ry = 0, rz = 0, name = '') {
    const mesh = new THREE.Mesh(geometry, material);
    mesh.position.set(x, y, z);
    mesh.rotation.set(rx, ry, rz);
    if (name) mesh.name = name;
    parent.add(mesh);
    return mesh;
  }

  _addContactShadow(parent, x, z, width, depth, opacity = 0.7) {
    const material = opacity === 0.78 ? this.materials.contactShadow : this.materials.contactShadow.clone();
    if (opacity !== 0.78) {
      material.opacity = opacity;
      this._extraMaterials = this._extraMaterials || [];
      this._extraMaterials.push(material);
    }
    const mesh = new THREE.Mesh(new THREE.PlaneGeometry(1, 1), material);
    mesh.rotation.x = -Math.PI / 2;
    mesh.position.set(x, 0.065, z);
    mesh.scale.set(width, depth, 1);
    parent.add(mesh);
    return mesh;
  }

  _buildGround() {
    const { materials: M } = this;
    M.roadTexture.map.repeat.set(22, 22);
    const ground = this._mesh(
      this.root,
      new THREE.PlaneGeometry(180, 180),
      M.roadTexture,
      0,
      0,
      0,
      -Math.PI / 2,
      0,
      0,
      'asphalt-ground',
    );
    ground.renderOrder = -2;

    // Central plaza tile surface.
    M.plazaTexture.map.repeat.set(7, 7);
    this._mesh(this.root, new THREE.PlaneGeometry(50, 48), M.plazaTexture, 0, 0.018, -8.5, -Math.PI / 2, 0, 0, 'plaza');

    // Thin sidewalk bands around the plaza, roads and HQ. Each plane scales
    // its own UVs so the shared sidewalk texture stays one slab grid.
    M.sidewalkTexture.map.repeat.set(1, 1);
    const sidewalkSpecs = [
      [0, 15.1, 56, 2.4], // in front of HQ
      [0, -32.4, 56, 1.6], // plaza south edge
      [-26.6, -8.5, 2.0, 48], // west edge
      [26.6, -8.5, 2.0, 48], // east edge
      [0, -41.8, 118, 1.5], // south buildings frontage
    ];
    for (const [x, z, w, d] of sidewalkSpecs) {
      const mesh = this._mesh(this.root, new THREE.PlaneGeometry(w, d), M.sidewalkTexture, x, 0.032, z, -Math.PI / 2, 0, 0);
      const uv = mesh.geometry.attributes.uv;
      for (let i = 0; i < uv.count; i += 1) uv.setXY(i, uv.getX(i) * (w / 8), uv.getY(i) * (d / 4));
      uv.needsUpdate = true;
    }

    // Lane dashes (instanced): east-west road at z = -36.5 and access lanes.
    const dashGeo = new THREE.BoxGeometry(2.6, 0.025, 0.16);
    const dashTransforms = [];
    for (let x = -55; x <= 55; x += 6) {
      if (Math.abs(x) > 27) dashTransforms.push({ x, z: -36.5, ry: 0, warm: false });
    }
    for (let z = -29; z <= 11; z += 6) {
      dashTransforms.push({ x: -26.6, z, ry: Math.PI / 2, warm: false });
      dashTransforms.push({ x: 26.6, z, ry: Math.PI / 2, warm: false });
    }
    const dashes = new THREE.InstancedMesh(dashGeo, M.laneMark, dashTransforms.length);
    const matrix = new THREE.Matrix4();
    const quat = new THREE.Quaternion();
    const scale = new THREE.Vector3(1, 1, 1);
    const pos = new THREE.Vector3();
    const up = new THREE.Vector3(0, 1, 0);
    dashTransforms.forEach((d, index) => {
      pos.set(d.x, 0.04, d.z);
      quat.setFromAxisAngle(up, d.ry);
      matrix.compose(pos, quat, scale);
      dashes.setMatrixAt(index, matrix);
    });
    dashes.instanceMatrix.needsUpdate = true;
    this.root.add(dashes);

    // Warm curb line along the plaza-facing road edge.
    this._mesh(this.root, new THREE.BoxGeometry(56, 0.03, 0.14), M.laneWarm, 0, 0.042, -33.25);
    this._mesh(this.root, new THREE.BoxGeometry(0.14, 0.03, 46), M.laneWarm, -24.8, 0.042, -8.5);
    this._mesh(this.root, new THREE.BoxGeometry(0.14, 0.03, 46), M.laneWarm, 24.8, 0.042, -8.5);

    // Crosswalks: zebra stripes at the south road and both access lanes.
    const stripeGeo = new THREE.BoxGeometry(0.62, 0.026, 3.4);
    const stripeTransforms = [];
    for (let i = -4; i <= 4; i += 1) {
      stripeTransforms.push({ x: i * 1.25, z: -36.5, ry: 0 });
    }
    const stripeGeoV = new THREE.BoxGeometry(3.4, 0.026, 0.62);
    for (let i = -3; i <= 3; i += 1) {
      stripeTransforms.push({ x: -26.6, z: -36.5 + i * 1.25, ry: 0, vertical: true });
      stripeTransforms.push({ x: 26.6, z: -36.5 + i * 1.25, ry: 0, vertical: true });
    }
    const hStripes = new THREE.InstancedMesh(stripeGeo, M.laneMark, 9);
    const vStripes = new THREE.InstancedMesh(stripeGeoV, M.laneMark, 14);
    let hi = 0;
    let vi = 0;
    for (const item of stripeTransforms) {
      pos.set(item.x, 0.041, item.z);
      quat.identity();
      matrix.compose(pos, quat, scale);
      if (item.vertical) vStripes.setMatrixAt(vi++, matrix);
      else hStripes.setMatrixAt(hi++, matrix);
    }
    hStripes.instanceMatrix.needsUpdate = true;
    vStripes.instanceMatrix.needsUpdate = true;
    this.root.add(hStripes, vStripes);
  }

  _buildHq() {
    const { materials: M } = this;
    const hq = new THREE.Group();
    hq.name = 'OpenAI-Research-HQ-fictional';
    this.root.add(hq);

    // Podium + main tower. Collision is a single conservative block.
    const podiumGeo = createBuildingGeometry(38, 6.5, 29, 6.4, 6.5);
    this._mesh(hq, podiumGeo, M.facades.hqIvory, 0, 3.25, 29.5, 0, 0, 0, 'hq-podium');
    // Ceramic front fascia strips so the podium reads as layered masonry.
    this._mesh(hq, new THREE.BoxGeometry(38.6, 0.45, 0.5), M.ivory, 0, 6.55, 14.85);
    this._mesh(hq, new THREE.BoxGeometry(38.6, 0.32, 0.5), M.ivoryDim, 0, 5.55, 14.82);
    this._mesh(hq, new THREE.BoxGeometry(38.4, 0.12, 0.3), M.cyanGlow, 0, 6.36, 14.62);

    const towerGeo = createBuildingGeometry(32, 27, 23, 6.4, 12.8);
    this._mesh(hq, towerGeo, M.facades.hqIvory, 0, 19.9, 29.5, 0, 0, 0, 'hq-tower');
    this._mesh(hq, new THREE.BoxGeometry(33, 0.7, 24), M.ivory, 0, 33.55, 29.5);
    this._mesh(hq, new THREE.BoxGeometry(30, 0.55, 21), M.roof, 0, 34.15, 29.5);

    // Vertical ceramic fins on the tower front.
    const finGeo = new THREE.BoxGeometry(0.34, 25.5, 0.5);
    for (const x of [-14.2, -10.4, -6.6, 6.6, 10.4, 14.2]) {
      this._mesh(hq, finGeo, M.ivory, x, 20.2, 17.88);
    }
    // Orange diagonal corner markers on the tower.
    this._mesh(hq, new THREE.BoxGeometry(0.18, 8.5, 0.4), M.orange, -15.9, 25.4, 17.9, 0, 0, 0.16);
    this._mesh(hq, new THREE.BoxGeometry(0.18, 8.5, 0.4), M.orange, 15.9, 25.4, 17.9, 0, 0, -0.16);

    // Fictional HQ sign (non-affiliation is printed on the sign itself).
    const sign = this._mesh(hq, new THREE.PlaneGeometry(23, 5.75), M.sign, 0, 11.2, 17.82, 0, Math.PI, 0, 'hq-sign');
    sign.renderOrder = 2;
    this._mesh(hq, new THREE.BoxGeometry(23.6, 6.25, 0.25), M.dark, 0, 11.2, 17.98);

    // Entrance: recessed dark glass, doors and canopy.
    this._mesh(hq, new THREE.BoxGeometry(10.5, 4.8, 0.35), M.glassDark, 0, 2.45, 14.42, 0, 0, 0, 'hq-entrance-glass');
    for (const x of [-5.2, -1.75, 1.75, 5.2]) {
      this._mesh(hq, new THREE.BoxGeometry(0.2, 4.9, 0.5), M.ivory, x, 2.5, 14.32);
    }
    this._mesh(hq, new THREE.BoxGeometry(11.6, 0.28, 2.2), M.dark, 0, 5.2, 13.55);
    this._mesh(hq, new THREE.BoxGeometry(11.2, 0.1, 0.16), M.cyanGlow, 0, 5.04, 12.52);
    // Door handles / light seams.
    for (const x of [-0.18, 0.18]) {
      this._mesh(hq, new THREE.BoxGeometry(0.07, 1.2, 0.08), M.cyanGlow, x, 2.5, 14.22);
    }

    // Low entrance steps (visual only; walking height stays at ground level).
    this._mesh(hq, new THREE.BoxGeometry(14, 0.08, 2.2), M.concrete, 0, 0.04, 13.3);
    this._mesh(hq, new THREE.BoxGeometry(12.2, 0.07, 1.2), M.ivoryDim, 0, 0.075, 14.0);

    // Security gate / scanner arch in front of the entrance.
    const gate = new THREE.Group();
    gate.name = 'security-gate';
    hq.add(gate);
    for (const side of [-1, 1]) {
      const px = side * 6.1;
      this._mesh(gate, new THREE.BoxGeometry(0.65, 3.1, 0.65), M.dark, px, 1.55, 11.8);
      this._mesh(gate, new THREE.BoxGeometry(0.5, 2.4, 0.08), M.ivory, px, 1.6, 11.45);
      this._mesh(gate, new THREE.BoxGeometry(0.11, 1.6, 0.1), M.cyanGlow, px, 1.7, 11.39);
      this._mesh(gate, new THREE.BoxGeometry(0.8, 0.25, 0.8), M.orange, px, 3.16, 11.8);
      this.addCollider(px - 0.36, px + 0.36, 11.44, 12.16, 3.25, 0, 'hq-gate');
    }
    this._mesh(gate, new THREE.BoxGeometry(12.8, 0.28, 0.6), M.dark, 0, 3.24, 11.8);
    this._mesh(gate, new THREE.BoxGeometry(11.4, 0.09, 0.12), M.cyanGlow, 0, 3.07, 11.62);
    const energySheet = this._mesh(gate, new THREE.PlaneGeometry(11.5, 2.45), M.energySheet, 0, 1.65, 11.8, 0, 0, 0, 'scanner-energy-sheet');
    energySheet.renderOrder = 1;
    this._gateSheet = energySheet;

    // Rooftop equipment and rotating comms beacon.
    this._mesh(hq, new THREE.BoxGeometry(4.6, 2.2, 4.2), M.roofLight, -4.5, 35.5, 27);
    this._mesh(hq, new THREE.BoxGeometry(3.8, 1.6, 3.8), M.roofLight, 4.5, 35.2, 27);
    this._mesh(hq, new THREE.BoxGeometry(4.2, 2.8, 4.2), M.metal, 0, 35.9, 32);
    this._mesh(hq, new THREE.CylinderGeometry(0.18, 0.32, 9, 8), M.metal, 0, 41.5, 30);
    this._mesh(hq, new THREE.SphereGeometry(0.42, 12, 8), M.beaconCyan, 0, 46.1, 30);
    const ring = this._mesh(hq, new THREE.TorusGeometry(2.1, 0.09, 8, 28), M.cyan, 0, 39.5, 30, Math.PI / 2, 0, 0);
    this.spinners.push({ mesh: ring, speedY: 0.5, speedZ: 0 });
    const ring2 = this._mesh(hq, new THREE.TorusGeometry(1.45, 0.055, 8, 24), M.orange, 0, 40.7, 30, Math.PI / 2.4, 0, 0);
    this.spinners.push({ mesh: ring2, speedY: -0.78, speedZ: 0 });
    this._hqBeacon = this._mesh(hq, new THREE.SphereGeometry(0.34, 10, 8), M.beaconOrange, -12.5, 34.9, 20.5);
    this.beacons.push(this._hqBeacon);

    this.addCollider(-19, 19, 14.5, 44.2, 35, 0, 'hq');
  }

  _buildBuildings() {
    const { materials: M } = this;
    const rooftopAC = [];
    const rooftopMasts = [];
    const rooftopBeacons = [];

    for (const b of BUILDINGS) {
      const group = new THREE.Group();
      group.name = `building-${b.id}`;
      this.root.add(group);

      const geometry = createBuildingGeometry(b.w, b.h, b.d, 6, 12.8);
      this._mesh(group, geometry, M.facades[b.style], b.x, b.h / 2, b.z);
      const roofCap = this._mesh(group, new THREE.BoxGeometry(b.w + 0.5, 0.5, b.d + 0.5), M.roof, b.x, b.h + 0.25, b.z);
      roofCap.name = `roof-${b.id}`;

      // Ground-floor plinth band.
      this._mesh(group, new THREE.BoxGeometry(b.w + 0.35, 0.7, b.d + 0.35), M.concrete, b.x, 0.35, b.z);

      if (b.accent === 'cyan' || b.accent === 'orange') {
        const accentMat = b.accent === 'cyan' ? M.cyanGlow : M.orangeGlow;
        const side = b.x < 0 ? 1 : -1;
        const ax = b.x + side * (b.w / 2 + 0.05);
        // Thin vertical light seam on the plaza-facing side.
        this._mesh(group, new THREE.BoxGeometry(0.12, b.h * 0.72, 0.28), accentMat, ax, b.h * 0.52, b.z + side * (b.d * 0.3));
        if (b.h > 26) {
          this._mesh(group, new THREE.BoxGeometry(b.w * 0.36, 0.16, 0.16), accentMat, b.x, b.h - 2.2, b.z + side * (b.d / 2 + 0.08));
        }
      }

      // Rooftop details collected for instancing.
      rooftopAC.push({ x: b.x - b.w * 0.22, y: b.h + 1.15, z: b.z - b.d * 0.16, sx: Math.min(4.2, b.w * 0.22), sy: 1.5, sz: Math.min(3.2, b.d * 0.24) });
      rooftopAC.push({ x: b.x + b.w * 0.18, y: b.h + 1.0, z: b.z + b.d * 0.12, sx: Math.min(3.4, b.w * 0.18), sy: 1.2, sz: Math.min(3.6, b.d * 0.26) });
      const mastH = 4.2 + (Math.abs(b.x * 7 + b.z * 3) % 5);
      rooftopMasts.push({ x: b.x + b.w * 0.28, y: b.h + 0.5 + mastH / 2, z: b.z - b.d * 0.26, sy: mastH });
      rooftopBeacons.push({ x: b.x + b.w * 0.28, y: b.h + 0.65 + mastH, z: b.z - b.d * 0.26, color: b.accent === 'orange' ? 'orange' : 'cyan' });

      const minX = b.x - b.w / 2;
      const maxX = b.x + b.w / 2;
      const minZ = b.z - b.d / 2;
      const maxZ = b.z + b.d / 2;
      this.addCollider(minX, maxX, minZ, maxZ, b.h + 0.5, 0, b.id);
    }

    // Instanced rooftop AC units.
    const acGeo = new THREE.BoxGeometry(1, 1, 1);
    const ac = new THREE.InstancedMesh(acGeo, M.roofLight, rooftopAC.length);
    const matrix = new THREE.Matrix4();
    for (let i = 0; i < rooftopAC.length; i += 1) {
      const t = rooftopAC[i];
      matrix.makeScale(t.sx, t.sy, t.sz);
      matrix.setPosition(t.x, t.y, t.z);
      ac.setMatrixAt(i, matrix);
    }
    ac.instanceMatrix.needsUpdate = true;
    this.root.add(ac);

    // Instanced antenna masts.
    const mastGeo = new THREE.CylinderGeometry(0.09, 0.16, 1, 6);
    const masts = new THREE.InstancedMesh(mastGeo, M.metal, rooftopMasts.length);
    for (let i = 0; i < rooftopMasts.length; i += 1) {
      const t = rooftopMasts[i];
      matrix.makeScale(1, t.sy, 1);
      matrix.setPosition(t.x, t.y, t.z);
      masts.setMatrixAt(i, matrix);
    }
    masts.instanceMatrix.needsUpdate = true;
    this.root.add(masts);

    // Beacon bulbs: two instanced sets, cyan and orange.
    const beaconGeo = new THREE.SphereGeometry(0.22, 8, 6);
    for (const color of ['cyan', 'orange']) {
      const subset = rooftopBeacons.filter((item) => item.color === color);
      if (subset.length === 0) continue;
      const inst = new THREE.InstancedMesh(beaconGeo, color === 'cyan' ? M.beaconCyan : M.beaconOrange, subset.length);
      subset.forEach((t, index) => {
        matrix.makeScale(1, 1, 1);
        matrix.setPosition(t.x, t.y, t.z);
        inst.setMatrixAt(index, matrix);
      });
      inst.instanceMatrix.needsUpdate = true;
      this.root.add(inst);
    }
  }

  _buildDistantSkyline() {
    const { materials: M } = this;
    for (const b of DISTANT_BUILDINGS) {
      const geo = createBuildingGeometry(b.w, b.h, b.d, 6.5, 13);
      this._mesh(this.root, geo, M.facades[b.style], b.x, b.h / 2, b.z);
      this._mesh(this.root, new THREE.BoxGeometry(b.w + 0.6, 0.9, b.d + 0.6), M.roof, b.x, b.h + 0.45, b.z);
      // Sparse aircraft-warning lights on the tallest silhouettes.
      if (b.h > 85) {
        this._mesh(this.root, new THREE.BoxGeometry(0.35, 0.35, 0.35), M.beaconOrange, b.x, b.h + 1.2, b.z);
      }
    }
  }

  _buildStreetFurniture() {
    const { materials: M } = this;
    const lampPositions = [
      [-28.5, -31.2, 0], [-28.5, -15, 0], [-28.5, 1, 0], [-28.5, 11, 0],
      [28.5, -31.2, 0], [28.5, -15, 0], [28.5, 1, 0], [28.5, 11, 0],
      [-16, -42.6, 0], [0, -42.6, 0], [16, -42.6, 0],
      [-22, 13.6, 0], [22, 13.6, 0],
    ];
    const poleGeo = new THREE.CylinderGeometry(0.07, 0.11, 6.4, 6);
    const armGeo = new THREE.BoxGeometry(0.08, 0.08, 1.5);
    const headGeo = new THREE.BoxGeometry(0.34, 0.1, 0.68);
    const poles = new THREE.InstancedMesh(poleGeo, M.metal, lampPositions.length);
    const arms = new THREE.InstancedMesh(armGeo, M.metal, lampPositions.length);
    const heads = new THREE.InstancedMesh(headGeo, M.windowGlow, lampPositions.length);
    const matrix = new THREE.Matrix4();
    lampPositions.forEach(([x, z], index) => {
      const towardCenter = x < -18 ? 1 : x > 18 ? -1 : 1;
      matrix.makeTranslation(x, 3.2, z);
      poles.setMatrixAt(index, matrix);
      matrix.makeTranslation(x + towardCenter * 0.68, 6.36, z);
      arms.setMatrixAt(index, matrix);
      matrix.makeTranslation(x + towardCenter * 1.35, 6.28, z);
      heads.setMatrixAt(index, matrix);

      const glow = new THREE.Sprite(M.lampGlow);
      glow.position.set(x + towardCenter * 1.35, 6.1, z);
      glow.scale.set(3.2, 3.2, 1);
      this.root.add(glow);
    });
    poles.instanceMatrix.needsUpdate = true;
    arms.instanceMatrix.needsUpdate = true;
    heads.instanceMatrix.needsUpdate = true;
    this.root.add(poles, arms, heads);

    // Bollards lining the HQ forecourt.
    const bollardGeo = new THREE.CylinderGeometry(0.13, 0.16, 0.7, 8);
    const bollardPositions = [];
    for (let x = -22; x <= 22; x += 4) {
      if (Math.abs(x) < 3.5) continue;
      bollardPositions.push([x, 14.4]);
    }
    const bollards = new THREE.InstancedMesh(bollardGeo, M.metal, bollardPositions.length);
    bollardPositions.forEach(([x, z], index) => {
      matrix.makeTranslation(x, 0.35, z);
      bollards.setMatrixAt(index, matrix);
    });
    bollards.instanceMatrix.needsUpdate = true;
    this.root.add(bollards);
  }

  _buildCoverAndVehicles() {
    const { materials: M } = this;
    // Defensive energy barricades: real cover that also blocks drone line of sight.
    const barriers = [
      { x: -8.6, z: -12, w: 3.9, d: 0.85, h: 2.05 },
      { x: 8.6, z: -12, w: 3.9, d: 0.85, h: 2.05 },
      { x: -13.2, z: 1.2, w: 3.5, d: 0.85, h: 2.05 },
      { x: 13.2, z: 1.2, w: 3.5, d: 0.85, h: 2.05 },
      { x: 0, z: 7.6, w: 4.4, d: 0.9, h: 2.05 },
      { x: -18.2, z: -23.5, w: 3.2, d: 0.85, h: 2.05 },
      { x: 18.2, z: -23.5, w: 3.2, d: 0.85, h: 2.05 },
    ];
    this.barriers = [];
    for (const b of barriers) {
      const group = new THREE.Group();
      group.position.set(b.x, 0, b.z);
      this.root.add(group);
      this._mesh(group, new THREE.BoxGeometry(b.w, b.h * 0.62, b.d), M.concrete, 0, b.h * 0.31, 0);
      this._mesh(group, new THREE.BoxGeometry(b.w * 0.94, 0.24, b.d * 1.08), M.ivoryDim, 0, b.h * 0.65, 0);
      this._mesh(group, new THREE.BoxGeometry(b.w * 0.82, 0.12, 0.12), M.cyanGlow, 0, b.h * 0.66 + 0.18, 0.02);
      this._mesh(group, new THREE.BoxGeometry(b.w * 0.7, 0.8, 0.08), M.dark, 0, b.h * 0.32, b.d * 0.53);
      this._mesh(group, new THREE.BoxGeometry(b.w * 0.62, 0.12, 0.09), M.orangeGlow, 0, b.h * 0.36, b.d * 0.54);
      this._addContactShadow(group, 0, 0, b.w + 1.2, b.d + 1.5, 0.72).position.y += 0.005;
      this.addCollider(b.x - b.w / 2, b.x + b.w / 2, b.z - b.d / 2, b.z + b.d / 2, b.h, 0, 'barricade');
      this.barriers.push(b);
    }

    // Parked futuristic vehicles.
    const vehicles = [
      { x: -43, z: -34.1, ry: Math.PI / 2, paint: 'ivory' },
      { x: 13, z: -33.9, ry: Math.PI / 2, paint: 'dark' },
      { x: 42, z: -34.0, ry: Math.PI / 2, paint: 'graphite' },
      { x: 20.5, z: -16.5, ry: 0, paint: 'ivory' },
      { x: -20.2, z: -7.5, ry: 0, paint: 'graphite' },
    ];
    const wheelGeo = new THREE.CylinderGeometry(0.33, 0.33, 0.24, 10);
    wheelGeo.rotateZ(Math.PI / 2);
    const bodyGeo = new THREE.BoxGeometry(1, 1, 1);
    for (const v of vehicles) {
      const group = new THREE.Group();
      group.position.set(v.x, 0, v.z);
      group.rotation.y = v.ry;
      this.root.add(group);
      const paint =
        v.paint === 'ivory' ? M.ivory : v.paint === 'graphite' ? M.roofLight : M.dark;
      this._mesh(group, bodyGeo, paint, 0, 0.62, 0, 0, 0, 0).scale.set(1.94, 0.5, 4.3);
      this._mesh(group, bodyGeo, paint, 0, 0.94, -0.2).scale.set(1.7, 0.46, 2.1);
      this._mesh(group, bodyGeo, M.glassDark, 0, 0.96, -0.2).scale.set(1.56, 0.36, 1.72);
      this._mesh(group, bodyGeo, M.dark, 0, 0.38, 0).scale.set(2.02, 0.2, 4.36);
      this._mesh(group, bodyGeo, M.cyanGlow, 0, 0.7, 2.16).scale.set(1.42, 0.08, 0.05);
      this._mesh(group, bodyGeo, M.orangeGlow, 0, 0.7, -2.16).scale.set(1.42, 0.08, 0.05);
      for (const wx of [-0.96, 0.96]) {
        for (const wz of [-1.38, 1.38]) {
          this._mesh(group, wheelGeo, M.dark, wx, 0.34, wz);
          this._mesh(group, new THREE.CylinderGeometry(0.16, 0.16, 0.26, 8).rotateZ(Math.PI / 2), M.metal, wx, 0.34, wz);
        }
      }
      this._addContactShadow(group, 0, 0, 2.8, 5.1, 0.75).position.y += 0.005;
      const rotated = Math.abs(Math.sin(v.ry)) > 0.5;
      const halfW = rotated ? 2.3 : 1.05;
      const halfD = rotated ? 1.05 : 2.3;
      this.addCollider(v.x - halfW, v.x + halfW, v.z - halfD, v.z + halfD, 1.5, 0, 'vehicle');
    }
  }

  _buildEnergyInstallations() {
    const { materials: M } = this;
    const positions = [
      [-16.2, -28.6],
      [16.2, -28.6],
    ];
    this.energyPylons = [];
    const baseGeo = new THREE.CylinderGeometry(0.62, 0.86, 0.55, 8);
    const stemGeo = new THREE.CylinderGeometry(0.2, 0.32, 2.6, 8);
    const coreGeo = new THREE.SphereGeometry(0.24, 12, 8);
    const ringGeo = new THREE.TorusGeometry(0.72, 0.055, 8, 26);
    for (const [x, z] of positions) {
      const group = new THREE.Group();
      group.position.set(x, 0, z);
      this.root.add(group);
      this._mesh(group, baseGeo, M.metal, 0, 0.28, 0);
      this._mesh(group, stemGeo, M.dark, 0, 1.65, 0);
      this._mesh(group, coreGeo, M.cyan, 0, 3.05, 0);
      const ringA = this._mesh(group, ringGeo, M.cyan, 0, 2.7, 0, Math.PI / 2, 0, 0);
      const ringB = this._mesh(group, ringGeo, M.orange, 0, 3.25, 0, Math.PI / 2.5, 0.4, 0);
      this._mesh(group, new THREE.BoxGeometry(0.5, 0.16, 0.5), M.orangeGlow, 0, 0.62, 0);
      this._addContactShadow(group, 0, 0, 2.8, 2.8, 0.7);
      this.addCollider(x - 0.7, x + 0.7, z - 0.7, z + 0.7, 3.4, 0, 'energy-pylon');
      this.energyPylons.push({ group, ringA, ringB });
      this.spinners.push({ mesh: ringA, speedY: 0.75, speedZ: 0 });
      this.spinners.push({ mesh: ringB, speedY: -0.55, speedZ: 0.15 });
    }
  }

  update(dt, elapsed) {
    const step = Math.min(Math.max(dt, 0), 0.1);
    const motion = this.reducedMotion ? 0.25 : 1;
    for (const spinner of this.spinners) {
      spinner.mesh.rotation.y += step * spinner.speedY * motion;
      if (spinner.speedZ) spinner.mesh.rotation.z += step * spinner.speedZ * motion;
    }
    if (this._gateSheet) {
      this._gateSheet.material.opacity = 0.12 + Math.sin(elapsed * 2.4 * motion) * 0.045;
    }
    if (this._hqBeacon) {
      const pulse = 0.75 + Math.sin(elapsed * 2.2 * motion) * 0.25;
      this._hqBeacon.scale.setScalar(pulse);
    }
    for (let i = 0; i < this.energyPylons.length; i += 1) {
      const p = this.energyPylons[i];
      const pulse = 1 + Math.sin(elapsed * 2.6 * motion + i * 1.7) * 0.05;
      p.group.scale.y = pulse;
    }
  }

  dispose() {
    const geometries = new Set();
    const materials = new Set();
    this.scene.traverse((object) => {
      if (object.geometry) geometries.add(object.geometry);
      const mats = Array.isArray(object.material) ? object.material : [object.material];
      for (const material of mats) if (material) materials.add(material);
    });
    for (const extra of this._extraMaterials || []) materials.add(extra);
    for (const geometry of geometries) geometry.dispose();
    for (const texture of this._textures) texture.dispose();
    for (const material of materials) material.dispose();
    this.scene.clear();
  }
}
