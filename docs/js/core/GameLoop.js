/**
 * INCURSION 2227 — requestAnimationFrame loop with clamped delta time.
 * The owner is responsible for stopping the loop while the tab is hidden.
 */
export class GameLoop {
  constructor(onFrame) {
    if (typeof onFrame !== 'function') {
      throw new TypeError('GameLoop requires an onFrame callback');
    }
    this._onFrame = onFrame;
    this._rafId = 0;
    this._lastTime = 0;
    this.isRunning = false;
    this._tick = this._tick.bind(this);
  }

  start() {
    if (this.isRunning) return;
    this.isRunning = true;
    this._lastTime = performance.now();
    this._rafId = requestAnimationFrame(this._tick);
  }

  stop() {
    this.isRunning = false;
    if (this._rafId) {
      cancelAnimationFrame(this._rafId);
      this._rafId = 0;
    }
  }

  _tick(now) {
    if (!this.isRunning) return;
    this._rafId = requestAnimationFrame(this._tick);

    const rawDelta = (now - this._lastTime) / 1000;
    this._lastTime = now;

    // Clamp long stalls (tab switches, debugger pauses, GC hiccups).
    const dt = Math.min(Math.max(rawDelta, 0), 0.1);
    this._onFrame(dt, now);
  }
}
