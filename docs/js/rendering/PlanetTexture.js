/**
 * INCURSION 2227 — procedural planet maps.
 * Generates an albedo map and a sparse city-light emissive map on the CPU.
 * All output is original, deterministic and generated once at boot.
 */
import * as THREE from '../../vendor/three/three.module.min.js';
import { clamp01, fbm3, hash2, lerp, smoothstep } from '../utilities/noise.js';

const TAU = Math.PI * 2;
const SEA_LEVEL = 0.525;
const ICE = [222, 237, 239];
const CLOUD = [247, 242, 230];

function mixRgb(out, a, b, t) {
  out[0] = lerp(a[0], b[0], t);
  out[1] = lerp(a[1], b[1], t);
  out[2] = lerp(a[2], b[2], t);
}

function createTexture(canvas, name, anisotropy) {
  const texture = new THREE.CanvasTexture(canvas);
  texture.name = name;
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.wrapS = THREE.RepeatWrapping;
  texture.wrapT = THREE.ClampToEdgeWrapping;
  texture.minFilter = THREE.LinearMipmapLinearFilter;
  texture.magFilter = THREE.LinearFilter;
  texture.generateMipmaps = true;
  texture.anisotropy = anisotropy;
  texture.needsUpdate = true;
  return texture;
}

export function createPlanetTextures(renderer, width, height, seed = 2227) {
  const albedoCanvas = document.createElement('canvas');
  const emissiveCanvas = document.createElement('canvas');
  albedoCanvas.width = emissiveCanvas.width = width;
  albedoCanvas.height = emissiveCanvas.height = height;

  const albedoContext = albedoCanvas.getContext('2d');
  const emissiveContext = emissiveCanvas.getContext('2d');
  if (!albedoContext || !emissiveContext) {
    throw new Error('Canvas 2D is unavailable for procedural texture generation.');
  }

  const albedoImage = albedoContext.createImageData(width, height);
  const emissiveImage = emissiveContext.createImageData(width, height);
  const albedoData = albedoImage.data;
  const emissiveData = emissiveImage.data;

  const shallowOcean = [22, 86, 108];
  const deepOcean = [3, 15, 37];
  const lowland = [100, 113, 104];
  const midland = [196, 189, 169];
  const highland = [244, 236, 218];
  const bronze = [192, 111, 55];
  const color = [0, 0, 0];

  for (let y = 0; y < height; y += 1) {
    const v = (y + 0.5) / height;
    const latitude = (0.5 - v) * Math.PI;
    const cosLatitude = Math.cos(latitude);
    const sinLatitude = Math.sin(latitude);
    const polarBand = Math.abs(sinLatitude);

    for (let x = 0; x < width; x += 1) {
      const longitude = ((x + 0.5) / width - 0.5) * TAU;
      const nx = cosLatitude * Math.cos(longitude);
      const ny = sinLatitude;
      const nz = cosLatitude * Math.sin(longitude);
      const index = (y * width + x) * 4;

      // Low-frequency domain warp keeps coastlines organic and seam-free.
      const warp = fbm3(nx * 1.25 + 4.7, ny * 1.25 - 2.1, nz * 1.25 + 8.3, {
        octaves: 3,
        seed: seed + 3,
      });
      const warpOffset = (warp - 0.5) * 0.95;
      const wx = nx * 1.55 + warpOffset;
      const wy = ny * 1.62 - warpOffset * 0.55;
      const wz = nz * 1.55 + warpOffset * 0.8;

      const base = fbm3(wx, wy, wz, { octaves: 5, gain: 0.52, seed });
      const detail = fbm3(nx * 4.8 + 9.1, ny * 4.8 - 1.3, nz * 4.8 + 3.4, {
        octaves: 3,
        seed: seed + 17,
      });
      const elevation = base * 0.80 + detail * 0.20;

      let emissiveR = 0;
      let emissiveG = 0;
      let emissiveB = 0;

      if (elevation < SEA_LEVEL) {
        const depth = clamp01((SEA_LEVEL - elevation) / 0.16);
        mixRgb(color, shallowOcean, deepOcean, smoothstep(0.0, 1.0, depth));
        const current = (detail - 0.5) * 22;
        color[0] += current * 0.25;
        color[1] += current * 0.75;
        color[2] += current;

        const capNoise = (detail - 0.5) * 0.22 + (warp - 0.5) * 0.10;
        const cap = smoothstep(0.80, 0.955, polarBand + capNoise);
        mixRgb(color, color, ICE, cap * 0.94);
      } else {
        const landHeight = clamp01((elevation - SEA_LEVEL) / 0.165);
        if (landHeight < 0.42) {
          mixRgb(color, lowland, midland, smoothstep(0.0, 0.42, landHeight));
        } else {
          mixRgb(color, midland, highland, smoothstep(0.42, 1.0, landHeight));
        }

        // Warm copper-bronze plateaus add an accent tied to the game palette.
        const bronzeAmount =
          smoothstep(0.53, 0.68, detail) * (1 - smoothstep(0.50, 0.84, landHeight)) * 0.36;
        mixRgb(color, color, bronze, bronzeAmount);

        const tone = 0.93 + detail * 0.14;
        color[0] *= tone;
        color[1] *= tone;
        color[2] *= tone;

        const capNoise = (detail - 0.5) * 0.24 + (warp - 0.5) * 0.08;
        const cap = smoothstep(0.82, 0.96, polarBand + capNoise);
        mixRgb(color, color, ICE, cap * 0.92);

        // Sparse warm city lights near habitable lowlands plus rare cyan nodes.
        if (landHeight > 0.02 && landHeight < 0.5 && cap < 0.2) {
          const settlement = fbm3(nx * 9.2 + 21.4, ny * 9.2 - 3.7, nz * 9.2 + 7.1, {
            octaves: 2,
            seed: seed + 31,
          });
          const coastal = 1 - smoothstep(0.08, 0.5, landHeight);
          const cluster = smoothstep(0.48, 0.64, settlement + (detail - 0.5) * 0.45);
          const spark = hash2(x, y, seed + 91);
          const warmChance = 0.092 * coastal * (0.2 + 0.8 * cluster);
          if (spark < warmChance) {
            const brightness = 0.62 + 0.38 * hash2(x + 5, y + 3, seed + 13);
            emissiveR = Math.round(255 * brightness);
            emissiveG = Math.round(138 * brightness);
            emissiveB = Math.round(48 * brightness);
          } else if (hash2(x + 11, y + 29, seed + 7) < 0.0022 * coastal * (0.3 + 0.7 * cluster)) {
            emissiveR = 52;
            emissiveG = 224;
            emissiveB = 255;
          }
        }
      }

      // Thin ivory cloud bands veil the surface without a separate shell.
      const cloudNoise = fbm3(nx * 2.35 + 12.3, ny * 3.4 + warp * 0.7, nz * 2.35 - 4.8, {
        octaves: 4,
        gain: 0.55,
        seed: seed + 53,
      });
      const banding = 0.5 + 0.5 * Math.sin(ny * 7.2 + warp * 5.2);
      const cloud = smoothstep(0.56, 0.78, cloudNoise + (banding - 0.5) * 0.075) * 0.42;
      if (cloud > 0.002) {
        mixRgb(color, color, CLOUD, cloud);
        emissiveR *= 1 - cloud * 0.85;
        emissiveG *= 1 - cloud * 0.85;
        emissiveB *= 1 - cloud * 0.85;
      }

      albedoData[index] = Math.round(Math.min(255, Math.max(0, color[0])));
      albedoData[index + 1] = Math.round(Math.min(255, Math.max(0, color[1])));
      albedoData[index + 2] = Math.round(Math.min(255, Math.max(0, color[2])));
      albedoData[index + 3] = 255;

      emissiveData[index] = emissiveR;
      emissiveData[index + 1] = emissiveG;
      emissiveData[index + 2] = emissiveB;
      emissiveData[index + 3] = 255;
    }
  }

  albedoContext.putImageData(albedoImage, 0, 0);
  emissiveContext.putImageData(emissiveImage, 0, 0);

  const anisotropy = Math.min(4, renderer.capabilities.getMaxAnisotropy());
  return {
    map: createTexture(albedoCanvas, 'planet-albedo', anisotropy),
    emissiveMap: createTexture(emissiveCanvas, 'planet-emissive', anisotropy),
    source: { width, height, seed },
  };
}
