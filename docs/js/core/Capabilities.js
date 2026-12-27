/**
 * INCURSION 2227 — browser diagnostics.
 * Read-only probes; no machine identifiers are stored or transmitted.
 */

export function parseOptions(search = '') {
  const params = new URLSearchParams(search);
  const qualityParam = (params.get('quality') || '').toLowerCase();
  const debugParam = (params.get('debug') || '').toLowerCase();
  // ?debug=character opens the development-only AEGIS-7 viewer.
  // ?debug=stats (or ?debug=1 / ?debug=all) reveals optional telemetry.
  const debug =
    debugParam === 'character'
      ? 'character'
      : ['stats', '1', 'true', 'all'].includes(debugParam)
        ? 'stats'
        : null;
  return {
    quality: ['low', 'medium', 'high'].includes(qualityParam) ? qualityParam : null,
    renderer: params.get('renderer') === '2d' ? '2d' : 'auto',
    adaptive: params.get('adaptive') !== '0',
    debug,
  };
}

function probeWebGL2() {
  if (typeof document === 'undefined') return { supported: false, maxTextureSize: 0 };
  let canvas = null;
  let gl = null;
  try {
    canvas = document.createElement('canvas');
    gl = canvas.getContext('webgl2', {
      antialias: false,
      alpha: false,
      depth: true,
      stencil: false,
      failIfMajorPerformanceCaveat: false,
    });
    if (!gl) return { supported: false, maxTextureSize: 0 };
    const maxTextureSize = Number(gl.getParameter(gl.MAX_TEXTURE_SIZE)) || 0;
    return { supported: true, maxTextureSize };
  } catch {
    return { supported: false, maxTextureSize: 0 };
  } finally {
    if (gl) {
      try {
        gl.getExtension('WEBGL_lose_context')?.loseContext();
      } catch {
        // Releasing the probe context is best-effort only.
      }
    }
    if (canvas) {
      canvas.width = 1;
      canvas.height = 1;
    }
  }
}

function probeCanvas2D() {
  if (typeof document === 'undefined') return false;
  try {
    const canvas = document.createElement('canvas');
    canvas.width = 2;
    canvas.height = 2;
    return Boolean(canvas.getContext('2d'));
  } catch {
    return false;
  }
}

function readMedia(query) {
  if (typeof window === 'undefined' || typeof window.matchMedia !== 'function') return false;
  try {
    return window.matchMedia(query).matches;
  } catch {
    return false;
  }
}

export function detectCapabilities() {
  const nav = typeof navigator !== 'undefined' ? navigator : {};
  const webgl = probeWebGL2();
  return {
    webgl2: webgl.supported,
    maxTextureSize: webgl.maxTextureSize,
    canvas2d: probeCanvas2D(),
    webgpuApiExposed: Boolean(nav.gpu),
    deviceMemory: typeof nav.deviceMemory === 'number' ? nav.deviceMemory : null,
    hardwareConcurrency: typeof nav.hardwareConcurrency === 'number' ? nav.hardwareConcurrency : null,
    coarsePointer: readMedia('(pointer: coarse)'),
    reducedMotion: readMedia('(prefers-reduced-motion: reduce)'),
    saveData: Boolean(nav.connection && nav.connection.saveData),
  };
}
