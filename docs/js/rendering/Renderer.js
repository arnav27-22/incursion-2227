/**
 * INCURSION 2227 — Three.js WebGL2 renderer bootstrap.
 * WebGL2 only; shadows are enabled per effective quality profile. ACES filmic
 * tone mapping with sRGB output keeps the warm-sunset / cool-sky palette under
 * controlled highlights.
 */
import * as THREE from '../../vendor/three/three.module.min.js';

export class RendererUnavailableError extends Error {
  constructor(message, cause) {
    super(message);
    this.name = 'RendererUnavailableError';
    this.message = message;
    this.cause = cause;
  }
}

export function createRenderer(canvas, profile) {
  try {
    const renderer = new THREE.WebGLRenderer({
      canvas,
      antialias: Boolean(profile.antialias),
      alpha: false,
      depth: true,
      stencil: false,
      premultipliedAlpha: false,
      preserveDrawingBuffer: false,
      powerPreference: profile.tier === 'low' ? 'default' : 'high-performance',
      failIfMajorPerformanceCaveat: false,
    });

    renderer.outputColorSpace = THREE.SRGBColorSpace;
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = profile.tier === 'low' ? 1.08 : 1.02;
    renderer.shadowMap.enabled = Boolean(profile.shadows);
    renderer.shadowMap.type =
      profile.shadowType === 'pcfsoft'
        ? THREE.PCFShadowMap
        : profile.shadowType === 'pcf'
          ? THREE.PCFShadowMap
          : THREE.BasicShadowMap;
    renderer.shadowMap.autoUpdate = true;
    renderer.setClearColor(0x07111d, 1);
    renderer.info.autoReset = false;

    return renderer;
  } catch (error) {
    throw new RendererUnavailableError('WebGL2 renderer creation failed.', error);
  }
}

/**
 * Applies the tier-capped, adaptively scaled internal resolution.
 * Canvas CSS size stays controlled by stylesheet (100% x 100%).
 */
export function applyRendererResolution(renderer, quality, width, height, devicePixelRatio) {
  const { pixelRatio } = quality.internalResolution(width, height, devicePixelRatio);
  renderer.setPixelRatio(pixelRatio);
  renderer.setSize(width, height, false);
  // Report the real drawing-buffer size Three.js applied (it floors fractional
  // pixels), so telemetry never disagrees with the canvas by one pixel.
  return {
    pixelRatio: renderer.getPixelRatio(),
    renderWidth: renderer.domElement.width,
    renderHeight: renderer.domElement.height,
  };
}
