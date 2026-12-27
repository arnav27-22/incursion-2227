/**
 * INCURSION 2227 — Three.js WebGL2 renderer bootstrap.
 * WebGPU is intentionally not initialised in Phase 0; the baseline is WebGL2.
 */
import * as THREE from '../../vendor/three/three.module.min.js';

export class RendererUnavailableError extends Error {
  constructor(message, cause) {
    super(message);
    this.name = 'RendererUnavailableError';
    this.cause = cause;
  }
}

export function createRenderer(canvas, profile) {
  try {
    const renderer = new THREE.WebGLRenderer({
      canvas,
      antialias: profile.antialias,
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
    renderer.toneMappingExposure = 1.12;
    renderer.shadowMap.enabled = false;
    renderer.setClearColor(0x030812, 1);
    renderer.info.autoReset = true;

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
