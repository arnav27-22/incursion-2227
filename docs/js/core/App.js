/**
 * INCURSION 2227 — Phase 0 application lifecycle.
 * Coordinates diagnostics, tier selection, renderer startup, fallback,
 * resize handling, tab suspension and telemetry.
 */
import { detectCapabilities, parseOptions } from './Capabilities.js';
import { QualityManager, resolveQualityTier } from './QualityManager.js';
import { GameLoop } from './GameLoop.js';
import { PreviewUI } from '../ui/PreviewUI.js';
import { createRenderer, applyRendererResolution } from '../rendering/Renderer.js';
import { DevScene } from '../rendering/DevScene.js';
import { CanvasFallback } from '../fallback/CanvasFallback.js';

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

    this.mode = 'none';
    this.state = 'idle';
    this.contextLost = false;
    this._elapsed = 0;
    this._viewport = { width: 1, height: 1, dpr: 1 };
    this._size = null;
    this._resizeRaf = 0;
    this._fpsFrames = 0;
    this._fpsTime = 0;
    this._telemetryClock = 0;
    this._displayFps = null;

    this._onFrame = this._onFrame.bind(this);
    this._onVisibilityChange = this._onVisibilityChange.bind(this);
    this._onResize = this._onResize.bind(this);
    this._onPointerMove = this._onPointerMove.bind(this);
    this._onPointerReset = this._onPointerReset.bind(this);
    this._onContextLost = this._onContextLost.bind(this);
    this._onContextRestored = this._onContextRestored.bind(this);
  }

  async init() {
    this.state = 'booting';
    this.ui = new PreviewUI(this.doc);
    this.ui.bindReload();

    try {
      this.ui.setStatus('Checking browser graphics capabilities');
      await nextFrame();

      this.capabilities = detectCapabilities();
      this.decision = resolveQualityTier({
        override: this.options.quality,
        deviceMemory: this.capabilities.deviceMemory,
        hardwareConcurrency: this.capabilities.hardwareConcurrency,
        maxTextureSize: this.capabilities.maxTextureSize,
        coarsePointer: this.capabilities.coarsePointer,
        saveData: this.capabilities.saveData,
      });
      this.quality = new QualityManager(this.decision.tier, {
        adaptive: this.options.adaptive,
      });

      const fallbackRequested = this.options.renderer === '2d' || !this.capabilities.webgl2;
      if (fallbackRequested) {
        const reason =
          this.options.renderer === '2d'
            ? 'Canvas 2D compatibility preview requested by the renderer=2d option.'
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
      window.addEventListener('resize', this._onResize, { passive: true });
      window.addEventListener('orientationchange', this._onResize, { passive: true });

      this.loop = new GameLoop(this._onFrame);
      this.state = 'running';
      this._onFrame(0, performance.now());
      if (this.state !== 'running') return;

      this.ui.markReady();
      this.loop.start();
    } catch (error) {
      this._fail(error);
    }
  }

  async _initWebGL() {
    this.ui.setStatus('Initialising WebGL2 renderer');
    await nextFrame();

    const renderer = createRenderer(this.ui.viewport, this.quality.profile);
    this.renderer = renderer;

    this.ui.setStatus('Generating planetary preview');
    await nextFrame();

    this.scene = new DevScene(renderer, this.quality.profile, {
      reducedMotion: this.capabilities.reducedMotion,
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
      reducedMotion: this.capabilities.reducedMotion,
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

  _bindLifecycle() {
    this.doc.addEventListener('visibilitychange', this._onVisibilityChange);
  }

  _bindPointer() {
    window.addEventListener('pointermove', this._onPointerMove, { passive: true });
    window.addEventListener('pointerleave', this._onPointerReset, { passive: true });
    window.addEventListener('blur', this._onPointerReset);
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
    this.loop?.stop();
    this.ui.showNotice('Graphics context interrupted. Waiting for the browser to restore rendering…');
  }

  _onContextRestored() {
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
      this._resizeNow();
      this._resetFrameCounters();
      this._refreshTelemetry();
    });
  }

  _resetFrameCounters() {
    this._fpsFrames = 0;
    this._fpsTime = 0;
  }

  _resizeNow() {
    const width = Math.max(1, window.innerWidth);
    const height = Math.max(1, window.innerHeight);
    const dpr = window.devicePixelRatio || 1;
    this._viewport = { width, height, dpr };

    if (this.mode === 'webgl' && this.renderer && this.scene) {
      this._size = applyRendererResolution(this.renderer, this.quality, width, height, dpr);
      this.scene.resize(width, height);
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
  }

  _onFrame(dt, _now) {
    if (this.state !== 'running' || this.contextLost) return;

    try {
      this._elapsed += dt;

      if (this.mode === 'webgl' && this.renderer && this.scene) {
        this.scene.update(dt, this._elapsed);
        if (this.quality.recordFrame(dt)) {
          this._applyAdaptiveResolution();
        }
        this.scene.render(this.renderer);
      } else if (this.mode === 'fallback' && this.fallback) {
        this.fallback.update(dt);
        this.fallback.render();
      }

      if (dt > 0) {
        this._fpsFrames += 1;
        this._fpsTime += dt;
        this._telemetryClock += dt;
        if (this._fpsTime >= 0.5) {
          this._displayFps = this._fpsFrames / this._fpsTime;
          this._fpsFrames = 0;
          this._fpsTime = 0;
        }
        if (this._telemetryClock >= 0.55) {
          this._telemetryClock = 0;
          this._refreshTelemetry();
        }
      }
    } catch (error) {
      this._fail(error);
    }
  }

  _refreshTelemetry() {
    if (!this.ui) return;
    const resolution = this._size
      ? `${this._size.renderWidth} × ${this._size.renderHeight}`
      : '—';
    this.ui.updateTelemetry({
      resolution,
      fps: this._displayFps,
    });
  }

  _disposeWebGL() {
    this._detachContextEvents();
    if (this.scene) {
      this.scene.dispose();
      this.scene = null;
    }
    if (this.renderer) {
      this.renderer.dispose();
      try {
        this.renderer.forceContextLoss();
      } catch {
        // Context may already be gone.
      }
      this.renderer = null;
    }
    this.mode = 'none';
  }

  _fail(error) {
    if (this.state === 'error') return;
    this.state = 'error';
    this.loop?.stop();
    console.error('[INCURSION 2227] Preview error:', error);
    const name = error && error.name ? String(error.name) : '';
    const friendly =
      name === 'RendererUnavailableError' || /Canvas 2D|WebGL2/i.test(String(error?.message || ''))
        ? 'This browser could not start the WebGL2 renderer or the Canvas 2D fallback. Update the browser or enable hardware acceleration, then reload the preview.'
        : 'An unexpected error interrupted the preview. Reload to try again.';
    this.ui?.showError(friendly);
  }
}
