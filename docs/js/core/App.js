import { CHAPTERS, missionFor, progress, recordVictory, startPoint } from '../game/Campaign.js';
import { FlightSession } from '../game/FlightSession.js';
import { OrbitalSession } from '../game/OrbitalSession.js';
import { SpaceSession } from '../game/SpaceSession.js';
import { StabiliseSession } from '../game/StabiliseSession.js';
import { AircraftViewer } from '../game/AircraftViewer.js';
/**
 * INCURSION 2227 — application lifecycle.
 * Coordinates the Phase 0 orbital backdrop (main menu), the Phase 1 playable
 * mission, the character viewer, Canvas 2D compatibility
 * fallback, settings/save persistence, pause/results flow and debug telemetry.
 */
import { detectCapabilities, parseOptions } from './Capabilities.js';
import { QualityManager, resolveEffectiveProfile, resolveQualityTier } from './QualityManager.js';
import { GameLoop } from './GameLoop.js';
import { PreviewUI } from '../ui/PreviewUI.js';
import { createRenderer, applyRendererResolution } from '../rendering/Renderer.js';
import { DevScene } from '../rendering/DevScene.js';
import { CanvasFallback } from '../fallback/CanvasFallback.js';
import { Input } from '../game/Input.js';
import { AudioEngine } from '../game/AudioEngine.js';
import { CharacterViewer } from '../game/CharacterViewer.js';
import { GameSession } from '../game/GameSession.js';
import {
  SAVE_VERSION,
  SaveStore,
  SettingsStore,
  canContinue,
  createDefaultSettings,
  createEmptySave,
  getBrowserStorage,
} from '../game/Settings.js';
import { MISSION_WAVES, totalEnemiesInWaves } from '../game/Mission.js';

function nextFrame() {
  return new Promise((resolve) => requestAnimationFrame(() => resolve()));
}

export class App {
  constructor(doc = document) {
    this.doc = doc;
    this.ui = null;
    this.options = parseOptions(window.location.search);
    this.capabilities = null;
    this.decision = null;
    this.quality = null;
    this.renderer = null;
    this.scene = null;
    this.fallback = null;
    this.loop = null;
    this.input = null;
    this.audio = null;
    this.game = null;
    this.character = null;

    this.settingsStore = null;
    this.saveStore = null;
    this.settings = null;
    this.save = null;
    this._defaultSettings = null;

    this.mode = 'none';
    this.state = 'idle';
    this.screen = 'boot';
    this.contextLost = false;
    this._qualityRebuilding = false;
    this._elapsed = 0;
    this._viewport = { width: 1, height: 1, dpr: 1 };
    this._size = null;
    this._resizeRaf = 0;
    this._fpsFrames = 0;
    this._fpsTime = 0;
    this._telemetryClock = 0;
    this._debugClock = 0;
    this._displayFps = null;

    this._onFrame = this._onFrame.bind(this);
    this._onVisibilityChange = this._onVisibilityChange.bind(this);
    this._onResize = this._onResize.bind(this);
    this._onPointerMove = this._onPointerMove.bind(this);
    this._onPointerReset = this._onPointerReset.bind(this);
    this._onContextLost = this._onContextLost.bind(this);
    this._onContextRestored = this._onContextRestored.bind(this);
    this._onFullscreenChange = this._onFullscreenChange.bind(this);
    this._onFirstGesture = this._onFirstGesture.bind(this);
  }

  // ---- Boot -----------------------------------------------------------------

  async init() {
    this.state = 'booting';
    this.ui = new PreviewUI(this.doc, {
      onSound: (kind) => this._onSound(kind),
      onPlay: () => this._onPlay(),
      onContinue: () => this._onContinue(),
      onSettingChange: (key, value) => this._onSettingChange(key, value),
      onFullscreen: () => this._onFullscreen(),
      onPause: (reason) => this.pauseGame(reason),
      onResume: () => this.resumeGame(),
      onRestartCheckpoint: () => this._restartCheckpoint(),
      onPauseMenu: () => this._returnToMenu(),
      onReplay: () => this._replayMission(),
      onRetry: () => this._retryFromResult(),
      onResultMenu: () => this._returnToMenu(),
      onSelect: (i) => {
        if(this.mode!=='webgl' || i>progress(this.save||{}).unlocked)return;
        this._startMission(startPoint(i));
      },
      onReset: () => {
        if(!window.confirm('Erase campaign checkpoints, mission unlocks and best scores?'))return;
        this.saveStore.clear();this.save=createEmptySave();this._refreshContinue();
      },
      onAircraft: () => this._enterCharacter(true),
      onCommand: (code,down) => {
        if(this.screen!=='playing')return;
        if(down){
          this.input.actions.add(code);this.input.keys.add(code);
          if(code==='KeyF')this.input.dodgeQueued=true;
        }else this.input.keys.delete(code);
      },
      onCharacterEnter: () => this._enterCharacter(),
      onCharacterFocus: (focus) => this.character?.setFocus(focus),
      onCharacterMaterial: (mode) => this.character?.setMaterialMode(mode),
      onCharacterDistance: (value) => this.character?.setDistance(value),
      onCharacterView: (view) => this.character?.setView(view),
      onCharacterPose: (pose) => this.character?.setPose(pose),
      onCharacterExit: () => this._exitCharacter(),
    });

    try {
      this.ui.setStatus('Checking browser graphics capabilities');
      await nextFrame();

      this.capabilities = detectCapabilities();

      // Settings and save are loaded before the renderer because quality and
      // reduced-motion preferences feed directly into tier selection.
      this._defaultSettings = createDefaultSettings({ reducedMotion: this.capabilities.reducedMotion });
      this.settingsStore = new SettingsStore(getBrowserStorage(), this._defaultSettings);
      this.saveStore = new SaveStore(getBrowserStorage(), { waveCount: MISSION_WAVES.length });
      this.settings = this.settingsStore.load();
      this.save = this.saveStore.load();
      if(this.save?.completed && this.save.unlocked===1){
        this.save={...this.save,completed:false,checkpoint:startPoint(1)};
      }
      this.audio = new AudioEngine({
        masterVolume: this.settings.masterVolume,
        sfxVolume: this.settings.sfxVolume,
        ambienceVolume: this.settings.ambienceVolume,
        interfaceVolume: this.settings.interfaceVolume,
        weaponsVolume: this.settings.weaponsVolume,
        characterVolume: this.settings.characterVolume,
        enemiesVolume: this.settings.enemiesVolume,
        aircraftVolume: this.settings.aircraftVolume,
        cinematicsVolume: this.settings.cinematicsVolume,
        dialogueVolume: this.settings.dialogueVolume,
        musicVolume: this.settings.musicVolume,
      });
      this.ui.syncSettings(this.settings);
      this.ui.setReducedMotion(this.settings.reducedMotion);
      this._applyAccessibility();
      this._refreshStorageWarning(true);
      this._refreshContinue();
      this._decideQuality();

      const fallbackRequested = this.options.renderer === '2d' || !this.capabilities.webgl2;
      if (fallbackRequested) {
        const reason =
          this.options.renderer === '2d'
            ? 'Canvas 2D compatibility mode requested by the renderer=2d option.'
            : 'WebGL2 is not available in this browser.';
        await this._initFallback(reason);
      } else {
        try {
          await this._initWebGL();
        } catch (error) {
          console.warn('[INCURSION 2227] WebGL2 startup failed; trying Canvas 2D fallback.', error);
          this._disposeWebGL();
          if (!this.capabilities.canvas2d) throw error;
          await this._initFallback(
            'The WebGL2 renderer could not start on this device, so the Canvas 2D compatibility preview is active.',
          );
        }
      }

      this._bindLifecycle();
      this._bindPointer();
      this._bindFullscreen();

      this.input = new Input(this.doc, this.ui.viewport, {
        onPauseRequest: (reason) => {
          if (this.screen === 'playing') this.pauseGame(reason);
        },
        onLockChange: (locked) => {
          this.ui.setPointerLocked(locked);
        },
      });
      this._touchMode = this._resolveTouchMode();
      this.input.setTouchMode(this._touchMode);
      this.input.attackLayout = this.settings.attackLayout;
      this.ui.setTouchMode(this._touchMode);

      window.addEventListener('resize', this._onResize, { passive: true });
      window.addEventListener('orientationchange', this._onResize, { passive: true });
      window.addEventListener('pointerdown', this._onFirstGesture, { once: true, passive: true });
      window.addEventListener('keydown', this._onFirstGesture, { once: true });

      if (this.options.debug) {
        // Development-only inspection handle (?debug=stats or ?debug=character) used by smoke tests.
        window.__INCURSION_DEBUG__ = this;
      }
      if (this.options.debug === 'stats') {
        this.ui.setDebugVisible(true);
        this.doc.getElementById('app')?.classList.add('is-debug');
      }

      this.loop = new GameLoop(this._onFrame);
      this.state = 'running';
      this._onFrame(0, performance.now());
      if (this.state !== 'running') return;

      this.ui.markReady();
      this.loop.start();

      if (this.options.debug === 'character') {
        if (this.mode === 'webgl') {
          this._enterCharacter();
        } else {
          this._enterMenu();
          this.ui.showNotice(
            'Character inspection needs WebGL2 and is unavailable in Canvas 2D compatibility mode.',
            { duration: 6000 },
          );
        }
      } else {
        this._enterMenu();
      }
    } catch (error) {
      this._fail(error);
    }
  }

  _onFirstGesture() {
    this.audio?.unlock();
  }

  _onSound(kind) {
    if (!this.audio) return;
    this.audio.unlock();
    if (kind === 'menu') this.audio.playMenu();
    else this.audio.playUi();
  }

  _decideQuality() {
    const settingQuality = this.settings.quality !== 'auto' ? this.settings.quality : null;
    this.decision = resolveQualityTier({
      override: settingQuality || this.options.quality,
      deviceMemory: this.capabilities.deviceMemory,
      hardwareConcurrency: this.capabilities.hardwareConcurrency,
      maxTextureSize: this.capabilities.maxTextureSize,
      coarsePointer: this.capabilities.coarsePointer,
      saveData: this.capabilities.saveData,
    });
    this.quality = new QualityManager(this.decision.tier, {
      adaptive: this.options.adaptive,
      maxRenderScale: this.settings.resolutionScale,
    });
    this.quality.profile = resolveEffectiveProfile(this.quality.profile, this.settings);
  }

  async _initWebGL() {
    this.ui.setStatus('Initialising WebGL2 renderer');
    await nextFrame();

    const renderer = createRenderer(this.ui.viewport, this.quality.profile);
    this.renderer = renderer;

    this.ui.setStatus('Preparing launch platform');
    await nextFrame();

    this.scene = new DevScene(renderer, this.quality.profile, {
      reducedMotion: this.settings.reducedMotion,
    });
    this.mode = 'webgl';
    this._attachContextEvents(renderer.domElement);
    this._resizeNow();

    const profile = this.quality.profile;
    this.ui.setRendererMode({
      fallback: false,
      modeLabel: 'WebGL2 · Three.js',
      qualityLabel: `${profile.label} · ${profile.targetFps} fps target`,
    });
    this._refreshTelemetry();
  }

  async _initFallback(reason) {
    this.ui.setStatus('Starting Canvas 2D compatibility preview');
    await nextFrame();

    this.fallback = new CanvasFallback(this.ui.fallbackCanvas, {
      reducedMotion: this.settings.reducedMotion,
    });
    this.mode = 'fallback';
    this._resizeNow();

    this.ui.setRendererMode({
      fallback: true,
      modeLabel: 'Canvas 2D',
      qualityLabel: 'Compatibility',
      note: reason,
    });
    this._refreshTelemetry();
  }

  // ---- Event wiring ---------------------------------------------------------

  _bindLifecycle() {
    this.doc.addEventListener('visibilitychange', this._onVisibilityChange);
  }

  _bindPointer() {
    window.addEventListener('pointermove', this._onPointerMove, { passive: true });
    window.addEventListener('pointerleave', this._onPointerReset, { passive: true });
    window.addEventListener('blur', this._onPointerReset);
  }

  _bindFullscreen() {
    this.doc.addEventListener('fullscreenchange', this._onFullscreenChange);
    const supported = Boolean(this.doc.fullscreenEnabled || this.doc.documentElement?.requestFullscreen);
    this.ui.setFullscreen(Boolean(this.doc.fullscreenElement), supported);
  }

  _onFullscreenChange() {
    const supported = Boolean(this.doc.fullscreenEnabled || this.doc.documentElement?.requestFullscreen);
    this.ui.setFullscreen(Boolean(this.doc.fullscreenElement), supported);
    this._onResize();
  }

  _onFullscreen() {
    const supported = Boolean(this.doc.fullscreenEnabled || this.doc.documentElement?.requestFullscreen);
    if (!supported) {
      this.ui.setFullscreen(false, false);
      return;
    }
    try {
      if (this.doc.fullscreenElement) {
        const exit = this.doc.exitFullscreen?.bind(this.doc);
        const result = exit?.();
        if (result && typeof result.catch === 'function') result.catch(() => {});
      } else {
        const request = this.doc.documentElement.requestFullscreen?.bind(this.doc.documentElement);
        const result = request?.();
        if (result && typeof result.catch === 'function') {
          result.catch(() => {
            this.ui.showNotice('Fullscreen request was declined by the browser.', { duration: 3600 });
          });
        }
      }
    } catch {
      this.ui.showNotice('Fullscreen is not available in this browser context.', { duration: 3600 });
    }
  }

  _attachContextEvents(canvas) {
    canvas.addEventListener('webglcontextlost', this._onContextLost, false);
    canvas.addEventListener('webglcontextrestored', this._onContextRestored, false);
  }

  _detachContextEvents() {
    if (!this.renderer) return;
    const canvas = this.renderer.domElement;
    canvas.removeEventListener('webglcontextlost', this._onContextLost, false);
    canvas.removeEventListener('webglcontextrestored', this._onContextRestored, false);
  }

  _onPointerMove(event) {
    if (this.mode !== 'webgl' || !this.scene) return;
    const x = (event.clientX / Math.max(1, window.innerWidth)) * 2 - 1;
    const y = (event.clientY / Math.max(1, window.innerHeight)) * 2 - 1;
    this.scene.setPointer(x, y);
  }

  _onPointerReset() {
    this.scene?.setPointer(0, 0);
  }

  _onContextLost(event) {
    event.preventDefault();
    if (this.contextLost) return;
    this.contextLost = true;
    if (this.game) this.game.scene.environment = null;
    if (this.character) this.character.scene.environment = null;
    this.scene?.releaseProbe();
    if (this.screen === 'playing') this.pauseGame('context');
    this.loop?.stop();
    this.ui.showNotice('Graphics context interrupted. Waiting for the browser to restore rendering…');
  }

  _onContextRestored() {
    const probe = this.scene?.restoreProbe(this.renderer);
    if (this.game) this.game.scene.environment = probe;
    if (this.character) this.character.scene.environment = probe;
    this.contextLost = false;
    this.ui.showNotice('Graphics context restored.', { duration: 2200 });
    if (this.state === 'running' && !this.doc.hidden) {
      this._resizeNow();
      this._resetFrameCounters();
      this.loop?.start();
    }
  }

  _onVisibilityChange() {
    if (this.doc.hidden) {
      // Hidden tabs never keep simulating combat: pause before stopping the loop.
      if (this.screen === 'playing') this.pauseGame('hidden');
      this.loop?.stop();
      return;
    }
    if (this.state === 'running' && !this.contextLost) {
      this._resizeNow();
      this._resetFrameCounters();
      this.loop?.start();
    }
  }

  _onResize() {
    if (this._resizeRaf) return;
    this._resizeRaf = requestAnimationFrame(() => {
      this._resizeRaf = 0;
      if (this.state !== 'running' || this.contextLost) return;
      this._syncTouchMode();
      this._resizeNow();
      this._resetFrameCounters();
      this._refreshTelemetry();
    });
  }

  _resetFrameCounters() {
    this._fpsFrames = 0;
    this._fpsTime = 0;
    this._telemetryClock = 0;
  }

  _resizeNow() {
    const width = Math.max(1, window.innerWidth);
    const height = Math.max(1, window.innerHeight);
    const dpr = window.devicePixelRatio || 1;
    this._viewport = { width, height, dpr };

    if (this.mode === 'webgl' && this.renderer) {
      this._size = applyRendererResolution(this.renderer, this.quality, width, height, dpr);
      if (this.scene) this.scene.resize(width, height);
      if (this.character) this.character.resize(width, height);
      if (this.game) {
        this.game.resize(width, height);
        this.game.effects.setViewportHeight(this.renderer.domElement.height);
      }
    } else if (this.mode === 'fallback' && this.fallback) {
      this.fallback.resize(width, height, dpr);
      this._size = {
        pixelRatio: Math.min(1.5, Math.max(1, dpr)),
        renderWidth: this.fallback.canvas.width,
        renderHeight: this.fallback.canvas.height,
      };
    }
  }

  _applyAdaptiveResolution() {
    if (this.mode !== 'webgl' || !this.renderer) return;
    const { width, height, dpr } = this._viewport;
    this._size = applyRendererResolution(this.renderer, this.quality, width, height, dpr);
    if (this.game) this.game.effects.setViewportHeight(this.renderer.domElement.height);
  }

  // ---- Touch detection ------------------------------------------------------

  _resolveTouchMode() {
    if (this._touchOverride !== undefined) return this._touchOverride;
    if (this.capabilities?.coarsePointer) return true;
    const maxTouch = typeof navigator !== 'undefined' ? Number(navigator.maxTouchPoints) || 0 : 0;
    if (maxTouch <= 0) return false;
    let hoverNone = false;
    try {
      hoverNone = window.matchMedia('(hover: none)').matches;
    } catch {
      hoverNone = false;
    }
    // Hybrid touch laptops keep mouse/keyboard controls; phones and tablets get touch UI.
    return hoverNone || window.innerWidth <= 900;
  }

  _syncTouchMode() {
    if (!this.input) return;
    const next = this._resolveTouchMode();
    if (next === this._touchMode) return;
    this._touchMode = next;
    this.input.setTouchMode(next);
    this.ui.setTouchMode(next);
  }

  // ---- Settings & persistence ----------------------------------------------

  _refreshStorageWarning(announce = false) {
    const warnings = [];
    if (this.settingsStore?.warning) warnings.push(this.settingsStore.warning);
    if (this.saveStore?.warning) warnings.push(this.saveStore.warning);
    const text = warnings.join(' ');
    this.ui.setSettingsWarning(text || null);
    if (announce && text) this.ui.showNotice(text, { duration: 5200 });
  }

  _refreshContinue() {
    const state = progress(this.save || {});
    this.ui.campaign.refresh(state);
    this.ui.setContinue(canContinue(this.save), this.save?.checkpoint || null);
    this.ui.setSuitUnlocked?.(Boolean(state.finalSuit));
  }

  _persistSave(next) {
    const candidate = { ...createEmptySave(), ...next, version: SAVE_VERSION };
    const saved = this.saveStore.save(candidate);
    this.save = saved || candidate;
    this._refreshContinue();
    this._refreshStorageWarning(false);
    return this.save;
  }

  _applyReducedMotion() {
    const reduced = Boolean(this.settings.reducedMotion);
    this.ui.setReducedMotion(reduced);
    if (this.scene) this.scene.reducedMotion = reduced;
    if (this.fallback) this.fallback.reducedMotion = reduced;
    if (this.character) this.character.setReducedMotion(reduced);
    if (this.game) this.game.setReducedMotion(reduced);
  }

  _onSettingChange(key, value) {
    const previous = this.settings[key];
    this.settings = this.settingsStore.save({ ...this.settings, [key]: value });
    this.ui.syncSettings(this.settings);
    this._refreshStorageWarning(false);

    if (key.endsWith('Volume')) {
      this.audio?.setVolumes({
        masterVolume: this.settings.masterVolume,
        sfxVolume: this.settings.sfxVolume,
        ambienceVolume: this.settings.ambienceVolume,
        interfaceVolume: this.settings.interfaceVolume,
        weaponsVolume: this.settings.weaponsVolume,
        characterVolume: this.settings.characterVolume,
        enemiesVolume: this.settings.enemiesVolume,
        aircraftVolume: this.settings.aircraftVolume,
        cinematicsVolume: this.settings.cinematicsVolume,
        dialogueVolume: this.settings.dialogueVolume,
        musicVolume: this.settings.musicVolume,
      });
    }
    if (key === 'attackLayout') { this.input.resetHeld(); this.input.attackLayout = this.settings.attackLayout; }
    if (key === 'reducedMotion') this._applyReducedMotion();
    if (['hudScale','captions','highContrast','reduceFlashes'].includes(key)) this._applyAccessibility();
    if (key === 'suit') {
      if (this.settings.suit === 'mk2' && !progress(this.save || {}).finalSuit) {
        this.settings = this.settingsStore.save({ ...this.settings, suit: 'standard' });
        this.ui.syncSettings(this.settings);
        this.ui.showNotice('The AEGIS-7 MK-II finish is earned by clearing NEXUS PRIME (mission 13).', { duration: 4200 });
      }
      this.game?.setSuit?.(this.settings.suit);
    }
    if (key === 'difficulty') this.game?.setDifficulty?.(this.settings.difficulty);
    if (key === 'avatar') {
      this.character?.setAvatar(this.settings.avatar);
      this.game?.setAvatar?.(this.settings.avatar);
      if (this.screen === 'character') this.ui.campaign.inspection(false, this.settings.avatar);
    }
    if (key === 'resolutionScale' && this.quality.setMaxRenderScale(this.settings.resolutionScale)) {
      this._applyAdaptiveResolution();
    }
    if (key === 'quality') this.options.quality = null;
    const rebuild = ['quality', 'shadowQuality', 'textureQuality', 'environmentDetail', 'antialiasing', 'particleDensity'];
    if (rebuild.includes(key) && previous !== this.settings[key]) this._onQualityPreferenceChanged();
  }

  async _onQualityPreferenceChanged() {
    if (this.mode !== 'webgl') return;
    if (this._qualityRebuilding) {
      this._pendingProfile = true;
      return;
    }
    this._decideQuality();

    this._qualityRebuilding = true;
    try {
      await this._rebuildRenderer();
    } catch (error) {
      console.error('[INCURSION 2227] Quality rebuild failed:', error);
      this._fail(error);
    } finally {
      this._qualityRebuilding = false;
      if (this._pendingProfile && this.state === 'running') {
        this._pendingProfile = false;
        this._onQualityPreferenceChanged();
      }
    }
  }

  /** Swaps the WebGL canvas (antialias differs per tier) and rebuilds live resources. */
  _resetViewportCanvas() {
    const old = this.ui.viewport;
    const next = this.doc.createElement('canvas');
    next.id = 'viewport';
    next.className = 'viewport';
    next.setAttribute('aria-label', old?.getAttribute('aria-label') || 'INCURSION 2227 real-time 3D scene');
    if (old && old.parentNode) old.replaceWith(next);
    else this.ui.app?.prepend(next);
    this.ui.viewport = next;
    this.input?.setCanvas(next);
  }

  async _rebuildRenderer() {
    const prevScreen = this.screen;
    const prevModal = this.ui.activePanel;
    const wasPaused = prevScreen === 'paused';
    const inRun = prevScreen === 'playing' || prevScreen === 'paused';
    const checkpoint = this.game?.waveCheckpoint ? { ...this.game.waveCheckpoint } : null;
    const characterPose = this.character?.poseMode || null;

    this.loop?.stop();
    this._teardownCharacter();
    this._teardownGame();
    this._disposeWebGL();
    this._resetViewportCanvas();
    await this._initWebGL();
    this._resizeNow();

    if (prevScreen === 'character') {
      this._enterCharacter();
      if (characterPose) this.character?.setPose(characterPose);
      this.ui.showNotice('Graphics quality changed. Character viewer rebuilt.', { duration: 3200 });
    } else if (inRun) {
      try {
        this._createGame(checkpoint);
      } catch (error) {
        console.error('[INCURSION 2227] Could not rebuild mission after quality change:', error);
        this._teardownGame();
        this._setScreen('menu');
      }
      if (this.game) {
        if (wasPaused) {
          this.game.setPaused(true);
          this.audio?.setPaused(true);
          this.input?.setEnabled(false);
          this.ui.setPauseReason('quality');
          this._setScreen('paused');
          if (prevModal) this.ui.openPanel(prevModal);
        } else {
          this.ui.setScreen('playing');
          this.screen = 'playing';
          this._resumeIntoPlay();
        }
        this.ui.showNotice(
          'Graphics quality changed — the current wave restarted from its checkpoint.',
          { duration: 4200 },
        );
      }
    } else {
      this._setScreen('menu');
      if (prevModal) this.ui.openPanel(prevModal);
    }

    if (this.state === 'running' && !this.contextLost && !this.doc.hidden) {
      this._resetFrameCounters();
      this.loop?.start();
    }
  }

  // ---- Screens & mission flow ----------------------------------------------

  _setScreen(screen) {
    this.screen = screen;
    this.ui.setScreen(screen);
    if (screen !== 'playing') this.ui.hideCaption?.();
  }

  _enterMenu() {
    this._teardownGame();
    this._teardownCharacter();
    this.input?.setEnabled(false);
    this.audio?.setPaused(false);
    this.audio?.updateDroneHum(false, 0);
    this._refreshContinue();
    this._setScreen('menu');
  }

  _onPlay() {
    if (this.mode !== 'webgl') {
      this.ui.showNotice(
        'FIRST CONTACT needs WebGL2. This browser is showing the Canvas 2D orbital compatibility backdrop only.',
        { duration: 5600 },
      );
      return;
    }
    if(canContinue(this.save) && !window.confirm('Begin at First Contact and replace the current checkpoint? Mission unlocks and records will remain.'))return;
    this._startMission(startPoint(0));
  }

  _onContinue() {
    if (this.mode !== 'webgl') return;
    if (!canContinue(this.save)) {
      this._refreshContinue();
      this.ui.showNotice('No valid unfinished checkpoint is stored in this browser.', { duration: 3600 });
      return;
    }
    this._startMission({ ...this.save.checkpoint });
  }

  _startMission(checkpoint) {
    this.audio?.unlock();
    this._syncTouchMode();
    this._teardownCharacter();
    this._teardownGame();
    try {
      this._createGame(checkpoint);
    } catch (error) {
      console.error('[INCURSION 2227] Mission start failed:', error);
      this._teardownGame();
      this._enterMenu();
      this.ui.showNotice(
        'The mission could not start on this device. Try Low graphics quality or a WebGL2-capable browser.',
        { duration: 6000 },
      );
      return;
    }
    this._resumeIntoPlay();
  }

  _createGame(checkpoint) {
    const chapter = checkpoint?.chapter ?? 0;
    const kind = missionFor(chapter)?.kind || 'ground';
    const Session = kind === 'flight' ? FlightSession
      : kind === 'orbital' ? OrbitalSession
        : kind === 'space' ? SpaceSession
          : kind === 'stabilise' ? StabiliseSession
            : GameSession;
    this.game = new Session(this.renderer, this.quality.profile, {
      chapter,
      environment: this.scene?.environment,
      input: this.input,
      audio: this.audio,
      settings: this.settings,
      getSettings: () => this.settings,
      onShoulderChange: (side) => this._onSettingChange('shoulderSide', side),
      reducedMotion: this.settings.reducedMotion,
      checkpoint: checkpoint || null,
      onWaveStart: (info) => this._onWaveStart(info),
      onWaveClear: (info) => this._onWaveClear(info),
      onCheckpoint: (cp) => this._onCheckpoint(cp),
      onResult: (result, meta) => this._handleResult(result, meta),
      onRadio: (line) => this._onRadio(line),
    });
    this.game.resize(this._viewport.width, this._viewport.height);
  }

  _onRadio(line) {
    if (!line) return;
    this.audio?.radioCue();
    this.ui.showCaption?.(line);
  }

  _applyAccessibility() {
    this.ui.app.classList.toggle('high-contrast', this.settings.highContrast);
    this.ui.app.classList.toggle('reduce-flashes', this.settings.reduceFlashes);
    this.ui.setHudScale?.(this.settings.hudScale);
    this.ui.setCaptions?.(this.settings.captions);
  }

  /** Shared hand-off from pause/results/start into live simulation. */
  _resumeIntoPlay() {
    if (!this.game) return;
    this.audio?.unlock();
    this.audio?.setPaused(false);
    this.game.setPaused(false);
    this._setScreen('playing');
    this.input?.resetHeld();
    this.input?.setEnabled(true);
    this._resetFrameCounters();
    if (this.input && !this.input.touchMode) this.input.requestPointerLock();
  }

  _onWaveStart(info) {
    this.ui.showBanner({
      kicker: `${info.label} / ${String(info.count).padStart(2, '0')}`,
      title: info.title,
      copy: info.brief,
      tone: 'wave',
      duration: 2900,
    });
  }

  _onWaveClear(info) {
    if(this.game.chapter && !info.victory)return;
    if (info.victory) {
      const next = CHAPTERS[this.game.chapter + 1];
      this.ui.showBanner({
        kicker: 'Final wave neutralised',
        title: 'Sector secure',
        copy: next ? 'Next mission · ' + next : 'Campaign complete',
        tone: 'clear',
        duration: 1400,
      });
    } else {
      this.ui.showBanner({
        kicker: 'Sector clear',
        title: 'Next wave inbound',
        copy: 'Re-arm and hold the plaza.',
        tone: 'clear',
        duration: 1900,
      });
    }
  }

  _onCheckpoint(checkpoint) {
    const base = this.save || createEmptySave();
    this._persistSave({
      ...base,
      version: SAVE_VERSION,
      completed: false,
      checkpoint: { ...checkpoint },
    });
  }

  _handleResult(result, meta) {
    const prev = this.save || createEmptySave();
    const summary = {
      outcome: result.outcome,
      timeSeconds: result.timeSeconds,
      enemiesDefeated: result.enemiesDefeated,
      healthRemaining: result.healthRemaining,
      score: result.score,
    };
    const chapter=this.game.chapter;
    const victory=result.outcome==='victory';
    const next= victory ? recordVictory(prev,chapter,result.score) :
      {...prev,completed:false,checkpoint:meta.checkpoint||prev.checkpoint};
    this._persistSave({...next,lastResult:summary});
    if(victory && chapter<CHAPTERS.length-1){
      this.transition=next.checkpoint;
      return;
    }
    const storageAvailable = Boolean(this.saveStore?.available && !this.saveStore.warning);

    this.input?.setEnabled(false);
    this.audio?.setPaused(false);
    this.ui.showResult(result, {
      ...meta,
      chapter,
      kind: result.kind || this.game.mission?.kind || missionFor(chapter)?.kind || 'ground',
      totalEnemies: this.game.mission?.totalEnemies || this.game.totalEnemies || 5,
      bestScore: this.save.bestScore,
      storageAvailable,
    });
    this._setScreen('result');
    this.ui.focusPrimary('result');
  }

  // ---- Pause / resume / retry / reply ---------------------------------------

  pauseGame(reason = 'pause') {
    if (this.screen !== 'playing' || !this.game) return;
    this.game.setPaused(true);
    this.input?.setEnabled(false);
    this.audio?.setPaused(true);
    this.ui.setPauseReason(reason);
    this._setScreen('paused');
    this.ui.focusPrimary('paused');
  }

  resumeGame() {
    if (this.screen !== 'paused' || !this.game) return;
    this._resumeIntoPlay();
  }

  _restartCheckpoint() {
    if (!this.game || this.mode !== 'webgl') return;
    this.game.retryCheckpoint();
    this._resumeIntoPlay();
  }

  _replayMission() {
    if (!this.game || this.mode !== 'webgl') return;
    if (this.game.chapter === CHAPTERS.length - 1 && this.save?.completed) {
      this._startMission(startPoint(0));
      return;
    }
    this.game.restartMission();
    this._resumeIntoPlay();
  }

  _retryFromResult() {
    if (!this.game || this.mode !== 'webgl') return;
    this.game.retryCheckpoint();
    this._resumeIntoPlay();
  }

  _returnToMenu() {
    this.audio?.setPaused(false);
    this._enterMenu();
  }

  // ---- Character inspection -----------------------------------------

  _enterCharacter(aircraft=false) {
    if (this.mode !== 'webgl') {
      this._enterMenu();
      this.ui.showNotice(
        'Character inspection needs WebGL2 and is unavailable in Canvas 2D compatibility mode.',
        { duration: 5600 },
      );
      return;
    }
    this._teardownGame();
    this._teardownCharacter();
    this.input?.setEnabled(false);
    this.audio?.setPaused(false);
    this.ui.campaign.inspection(aircraft, aircraft ? 'aegis' : this.settings.avatar);
    const Viewer=aircraft ? AircraftViewer : CharacterViewer;
    this.character = new Viewer(this.renderer, this.quality.profile, {
      environment: this.scene?.environment,
      reducedMotion: this.settings.reducedMotion,
      avatar: aircraft ? 'aegis' : this.settings.avatar,
    });
    this.character.resize(this._viewport.width, this._viewport.height);
    this.ui.setCharacterState({ view: 'quarter', pose: 'idle', distance: this.character.distance });
    this._setScreen('character');
    this.ui.focusPrimary('character');
  }

  _exitCharacter() {
    this._teardownCharacter();
    this._enterMenu();
  }

  // ---- Resource teardown -----------------------------------------------------

  _teardownGame() {
    this.input?.setEnabled(false);
    this.input?.resetHeld();
    if (this.game) {
      try {
        this.game.dispose();
      } catch (error) {
        console.warn('[INCURSION 2227] Game session disposal issue:', error);
      }
      this.game = null;
    }
    this.audio?.updateDroneHum(false, 0);
  }

  _teardownCharacter() {
    if (!this.character) return;
    try {
      this.character.dispose();
    } catch (error) {
      console.warn('[INCURSION 2227] Character viewer disposal issue:', error);
    }
    this.character = null;
  }

  // ---- Frame loop ------------------------------------------------------------

  _onFrame(dt, _now) {
    if (this.state !== 'running' || this.contextLost || this._qualityRebuilding) return;

    try {
      this.renderer?.info.reset();
      this._elapsed += dt;
      let renderedWhat = 'backdrop';

      if (this.screen === 'character' && this.character && this.renderer) {
        this.character.update(dt);
        this.character.render(this.renderer);
        renderedWhat = 'character';
      } else if (
        (this.screen === 'playing' || this.screen === 'paused' || this.screen === 'result') &&
        this.game
      ) {
        if (this.screen === 'playing') {
          this.input.invertY = this.settings.invertY;
          this.input.pollPad(dt);
          this.audio?.score(dt, this.game.chapter, (this.game.f?.hull ?? this.game.player?.health) < 35);
          this.game.update(dt);
          if(this.transition){
            const next=this.transition;this.transition=null;
            this._startMission(next);
            return;
          }
          if (this.game?.resultOutcome && this.ui.banner && !this.ui.banner.hidden) this.ui.hideBanner();
          if (this.screen === 'playing') this.ui.updateHud(this.game.getHudState());
        }
        this.renderer.render(this.game.scene, this.game.camera);
        renderedWhat = 'mission';
      } else if (this.mode === 'webgl' && this.renderer && this.scene) {
        this.scene.update(dt, this._elapsed);
        this.scene.render(this.renderer);
      } else if (this.mode === 'fallback' && this.fallback) {
        this.fallback.update(dt);
        this.fallback.render();
        renderedWhat = 'fallback';
      }

      if (this.mode === 'webgl' && this.quality.recordFrame(dt)) {
        this._applyAdaptiveResolution();
      }

      if (dt > 0) {
        this._fpsFrames += 1;
        this._fpsTime += dt;
        this._telemetryClock += dt;
        this._debugClock += dt;
        if (this._fpsTime >= 0.5) {
          this._displayFps = this._fpsFrames / this._fpsTime;
          this._fpsFrames = 0;
          this._fpsTime = 0;
        }
        if (this._telemetryClock >= 0.55) {
          this._telemetryClock = 0;
          this._refreshTelemetry();
        }
        if (this.options.debug === 'stats' && this._debugClock >= 0.2) {
          this._debugClock = 0;
          this._refreshDebugReadout(renderedWhat);
        }
      }
    } catch (error) {
      this._fail(error);
    }
  }

  _refreshTelemetry() {
    if (!this.ui) return;
    const resolution = this._size ? `${this._size.renderWidth} × ${this._size.renderHeight}` : '—';
    this.ui.updateTelemetry({ resolution, fps: this._displayFps });
  }

  _refreshDebugReadout(renderedWhat) {
    const fps = this._displayFps ? `${Math.round(this._displayFps)} fps` : 'measuring';
    const res = this._size ? `${this._size.renderWidth}×${this._size.renderHeight}` : '—';
    const lines = [
      `${fps} · ${res} · tier ${this.quality.tier} · scale ${this.quality.renderScale.toFixed(2)} · ${renderedWhat}`,
    ];
    if (this.game && (this.screen === 'playing' || this.screen === 'paused' || this.screen === 'result')) {
      const info = this.game.getDebugInfo();
      lines.push(`wave ${info.wave} · ${info.sim}`);
      lines.push(`player ${info.player}`);
      lines.push(`vitals ${info.hp}`);
    }
    this.ui.setDebugReadout(lines);
  }

  _disposeWebGL() {
    this._detachContextEvents();
    if (this.scene) {
      try {
        this.scene.dispose();
      } catch (error) {
        console.warn('[INCURSION 2227] Backdrop disposal issue:', error);
      }
      this.scene = null;
    }
    if (this.renderer) {
      const renderer = this.renderer;
      this.renderer = null;
      try {
        renderer.dispose();
        renderer.forceContextLoss();
      } catch {
        // Context may already be gone.
      }
    }
    this.mode = 'none';
  }

  _fail(error) {
    if (this.state === 'error') return;
    this.state = 'error';
    this.loop?.stop();
    console.error('[INCURSION 2227] Application error:', error);
    const name = error && error.name ? String(error.name) : '';
    const message = String(error?.message || '');
    const friendly =
      name === 'RendererUnavailableError' || /Canvas 2D|WebGL2|context/i.test(message)
        ? 'This browser could not start the WebGL2 renderer or the Canvas 2D fallback. Update the browser or enable hardware acceleration, then reload.'
        : 'An unexpected error interrupted the game. Reload to try again.';
    this.ui?.showError(friendly);
  }
}
