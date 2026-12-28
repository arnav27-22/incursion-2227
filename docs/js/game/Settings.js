import { LIMITS, missionFor, progress } from './Campaign.js';
import { DIFFICULTIES } from './Difficulty.js';
/**
 * INCURSION 2227 — versioned settings and mission save persistence.
 * All storage access is wrapped: private browsing, quota errors and corrupted
 * JSON degrade to in-memory defaults instead of breaking startup.
 *
 * Phase 2A adds graphics/audio/camera fields to the same v1 settings blob.
 * Older v1 blobs without those fields sanitise to defaults, so the storage key
 * and version remain backward compatible.
 */
import { clamp } from './Collision.js';

export const SETTINGS_KEY = 'incursion2227.settings.v1';
export const SAVE_KEY = 'incursion2227.save.v1';
export const SETTINGS_VERSION = 1;
export const SAVE_VERSION = 1;

export const QUALITY_CHOICES = Object.freeze(['auto', 'low', 'medium', 'high']);
export const SHADOW_CHOICES = Object.freeze(['auto', 'off', 'low', 'medium', 'high']);
export const DETAIL_CHOICES = Object.freeze(['auto', 'low', 'medium', 'high']);
export const AA_CHOICES = Object.freeze(['auto', 'on', 'off']);
export const AVATAR_CHOICES = Object.freeze(['aegis', 'cyborg']);
export const SUIT_CHOICES = Object.freeze(['standard', 'mk2']);

export const DEFAULT_SETTINGS = Object.freeze({
  version: SETTINGS_VERSION,
  quality: 'auto',
  avatar: 'aegis',
  suit: 'standard',
  difficulty: 'standard',
  hudScale: 1,
  invertY: false,
  highContrast: false,
  reduceFlashes: false,
  captions: true,
  resolutionScale: 1,
  shadowQuality: 'auto',
  textureQuality: 'auto',
  environmentDetail: 'auto',
  particleDensity: 1,
  antialiasing: 'auto',
  attackLayout: 'default',
  weaponsVolume: 1,
  characterVolume: 1,
  enemiesVolume: 1,
  aircraftVolume: 1,
  cinematicsVolume: 1,
  dialogueVolume: 1,
  musicVolume: 1,
  masterVolume: 0.8,
  sfxVolume: 0.9,
  ambienceVolume: 0.7,
  interfaceVolume: 0.85,
  mouseSensitivity: 1,
  cameraShake: true,
  reducedMotion: false,
  touchAimAssist: true,
  fov: 64,
  shoulderSide: 'right',
  shoulderOffset: 0.75,
});

export function createDefaultSettings({ reducedMotion = false } = {}) {
  return { ...DEFAULT_SETTINGS, reducedMotion: Boolean(reducedMotion) };
}

function sanitizeBoolean(value, fallback) {
  return typeof value === 'boolean' ? value : fallback;
}

function sanitizeNumber(value, min, max, fallback) {
  if (value === null || value === undefined || value === '') return fallback;
  const number = Number(value);
  if (!Number.isFinite(number)) return fallback;
  return clamp(number, min, max);
}

function sanitizeChoice(value, choices, fallback) {
  return choices.includes(value) ? value : fallback;
}

/** Coerces any stored value into a safe, complete settings object. */
export function sanitizeSettings(raw, defaults = DEFAULT_SETTINGS) {
  const base = { ...DEFAULT_SETTINGS, ...defaults };
  const source = raw && typeof raw === 'object' ? raw : {};
  const quality = sanitizeChoice(source.quality, QUALITY_CHOICES, base.quality);
  const avatar = sanitizeChoice(source.avatar, AVATAR_CHOICES, base.avatar);
  const suit = sanitizeChoice(source.suit, SUIT_CHOICES, base.suit);
  const difficulty = sanitizeChoice(source.difficulty, DIFFICULTIES, base.difficulty);
  const shoulderSide = source.shoulderSide === 'left' ? 'left' : 'right';
  return {
    version: SETTINGS_VERSION,
    quality,
    avatar,
    suit,
    difficulty,
    hudScale: sanitizeNumber(source.hudScale, 0.85, 1.25, base.hudScale),
    invertY: sanitizeBoolean(source.invertY, base.invertY),
    highContrast: sanitizeBoolean(source.highContrast, base.highContrast),
    reduceFlashes: sanitizeBoolean(source.reduceFlashes, base.reduceFlashes),
    captions: sanitizeBoolean(source.captions, base.captions),
    resolutionScale: sanitizeNumber(source.resolutionScale, 0.5, 1, base.resolutionScale),
    shadowQuality: sanitizeChoice(source.shadowQuality, SHADOW_CHOICES, base.shadowQuality),
    textureQuality: sanitizeChoice(source.textureQuality, DETAIL_CHOICES, base.textureQuality),
    environmentDetail: sanitizeChoice(source.environmentDetail, DETAIL_CHOICES, base.environmentDetail),
    particleDensity: sanitizeNumber(source.particleDensity, 0.4, 1.5, base.particleDensity),
    antialiasing: sanitizeChoice(source.antialiasing, AA_CHOICES, base.antialiasing),
    attackLayout: sanitizeChoice(source.attackLayout, ['default','swap'], base.attackLayout),
    weaponsVolume: sanitizeNumber(source.weaponsVolume, 0, 1, base.weaponsVolume),
    characterVolume: sanitizeNumber(source.characterVolume, 0, 1, base.characterVolume),
    enemiesVolume: sanitizeNumber(source.enemiesVolume, 0, 1, base.enemiesVolume),
    aircraftVolume: sanitizeNumber(source.aircraftVolume, 0, 1, base.aircraftVolume),
    cinematicsVolume: sanitizeNumber(source.cinematicsVolume, 0, 1, base.cinematicsVolume),
    dialogueVolume: sanitizeNumber(source.dialogueVolume, 0, 1, base.dialogueVolume),
    musicVolume: sanitizeNumber(source.musicVolume, 0, 1, base.musicVolume),
    masterVolume: sanitizeNumber(source.masterVolume, 0, 1, base.masterVolume),
    sfxVolume: sanitizeNumber(source.sfxVolume, 0, 1, base.sfxVolume),
    ambienceVolume: sanitizeNumber(source.ambienceVolume, 0, 1, base.ambienceVolume),
    interfaceVolume: sanitizeNumber(source.interfaceVolume, 0, 1, base.interfaceVolume),
    mouseSensitivity: sanitizeNumber(source.mouseSensitivity, 0.25, 3, base.mouseSensitivity),
    cameraShake: sanitizeBoolean(source.cameraShake, base.cameraShake),
    reducedMotion: sanitizeBoolean(source.reducedMotion, base.reducedMotion),
    touchAimAssist: sanitizeBoolean(source.touchAimAssist, base.touchAimAssist),
    fov: sanitizeNumber(source.fov, 54, 80, base.fov),
    shoulderSide,
    shoulderOffset: sanitizeNumber(source.shoulderOffset, 0, 1, base.shoulderOffset),
  };
}

export function parseSettings(text, defaults = DEFAULT_SETTINGS) {
  if (!text) return sanitizeSettings(null, defaults);
  try {
    const parsed = JSON.parse(text);
    if (!parsed || typeof parsed !== 'object') return sanitizeSettings(null, defaults);
    // Unknown future versions fall back to safe defaults rather than guessing.
    if (parsed.version !== undefined && parsed.version !== SETTINGS_VERSION) {
      return sanitizeSettings(null, defaults);
    }
    return sanitizeSettings(parsed, defaults);
  } catch {
    return sanitizeSettings(null, defaults);
  }
}

/** Safe localStorage adapter. Returns null when storage is unavailable. */
export function getBrowserStorage() {
  try {
    if (typeof localStorage === 'undefined') return null;
    const probe = '__incursion_probe__';
    localStorage.setItem(probe, '1');
    localStorage.removeItem(probe);
    return localStorage;
  } catch {
    return null;
  }
}

export class SettingsStore {
  constructor(storage = getBrowserStorage(), defaults = DEFAULT_SETTINGS) {
    this.storage = storage;
    this.defaults = { ...DEFAULT_SETTINGS, ...defaults };
    this.available = Boolean(storage);
    this.warning = null;
  }

  load() {
    if (!this.storage) {
      this.warning = 'Browser storage is unavailable. Settings will last for this session only.';
      return sanitizeSettings(null, this.defaults);
    }
    try {
      const text = this.storage.getItem(SETTINGS_KEY);
      if (text === null) return sanitizeSettings(null, this.defaults);
      const parsed = JSON.parse(text);
      if (!parsed || typeof parsed !== 'object' || parsed.version !== SETTINGS_VERSION) {
        this.warning = 'Stored settings were from an unknown version and were reset to defaults.';
        return sanitizeSettings(null, this.defaults);
      }
      return sanitizeSettings(parsed, this.defaults);
    } catch {
      this.warning = 'Stored settings were unreadable and were reset to defaults.';
      return sanitizeSettings(null, this.defaults);
    }
  }

  save(settings) {
    const clean = sanitizeSettings(settings, this.defaults);
    if (!this.storage) {
      this.warning = 'Browser storage is unavailable. Settings will last for this session only.';
      return clean;
    }
    try {
      this.storage.setItem(SETTINGS_KEY, JSON.stringify(clean));
      this.warning = null;
    } catch {
      this.warning = 'Browser refused to store settings. Changes apply for this session only.';
    }
    return clean;
  }
}

// ---------------------------------------------------------------------------
// Mission save
// ---------------------------------------------------------------------------

export function createEmptySave() {
  return {
    version: SAVE_VERSION,
    completed: false,
    checkpoint: null,
    bestScore: 0,
    lastResult: null,
  };
}

function sanitizeCheckpoint(raw, waveCount) {
  if (!raw || typeof raw !== 'object') return null;
  const chapter = raw.chapter ?? 0;
  if (!Number.isInteger(chapter) || !LIMITS[chapter]) return null;
  if (chapter) waveCount = LIMITS[chapter];
  const waveIndex = Number(raw.waveIndex);
  if (!Number.isInteger(waveIndex) || waveIndex < 0 || waveIndex >= waveCount) return null;
  // Altitude is derived from the mission definition so saves stay in sync with
  // the expanded campaign; chapter 4 keeps its per-stage atmospheric levels.
  const atmosphere = chapter === 4 ? [0, 3200, 11500][waveIndex] : undefined;
  const altitude = atmosphere ?? missionFor(chapter)?.altitude;
  return {
    ...(raw.chapter !== undefined ? {chapter} : {}),
    ...(chapter === 12 && waveIndex === 3 && [1,2].includes(raw.nexusPhase) ? { nexusPhase:raw.nexusPhase } : {}),
    ...(chapter === 7 && waveIndex === 3 && [2,4].includes(raw.part) ? { part:raw.part } : {}),
    ...(chapter === 8 && waveIndex > 0 && Number.isFinite(raw.seconds) ?
      { seconds:clamp(raw.seconds, 0, 100), absorbed:raw.absorbed === true } : {}),
    ...(altitude !== undefined ? { altitude } : {}),
    waveIndex,
    health: clamp(Number(raw.health) || 0, 0, 100),
    energy: clamp(Number(raw.energy) || 0, 0, 100),
    shield: clamp(Number(raw.shield) || 0, 0, 50),
    elapsed: Math.max(0, Number(raw.elapsed) || 0),
    enemiesDefeated: Math.max(0, Math.floor(Number(raw.enemiesDefeated) || 0)),
    defeatedScore: Math.max(0, Math.floor(Number(raw.defeatedScore) || 0)),
  };
}

function sanitizeResult(raw) {
  if (!raw || typeof raw !== 'object') return null;
  return {
    outcome: raw.outcome === 'victory' ? 'victory' : 'defeat',
    timeSeconds: Math.max(0, Number(raw.timeSeconds) || 0),
    enemiesDefeated: Math.max(0, Math.floor(Number(raw.enemiesDefeated) || 0)),
    healthRemaining: clamp(Number(raw.healthRemaining) || 0, 0, 100),
    score: Math.max(0, Math.floor(Number(raw.score) || 0)),
  };
}

/** Validates a save object; returns null for corrupt or incompatible data. */
export function sanitizeSave(raw, waveCount = 3) {
  if (!raw || typeof raw !== 'object') return null;
  if (raw.version !== SAVE_VERSION) return null;
  const completed = raw.completed === true;
  const bestScore = Math.max(0, Math.floor(Number(raw.bestScore) || 0));
  const lastResult = sanitizeResult(raw.lastResult);
  let checkpoint = null;
  if (!completed && raw.checkpoint !== null && raw.checkpoint !== undefined) {
    checkpoint = sanitizeCheckpoint(raw.checkpoint, waveCount);
    // A stored checkpoint that fails validation marks the whole save as corrupt.
    if (!checkpoint || (checkpoint.chapter || 0) > progress(raw).unlocked) return null;
  }
  return {
    version: SAVE_VERSION,
    ...progress(raw),
    completed,
    checkpoint,
    bestScore,
    lastResult,
  };
}

export function parseSave(text, waveCount = 3) {
  if (!text) return null;
  try {
    return sanitizeSave(JSON.parse(text), waveCount);
  } catch {
    return null;
  }
}

/** CONTINUE is only offered for a valid, unfinished mission with a checkpoint. */
export function canContinue(save) {
  return Boolean(
    save &&
      save.version === SAVE_VERSION &&
      save.completed === false &&
      save.checkpoint &&
      Number.isInteger(save.checkpoint.waveIndex),
  );
}

export class SaveStore {
  constructor(storage = getBrowserStorage(), { waveCount = 3 } = {}) {
    this.storage = storage;
    this.waveCount = waveCount;
    this.available = Boolean(storage);
    this.warning = null;
  }

  load() {
    if (!this.storage) return null;
    try {
      const text = this.storage.getItem(SAVE_KEY);
      if (!text) return null;
      const save = parseSave(text, this.waveCount);
      if (!save) {
        this.warning = 'Saved mission data was invalid and has been ignored.';
        try {
          this.storage.removeItem(SAVE_KEY);
        } catch {
          // Removing corrupt data is best-effort.
        }
        return null;
      }
      return save;
    } catch {
      this.warning = 'Saved mission data could not be read.';
      return null;
    }
  }

  save(save) {
    const clean = sanitizeSave(save, this.waveCount);
    if (!clean) return null;
    if (!this.storage) {
      this.warning = 'Browser storage is unavailable; mission progress will not survive reloads.';
      return clean;
    }
    try {
      this.storage.setItem(SAVE_KEY, JSON.stringify(clean));
      this.warning = null;
    } catch {
      this.warning = 'Browser refused to store mission progress.';
    }
    return clean;
  }

  clear() {
    if (!this.storage) return;
    try {
      this.storage.removeItem(SAVE_KEY);
      this.warning = null;
    } catch {
      this.warning = 'Browser refused to clear mission progress.';
    }
  }
}
