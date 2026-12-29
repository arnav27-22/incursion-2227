import { CampaignUI } from './CampaignUI.js';
import { CHAPTERS, LIMITS } from '../game/Campaign.js';
import { RADIO_LINES, RADIO_SPEAKERS } from '../game/Radio.js';
/**
 * INCURSION 2227 — DOM controller for menus, HUD, overlays and panels.
 * All markup lookups and event bindings live here; App owns game state and
 * passes snapshots into updateHud()/showResult(). No game logic is evaluated
 * in this module beyond formatting what App provides.
 */
import {
  MISSION_WAVES,
  formatMissionTime,
  totalEnemiesInWaves,
} from '../game/Mission.js';

const DEFAULT_COPY = Object.freeze({
  eyebrow: 'Mission 01   /   First Contact',
  note: '',
});

const PANELS = Object.freeze({
  missions:{title:'Mission select',kicker:'Campaign archive'},
  story: { kicker: 'Campaign archive', title: 'Story Archive' },
  settings: { kicker: 'System', title: 'Settings' },
  controls: { kicker: 'Field manual', title: 'Controls' },
  intel: { kicker: 'Mission dossier', title: 'Mission Intel' },
  credits: { kicker: 'Project record', title: 'Credits' },
});

const VICTORY_SUBTITLES = Object.freeze({
  0: 'All hostile drones neutralised. Meridian HQ holds.',
  1: 'The district grid is back online. The transit line leads to Fallen District.',
  2: 'The Titan is down and the service unit is clear. The launch base is open.',
  3: 'ATLAS-9 is destroyed. STRATOS-X1 is ready to launch.',
  9: 'AEGIS-7 is home — in a rebuilt Meridian with newer machines.',
  10: 'The Neon Citadel falls. NEXUS PRIME is retreating to its core.',
  11: 'Ghost Protocol is cut. The citadel core is open.',
});

const PAUSE_COPY = Object.freeze({
  hidden: 'AEGIS-7 auto-paused when the tab was hidden. Resume when you return.',
  context: 'The graphics context was interrupted. Resume once rendering has recovered.',
  pointerlock: 'The mouse was released. Resume to recapture it, or keep dragging to look around.',
  quality: 'Graphics settings were rebuilt. Resume when ready.',
  default: 'AEGIS-7 is holding position. Resume when ready — the mission is not saved while paused.',
});

function formatPreciseTime(seconds) {
  const safe = Math.max(0, Number(seconds) || 0);
  const whole = Math.floor(safe);
  const tenths = Math.floor((safe - whole) * 10);
  return `${formatMissionTime(whole)}.${tenths}`;
}

export class PreviewUI {
  constructor(doc = document, handlers = {}) {
    this.doc = doc;
    this.h = handlers;
    this.app = doc.getElementById('app');
    this.viewport = doc.getElementById('viewport');
    this.fallbackCanvas = doc.getElementById('fallback-canvas');
    this.loader = doc.getElementById('loader');
    this.loaderStatus = doc.getElementById('loader-status');
    this.errorPanel = doc.getElementById('error-panel');
    this.errorMessage = doc.getElementById('error-message');
    this.retryButton = doc.getElementById('retry-button');
    this.toast = doc.getElementById('toast');

    // Menu and panels.
    this.menu = doc.getElementById('menu');
    this.eyebrow = doc.getElementById('hero-eyebrow');
    this.note = doc.getElementById('preview-note');
    this.btnPlay = doc.getElementById('btn-play');
    this.btnContinue = doc.getElementById('btn-continue');
    this.continueNote = doc.getElementById('continue-note');
    this.modal = doc.getElementById('modal');
    this.modalPanel = this.modal?.querySelector('.modal-panel') || null;
    this.modalKicker = doc.getElementById('modal-kicker');
    this.modalTitle = doc.getElementById('modal-title');
    this.btnModalClose = doc.getElementById('btn-modal-close');
    this.panels = new Map();
    for (const panel of doc.querySelectorAll('.panel[data-panel]')) {
      this.panels.set(panel.dataset.panel, panel);
    }
    this.settingsWarning = doc.getElementById('settings-warning');
    this.btnFullscreen = doc.getElementById('btn-fullscreen');

    // Settings controls.
    this.settingQuality = doc.getElementById('setting-quality');
    this.settingMaster = doc.getElementById('setting-master');
    this.settingSfx = doc.getElementById('setting-sfx');
    this.settingSensitivity = doc.getElementById('setting-sensitivity');
    this.settingShake = doc.getElementById('setting-shake');
    this.settingReducedMotion = doc.getElementById('setting-reduced-motion');
    this.settingAimAssist = doc.getElementById('setting-aim-assist');
    this.invertY = doc.getElementById('setting-invertY');
    this.highContrast = doc.getElementById('setting-highContrast');
    this.reduceFlashes = doc.getElementById('setting-reduceFlashes');
    this.settingCaptions = doc.getElementById('setting-captions');
    this.settingSuit = doc.getElementById('setting-suit');
    this.outMaster = doc.getElementById('setting-master-value');
    this.outSfx = doc.getElementById('setting-sfx-value');
    this.outSensitivity = doc.getElementById('setting-sensitivity-value');

    // HUD.
    this.hud = doc.getElementById('hud');
    this.hudObjective = doc.getElementById('hud-objective');
    this.hudWave = doc.getElementById('hud-wave');
    this.hudEnemies = doc.getElementById('hud-enemies');
    this.hudTime = doc.getElementById('hud-time');
    this.btnPause = doc.getElementById('btn-pause');
    this.banner = doc.getElementById('wave-banner');
    this.bannerKicker = doc.getElementById('wave-banner-kicker');
    this.bannerTitle = doc.getElementById('wave-banner-title');
    this.bannerCopy = doc.getElementById('wave-banner-copy');
    this.radioCaptions = doc.getElementById('radio-captions');
    this.radioWho = doc.getElementById('radio-captions-who');
    this.radioText = doc.getElementById('radio-captions-text');
    this.storyList = doc.getElementById('story-list');
    this.crosshair = doc.getElementById('crosshair');
    this.damageIndicators = doc.getElementById('damage-indicators');
    this.damageArrows = new Map();
    if (this.damageIndicators) {
      for (const arrow of this.damageIndicators.querySelectorAll('[data-dir]')) {
        this.damageArrows.set(arrow.dataset.dir, arrow);
      }
    }
    this.vitalHealth = doc.getElementById('vital-health');
    this.vitalShield = doc.getElementById('vital-shield');
    this.vitalEnergy = doc.getElementById('vital-energy');
    this.hudHealthValue = doc.getElementById('hud-health-value');
    this.vitalHealthLabel = doc.getElementById('vital-health-label');
    this.hudHostilesLabel = doc.getElementById('hud-hostiles-label');
    this.hudHealthFill = doc.getElementById('hud-health-fill');
    this.hudShieldValue = doc.getElementById('hud-shield-value');
    this.hudShieldFill = doc.getElementById('hud-shield-fill');
    this.hudShieldState = doc.getElementById('hud-shield-state');
    this.hudEnergyValue = doc.getElementById('hud-energy-value');
    this.hudEnergyFill = doc.getElementById('hud-energy-fill');
    this.ability = doc.getElementById('ability-shockwave');
    this.hudAbilityCd = doc.getElementById('hud-ability-cd');
    this.hudAbilityFill = doc.getElementById('hud-ability-fill');
    this.hudTip = doc.getElementById('hud-tip');
    this.pointerHint = doc.getElementById('pointer-hint');
    this.touchShockButton = doc.getElementById('btn-shockwave');
    this.touchShieldButton = doc.getElementById('btn-shield');
    this.touchShockCd = doc.getElementById('touch-shock-cd');
    this.touchShieldState = doc.getElementById('touch-shield-state');

    // Overlays.
    this.pauseMenu = doc.getElementById('pause-menu');
    this.pauseCopy = doc.getElementById('pause-copy');
    this.btnResume = doc.getElementById('btn-resume');
    this.btnPauseSettings = doc.getElementById('btn-pause-settings');
    this.btnPauseRestart = doc.getElementById('btn-pause-restart');
    this.btnPauseMenu = doc.getElementById('btn-pause-menu');
    this.results = doc.getElementById('results');
    this.resultKicker = doc.getElementById('result-kicker');
    this.resultTitle = doc.getElementById('result-title');
    this.resultSubtitle = doc.getElementById('result-subtitle');
    this.resultTime = doc.getElementById('result-time');
    this.resultEnemies = doc.getElementById('result-enemies');
    this.resultEnemiesLabel = doc.getElementById('result-enemies-label');
    this.resultHealthLabel = doc.getElementById('result-health-label');
    this.resultHealth = doc.getElementById('result-health');
    this.resultScore = doc.getElementById('result-score');
    this.resultBreakdown = doc.getElementById('result-breakdown');
    this.resultSave = doc.getElementById('result-save');
    this.btnReplay = doc.getElementById('btn-replay');
    this.btnRetry = doc.getElementById('btn-retry');
    this.btnResultMenu = doc.getElementById('btn-result-menu');
    this.characterPanel = doc.getElementById('character-panel');
    this.btnCharacterExit = doc.getElementById('btn-character-exit');

    // Debug telemetry.
    this.telemetry = {
      mode: doc.getElementById('telemetry-mode'),
      quality: doc.getElementById('telemetry-quality'),
      resolution: doc.getElementById('telemetry-resolution'),
      fps: doc.getElementById('telemetry-fps'),
    };
    this.telemetryDock = doc.getElementById('telemetry');
    this.debugReadout = doc.getElementById('debug-readout');

    this._cache = new Map();
    this._styles = new Map();
    this._classes = new Map();
    this._hidden = new Map();
    this._toastTimer = 0;
    this._loaderTimer = 0;
    this._bannerTimer = 0;
    this._captionTimer = 0;
    this._captionsEnabled = true;
    this.hudScale = 1;
    this.screen = 'boot';
    this.activePanel = null;
    this._modalOpener = null;
    this.pointerLocked = false;
    this.touchMode = false;

    if (!this.app || !this.loader || !this.errorPanel) {
      throw new Error('Preview UI markup is incomplete.');
    }

    this._bind();
  }

  // ---- Bindings -------------------------------------------------------------

  _bind() {
    const doc = this.doc;
    this.retryButton?.addEventListener('click', () => window.location.reload());

    this.campaign=new CampaignUI(doc,this.h);
    const menuClick = (el, fn, sound = 'menu') => {
      el?.addEventListener('click', () => {
        this._sound(sound);
        fn();
      });
    };
    menuClick(doc.getElementById('btn-inspect'), () => this.h.onCharacterEnter?.());
    this.menu.addEventListener('keydown', (event) => {
      if (!['ArrowUp', 'ArrowDown'].includes(event.key)) return;
      const items = [...this.menu.querySelectorAll('.menu-item:not([hidden])')];
      const index = items.indexOf(event.target);
      if (index < 0) return;
      event.preventDefault();
      const delta = event.key === 'ArrowUp' ? -1 : 1;
      items[(index + delta + items.length) % items.length].focus();
    });
    menuClick(this.btnPlay, () => this.h.onPlay?.(), 'menu');
    menuClick(this.btnContinue, () => this.h.onContinue?.(), 'menu');
    for (const button of doc.querySelectorAll('[data-open-panel]')) {
      menuClick(button, () => this.openPanel(button.dataset.openPanel), 'menu');
    }

    // Modal.
    this.btnModalClose?.addEventListener('click', () => {
      this._sound('ui');
      this.closeModal();
    });
    this.modal?.querySelector('[data-close-modal]')?.addEventListener('click', () => {
      this._sound('ui');
      this.closeModal();
    });
    doc.defaultView?.addEventListener('keydown', (event) => {
      if (event.key !== 'Escape') return;
      if (this.activePanel) {
        event.preventDefault();
        this.closeModal();
        return;
      }
      if (this.screen === 'character') {
        event.preventDefault();
        this.h.onCharacterExit?.();
        doc.getElementById('btn-inspect').focus();
        return;
      }
      // Escape while paused resumes play; while playing it is handled by Input (pause).
      if (this.screen === 'paused' && this.pauseMenu && !this.pauseMenu.hidden) {
        event.preventDefault();
        this._sound('ui');
        this.h.onResume?.();
      }
    });

    // Settings controls.
    const range = (el, key, format) => {
      if (!el) return;
      el.addEventListener('input', () => {
        const value = Number(el.value);
        format(value);
        this.h.onSettingChange?.(key, value);
      });
      el.addEventListener('change', () => this._sound('ui'));
    };
    this.extraSettings = doc.querySelectorAll('[data-setting]');
    for (const control of this.extraSettings) {
      const key = control.dataset.setting;
      if (control.type === 'range') {
        range(control, key, () => {});
      } else {
        control.addEventListener('change', () => {
          this._sound('ui');
          this.h.onSettingChange?.(key, control.value);
        });
      }
    }
    range(this.settingMaster, 'masterVolume', (value) => {
      if (this.outMaster) this.outMaster.textContent = `${Math.round(value * 100)}%`;
    });
    range(this.settingSfx, 'sfxVolume', (value) => {
      if (this.outSfx) this.outSfx.textContent = `${Math.round(value * 100)}%`;
    });
    range(this.settingSensitivity, 'mouseSensitivity', (value) => {
      if (this.outSensitivity) this.outSensitivity.textContent = `${value.toFixed(2)}×`;
    });
    this.settingQuality?.addEventListener('change', () => {
      this._sound('ui');
      this.h.onSettingChange?.('quality', this.settingQuality.value);
    });
    const toggle = (el, key) => {
      el?.addEventListener('change', () => {
        this._sound('ui');
        this.h.onSettingChange?.(key, Boolean(el.checked));
      });
    };
    toggle(this.settingShake, 'cameraShake');
    toggle(this.settingReducedMotion, 'reducedMotion');
    toggle(this.settingAimAssist, 'touchAimAssist');
    toggle(this.invertY, 'invertY');
    toggle(this.highContrast, 'highContrast');
    toggle(this.reduceFlashes, 'reduceFlashes');
    toggle(this.settingCaptions, 'captions');
    this._renderStory();
    this.btnFullscreen?.addEventListener('click', () => {
      this._sound('ui');
      this.h.onFullscreen?.();
    });

    // Pause overlay.
    this.btnPause?.addEventListener('click', () => {
      this._sound('ui');
      this.h.onPause?.('button');
    });
    menuClick(this.btnResume, () => this.h.onResume?.(), 'ui');
    menuClick(this.btnPauseSettings, () => this.openPanel('settings'), 'ui');
    menuClick(this.btnPauseRestart, () => this.h.onRestartCheckpoint?.(), 'ui');
    menuClick(this.btnPauseMenu, () => this.h.onPauseMenu?.(), 'ui');

    // Results.
    menuClick(this.btnReplay, () => this.h.onReplay?.(), 'ui');
    menuClick(this.btnRetry, () => this.h.onRetry?.(), 'ui');
    menuClick(this.btnResultMenu, () => this.h.onResultMenu?.(), 'ui');

    // Character inspection.
    this.distance = doc.getElementById('inspection-distance');
    this.distance.addEventListener('input', () => this.h.onCharacterDistance?.(this.distance.value));
    for (const button of this.characterPanel.querySelectorAll('[data-material]')) {
      menuClick(button, () => {
        this._setActiveChip('data-material', button.dataset.material);
        this.h.onCharacterMaterial?.(button.dataset.material);
      }, 'ui');
    }
    for (const button of this.characterPanel.querySelectorAll('[data-focus]')) {
      menuClick(button, () => {
        const focus = button.dataset.focus;
        this._setActiveChip('data-focus', focus);
        if (focus === 'weapon') {
          this._setActiveChip('data-pose', null);
          this._setActiveChip('data-view', 'right');
          this.h.onCharacterView?.('right');
        } else if (!this.characterPanel.querySelector('[data-pose].is-active')) {
          this._setActiveChip('data-pose', 'idle');
        }
        this.h.onCharacterFocus?.(focus);
      }, 'ui');
    }
    for (const button of this.characterPanel?.querySelectorAll('[data-view]') || []) {
      button.addEventListener('click', () => {
        this._sound('ui');
        this._setActiveChip('data-view', button.dataset.view);
        this.h.onCharacterView?.(button.dataset.view);
      });
    }
    for (const button of this.characterPanel?.querySelectorAll('[data-pose]') || []) {
      button.addEventListener('click', () => {
        this._sound('ui');
        if (this.characterPanel.querySelector('[data-focus="weapon"].is-active')) {
          this._setActiveChip('data-focus', 'full');
        }
        this._setActiveChip('data-pose', button.dataset.pose);
        this.h.onCharacterPose?.(button.dataset.pose);
      });
    }
    menuClick(this.btnCharacterExit, () => this.h.onCharacterExit?.(), 'ui');
  }

  _sound(kind) {
    this.h.onSound?.(kind);
  }

  // ---- Boot / status / errors ----------------------------------------------

  setStatus(message) {
    if (this.loaderStatus) this.loaderStatus.textContent = message;
  }

  setRendererMode({ fallback = false, modeLabel, qualityLabel, note = null }) {
    this.app.classList.toggle('is-fallback', fallback);
    this.doc.getElementById('btn-inspect').hidden = fallback;
    this.doc.getElementById('btn-aircraft').hidden=fallback;
    this.doc.getElementById('btn-missions').hidden=fallback;
    if (this.viewport) this.viewport.hidden = fallback;
    if (this.fallbackCanvas) this.fallbackCanvas.hidden = !fallback;

    if (this.eyebrow) {
      this.eyebrow.textContent = fallback ? 'Compatibility mode · Canvas 2D' : DEFAULT_COPY.eyebrow;
    }
    if (this.note) {
      this.note.textContent = fallback
        ? `${note} The 3D mission requires a WebGL2-capable browser, so PLAY GAME is unavailable in this compatibility mode.`
        : DEFAULT_COPY.note;
    }
    if (this.btnPlay) {
      this.btnPlay.classList.toggle('is-unavailable', fallback);
      if (fallback) this.btnPlay.setAttribute('aria-disabled', 'true');
      else this.btnPlay.removeAttribute('aria-disabled');
    }
    if (fallback) {
      this.btnContinue.hidden = true;
    }

    this._setTelemetry('mode', modeLabel);
    this._setTelemetry('quality', qualityLabel);
  }

  updateTelemetry({ resolution = null, fps = null } = {}) {
    if (resolution !== null) this._setTelemetry('resolution', resolution);
    if (fps !== null) {
      this._setTelemetry('fps', fps === undefined || fps === null ? 'Measuring' : `${Math.round(fps)} fps`);
    }
  }

  _setTelemetry(key, value) {
    const element = this.telemetry[key];
    if (!element) return;
    const text = String(value);
    if (this._cache.get(element) === text) return;
    this._cache.set(element, text);
    element.textContent = text;
  }

  setDebugVisible(visible) {
    if (this.telemetryDock) this.telemetryDock.hidden = !visible;
    if (!visible && this.debugReadout) this.debugReadout.hidden = true;
    this._debugVisible = Boolean(visible);
  }

  setDebugReadout(lines) {
    if (!this.debugReadout || !this._debugVisible) return;
    const text = Array.isArray(lines) ? lines.join('\n') : String(lines || '');
    if (!text) {
      this.debugReadout.hidden = true;
      return;
    }
    this.debugReadout.hidden = false;
    if (this._cache.get(this.debugReadout) === text) return;
    this._cache.set(this.debugReadout, text);
    this.debugReadout.textContent = text;
  }

  markReady() {
    this.app.dataset.state = 'ready';
    this.app.setAttribute('aria-busy', 'false');
    this.loader.setAttribute('aria-hidden', 'true');
    window.clearTimeout(this._loaderTimer);
    this._loaderTimer = window.setTimeout(() => {
      if (this.app.dataset.state === 'ready') this.loader.hidden = true;
    }, 520);
  }

  showNotice(message, { duration = 0 } = {}) {
    if (!this.toast) return;
    window.clearTimeout(this._toastTimer);
    this.toast.textContent = message;
    this.toast.hidden = false;
    if (duration > 0) {
      this._toastTimer = window.setTimeout(() => {
        this.toast.hidden = true;
      }, duration);
    }
  }

  hideNotice() {
    if (!this.toast) return;
    window.clearTimeout(this._toastTimer);
    this.toast.hidden = true;
  }

  showError(message) {
    window.clearTimeout(this._loaderTimer);
    window.clearTimeout(this._toastTimer);
    this.app.dataset.state = 'error';
    this.app.setAttribute('aria-busy', 'false');
    this.app.dataset.screen = 'error';
    this.loader.hidden = true;
    if (this.toast) this.toast.hidden = true;
    for (const layer of [this.menu, this.hud, this.pauseMenu, this.results, this.modal, this.characterPanel]) {
      if (layer) layer.hidden = true;
    }
    this.errorMessage.textContent = message;
    this.errorPanel.hidden = false;
    this.retryButton?.focus({ preventScroll: true });
  }

  // ---- Screen switching -----------------------------------------------------

  setScreen(screen) {
    this.screen = screen;
    this.app.dataset.screen = screen;
    if (this.menu) this.menu.hidden = screen !== 'menu';
    if (this.hud) this.hud.hidden = !(screen === 'playing' || screen === 'paused');
    if (this.pauseMenu) this.pauseMenu.hidden = screen !== 'paused';
    if (this.results) this.results.hidden = screen !== 'result';
    if (this.characterPanel) this.characterPanel.hidden = screen !== 'character';
    if (screen !== 'menu' && screen !== 'paused') this.closeModal({ restoreFocus: false });
    if (screen !== 'playing') {
      this.hideBanner();
      this.hideCaption();
    }
    if (screen === 'menu') this.hideBanner();
    if (screen === 'playing') this.blurActive();
  }

  setTouchMode(enabled) {
    this.touchMode = Boolean(enabled);
    this.app.classList.toggle('is-touch', this.touchMode);
  }

  setReducedMotion(enabled) {
    this.app.classList.toggle('is-reduced-motion', Boolean(enabled));
  }

  setPointerLocked(locked) {
    this.pointerLocked = Boolean(locked);
  }

  // ---- Accessibility (Phase 6): HUD scale, radio captions, story archive ----

  setHudScale(scale) {
    const value = Math.max(0.85, Math.min(1.25, Number(scale) || 1));
    this.hudScale = value;
    this.app?.style.setProperty('--hud-scale', value.toFixed(2));
  }

  setCaptions(enabled) {
    this._captionsEnabled = Boolean(enabled);
    if (!this._captionsEnabled) this.hideCaption();
  }

  showCaption(line) {
    if (!line || !this._captionsEnabled || !this.radioCaptions) return;
    const who = typeof line === 'string' ? '' : String(line.who || '');
    const text = typeof line === 'string' ? line : String(line.text || '');
    if (!text) return;
    window.clearTimeout(this._captionTimer);
    this._setText(this.radioWho, who);
    this._setText(this.radioText, text);
    if (this.radioWho) this.radioWho.hidden = !who;
    this._setHidden(this.radioCaptions, false);
    this._captionTimer = window.setTimeout(() => {
      this.hideCaption();
    }, 4600);
  }

  hideCaption() {
    window.clearTimeout(this._captionTimer);
    this._setHidden(this.radioCaptions, true);
  }

  _renderStory() {
    if (!this.storyList) return;
    const entries = [];
    CHAPTERS.forEach((name, chapter) => {
      const lines = RADIO_LINES[chapter] || [];
      if (!lines.length) return;
      const article = this.doc.createElement('article');
      article.className = 'story-entry';
      const title = this.doc.createElement('h3');
      title.textContent = `${String(chapter + 1).padStart(2, '0')} · ${name}`;
      article.append(title);
      for (const line of lines) {
        const p = this.doc.createElement('p');
        const who = this.doc.createElement('span');
        who.className = 'story-who';
        who.textContent = `${RADIO_SPEAKERS[line.who] || line.who}: `;
        p.append(who, this.doc.createTextNode(line.text));
        article.append(p);
      }
      entries.push(article);
    });
    this.storyList.replaceChildren(...entries);
  }

  setSuitUnlocked(unlocked) {
    const option = this.settingSuit?.querySelector('option[value="mk2"]');
    if (option) option.disabled = !unlocked;
  }

  blurActive() {
    const active = this.doc.activeElement;
    if (!active || active === this.doc.body) return;
    if (typeof active.blur === 'function') active.blur();
  }

  focusPrimary(screen) {
    const focus = (element) => {
      if (element && !element.hidden) {
        try {
          element.focus({ preventScroll: true });
        } catch {
          // Older browsers may not accept the options bag.
        }
      }
    };
    if (screen === 'paused') focus(this.btnResume);
    else if (screen === 'result') focus(this.btnReplay?.hidden ? this.btnRetry : this.btnReplay);
    else if (screen === 'character') focus(this.characterPanel?.querySelector('.chip-btn'));
    else if (screen === 'menu') this.blurActive();
  }

  // ---- Modal panels ---------------------------------------------------------

  openPanel(name) {
    if (!PANELS[name] || !this.modal) return false;
    this._modalOpener = this.doc.activeElement;
    this.activePanel = name;
    this.modal.dataset.panel = name;
    if (this.modalKicker) this.modalKicker.textContent = PANELS[name].kicker;
    if (this.modalTitle) this.modalTitle.textContent = PANELS[name].title;
    for (const [panelName, panel] of this.panels) panel.hidden = panelName !== name;
    this.modal.hidden = false;
    try {
      this.modalPanel?.focus({ preventScroll: true });
    } catch {
      // Focus is best-effort.
    }
    return true;
  }

  closeModal({ restoreFocus = true } = {}) {
    if (!this.modal || this.modal.hidden) {
      this.activePanel = null;
      return;
    }
    this.modal.hidden = true;
    this.activePanel = null;
    const opener = this._modalOpener;
    this._modalOpener = null;
    if (restoreFocus && opener && typeof opener.focus === 'function' && opener.isConnected) {
      try {
        opener.focus({ preventScroll: true });
      } catch {
        // Ignore focus failures.
      }
    }
  }

  // ---- Continue / settings state -------------------------------------------

  setContinue(available, checkpoint = null) {
    if (!this.btnContinue) return;
    if (!available) {
      this.btnContinue.hidden = true;
      return;
    }
    // Never offer CONTINUE in Canvas 2D compatibility mode.
    if (this.app.classList.contains('is-fallback')) {
      this.btnContinue.hidden = true;
      return;
    }
    const wave = Math.min(MISSION_WAVES.length, Math.max(1, (Number(checkpoint?.waveIndex) || 0) + 1));
    this.btnContinue.hidden = false;
    if (this.continueNote) {
      this.continueNote.textContent = CHAPTERS[checkpoint?.chapter||0];
    }
  }

  syncSettings(settings) {
    if (!settings) return;
    for (const control of this.extraSettings) {
      const key = control.dataset.setting;
      if (control.type === 'checkbox') {
        control.checked = Boolean(settings[key]);
        continue;
      }
      control.value = String(settings[key]);
      const output = this.doc.getElementById('value-' + key);
      if (output) {
        output.textContent =
          key === 'fov'
            ? `${settings[key]}°`
            : `${Math.round(Number(settings[key]) * 100)}%`;
      }
    }
    this.invertY.checked = settings.invertY;
    this.highContrast.checked = settings.highContrast;
    this.reduceFlashes.checked = settings.reduceFlashes;
    if (this.settingCaptions) this.settingCaptions.checked = Boolean(settings.captions);
    if (this.settingQuality) this.settingQuality.value = settings.quality;
    if (this.settingMaster) this.settingMaster.value = String(settings.masterVolume);
    if (this.outMaster) this.outMaster.textContent = `${Math.round(settings.masterVolume * 100)}%`;
    if (this.settingSfx) this.settingSfx.value = String(settings.sfxVolume);
    if (this.outSfx) this.outSfx.textContent = `${Math.round(settings.sfxVolume * 100)}%`;
    if (this.settingSensitivity) this.settingSensitivity.value = String(settings.mouseSensitivity);
    if (this.outSensitivity) this.outSensitivity.textContent = `${Number(settings.mouseSensitivity).toFixed(2)}×`;
    if (this.settingShake) this.settingShake.checked = Boolean(settings.cameraShake);
    if (this.settingReducedMotion) this.settingReducedMotion.checked = Boolean(settings.reducedMotion);
    if (this.settingAimAssist) this.settingAimAssist.checked = Boolean(settings.touchAimAssist);
  }

  setSettingsWarning(text) {
    if (!this.settingsWarning) return;
    if (!text) {
      this.settingsWarning.hidden = true;
      this.settingsWarning.textContent = '';
      return;
    }
    this.settingsWarning.hidden = false;
    this.settingsWarning.textContent = text;
  }

  setFullscreen(active, supported) {
    if (!this.btnFullscreen) return;
    if (!supported) {
      this.btnFullscreen.disabled = true;
      this.btnFullscreen.textContent = 'Not supported here';
      this.btnFullscreen.title = 'This browser does not expose the Fullscreen API.';
      return;
    }
    this.btnFullscreen.disabled = false;
    this.btnFullscreen.textContent = active ? 'Exit fullscreen' : 'Enter fullscreen';
    this.btnFullscreen.title = '';
  }

  // ---- HUD ------------------------------------------------------------------

  _setText(el, value) {
    if (!el) return;
    const text = String(value);
    if (this._cache.get(el) === text) return;
    this._cache.set(el, text);
    el.textContent = text;
  }

  _setStyle(el, prop, value) {
    if (!el) return;
    let cache = this._styles.get(el);
    if (!cache) {
      cache = new Map();
      this._styles.set(el, cache);
    }
    if (cache.get(prop) === value) return;
    cache.set(prop, value);
    el.style.setProperty(prop, value);
  }

  _setClass(el, name, on) {
    if (!el) return;
    let cache = this._classes.get(el);
    if (!cache) {
      cache = new Map();
      this._classes.set(el, cache);
    }
    if (cache.get(name) === on) return;
    cache.set(name, on);
    el.classList.toggle(name, on);
  }

  _setHidden(el, hidden) {
    if (!el) return;
    if (this._hidden.get(el) === hidden) return;
    this._hidden.set(el, hidden);
    el.hidden = hidden;
  }

  updateHud(hud) {
    if (!hud) return;
    this.campaign.update(hud);
    const healthPct = Math.max(0, Math.min(100, (hud.health / Math.max(1, hud.maxHealth)) * 100));
    const shieldPct = Math.max(0, Math.min(100, (hud.shield / Math.max(1, hud.maxShield)) * 100));
    const energyPct = Math.max(0, Math.min(100, (hud.energy / Math.max(1, hud.maxEnergy)) * 100));

    this._setText(this.hudHealthValue, Math.round(hud.health));
    this._setStyle(this.hudHealthFill, 'width', `${healthPct.toFixed(1)}%`);
    this._setClass(this.vitalHealth, 'is-low', healthPct <= 28);

    this._setText(this.hudShieldValue, Math.round(hud.shield));
    this._setStyle(this.hudShieldFill, 'width', `${shieldPct.toFixed(1)}%`);
    const shieldState = hud.shieldActive ? 'Active' : hud.shield <= 0.5 ? 'Depleted' : 'Ready';
    this._setText(this.hudShieldState, shieldState);
    this._setClass(this.vitalShield, 'is-active', Boolean(hud.shieldActive));
    this._setClass(this.vitalShield, 'is-empty', hud.shield <= 0.5);

    this._setText(this.hudEnergyValue, Math.round(hud.energy));
    this._setStyle(this.hudEnergyFill, 'width', `${energyPct.toFixed(1)}%`);
    this._setClass(this.vitalEnergy, 'is-low', energyPct <= 24);

    this._setText(this.hudObjective, hud.objective);
    this._setText(this.hudWave, hud.waveLabel);
    this._setText(this.hudEnemies, hud.intermission ? 0 : hud.enemiesRemaining);
    this._setText(this.hudTime, formatMissionTime(hud.elapsed));
    const hudKind = hud.kind || (hud.flight ? (hud.chapter === 5 ? 'orbital' : 'flight') : 'ground');
    this._setText(
      this.hudHostilesLabel,
      hudKind === 'stabilise' ? 'Anchors' : hudKind === 'orbital' || hudKind === 'space' ? 'Targets' : 'Hostiles',
    );
    this._setText(this.vitalHealthLabel, hudKind === 'ground' ? 'Health' : 'Hull');

    const cooldown = Math.max(0, Number(hud.shockwaveCooldown) || 0);
    const cooldownMax = Math.max(0.1, Number(hud.shockwaveCooldownMax) || 1);
    const cooling = cooldown > 0.04;
    const abilityReady = Boolean(hud.shockwaveReady);
    const stabilise = hud.kind === 'stabilise' && hud.stabilise ? hud.stabilise : null;
    if (stabilise) {
      const failed = Boolean(stabilise.outcome);
      this._setText(
        this.hudAbilityCd,
        failed
          ? stabilise.outcome === 'collapse' ? 'Collapsed' : 'Lost'
          : `${Math.max(0, stabilise.timeLeft).toFixed(1)}s`,
      );
      const progress = Math.max(0, Math.min(1, stabilise.progress));
      this._setStyle(this.hudAbilityFill, 'width', `${(progress * 100).toFixed(1)}%`);
      this._setClass(this.ability, 'is-ready', Boolean(stabilise.aligned) && !failed);
      this._setClass(this.ability, 'is-cooling', false);
      this._setClass(this.ability, 'is-drained', failed);
    } else {
      this._setText(
        this.hudAbilityCd,
        cooling ? `${cooldown.toFixed(1)}s` : abilityReady ? 'Ready' : hud.flight?'Acquire':'Low energy',
      );
      const abilityPct = cooling ? Math.max(0, Math.min(1, 1 - cooldown / cooldownMax)) * 100 : 100;
      this._setStyle(this.hudAbilityFill, 'width', `${abilityPct.toFixed(1)}%`);
      this._setClass(this.ability, 'is-ready', abilityReady);
      this._setClass(this.ability, 'is-cooling', cooling);
      this._setClass(this.ability, 'is-drained', !cooling && !abilityReady);
    }

    // Crosshair + hit confirmation.
    this._setClass(this.crosshair, 'is-target', Boolean(hud.crosshairTarget));
    this._setClass(this.crosshair, 'is-aiming', Boolean(hud.aiming));
    const hitShown = hud.hitMarker > 0.05;
    this._setClass(this.crosshair, 'is-hit', hitShown);
    this._setClass(this.crosshair, 'is-kill', hitShown && Boolean(hud.hitMarkerKill));

    // Directional damage arrows.
    for (const [dir, arrow] of this.damageArrows) {
      const value = Math.max(0, Math.min(1, hud.damageIndicators?.[dir] ?? 0));
      this._setStyle(arrow, 'opacity', value > 0.01 ? (0.2 + value * 0.8).toFixed(2) : '0');
      this._setClass(arrow, 'is-active', value > 0.01);
    }

    // Screen-edge feedback.
    this._setStyle(this.hud, '--damage-flash', Math.max(0, Math.min(1, hud.damageFlash || 0)).toFixed(2));
    this._setStyle(this.hud, '--shield-flash', Math.max(0, Math.min(1, hud.shieldFlash || 0)).toFixed(2));
    this._setClass(this.hud, 'is-low-health', Boolean(hud.lowHealth));
    this._setClass(this.hud, 'is-shielded', Boolean(hud.shieldActive));

    // Touch buttons mirror ability + shield state.
    this._setClass(this.touchShockButton, 'is-cooling', cooling);
    this._setClass(this.touchShockButton, 'is-drained', !cooling && !abilityReady);
    this._setClass(this.touchShieldButton, 'is-active', Boolean(hud.shieldActive));
    this._setText(
      this.touchShockCd,
      stabilise
        ? `${Math.max(0, stabilise.timeLeft).toFixed(1)}s`
        : cooling ? `${cooldown.toFixed(1)}s` : abilityReady ? 'Ready' : hud.flight?'Acquire':'No energy',
    );
    this._setText(this.touchShieldState, hud.shieldActive ? 'Active' : hud.shield > 0.5 ? 'Hold' : 'Depleted');

    // Pointer-lock hint: only while actually playing with a mouse.
    const showHint = this.screen === 'playing' && !hud.pointerLocked && !hud.touchMode;
    this._setHidden(this.pointerHint, !showHint);
    let tip;
    if (hud.kind === 'space') {
      tip = '1/2/3 guns · LMB fire · Q missile (full lock) · E shield · Shift/B quantum drive · Z view';
    } else if (hud.kind === 'stabilise') {
      tip = 'LMB hold fire on anchor · E shield · Shift/B quantum drive · Z view';
    } else if (hud.flight) {
      tip = 'Z camera · H auto · Shift boost · Q missile';
    } else if (hud.touchMode) {
      tip = 'Left stick move · right drag look · FIRE / SHIELD / JUMP / SHOCK';
    } else {
      tip = 'LMB fire · RMB aim · E shield · Space jump · F dodge · Q shockwave';
    }
    this._setText(this.hudTip, tip);
  }

  showBanner({ kicker = '', title = '', copy = '', tone = 'wave', duration = 2600 } = {}) {
    if (!this.banner) return;
    window.clearTimeout(this._bannerTimer);
    this.banner.dataset.tone = tone;
    this._setText(this.bannerKicker, kicker);
    this._setText(this.bannerTitle, title);
    this._setText(this.bannerCopy, copy);
    this.banner.hidden = false;
    // Restart the CSS entrance animation for consecutive banners.
    this.banner.classList.remove('is-visible');
    void this.banner.offsetWidth;
    this.banner.classList.add('is-visible');
    this._bannerTimer = window.setTimeout(() => {
      this.banner.classList.remove('is-visible');
      this._bannerTimer = window.setTimeout(() => {
        if (!this.banner.classList.contains('is-visible')) this.banner.hidden = true;
      }, 320);
    }, duration);
  }

  hideBanner() {
    window.clearTimeout(this._bannerTimer);
    if (!this.banner) return;
    this.banner.classList.remove('is-visible');
    this.banner.hidden = true;
  }

  // ---- Pause / results / character -----------------------------------------

  setPauseReason(reason) {
    if (!this.pauseCopy) return;
    this.pauseCopy.textContent = PAUSE_COPY[reason] || PAUSE_COPY.default;
  }

  showResult(result, meta = {}) {
    const victory = result.outcome === 'victory';
    const chapter = Number.isInteger(meta.chapter) && CHAPTERS[meta.chapter] ? meta.chapter : 0;
    const kind = meta.kind || (chapter === 4 ? 'flight' : chapter === 5 ? 'orbital' : chapter === 8 ? 'stabilise' : chapter === 6 || chapter === 7 ? 'space' : 'ground');
    const final = chapter === CHAPTERS.length - 1;
    const name = CHAPTERS[chapter];
    const outcome = String(result.stabiliseOutcome || '');
    const total = meta.totalEnemies || (chapter === 0 ? totalEnemiesInWaves(MISSION_WAVES) : Math.max(1, result.enemiesDefeated || 0));
    if (this.results) this.results.dataset.outcome = result.outcome;

    let title;
    let subtitle;
    if (kind === 'stabilise') {
      if (victory) {
        title = 'RIFT STABILISED';
        subtitle = 'All three rift anchors lock. The worlds separate and the way home reopens.';
      } else if (outcome === 'collapse') {
        title = 'PLANETARY COLLAPSE';
        subtitle = 'The stabilisation window closed before all three rift anchors could lock.';
      } else {
        title = 'STRATOS-X1 LOST';
        subtitle = 'The rift surge overwhelmed the hull before the anchors locked.';
      }
    } else if (kind === 'space') {
      title = result.transportLost ? 'HELIX LOST' : victory ? (chapter === 7 ? 'ECLIPSE DESTROYED' : 'TIDAL GAUNTLET CLEARED') : 'STRATOS-X1 LOST';
      subtitle = victory
        ? (chapter === 7 ? 'The mothership is down. A rift is opening between two Earths.' : 'The gauntlet is broken. ECLIPSE is holding the next line.')
        : 'Retry from the last checkpoint.';
    } else if (kind === 'orbital') {
      title = victory ? 'CARRIER DESTROYED' : 'STRATOS-X1 LOST';
      subtitle = victory ? 'The incursion carrier is broken in orbit. The homeworld corridor is clear — for now.' : 'Retry from the last checkpoint.';
    } else if (kind === 'flight') {
      title = victory ? 'ATMOSPHERE CLEARED' : 'AIRCRAFT LOST';
      subtitle = victory ? 'STRATOS-X1 has cleared the atmosphere. Both Earths are in view.' : 'Retry from the last checkpoint.';
    } else if (final) {
      title = victory ? 'TWO WORLDS' : 'MACHINE ASCENDANCY';
      subtitle = victory
        ? 'NEXUS PRIME is broken. Meridian is free, and the MK-II suit finish is unlocked in Settings.'
        : 'Retry from the last checkpoint.';
    } else {
      title = victory ? `${name} SECURED` : 'AEGIS-7 SIGNAL LOST';
      subtitle = victory ? (VICTORY_SUBTITLES[chapter] || 'Sector secured.') : 'Retry from the last checkpoint.';
    }

    this._setText(this.resultKicker, victory ? 'Mission complete' : 'Mission failed');
    this._setText(this.resultTitle, title);
    this._setText(this.resultSubtitle, subtitle);

    const enemyLabel =
      kind === 'stabilise' ? 'Anchors stabilised'
        : kind === 'orbital' || kind === 'space' ? 'Targets destroyed'
          : kind === 'flight' ? 'Hostiles destroyed'
            : chapter >= 9 ? 'Machines destroyed' : 'Drones destroyed';
    const vitalLabel = kind === 'orbital' || kind === 'space' || kind === 'stabilise' ? 'Hull remaining' : 'Health remaining';
    this._setText(this.resultEnemiesLabel, enemyLabel);
    this._setText(this.resultHealthLabel, vitalLabel);
    this._setText(this.resultTime, formatPreciseTime(result.timeSeconds));
    this._setText(this.resultEnemies, `${result.enemiesDefeated} / ${total}`);
    this._setText(this.resultHealth, `${Math.round(result.healthRemaining)} / 100`);
    this._setText(this.resultScore, String(Math.round(result.score)));
    const noun =
      kind === 'stabilise' ? 'Anchors'
        : kind === 'orbital' || kind === 'space' ? 'Targets'
          : kind === 'flight' ? 'Hostiles'
            : chapter >= 9 ? 'Machines' : 'Drones';
    const vitalWord = vitalLabel.startsWith('Hull') ? 'Hull' : 'Health';
    this._setText(
      this.resultBreakdown,
      `${noun} +${Math.round(result.defeatedScore || 0)} · ${vitalWord} +${Math.round(result.healthBonus || 0)} · Time +${Math.round(result.timeBonus || 0)}`,
    );

    const unlockNote = final && victory ? ' NEXUS PRIME cleared — AEGIS-7 MK-II suit finish unlocked in Settings.' : '';
    let saveText;
    if (victory) {
      saveText = meta.storageAvailable
        ? `Mission completion saved in this browser. Best score: ${Math.round(meta.bestScore || result.score)}.${unlockNote}`
        : `Browser storage is unavailable, so this completion will not survive a reload.${unlockNote}`;
    } else if (meta.checkpoint) {
      const steps = LIMITS[chapter] || 1;
      const step = Math.min(steps, (Number(meta.checkpoint.waveIndex) || 0) + 1);
      saveText = meta.storageAvailable
        ? `Checkpoint kept: ${name} · stage ${step}/${steps}. Retry resumes from that checkpoint.`
        : `Retry resumes at ${name} · stage ${step}/${steps}, but browser storage is unavailable, so the checkpoint lasts for this session only.`;
    } else {
      saveText = 'No checkpoint is available. Use Return to Menu to start again.';
    }
    this._setText(this.resultSave, saveText);

    if (this.btnReplay) {
      this.btnReplay.hidden = !victory && kind !== 'stabilise';
      this.btnReplay.textContent = final && victory ? 'Replay Campaign' : victory ? 'Replay Mission' : 'Restart Mission';
    }
    if (this.btnRetry) this.btnRetry.textContent = kind === 'stabilise' ? 'Retry Incursion' : 'Retry Checkpoint';
    if (this.btnRetry) this.btnRetry.hidden = victory;
  }

  _setActiveChip(attribute, value) {
    if (!this.characterPanel) return;
    for (const button of this.characterPanel.querySelectorAll(`[${attribute}]`)) {
      const active = button.getAttribute(attribute) === value;
      button.classList.toggle('is-active', active);
      button.setAttribute('aria-pressed', String(active));
    }
  }

  setCharacterState({ view = null, pose = null, distance } = {}) {
    this.distance.value = String(distance);
    this._setActiveChip('data-material', 'full');
    this._setActiveChip('data-focus', 'full');
    if (view) this._setActiveChip('data-view', view);
    if (pose) this._setActiveChip('data-pose', pose);
  }
}
