/**
 * INCURSION 2227 — quality tiers, resolution capping and adaptive resolution.
 * Targets, not measured guarantees. See PERFORMANCE_BUDGET.md.
 */

export const QUALITY_TIERS = Object.freeze(['low', 'medium', 'high']);

export const QUALITY_PROFILES = Object.freeze({
  low: Object.freeze({
    tier: 'low',
    label: 'Low',
    targetFps: 30,
    maxPixelRatio: 1,
    maxInternalHeight: 540,
    minRenderScale: 0.65,
    antialias: false,
    starCount: 420,
    ringSegments: 96,
    planetGeometry: Object.freeze([48, 32]),
    atmosphereGeometry: Object.freeze([40, 24]),
    moonGeometry: Object.freeze([20, 14]),
    planetTexture: Object.freeze([512, 256]),
  }),
  medium: Object.freeze({
    tier: 'medium',
    label: 'Medium',
    targetFps: 45,
    maxPixelRatio: 1.25,
    maxInternalHeight: 720,
    minRenderScale: 0.7,
    antialias: false,
    starCount: 860,
    ringSegments: 128,
    planetGeometry: Object.freeze([56, 38]),
    atmosphereGeometry: Object.freeze([48, 28]),
    moonGeometry: Object.freeze([24, 16]),
    planetTexture: Object.freeze([768, 384]),
  }),
  high: Object.freeze({
    tier: 'high',
    label: 'High',
    targetFps: 60,
    maxPixelRatio: 2,
    maxInternalHeight: 1080,
    minRenderScale: 0.75,
    antialias: true,
    starCount: 1400,
    ringSegments: 160,
    planetGeometry: Object.freeze([72, 48]),
    atmosphereGeometry: Object.freeze([56, 36]),
    moonGeometry: Object.freeze([32, 20]),
    planetTexture: Object.freeze([1024, 512]),
  }),
});

/**
 * Choose a tier from lightweight fingerprints. Missing hints resolve
 * conservatively rather than assuming high-end hardware.
 */
export function resolveQualityTier({
  override = null,
  deviceMemory = null,
  hardwareConcurrency = null,
  maxTextureSize = null,
  coarsePointer = false,
  saveData = false,
} = {}) {
  if (typeof override === 'string' && QUALITY_TIERS.includes(override)) {
    return { tier: override, reason: 'URL override' };
  }
  if (saveData) {
    return { tier: 'low', reason: 'Save-Data preference' };
  }

  const memoryKnown = typeof deviceMemory === 'number' && deviceMemory > 0;
  const coresKnown = typeof hardwareConcurrency === 'number' && hardwareConcurrency > 0;
  const textureKnown = typeof maxTextureSize === 'number' && maxTextureSize > 0;

  if (
    (memoryKnown && deviceMemory <= 4) ||
    (coresKnown && hardwareConcurrency <= 2) ||
    (textureKnown && maxTextureSize < 4096)
  ) {
    return { tier: 'low', reason: 'constrained hardware' };
  }

  const highEnd =
    memoryKnown &&
    deviceMemory >= 8 &&
    coresKnown &&
    hardwareConcurrency >= 8 &&
    textureKnown &&
    maxTextureSize >= 8192 &&
    !coarsePointer;

  if (highEnd) {
    return { tier: 'high', reason: 'high-end hardware' };
  }

  return { tier: 'medium', reason: 'balanced hardware or incomplete hints' };
}

/**
 * Pixel ratio that keeps the internal frame height at or below the tier cap,
 * then applies the adaptive render scale.
 */
export function computeEffectivePixelRatio(
  viewportWidth,
  viewportHeight,
  devicePixelRatio,
  profile,
  renderScale = 1,
) {
  const width = Math.max(1, Number(viewportWidth) || 1);
  const height = Math.max(1, Number(viewportHeight) || 1);
  const dpr = Math.max(1, Number(devicePixelRatio) || 1);
  const scale = Math.min(1, Math.max(profile.minRenderScale, Number(renderScale) || 1));
  const heightCap = profile.maxInternalHeight / height;
  const base = Math.min(dpr, profile.maxPixelRatio, heightCap);
  return Math.max(0.35, base * scale);
}

export function computeInternalResolution(viewportWidth, viewportHeight, pixelRatio) {
  return {
    width: Math.max(1, Math.round(viewportWidth * pixelRatio)),
    height: Math.max(1, Math.round(viewportHeight * pixelRatio)),
  };
}

export class QualityManager {
  constructor(tier = 'medium', { adaptive = true, windowSeconds = 1 } = {}) {
    if (!QUALITY_TIERS.includes(tier)) {
      throw new Error(`Unknown quality tier: ${tier}`);
    }
    this.tier = tier;
    this.profile = QUALITY_PROFILES[tier];
    this.adaptive = Boolean(adaptive);
    this.windowSeconds = windowSeconds;
    this.renderScale = 1;
    this.fps = null;
    this._frames = 0;
    this._time = 0;
    this._graceWindows = 2;
    this._healthyWindows = 0;
  }

  effectivePixelRatio(viewportWidth, viewportHeight, devicePixelRatio) {
    return computeEffectivePixelRatio(
      viewportWidth,
      viewportHeight,
      devicePixelRatio,
      this.profile,
      this.renderScale,
    );
  }

  internalResolution(viewportWidth, viewportHeight, devicePixelRatio) {
    const pixelRatio = this.effectivePixelRatio(viewportWidth, viewportHeight, devicePixelRatio);
    return {
      pixelRatio,
      ...computeInternalResolution(viewportWidth, viewportHeight, pixelRatio),
    };
  }

  /**
   * Feed one frame delta in seconds. Returns true when renderScale changed
   * and the caller must re-apply the pixel ratio.
   */
  recordFrame(dt) {
    if (!Number.isFinite(dt) || dt <= 0 || dt > 0.25) return false;

    this._frames += 1;
    this._time += dt;
    if (this._time < this.windowSeconds) return false;

    this.fps = this._frames / this._time;
    this._frames = 0;
    this._time = 0;

    if (this._graceWindows > 0) {
      this._graceWindows -= 1;
      return false;
    }
    if (!this.adaptive) return false;

    const { targetFps, minRenderScale } = this.profile;

    if (this.fps < targetFps * 0.86 && this.renderScale > minRenderScale + 1e-6) {
      this.renderScale = Math.max(minRenderScale, Number((this.renderScale - 0.1).toFixed(2)));
      this._healthyWindows = 0;
      return true;
    }

    if (this.fps > targetFps * 1.15 && this.renderScale < 1 - 1e-6) {
      this._healthyWindows += 1;
      if (this._healthyWindows >= 4) {
        this.renderScale = Math.min(1, Number((this.renderScale + 0.05).toFixed(2)));
        this._healthyWindows = 0;
        return true;
      }
    } else {
      this._healthyWindows = 0;
    }

    return false;
  }
}
