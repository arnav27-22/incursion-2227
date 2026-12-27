/**
 * INCURSION 2227 — quality tiers, resolution capping and adaptive resolution.
 * Targets, not measured guarantees. See PERFORMANCE_BUDGET.md.
 * Phase 2A adds graphics-detail fields and a pure override resolver so every
 * user-facing graphics setting maps to real renderer/scene behaviour.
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
    // Phase 2A detail profile.
    shadows: false,
    shadowMapSize: 0,
    shadowType: 'basic',
    textureSize: 128,
    detail: 'low',
    particleScale: 0.75,
    envReflections: false,
    cloudLayers: 2,
    grassDensity: 0.45,
    skyRadius: 190,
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
    shadows: true,
    shadowMapSize: 1024,
    shadowType: 'pcf',
    textureSize: 256,
    detail: 'medium',
    particleScale: 1,
    envReflections: true,
    cloudLayers: 4,
    grassDensity: 0.8,
    skyRadius: 190,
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
    shadows: true,
    shadowMapSize: 2048,
    shadowType: 'pcfsoft',
    textureSize: 512,
    detail: 'high',
    particleScale: 1.25,
    envReflections: true,
    cloudLayers: 5,
    grassDensity: 1,
    skyRadius: 190,
  }),
});

const DETAIL_LEVELS = Object.freeze(['low', 'medium', 'high']);

/**
 * Resolves user graphics overrides into an effective immutable profile.
 * Tiers keep their resolution caps and FPS targets; overrides only tune the
 * features that are genuinely implemented by the renderer and scenes.
 */
export function resolveEffectiveProfile(profile, settings = {}) {
  if (!profile) return profile;
  const tierIndex = Math.max(0, QUALITY_TIERS.indexOf(profile.tier));
  const next = { ...profile };

  const detailChoice = DETAIL_LEVELS.includes(settings.environmentDetail)
    ? settings.environmentDetail
    : profile.detail || QUALITY_TIERS[tierIndex];
  next.detail = detailChoice;
  next.detailLevel = DETAIL_LEVELS.indexOf(detailChoice);
  next.grassDensity = detailChoice === 'low' ? 0.4 : detailChoice === 'medium' ? 0.75 : 1;

  const texChoice = DETAIL_LEVELS.includes(settings.textureQuality)
    ? settings.textureQuality
    : detailChoice;
  next.textureSize = texChoice === 'low' ? 128 : texChoice === 'medium' ? 256 : 512;

  const shadowChoice = ['off', 'low', 'medium', 'high'].includes(settings.shadowQuality)
    ? settings.shadowQuality
    : 'auto';
  if (shadowChoice === 'off') {
    next.shadows = false;
    next.shadowMapSize = 0;
  } else if (shadowChoice !== 'auto') {
    next.shadows = true;
    next.shadowMapSize = shadowChoice === 'low' ? 512 : shadowChoice === 'medium' ? 1024 : 2048;
    next.shadowType = shadowChoice === 'high' ? 'pcfsoft' : 'pcf';
  } else if (next.shadows) {
    // Respect explicit environment detail on otherwise capable tiers.
    if (detailChoice === 'low' && profile.tier === 'medium') {
      next.shadows = false;
      next.shadowMapSize = 0;
    }
  }

  const aaChoice = settings.antialiasing;
  if (aaChoice === 'on') next.antialias = true;
  else if (aaChoice === 'off') next.antialias = false;

  const density = Number(settings.particleDensity);
  const densityScale = Number.isFinite(density) ? Math.min(1.5, Math.max(0.4, density)) : 1;
  next.particleScale = (profile.particleScale || 1) * densityScale;
  next.envReflections = Boolean(next.envReflections && detailChoice !== 'low');
  next.cloudLayers = next.cloudLayers || 3;
  return Object.freeze(next);
}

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
 * then applies the adaptive render scale and optional user resolution cap.
 */
export function computeEffectivePixelRatio(
  viewportWidth,
  viewportHeight,
  devicePixelRatio,
  profile,
  renderScale = 1,
  resolutionScale = 1,
) {
  const width = Math.max(1, Number(viewportWidth) || 1);
  const height = Math.max(1, Number(viewportHeight) || 1);
  const dpr = Math.max(1, Number(devicePixelRatio) || 1);
  const scale = Math.min(1, Math.max(profile.minRenderScale, Number(renderScale) || 1));
  const cap = Math.min(1, Math.max(0.5, Number(resolutionScale) || 1));
  const heightCap = profile.maxInternalHeight / height;
  const base = Math.min(dpr, profile.maxPixelRatio, heightCap);
  return Math.max(0.35, base * Math.min(scale, cap));
}

export function computeInternalResolution(viewportWidth, viewportHeight, pixelRatio) {
  return {
    width: Math.max(1, Math.round(viewportWidth * pixelRatio)),
    height: Math.max(1, Math.round(viewportHeight * pixelRatio)),
  };
}

export class QualityManager {
  constructor(tier = 'medium', { adaptive = true, windowSeconds = 1, maxRenderScale = 1 } = {}) {
    if (!QUALITY_TIERS.includes(tier)) {
      throw new Error(`Unknown quality tier: ${tier}`);
    }
    this.tier = tier;
    this.profile = QUALITY_PROFILES[tier];
    this.adaptive = Boolean(adaptive);
    this.windowSeconds = windowSeconds;
    this.maxRenderScale = Math.min(1, Math.max(0.5, Number(maxRenderScale) || 1));
    this.renderScale = this.maxRenderScale;
    this.fps = null;
    this._frames = 0;
    this._time = 0;
    this._graceWindows = 2;
    this._healthyWindows = 0;
  }

  setMaxRenderScale(scale) {
    const next = Math.min(1, Math.max(0.5, Number(scale) || 1));
    if (next === this.maxRenderScale) return false;
    this.maxRenderScale = next;
    // A deliberate cap change takes effect immediately, including an increase
    // on a fixed-refresh display that cannot reach the recovery threshold.
    this.renderScale = next;
    this._healthyWindows = 0;
    return true;
  }

  effectivePixelRatio(viewportWidth, viewportHeight, devicePixelRatio) {
    return computeEffectivePixelRatio(
      viewportWidth,
      viewportHeight,
      devicePixelRatio,
      this.profile,
      this.renderScale,
      this.maxRenderScale,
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

    const { targetFps } = this.profile;
    const minScale = Math.min(this.profile.minRenderScale, this.maxRenderScale);
    const maxScale = this.maxRenderScale;

    if (this.fps < targetFps * 0.86 && this.renderScale > minScale + 1e-6) {
      this.renderScale = Math.max(minScale, Number((this.renderScale - 0.1).toFixed(2)));
      if (this.renderScale > maxScale) this.renderScale = maxScale;
      this._healthyWindows = 0;
      return true;
    }

    if (this.fps > targetFps * 1.15 && this.renderScale < maxScale - 1e-6) {
      this._healthyWindows += 1;
      if (this._healthyWindows >= 4) {
        this.renderScale = Math.min(maxScale, Number((this.renderScale + 0.05).toFixed(2)));
        this._healthyWindows = 0;
        return true;
      }
    } else {
      this._healthyWindows = 0;
    }

    return false;
  }
}
