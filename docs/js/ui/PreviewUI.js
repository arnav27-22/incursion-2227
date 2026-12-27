/**
 * INCURSION 2227 — Phase 0 preview UI controller.
 * Owns loading status, telemetry text, notices and fatal error presentation.
 */
const DEFAULT_COPY = Object.freeze({
  eyebrow: 'Orbital systems check · Preview 01',
  note: 'This Phase 0 build verifies the rendering foundation. Campaign gameplay is not implemented, and this is not the competition entry.',
});

export class PreviewUI {
  constructor(doc = document) {
    this.doc = doc;
    this.app = doc.getElementById('app');
    this.viewport = doc.getElementById('viewport');
    this.fallbackCanvas = doc.getElementById('fallback-canvas');
    this.loader = doc.getElementById('loader');
    this.loaderStatus = doc.getElementById('loader-status');
    this.errorPanel = doc.getElementById('error-panel');
    this.errorMessage = doc.getElementById('error-message');
    this.retryButton = doc.getElementById('retry-button');
    this.toast = doc.getElementById('toast');
    this.eyebrow = doc.getElementById('hero-eyebrow');
    this.note = doc.getElementById('preview-note');

    this.telemetry = {
      mode: doc.getElementById('telemetry-mode'),
      quality: doc.getElementById('telemetry-quality'),
      resolution: doc.getElementById('telemetry-resolution'),
      fps: doc.getElementById('telemetry-fps'),
    };

    this._cache = new Map();
    this._toastTimer = 0;
    this._loaderTimer = 0;

    if (!this.app || !this.loader || !this.errorPanel) {
      throw new Error('Preview UI markup is incomplete.');
    }
  }

  bindReload() {
    this.retryButton?.addEventListener('click', () => {
      window.location.reload();
    });
  }

  setStatus(message) {
    if (this.loaderStatus) this.loaderStatus.textContent = message;
  }

  setRendererMode({ fallback = false, modeLabel, qualityLabel, note = null }) {
    this.app.classList.toggle('is-fallback', fallback);
    if (this.viewport) this.viewport.hidden = fallback;
    if (this.fallbackCanvas) this.fallbackCanvas.hidden = !fallback;

    if (this.eyebrow) {
      this.eyebrow.textContent = fallback
        ? 'Compatibility mode · Canvas 2D'
        : DEFAULT_COPY.eyebrow;
    }
    if (this.note) {
      this.note.textContent = fallback
        ? `${note} The full 3D campaign requires a WebGL2-capable browser.`
        : DEFAULT_COPY.note;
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
    if (this._cache.get(key) === text) return;
    this._cache.set(key, text);
    element.textContent = text;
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
    this.loader.hidden = true;
    if (this.toast) this.toast.hidden = true;
    this.errorMessage.textContent = message;
    this.errorPanel.hidden = false;
    this.retryButton?.focus({ preventScroll: true });
  }
}
