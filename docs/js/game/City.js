import { buildSector } from './Sectors.js';
import { buildCityExpansion } from './CityExpansion.js';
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
import { mergeTransformed } from '../utilities/geometry.js';
import { createRandom } from '../utilities/noise.js';
import { createEnvironmentMap, applyEnvironment, SUNSET_SUN_DIRECTION } from '../utilities/environment.js';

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
  { x: -63, z: 92, w: 18, d: 20, h: 44, style: 'glassBlue' },
  { x: -10, z: 94, w: 20, d: 20, h: 16, style: 'steel' },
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
    context.fillStyle = '#626874';
    context.fillRect(0, 0, size, size);
    for (let i = 0; i < 180; i += 1) {
      const v = 54 + Math.floor(random() * 28);
      context.fillStyle = `rgba(${v},${v + 4},${v + 9},0.28)`;
      context.fillRect(random() * size, random() * size, 3 + random() * 18, 2 + random() * 10);
    }
    context.strokeStyle = 'rgba(12,18,26,0.55)';
    context.lineWidth = 1.3;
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
    for (let i=0;i<4;i++) {
      let x = random()*size;
      let y = random()*size;
      context.beginPath();
      context.moveTo(x,y);
      for (let j=0;j<18;j++) context.lineTo(x+=random()*6,y+=random()*8-4);
      context.lineWidth = .7;
      context.stroke();
    }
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

// A shared, tiling noise field keeps the sky inexpensive on integrated GPUs.
const FIELD = /* glsl */ `
  uniform sampler2D field;
  uniform float uTime;
  uniform vec3 uSunDirection;
  float fbm(vec2 p) {
    float sum = 0.0;
    float weight = .52;
    for (int i=0; i<5; ++i) {
      sum += weight * texture2D(field, p / 128.).r;
      p = mat2(1.62,1.24,-1.24,1.62) * p + 7.8;
      weight *= .5;
    }
    return sum;
  }
`;

const SKY_VERTEX = /* glsl */ `
  varying vec3 ray;
  void main() {
    ray = position;
    gl_Position = (projectionMatrix * vec4(mat3(viewMatrix) * position, 1.)).xyww;
  }
`;

const SKY_FRAGMENT = FIELD + /* glsl */ `
  uniform float space;
  uniform float cloudDeck;
  varying vec3 ray;
  void main() {
    vec3 dir = normalize(ray);
    float h = max(0., dir.y);
    float sun = max(0., dot(dir,uSunDirection));
    vec3 color = mix(vec3(.92,.61,.43),vec3(.27,.46,.64),smoothstep(.01,.43,h));
    color = mix(color,vec3(.038,.093,.21),smoothstep(.31,.87,h));
    vec2 p = dir.xz * 3.2 / (.09+h);
    float clouds = fbm(p + uTime*.018);
    float amount = smoothstep(.44,.74,clouds)*smoothstep(.03,.22,h);
    color = mix(color, mix(vec3(.89,.79,.78),vec3(.32,.33,.43),amount),amount*.75);
    color += vec3(1.,.53,.22)*(.43*pow(sun,8.)+.53*pow(sun,96.)+1.2*pow(sun,2000.));
    color=mix(color,vec3(.83,.88,.92),cloudDeck*(.18+.54*clouds));
    color=mix(color,vec3(.003,.009,.034)+vec3(.04,.22,.52)*exp(-abs(dir.y)*18.),space);
    gl_FragColor = vec4(color,1.);
  }
`;

const PLANET_VERTEX = /* glsl */ `
  varying vec3 vNormalW;
  varying vec3 vRay;
  void main() {
    vNormalW = mat3(modelMatrix)*normal;
    vRay = (modelMatrix*vec4(position,1.)).xyz;
    gl_Position = (projectionMatrix*vec4(mat3(viewMatrix)*vRay,1.)).xyww;
  }
`;

// Shading is in world space, so the terminator stays put when turning the camera.
// The silhouette blends into the air mass above the horizon.
const PLANET_FRAGMENT = FIELD + /* glsl */ `
  varying vec3 vNormalW;
  varying vec3 vRay;
  uniform float seed;
  uniform float space;
  uniform float dim;
  uniform sampler2D coast;
  void main() {
    vec3 n = normalize(vNormalW);
    vec3 ray = normalize(vRay);
    float rim = 1.-clamp(dot(-ray,n),0.,1.);
    vec3 sunDir = normalize(mix(uSunDirection, vec3(.82,.51,-.42),space));
    float day = smoothstep(-.14,.52,dot(n,sunDir));
    vec2 p = vec2(n.x+.23*n.z,n.y-.29*n.z)*5.+seed;
    float f = fbm(p);
    p += .12*sin(24.*f+2.*p.yx);
    float detail = fbm(p*6.);
    float mirror = step(20.,seed);
    float longitude = atan(n.x,-n.z)*.159155 + .55 + (seed-12.)*.079
      + uTime*mix(.00065,-.0012,mirror);
    float latitude = asin(clamp(n.y,-1.,1.))*.31831+.5;
    float land = texture2D(coast,vec2(longitude,latitude)).r;
    vec3 ocean = mix(vec3(.009,.055,.16),vec3(.035,.265,.46),smoothstep(.44,.59,f));
    vec3 terrain = mix(vec3(.07,.21,.135),vec3(.73,.54,.32),smoothstep(.3,.74,detail+.11*cos(9.*n.y)));
    vec3 albedo = mix(ocean,terrain,land);
    float band = fbm(p*vec2(2.,5.)+vec2(uTime*.025,seed));
    float clouds = smoothstep(.45,.72,band+.19*(detail-.5));
    albedo = mix(albedo,vec3(.85,.92,.99),smoothstep(.93,.998,abs(n.y)+.08*(detail-.5)));
    float glint = pow(max(0.,dot(reflect(-sunDir,n),-ray)),60.);
    albedo += vec3(1.,.82,.59)*glint*(1.-land)*.85;
    albedo = mix(albedo,vec3(.99,.97,.94),clouds*.93);
    vec3 color = mix(vec3(.008,.019,.052)+.105*albedo,albedo,day);
    float cities = smoothstep(.86,1.,texture2D(field,p*1.75).r);
    color += mix(vec3(.98,.61,.31),vec3(.95,.125,.27),mirror)*cities*land*(1.-day)*(1.-clouds)*.72;
    color += vec3(.17,.41,.64)*pow(rim,2.)+vec3(.68,.79,.94)*pow(rim,24.);
    color = mix(color,vec3(.93,.63,.47),.8*(1.-space)*(1.-smoothstep(.01,.46,ray.y)));
    gl_FragColor = vec4(color*dim,1.);
  }
`;

export function buildSkyAndLights(scene, profile, menu = false) {
  const rnd = createRandom(2227);
  const values = new Uint8Array(128 * 128);
  for (let i = 0; i < values.length; i++) values[i] = rnd() * 256;
  const noise = new THREE.DataTexture(values, 128, 128, THREE.RedFormat);
  noise.minFilter = noise.magFilter = THREE.LinearFilter;
  noise.wrapS = noise.wrapT = THREE.RepeatWrapping;
  noise.needsUpdate = true;
  // One local grayscale Natural Earth mask shared by all planets in this sky.
  const coast = new THREE.TextureLoader().load(new URL('./coast.png', import.meta.url).href);
  coast.wrapS = THREE.RepeatWrapping;
  const direction = SUNSET_SUN_DIRECTION.clone();
  if (menu) direction.z *= -1;
  const uniforms = { space:{value:0}, cloudDeck:{value:0}, field: { value: noise }, uSunDirection: { value: direction }, uTime: { value: 0 } };
  const objects = [];
  function sphere(name, radius, x, y, z, seed) {
    const sky = !seed;
    const material = new THREE.ShaderMaterial({
      vertexShader: sky ? SKY_VERTEX : PLANET_VERTEX,
      fragmentShader: sky ? SKY_FRAGMENT : PLANET_FRAGMENT,
      uniforms: { ...uniforms, coast: { value: coast }, seed: { value: seed }, dim: { value: 1 } },
      side: sky ? THREE.BackSide : THREE.FrontSide,
      depthWrite: false, toneMapped: false,
    });
    const mesh = new THREE.Mesh(new THREE.SphereGeometry(radius, sky ? 16 : 52, sky ? 10 : 32), material);
    mesh.position.set(x,y,z);
    mesh.name = name;
    mesh.frustumCulled = false;
    mesh.renderOrder = sky ? -5 : -4;
    objects.push(mesh);
    return mesh;
  }
  sphere('sky-dome', 1, 0, 0, 0, 0);
  const planet = menu ? sphere('second-earth', 36, -14, 30, -142, 3)
    : sphere('second-earth', 42, -44, 50, 148, 3);
  if (menu) sphere('home-earth', 12, 12, 20, -147, 13);
  const count = profile.detail === 'low' ? 24 : 64;
  const debris = new THREE.InstancedMesh(new THREE.BoxGeometry(.52,.16,.18),
    new THREE.MeshBasicMaterial({ color: 0x988d84, fog: false }), count);
  const matrix = new THREE.Matrix4();
  for (let i = 0; i < count; i++) {
    const a = rnd() * Math.PI * 2;
    const r = 46 + rnd() * 17;
    matrix.makeRotationZ(a + rnd());
    matrix.setPosition(Math.cos(a)*r, Math.sin(a)*r*.65, (rnd()-.5)*10);
    debris.setMatrixAt(i, matrix);
  }
  debris.position.copy(planet.position);
  objects.push(debris);
  const hemisphere = new THREE.HemisphereLight(0xc2deff, 0x7d6b64, 1.36);
  const sun = new THREE.DirectionalLight(0xffd1a3, 3.1);
  sun.position.copy(direction).multiplyScalar(86);
  if (profile.shadows && !menu) {
    sun.castShadow = true;
    const size = profile.shadowMapSize || 1024;
    sun.shadow.mapSize.set(size, size);
    Object.assign(sun.shadow.camera, { left:-54, right:54, top:54, bottom:-54, near:2, far:184 });
    sun.shadow.camera.updateProjectionMatrix();
    sun.shadow.bias = -.00035;
    sun.shadow.normalBias = .045;
    sun.shadow.radius = 2;
  }
  const rim = new THREE.DirectionalLight(0x80caff, .65);
  rim.position.set(34, 20, menu ? 24 : -24);
  objects.push(hemisphere, sun, sun.target, rim);
  scene.add(...objects);
  return {
    planet, sun,
    update(time) {
      uniforms.uTime.value = time;
      debris.rotation.z = .37 + time*.006;
    },
    dispose() {
      scene.remove(...objects);
      for (const item of objects) {
        item.geometry?.dispose();
        item.material?.dispose();
      }
      debris.dispose();
      sun.shadow.dispose();
      coast.dispose();
      noise.dispose();
    },
  };
}

export class City {
  /**
   * @param {THREE.WebGLRenderer} renderer
   * @param {object} profile quality profile
   * @param {{ reducedMotion?: boolean }} options
   */
  constructor(renderer, profile, { reducedMotion = false, chapter = 0, environment } = {}) {
    this.renderer = renderer;
    this.profile = profile;
    this.reducedMotion = Boolean(reducedMotion);
    this.colliders = [];
    this.spinners = [];
    this.beacons = [];
    this.energyPylons = [];
    this.root = new THREE.Group();
    this.root.name = 'City';
    this.scene = new THREE.Scene();
    this.scene.background = new THREE.Color(0x07111d);
    this.scene.fog = new THREE.Fog(0x849db9, 21, 144);
    this.scene.add(this.root);

    this._maxAnisotropy = Math.max(1, Math.min(4, renderer.capabilities.getMaxAnisotropy()));
    this._textureSize = profile.textureSize || (profile.tier === 'low' ? 128 : 256);

    // Generated PMREM environment probe (sunset sky + lit windows) for PBR
    // reflections; cheap, one-shot at build time.
    this._environmentTexture = environment === undefined ? createEnvironmentMap(renderer) : null;
    applyEnvironment(this.scene, environment ?? this._environmentTexture, profile);

    this.sky = buildSkyAndLights(this.scene, profile);
    this._buildTexturesAndMaterials();
    this._buildGround();
    if (!chapter) this._buildHq();
    this._buildBuildings();
    this._buildDistantSkyline();
    if (chapter) buildSector(this, chapter);
    else {
      this._buildStreetFurniture();
      this._buildCoverAndVehicles();
      this._buildEnergyInstallations();
      this._landscape();
    }
    buildCityExpansion(this, chapter);
    this._batchDistrict();
  }

  setReducedMotion(reducedMotion) {
    this.reducedMotion = Boolean(reducedMotion);
  }

  addCollider(minX, maxX, minZ, maxZ, maxY = 8, minY = 0, label = 'solid') {
    const collider = { minX, maxX, minZ, maxZ, minY, maxY, label };
    this.colliders.push(collider);
    return collider;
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
      concrete: new THREE.MeshStandardMaterial({ color: 0x464d54, roughness: 0.92, metalness: 0.04 }),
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
      plazaTexture: new THREE.MeshStandardMaterial({ map: groundPlaza, roughness: 0.54, metalness: 0.12, bumpMap: groundPlaza, bumpScale: .028 }),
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

    // Recessed service channel and crosswalk across the plaza approach.
    for (const side of [-1, 1]) {
      const x = side * 3.32;
      this._mesh(this.root, new THREE.BoxGeometry(.18,.012,37), M.dark,x,.026,-8);
      for(let j=0;j<32;j++){
        this._mesh(this.root,new THREE.BoxGeometry(.14,.016,.026),M.roofLight,x,.029,-19+j*.23);
      }
      for (let j=0;j<8;j++) {
        this._mesh(this.root,new THREE.BoxGeometry(.08,.01,2.15),M.ivoryDim,x+side*.2,.029,-22+j*4);
      }
    }
    for(let j=-6;j<=6;j++){
      this._mesh(this.root,new THREE.BoxGeometry(.26,.009,1.82),M.ivoryDim,j*.47,.029,-5.8);
    }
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

    // The offset lab tower opens a sightline towards the approaching planet.
    const tower = new THREE.Group();
    tower.scale.set(.54, .73, 1);
    tower.position.set(9.5, 1.75, 0);
    hq.add(tower);
    const towerGeo = createBuildingGeometry(32, 27, 23, 6.4, 12.8);
    this._mesh(tower, towerGeo, M.facades.hqIvory, 0, 19.9, 29.5, 0, 0, 0, 'hq-tower');
    this._mesh(tower, new THREE.BoxGeometry(33, 0.7, 24), M.ivory, 0, 33.55, 29.5);
    this._mesh(tower, new THREE.BoxGeometry(30, 0.55, 21), M.roof, 0, 34.15, 29.5);

    // Vertical ceramic fins on the tower front.
    const finGeo = new THREE.BoxGeometry(0.34, 25.5, 0.5);
    for (const x of [-14.2, -10.4, -6.6, 6.6, 10.4, 14.2]) {
      this._mesh(tower, finGeo, M.ivory, x, 20.2, 17.88);
    }
    // Orange diagonal corner markers on the tower.
    this._mesh(tower, new THREE.BoxGeometry(0.18, 8.5, 0.4), M.orange, -15.9, 25.4, 17.9, 0, 0, 0.16);
    this._mesh(tower, new THREE.BoxGeometry(0.18, 8.5, 0.4), M.orange, 15.9, 25.4, 17.9, 0, 0, -0.16);

    // Fictional HQ sign (non-affiliation is printed on the sign itself).
    const sign = this._mesh(hq, new THREE.PlaneGeometry(10, 2.5), M.sign, 0, 6.34, 14.28, 0, Math.PI, 0, 'hq-sign');
    sign.renderOrder = 2;
    this._mesh(hq, new THREE.BoxGeometry(10.2, 2.7, 0.25), M.dark, 0, 6.34, 14.42);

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
    this._mesh(tower, new THREE.BoxGeometry(4.6, 2.2, 4.2), M.roofLight, -4.5, 35.5, 27);
    this._mesh(tower, new THREE.BoxGeometry(3.8, 1.6, 3.8), M.roofLight, 4.5, 35.2, 27);
    this._mesh(tower, new THREE.BoxGeometry(4.2, 2.8, 4.2), M.metal, 0, 35.9, 32);
    this._mesh(tower, new THREE.CylinderGeometry(0.18, 0.32, 9, 8), M.metal, 0, 41.5, 30);
    this._mesh(tower, new THREE.SphereGeometry(0.42, 12, 8), M.beaconCyan, 0, 46.1, 30);
    const ring = this._mesh(tower, new THREE.TorusGeometry(2.1, 0.09, 8, 28), M.cyan, 0, 39.5, 30, Math.PI / 2, 0, 0);
    this.spinners.push({ mesh: ring, speedY: 0.5, speedZ: 0 });
    const ring2 = this._mesh(tower, new THREE.TorusGeometry(1.45, 0.055, 8, 24), M.orange, 0, 40.7, 30, Math.PI / 2.4, 0, 0);
    this.spinners.push({ mesh: ring2, speedY: -0.78, speedZ: 0 });
    this._hqBeacon = this._mesh(tower, new THREE.SphereGeometry(0.34, 10, 8), M.beaconOrange, -12.5, 34.9, 20.5);
    this.beacons.push(this._hqBeacon);

    this.addCollider(-19, 19, 14.24, 44.2, 6.8, 0, 'hq');
    this.addCollider(.7, 18.3, 17.6, 41.5, 27, 6.5, 'hq-tower');
    this.addCollider(-6.4, 6.4, 11.5, 12.1, 3.38, 3.07, 'gate-beam');
    this.addCollider(-5.8, 5.8, 12.45, 14.5, 5.35, 5, 'canopy');
    for (const x of [-17, -13, -9, 9, 13, 17]) {
      this._mesh(hq, new THREE.BoxGeometry(.44, 5.7, .8), M.ivory, x, 2.85, 14.7);
      this._mesh(hq, new THREE.BoxGeometry(2.9, .1, .1), M.windowGlow, x, 5.29, 14.45);
    }
    for (let y = 10; y < 33; y += 6.4) {
      this._mesh(tower, new THREE.BoxGeometry(33, .38, 24.5), M.ivoryDim, 0, y, 29.5);
    }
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
      if (b.style === 'concrete' || b.style === 'steel') {
        for (let floor=4;floor<b.h;floor+=6.4) {
          this._mesh(group,new THREE.BoxGeometry(b.w+1.25,.31,b.d+1.25),
            b.style === 'steel' ? M.roofLight : M.ivoryDim,b.x,floor,b.z);
        }
      } else {
        for (const part of [-.47,-.31,.31,.47]) {
          this._mesh(group,new THREE.BoxGeometry(.34,b.h,b.d+.65),M.metal,b.x+b.w*part,b.h/2,b.z);
        }
      }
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
    const armGeo = new THREE.BoxGeometry(1.5, 0.08, 0.08);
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

      this.addCollider(x-.1,x+.1,z-.1,z+.1,6.4,0,'lamp');
      if (this.profile.detail === 'low') return;
      const glow = new THREE.Sprite(M.lampGlow);
      glow.position.set(x + towardCenter * 1.35, 6.1, z);
      glow.scale.set(1.65, 1.65, 1);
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
      this.addCollider(x-.15,x+.15,z-.15,z+.15,.7,0,'bollard');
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
      // Recessed steel face, diagonal hazard bands and side stanchions.
      this._mesh(group,new THREE.BoxGeometry(b.w*.86,.81,.06),M.dark,0,.69,-b.d*.51);
      for (const side of [-1,1]) {
        this._mesh(group,new THREE.BoxGeometry(.21,b.h,.28),M.roof,side*(b.w*.46),b.h/2,0);
        this._mesh(group,new THREE.BoxGeometry(.16,.12,.32),M.orangeGlow,side*(b.w*.46),b.h-.11,0);
        for (let n=0;n<3;n++) {
          this._mesh(group,new THREE.BoxGeometry(.095,.51,.03),M.ivoryDim,side*(b.w*.33-n*.24),.69,-b.d*.56,0,0,side*-.52);
        }
      }
      this._mesh(group,new THREE.BoxGeometry(b.w*.92,.06,.12),M.cyanGlow,0,b.h-.045,0);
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
      this._mesh(group, bodyGeo, paint, 0, 1.32, -0.2).scale.set(1.54, 0.09, 1.72);
      for (const end of [-1,1]) {
        this._mesh(group,bodyGeo,M.glassDark,0,1.07,-.2+end*1.07,-end*.82).scale.set(1.58,.68,.08);
        this._mesh(group,bodyGeo,paint,end*.82,1.04,-.2).scale.set(.08,.54,.12);
        this._mesh(group,bodyGeo,M.metal,end*.995,.57,0).scale.set(.08,.32,1.92);
      }
      if (v.paint === 'ivory') {
        this._mesh(group,bodyGeo,M.orangeGlow,0,1.42,-.3).scale.set(.92,.11,.22);
        this._mesh(group,bodyGeo,M.orange,0,.76,0).scale.set(1.98,.13,4.17);
      }
      this._mesh(group, bodyGeo, M.glassDark, 0, 0.96, -0.2).scale.set(1.6, 0.5, 1.72);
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

  _landscape() {
    const M = this.materials;
    const rnd = createRandom(9420);
    const detailed = this.profile.detail !== 'low';
    const unit = new THREE.BoxGeometry();
    const block = (mat,x,y,z,w,h,d) => {
      const mesh = this._mesh(this.root,unit,mat,x,y,z);
      mesh.scale.set(w,h,d);
      return mesh;
    };
    const green = [0x496846, 0x809355, 0x374935, 0x788342].map(color =>
      new THREE.MeshStandardMaterial({ color, roughness: .93 }));
    this._extraMaterials = [...(this._extraMaterials || []), ...green];
    // Raised beds keep trees clear of the central firing lines. Foliage is
    // permeable, while trunks and retaining walls have solid footprints.
    const beds = [[-11,10],[11,10],[-19,5],[19,5],[-23,-22],[23,-22]];
    const clusters = new THREE.IcosahedronGeometry(1, detailed ? 1 : 0);
    const limb = new THREE.CylinderGeometry(.052,.14,1,6);
    const blades = Math.round(130*(this.profile.grassDensity ?? .5));
    const grass = new THREE.InstancedMesh(new THREE.ConeGeometry(.04,1,3),
      new THREE.MeshLambertMaterial({ color: 0x83935a }), blades * beds.length);
    const blade = new THREE.Object3D();
    let index = 0;
    for (const [x,z] of beds) {
      block(M.ivoryDim,x,.28,z,3.4,.5,1.5);
      block(M.dark,x,.55,z,3.2,.07,1.3);
      block(M.windowGlow,x,.37,z-.76,2.95,.045,.035);
      this.addCollider(x-1.7,x+1.7,z-.75,z+.75,.56,0,'planter');
      this.addCollider(x-.15,x+.15,z-.15,z+.15,3.4,.56,'trunk');
      this._addContactShadow(this.root,x,z,5,2.9);
      this._addContactShadow(this.root,x-2,z-2,6,5,.42);
      const trunk = this._mesh(this.root,limb,M.roofLight,x,1.87,z);
      trunk.scale.set(1.32,2.84,1.32);
      for (let i=0;i<6;i++) {
        const a = i*2.4;
        const dx = Math.cos(a), dz = Math.sin(a);
        const branch = this._mesh(this.root,limb,M.roof,x+dx*.47,2.61+i*.12,z+dz*.47,dz*.7,0,-dx*.7);
        branch.scale.set(.58,1.68,.58);
        for (let j=0;j<(detailed ? 4 : 2);j++) {
          const leaf = this._mesh(this.root,clusters,green[(i+j)%4],
            x+dx+rnd()-.5,3.1+i*.22+rnd()*.6,z+dz+rnd()-.5,rnd()*.4,rnd()*5,rnd()*.3);
          leaf.scale.set(.84+rnd()*.55,.49+rnd()*.36,.95);
        }
      }
      for (let i=0;i<blades;i++) {
        blade.position.set(x+3*(rnd()-.5),.65,z+1.2*(rnd()-.5));
        blade.rotation.set(rnd()-.5,rnd()*6,rnd()-.5);
        blade.scale.y=.21+rnd()*.37;
        blade.updateMatrix();
        grass.setMatrixAt(index++,blade.matrix);
      }
    }
    this.root.add(grass);
    // The roof garden occupies the uncovered west wing.
    for (let i=0; i<16; i++) {
      const shrub = this._mesh(this.root,clusters,green[i%4],-17+i,7,17+rnd());
      shrub.scale.set(1,.37+rnd()*.56,1.3);
    }
    for (const side of [-1,1]) {
      // Drainage, painted loading bays and maintenance access.
      for (let z=-30;z<14;z+=8) {
        block(M.metal,side*24.3,.024,z,.5,.025,1.25);
        for (let k=-4;k<=4;k++) block(M.dark,side*24.3,.039,z+.13*k,.43,.01,.074);
        block(M.ivoryDim,side*22,.028,z,4,.014,.07);
        block(M.concrete,side*25.5,.054,z,.25,.105,7.96);
      }
      for (const z of [-26,4]) {
        this._mesh(this.root,new THREE.CylinderGeometry(.54,.54,.035,20),M.roofLight,side*10,.016,z);
        this._mesh(this.root,new THREE.CylinderGeometry(.44,.44,.036,20),M.metal,side*10,.018,z);
      }
      const x = side*23;
      block(M.roofLight,x,.8,9,1.4,1.6,.76);
      block(M.orange,x,1.31,8.6,1.24,.12,.04);
      this.addCollider(x-.7,x+.7,8.62,9.38,1.6,0,'cabinet');
      block(M.dark,side*28.5,4.5,-31.2,.44,1.2,.47);
      block(M.orangeGlow,side*28.5,4.87,-31.44,.22,.2,.025);
      // Inset lighting guides pedestrians towards the scanner.
      for (let z=-20; z<11; z+=2.6) {
        block(M.roofLight,side*4.8,.024,z,.23,.025,2.54);
        block(M.windowGlow,side*4.8,.041,z,.07,.014,.42);
      }
    }
    // A ruptured panel and its scattered hardware along the west curb.
    for (let i=0; i<(detailed ? 48 : 12); i++) {
      const shard = block(i%3 ? M.metal : M.ivoryDim,-12+rnd()*5,.064,-8+rnd()*4,
        .09+rnd()*.31,.06,.04+rnd()*.16);
      shard.rotation.y=rnd()*6;
    }
    if (detailed) {
      // Pooled, wind-driven wisps from the vent and damaged skyline.
      const haze = new THREE.SpriteMaterial({ map:this.contactShadowTexture, transparent:true,
        depthWrite:false, opacity:.32, color:0x737e89 });
      this._wisps = [];
      for (let i=0;i<9;i++) {
        const plume = new THREE.Sprite(haze);
        this._wisps.push(plume);
        this.root.add(plume);
      }
    }
  }

  /** Bake fixed parts in world coordinates. Keep moving joints and instanced props separate. */
  _batchDistrict() {
    this.root.updateMatrixWorld(true);
    const M = this.materials;
    const alloy = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: .64, metalness: .23 });
    const lamps = new THREE.MeshBasicMaterial({ vertexColors: true, toneMapped: false });
    const batches = new Map();
    const moving = new Set([...this.beacons, ...this.spinners.map(s => s.mesh), this._gateSheet]);
    const old = [];
    this.root.traverse(mesh => {
      if (!mesh.isMesh || mesh.isInstancedMesh || moving.has(mesh)) return;

      const src = mesh.material;
      let material = src;
      let zone = '';
      if (src.map === this.contactShadowTexture) material = M.contactShadow;
      else if (!src.map && !src.transparent && src !== M.glassDark) {
        material = src.isMeshBasicMaterial || src === M.cyan || src === M.orange ? lamps : alloy;
        const [x,,z] = mesh.matrixWorld.elements.slice(12);
        if (material === alloy) zone = (x < 0 ? 'west' : 'east') + (z < 0 ? '-south' : '-north');
      }
      const key = material.id + zone;
      if (!batches.has(key)) batches.set(key, { material, items: [] });
      batches.get(key).items.push({ geometry: mesh.geometry, matrix: mesh.matrixWorld, color: src.color });
      old.push(mesh);
    });
    for (const [key, { material, items }] of batches) {
      const geo = mergeTransformed(items);
      if (material.vertexColors) {
        const colors = new Float32Array(geo.attributes.position.count * 3);
        let i = 0;
        for (const { geometry, color } of items) {
          const count = geometry.index?.count ?? geometry.attributes.position.count;
          for (let j = 0; j < count; j++, i += 3) color.toArray(colors, i);
        }
        geo.setAttribute('color', new THREE.BufferAttribute(colors, 3));
      }
      const mesh = this._mesh(this.root, geo, material);
      mesh.name = 'district-' + key;
      mesh.receiveShadow = Boolean(material.isMeshStandardMaterial);
      mesh.castShadow = mesh.receiveShadow && geo.boundingBox.max.y > .3;
    }
    for (const mesh of old) mesh.removeFromParent();
    for (const geo of new Set(old.map(mesh => mesh.geometry))) geo.dispose();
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
    if (this._wisps) {
      for (let i=0; i<this._wisps.length; i++) {
        const t = (elapsed*.056*motion+i/this._wisps.length)%1;
        const plume = this._wisps[i];
        plume.position.set(24+12*t,14+27*t,58);
        plume.scale.setScalar((8+24*t)*Math.sin(Math.PI*t));
      }
    }
    this.weather?.(step, elapsed);
    this.sky.update(elapsed * motion);
  }

  dispose() {
    this.sky.dispose();
    const geometries = new Set();
    const materials = new Set();
    this.scene.traverse((object) => {
      if (object.isInstancedMesh) object.dispose();
      if (object.geometry) geometries.add(object.geometry);
      const mats = Array.isArray(object.material) ? object.material : [object.material];
      for (const material of mats) if (material) materials.add(material);
    });
    for (const mat of Object.values(this.materials)) if (mat.isMaterial) materials.add(mat);
    for (const extra of this._extraMaterials || []) materials.add(extra);
    for (const geometry of geometries) geometry.dispose();
    for (const texture of this._textures) texture.dispose();
    for (const material of materials) material.dispose();
    if (this._environmentTexture) this._environmentTexture.dispose();
    this.scene.clear();
  }
}
