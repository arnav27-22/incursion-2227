/**
 * INCURSION 2227 — deterministic procedural textures.
 * Every pixel is generated locally on a 2D canvas; no downloaded images or
 * external fonts are used. Textures are original works of the project.
 */
import * as THREE from '../../vendor/three/three.module.min.js';
import { createRandom } from './noise.js';

export function createCanvas2D(width, height) {
  if (typeof document === 'undefined') return null;
  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  const context = canvas.getContext('2d');
  if (!context) return null;
  return { canvas, context };
}

export function canvasToTexture(canvas, { srgb = true, repeat = false, anisotropy = 1, name = '' } = {}) {
  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = srgb ? THREE.SRGBColorSpace : THREE.NoColorSpace;
  texture.anisotropy = anisotropy;
  texture.wrapS = repeat ? THREE.RepeatWrapping : THREE.ClampToEdgeWrapping;
  texture.wrapT = repeat ? THREE.RepeatWrapping : THREE.ClampToEdgeWrapping;
  if (name) texture.name = name;
  texture.needsUpdate = true;
  return texture;
}

/** Worn ceramic / painted metal maps: albedo wear + roughness variation. */
export function createArmorTextureSet(size = 256, { base = '#e8dfcc', wear = '#8f8678', accent = false } = {}) {
  const albedo = createCanvas2D(size, size);
  const rough = createCanvas2D(size, size);
  if (!albedo || !rough) return null;
  const a = albedo.context;
  const r = rough.context;
  const rnd = createRandom(accent ? 7331 : 2227);

  a.fillStyle = base;
  a.fillRect(0, 0, size, size);
  r.fillStyle = accent ? '#8a8a8a' : '#737373';
  r.fillRect(0, 0, size, size);

  // Broad tonal clouds keep large plates from looking like flat plastic.
  for (let i = 0; i < 46; i += 1) {
    const x = rnd() * size;
    const y = rnd() * size;
    const radius = size * (0.06 + rnd() * 0.16);
    const g = a.createRadialGradient(x, y, 0, x, y, radius);
    const dark = rnd() > 0.5;
    g.addColorStop(0, dark ? 'rgba(40,34,28,0.10)' : 'rgba(255,250,240,0.10)');
    g.addColorStop(1, 'rgba(0,0,0,0)');
    a.fillStyle = g;
    a.fillRect(x - radius, y - radius, radius * 2, radius * 2);

    const gr = r.createRadialGradient(x, y, 0, x, y, radius);
    const rv = dark ? 210 : 70;
    gr.addColorStop(0, `rgba(${rv},${rv},${rv},0.22)`);
    gr.addColorStop(1, `rgba(${rv},${rv},${rv},0)`);
    r.fillStyle = gr;
    r.fillRect(x - radius, y - radius, radius * 2, radius * 2);
  }

  // Fine scratches and edge wear.
  for (let i = 0; i < 90; i += 1) {
    const x = rnd() * size;
    const y = rnd() * size;
    const length = 4 + rnd() * 34;
    const angle = rnd() * Math.PI;
    a.strokeStyle = rnd() > 0.35 ? wear : 'rgba(255,250,238,0.42)';
    a.globalAlpha = 0.12 + rnd() * 0.28;
    a.lineWidth = 0.6 + rnd() * 1.3;
    a.beginPath();
    a.moveTo(x, y);
    a.lineTo(x + Math.cos(angle) * length, y + Math.sin(angle) * length);
    a.stroke();

    r.strokeStyle = rnd() > 0.5 ? '#d8d8d8' : '#3c3c3c';
    r.globalAlpha = 0.35;
    r.lineWidth = 1 + rnd() * 2;
    r.beginPath();
    r.moveTo(x, y);
    r.lineTo(x + Math.cos(angle) * length, y + Math.sin(angle) * length);
    r.stroke();
  }
  a.globalAlpha = 1;
  r.globalAlpha = 1;

  // Panel seams and tiny fastener dots.
  a.strokeStyle = 'rgba(20,18,16,0.42)';
  a.lineWidth = Math.max(1, size * 0.008);
  a.strokeRect(size * 0.04, size * 0.04, size * 0.92, size * 0.92);
  a.strokeStyle = 'rgba(255,248,235,0.2)';
  a.lineWidth = 1;
  a.strokeRect(size * 0.04 + 2, size * 0.04 + 2, size * 0.92 - 4, size * 0.92 - 4);
  r.strokeStyle = '#242424';
  r.lineWidth = Math.max(1, size * 0.01);
  r.strokeRect(size * 0.04, size * 0.04, size * 0.92, size * 0.92);

  for (let i = 0; i < 16; i += 1) {
    const x = (0.08 + rnd() * 0.84) * size;
    const y = (0.08 + rnd() * 0.84) * size;
    a.fillStyle = 'rgba(25,24,22,0.45)';
    a.beginPath();
    a.arc(x, y, Math.max(1, size * 0.008), 0, Math.PI * 2);
    a.fill();
  }

  return {
    map: canvasToTexture(albedo.canvas, { repeat: true, name: accent ? 'painted-wear' : 'ceramic-wear' }),
    roughnessMap: canvasToTexture(rough.canvas, { srgb: false, repeat: true, name: accent ? 'painted-roughness' : 'ceramic-roughness' }),
  };
}

/** Brushed metal roughness/albedo map. */
export function createBrushedMetalTexture(size = 128) {
  const c = createCanvas2D(size, size);
  if (!c) return null;
  const { context: g } = c;
  const rnd = createRandom(4049);
  g.fillStyle = '#6d747d';
  g.fillRect(0, 0, size, size);
  for (let i = 0; i < 340; i += 1) {
    const y = rnd() * size;
    g.strokeStyle = rnd() > 0.5 ? 'rgba(230,238,248,0.10)' : 'rgba(12,18,26,0.12)';
    g.lineWidth = 0.5 + rnd();
    g.beginPath();
    const x = rnd() * size;
    g.moveTo(x, y);
    g.lineTo(x + 20 + rnd() * 70, y + (rnd() - 0.5) * 1.5);
    g.stroke();
  }
  return canvasToTexture(c.canvas, { repeat: true, name: 'brushed-metal' });
}

/** Small radial glow / particle sprite texture. */
export function createGlowTexture(inner = 'rgba(255,255,255,1)', outer = 'rgba(120,220,255,0.55)', size = 64) {
  const c = createCanvas2D(size, size);
  if (!c) return null;
  const g = c.context;
  const grad = g.createRadialGradient(size / 2, size / 2, 0, size / 2, size / 2, size / 2);
  grad.addColorStop(0, inner);
  grad.addColorStop(0.3, inner);
  grad.addColorStop(0.65, outer);
  grad.addColorStop(1, 'rgba(0,0,0,0)');
  g.fillStyle = grad;
  g.fillRect(0, 0, size, size);
  return canvasToTexture(c.canvas, { name: 'glow-sprite' });
}

/** Soft circular contact shadow. */
export function createContactShadowTexture(size = 64) {
  const c = createCanvas2D(size, size);
  if (!c) return null;
  const g = c.context;
  const h = size / 2;
  const grad = g.createRadialGradient(h, h, size * 0.04, h, h, h);
  grad.addColorStop(0, 'rgba(0,0,0,0.82)');
  grad.addColorStop(0.5, 'rgba(0,0,0,0.42)');
  grad.addColorStop(1, 'rgba(0,0,0,0)');
  g.fillStyle = grad;
  g.fillRect(0, 0, size, size);
  return canvasToTexture(c.canvas, { name: 'contact-shadow' });
}
