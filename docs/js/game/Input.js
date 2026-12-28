/**
 * INCURSION 2227 — unified keyboard/mouse, pointer-lock and touch controls.
 * DOM event wiring only: movement/look values are polled by GameSession.
 * Every pointer interaction is keyed by pointerId so multi-touch (move + look
 * + fire + shield) works simultaneously. Lost focus, pause or pointercancel
 * always clears held state so no input can stick.
 */

const GAME_KEYS = new Set([
  'Digit1','Digit2','Digit3','Digit4','Digit5','KeyG','KeyV','KeyB','KeyC','KeyT','KeyZ','KeyH','KeyL','KeyM','KeyN','Tab','Enter','KeyW', 'KeyA', 'KeyS', 'KeyD',
  'ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight',
  'ShiftLeft', 'ShiftRight',
  'Space', 'KeyQ', 'KeyE', 'KeyF', 'KeyR', 'KeyX',
]);

export class Input {
  /**
   * @param {Document} doc
   * @param {HTMLCanvasElement} canvas
   * @param {{ onPauseRequest?: (reason: string) => void, onLockChange?: (locked: boolean) => void }} handlers
   */
  constructor(doc, canvas, { onPauseRequest = () => {}, onLockChange = () => {} } = {}) {
    this.doc = doc;
    this.canvas = canvas;
    this.onPauseRequest = onPauseRequest;
    this.onLockChange = onLockChange;
    this.win = doc.defaultView || window;

    this.enabled = false;
    this.touchMode = false;
    this.pointerLocked = false;

    this.actions = new Set();
    this.keys = new Set();
    this.jumpQueued = false;
    this.dodgeQueued = false;
    this.shockQueued = false;
    this.recenterQueued = false;
    this.switchShoulderQueued = false;
    this.lookDX = 0;
    this.lookDY = 0;

    this.mouseFire = false;
    this.mouseAim = false;
    this._dragging = false;
    this._dragPointerId = null;
    this._lastDragX = 0;
    this._lastDragY = 0;

    this._wasLocked = false;
    this._ignoreUnlock = false;

    // Touch state.
    this.joyX = 0;
    this.joyY = 0;
    this.touchSprint = false;
    this.touchFire = false;
    this.touchShield = false;
    this._joyPointerId = null;
    this._lookPointerId = null;
    this._lookLastX = 0;
    this._lookLastY = 0;
    this._holdPointers = new Map();

    this.joyZone = doc.getElementById('joystick-zone');
    this.joyKnob = doc.getElementById('joystick-knob');
    this.lookZone = doc.getElementById('look-zone');

    this._onKeyDown = this._onKeyDown.bind(this);
    this._onKeyUp = this._onKeyUp.bind(this);
    this._onBlur = this._onBlur.bind(this);
    this._onCanvasPointerDown = this._onCanvasPointerDown.bind(this);
    this._onCanvasContextMenu = this._onCanvasContextMenu.bind(this);
    this._onPointerMove = this._onPointerMove.bind(this);
    this._onPointerUp = this._onPointerUp.bind(this);
    this._onPointerLockChange = this._onPointerLockChange.bind(this);
    this._onJoyDown = this._onJoyDown.bind(this);
    this._onJoyMove = this._onJoyMove.bind(this);
    this._onJoyEnd = this._onJoyEnd.bind(this);
    this._onLookDown = this._onLookDown.bind(this);
    this._onLookMove = this._onLookMove.bind(this);
    this._onLookEnd = this._onLookEnd.bind(this);
    this._onGlobalPointerEnd = this._onGlobalPointerEnd.bind(this);

    this._bind();
  }

  _bind() {
    const win = this.win;
    win.addEventListener('keydown', this._onKeyDown, { passive: false });
    win.addEventListener('keyup', this._onKeyUp, { passive: true });
    win.addEventListener('blur', this._onBlur);
    win.addEventListener('pointermove', this._onPointerMove, { passive: true });
    win.addEventListener('pointerup', this._onPointerUp, { passive: true });
    win.addEventListener('pointercancel', this._onPointerUp, { passive: true });
    win.addEventListener('pointerup', this._onGlobalPointerEnd, { passive: true });
    win.addEventListener('pointercancel', this._onGlobalPointerEnd, { passive: true });
    this.doc.addEventListener('pointerlockchange', this._onPointerLockChange);

    if (this.canvas) {
      this.canvas.addEventListener('pointerdown', this._onCanvasPointerDown, { passive: false });
      this.canvas.addEventListener('contextmenu', this._onCanvasContextMenu);
    }
    if (this.joyZone) {
      this.joyZone.addEventListener('pointerdown', this._onJoyDown, { passive: false });
      this.joyZone.addEventListener('pointermove', this._onJoyMove, { passive: false });
      this.joyZone.addEventListener('pointerup', this._onJoyEnd, { passive: true });
      this.joyZone.addEventListener('pointercancel', this._onJoyEnd, { passive: true });
      this.joyZone.addEventListener('lostpointercapture', this._onJoyEnd, { passive: true });
    }
    if (this.lookZone) {
      this.lookZone.addEventListener('pointerdown', this._onLookDown, { passive: false });
      this.lookZone.addEventListener('pointermove', this._onLookMove, { passive: false });
      this.lookZone.addEventListener('pointerup', this._onLookEnd, { passive: true });
      this.lookZone.addEventListener('pointercancel', this._onLookEnd, { passive: true });
      this.lookZone.addEventListener('lostpointercapture', this._onLookEnd, { passive: true });
    }

    this._bindHold('btn-fire', (down) => { this.touchFire = down; });
    this._bindTap('btn-jump', () => { if (this.enabled) this.jumpQueued = true; });
    this._bindHold('btn-shield', (down) => { this.touchShield = down; });
    this._bindTap('btn-shockwave', () => { if (this.enabled) this.shockQueued = true; });
  }

  _bindHold(id, setter) {
    const el = this.doc.getElementById(id);
    if (!el) return;
    const down = (event) => {
      if (!this.enabled) return;
      if (this._holdPointers.get(id)) return;
      event.preventDefault();
      this._holdPointers.set(id, event.pointerId);
      try {
        el.setPointerCapture(event.pointerId);
      } catch {
        // Capture is best-effort (older browsers / synthetic events).
      }
      el.classList.add('is-pressed');
      setter(true);
    };
    const up = (event) => {
      const heldId = this._holdPointers.get(id);
      if (heldId === undefined) return;
      if (event && event.pointerId !== undefined && event.pointerId !== heldId) return;
      this._holdPointers.delete(id);
      el.classList.remove('is-pressed');
      setter(false);
    };
    el.addEventListener('pointerdown', down, { passive: false });
    el.addEventListener('pointerup', up, { passive: true });
    el.addEventListener('pointercancel', up, { passive: true });
    el.addEventListener('lostpointercapture', up, { passive: true });
    el._releaseInput = () => {
      if (this._holdPointers.has(id)) {
        this._holdPointers.delete(id);
        el.classList.remove('is-pressed');
        setter(false);
      }
    };
  }

  _bindTap(id, action) {
    const el = this.doc.getElementById(id);
    if (!el) return;
    let pointerId = null;
    el.addEventListener('pointerdown', (event) => {
      if (!this.enabled || pointerId !== null) return;
      event.preventDefault();
      pointerId = event.pointerId;
      try {
        el.setPointerCapture(event.pointerId);
      } catch {
        // Best-effort.
      }
      el.classList.add('is-pressed');
      action();
    }, { passive: false });
    const release = (event) => {
      if (pointerId === null) return;
      if (event && event.pointerId !== undefined && event.pointerId !== pointerId) return;
      pointerId = null;
      el.classList.remove('is-pressed');
    };
    el.addEventListener('pointerup', release, { passive: true });
    el.addEventListener('pointercancel', release, { passive: true });
    el.addEventListener('lostpointercapture', release, { passive: true });
    el._releaseInput = () => {
      pointerId = null;
      el.classList.remove('is-pressed');
    };
  }

  setTouchMode(enabled) {
    const next = Boolean(enabled);
    if (this.touchMode === next) return;
    this.touchMode = next;
    this._resetTouch();
  }

  /** Re-binds pointer listeners after the WebGL canvas is rebuilt (quality change). */
  setCanvas(canvas) {
    if (this.canvas === canvas) return;
    if (this.canvas) {
      this.canvas.removeEventListener('pointerdown', this._onCanvasPointerDown);
      this.canvas.removeEventListener('contextmenu', this._onCanvasContextMenu);
    }
    this.canvas = canvas;
    this._dragging = false;
    this._dragPointerId = null;
    this.mouseFire = false;
    this.mouseAim = false;
    if (this.canvas) {
      this.canvas.addEventListener('pointerdown', this._onCanvasPointerDown, { passive: false });
      this.canvas.addEventListener('contextmenu', this._onCanvasContextMenu);
    }
  }

  setEnabled(enabled) {
    const next = Boolean(enabled);
    if (this.enabled === next) return;
    this.enabled = next;
    if (!next) {
      this.releasePointerLock();
      this.resetHeld();
      if (this.doc.activeElement && typeof this.doc.activeElement.blur === 'function' && this.doc.activeElement !== this.doc.body) {
        this.doc.activeElement.blur();
      }
    }
  }

  /** Clears every held key, mouse and touch input (not camera orientation). */
  resetHeld() {
    this.actions.clear();
    this.keys.clear();
    this.mouseFire = false;
    this.mouseAim = false;
    this._dragging = false;
    this._dragPointerId = null;
    this.jumpQueued = false;
    this.dodgeQueued = false;
    this.shockQueued = false;
    this.recenterQueued = false;
    this.switchShoulderQueued = false;
    this.lookDX = 0;
    this.lookDY = 0;
    this._resetTouch();
  }

  _resetTouch() {
    this.joyX = 0;
    this.joyY = 0;
    this.touchSprint = false;
    this.touchFire = false;
    this.touchShield = false;
    this._joyPointerId = null;
    this._lookPointerId = null;
    if (this.joyKnob) this.joyKnob.style.transform = 'translate3d(0px, 0px, 0)';
    this.joyZone?.classList.remove('is-active');
    this.lookZone?.classList.remove('is-active');
    for (const id of ['btn-fire', 'btn-jump', 'btn-shield', 'btn-shockwave']) {
      const el = this.doc.getElementById(id);
      if (el && typeof el._releaseInput === 'function') el._releaseInput();
    }
    this._holdPointers.clear();
  }

  requestPointerLock() {
    if (!this.enabled || this.touchMode || !this.canvas) return;
    if (this.doc.pointerLockElement === this.canvas) return;
    if (typeof this.canvas.requestPointerLock !== 'function') return;
    try {
      const result = this.canvas.requestPointerLock();
      if (result && typeof result.catch === 'function') result.catch(() => {});
    } catch {
      // Pointer lock can be rejected (iframe policy, user gesture rules); drag-look still works.
    }
  }

  releasePointerLock() {
    if (this.doc.pointerLockElement !== this.canvas) {
      this._ignoreUnlock = false;
      return;
    }
    this._ignoreUnlock = true;
    try {
      this.doc.exitPointerLock();
    } catch {
      this._ignoreUnlock = false;
    }
  }

  // ---- Keyboard -------------------------------------------------------------

  _isTypingTarget(target) {
    if (!target || !target.tagName) return false;
    const tag = target.tagName.toLowerCase();
    return tag === 'input' || tag === 'select' || tag === 'textarea';
  }

  keyFor(code) {
    if (this.attackLayout !== 'swap') return code;
    return code === 'KeyE' ? 'KeyQ' : code === 'KeyQ' ? 'KeyE' : code;
  }

  _onKeyDown(event) {
    if (!this.enabled) return;
    // UI handlers (e.g. Escape closing a panel or resuming from pause) mark the
    // event as handled first; never let the same keypress toggle pause again.
    if (event.defaultPrevented) return;
    if (this._isTypingTarget(event.target)) return;
    const code = this.keyFor(event.code);
    if (code === 'Escape' || code === 'KeyP') {
      if (!event.repeat) this.onPauseRequest(code === 'Escape' ? 'escape' : 'pause-key');
      event.preventDefault();
      return;
    }
    if (!GAME_KEYS.has(code)) return;
    event.preventDefault();
    this.keys.add(code);
    if (event.repeat) return;
    this.actions.add(code);
    if (code === 'Space') this.jumpQueued = true;
    if (code === 'KeyF') this.dodgeQueued = true;
    if (code === 'KeyQ') this.shockQueued = true;
    if (code === 'KeyR') this.recenterQueued = true;
    if (code === 'KeyX') this.switchShoulderQueued = true;
  }

  _onKeyUp(event) {
    this.keys.delete(this.keyFor(event.code));
  }

  _onBlur() {
    this.resetHeld();
  }

  // ---- Mouse / pointer lock -------------------------------------------------

  _onCanvasPointerDown(event) {
    if (!this.enabled || this.touchMode) return;
    if (event.pointerType === 'touch') return;
    if (event.button === 0) {
      this.mouseFire = true;
      if (this.doc.pointerLockElement !== this.canvas) {
        this._dragging = true;
        this._dragPointerId = event.pointerId;
        this._lastDragX = event.clientX;
        this._lastDragY = event.clientY;
        this.requestPointerLock();
      }
      event.preventDefault();
    } else if (event.button === 2) {
      this.mouseAim = true;
      event.preventDefault();
    }
  }

  _onCanvasContextMenu(event) {
    event.preventDefault();
  }

  _onPointerMove(event) {
    if (!this.enabled) return;
    if (this.doc.pointerLockElement === this.canvas) {
      if (event.pointerType === 'touch') return;
      this.lookDX += Number(event.movementX) || 0;
      this.lookDY += Number(event.movementY) || 0;
      return;
    }
    if (!this._dragging || event.pointerId !== this._dragPointerId) return;
    const dx = event.clientX - this._lastDragX;
    const dy = event.clientY - this._lastDragY;
    this._lastDragX = event.clientX;
    this._lastDragY = event.clientY;
    this.lookDX += dx;
    this.lookDY += dy;
  }

  _onPointerUp(event) {
    if (event.pointerType === 'touch') return;
    if (event.type === 'pointercancel') {
      this.mouseFire = false;
      this.mouseAim = false;
      this._dragging = false;
      this._dragPointerId = null;
      return;
    }
    if (event.button === 0 || event.pointerId === this._dragPointerId) {
      this.mouseFire = false;
      this._dragging = false;
      this._dragPointerId = null;
    }
    if (event.button === 2) this.mouseAim = false;
  }

  _onPointerLockChange() {
    const locked = this.doc.pointerLockElement === this.canvas;
    this.pointerLocked = locked;
    if (locked) {
      this._wasLocked = true;
      this._ignoreUnlock = false;
    } else {
      const wasLocked = this._wasLocked;
      const ignore = this._ignoreUnlock;
      this._wasLocked = false;
      this._ignoreUnlock = false;
      this._dragging = false;
      this.mouseFire = false;
      if (wasLocked && !ignore && this.enabled) {
        this.onPauseRequest('pointerlock');
      }
    }
    this.onLockChange(locked);
  }

  // ---- Touch joystick -------------------------------------------------------

  _onJoyDown(event) {
    if (!this.enabled || !this.touchMode) return;
    if (this._joyPointerId !== null) return;
    if (event.pointerType === 'mouse' && !this.touchMode) return;
    event.preventDefault();
    this._joyPointerId = event.pointerId;
    try {
      this.joyZone.setPointerCapture(event.pointerId);
    } catch {
      // Best-effort.
    }
    this.joyZone.classList.add('is-active');
    this._updateJoystick(event.clientX, event.clientY);
  }

  _onJoyMove(event) {
    if (event.pointerId !== this._joyPointerId) return;
    event.preventDefault();
    this._updateJoystick(event.clientX, event.clientY);
  }

  _updateJoystick(clientX, clientY) {
    if (!this.joyZone) return;
    const rect = this.joyZone.getBoundingClientRect();
    const cx = rect.left + rect.width / 2;
    const cy = rect.top + rect.height / 2;
    const radius = Math.max(26, Math.min(rect.width, rect.height) * 0.31);
    let dx = (clientX - cx) / radius;
    let dy = (clientY - cy) / radius;
    const length = Math.hypot(dx, dy);
    if (length > 1) {
      dx /= length;
      dy /= length;
    }
    const dead = 0.08;
    const magnitude = Math.hypot(dx, dy);
    if (magnitude < dead) {
      this.joyX = 0;
      this.joyY = 0;
      this.touchSprint = false;
      dx = 0;
      dy = 0;
    } else {
      // Rescale so movement starts smoothly after the dead zone.
      const scaled = Math.min(1, (magnitude - dead) / (1 - dead));
      this.joyX = (dx / magnitude) * scaled;
      this.joyY = (dy / magnitude) * scaled;
      this.touchSprint = scaled > 0.92;
    }
    if (this.joyKnob) {
      this.joyKnob.style.transform = `translate3d(${(dx * radius).toFixed(1)}px, ${(dy * radius).toFixed(1)}px, 0)`;
    }
  }

  _onJoyEnd(event) {
    if (event.pointerId !== undefined && event.pointerId !== this._joyPointerId) return;
    this._joyPointerId = null;
    this.joyX = 0;
    this.joyY = 0;
    this.touchSprint = false;
    this.joyZone?.classList.remove('is-active');
    if (this.joyKnob) this.joyKnob.style.transform = 'translate3d(0px, 0px, 0)';
  }

  // ---- Touch camera look zone ----------------------------------------------

  _onLookDown(event) {
    if (!this.enabled || !this.touchMode) return;
    if (this._lookPointerId !== null) return;
    event.preventDefault();
    this._lookPointerId = event.pointerId;
    this._lookLastX = event.clientX;
    this._lookLastY = event.clientY;
    try {
      this.lookZone.setPointerCapture(event.pointerId);
    } catch {
      // Best-effort.
    }
    this.lookZone.classList.add('is-active');
  }

  _onLookMove(event) {
    if (event.pointerId !== this._lookPointerId) return;
    event.preventDefault();
    const dx = event.clientX - this._lookLastX;
    const dy = event.clientY - this._lookLastY;
    this._lookLastX = event.clientX;
    this._lookLastY = event.clientY;
    // Touch drags cover more screen distance than a locked mouse; scale lightly.
    this.lookDX += dx * 1.45;
    this.lookDY += dy * 1.45;
  }

  _onLookEnd(event) {
    if (event.pointerId !== undefined && event.pointerId !== this._lookPointerId) return;
    this._lookPointerId = null;
    this.lookZone?.classList.remove('is-active');
  }

  _onGlobalPointerEnd(event) {
    if (event.pointerId === this._joyPointerId) this._onJoyEnd(event);
    if (event.pointerId === this._lookPointerId) this._onLookEnd(event);
  }

  // ---- Polling API ----------------------------------------------------------

  /** Returns normalized camera-relative movement intent. */
  pollPad(dt) {
    let pad;
    // An embedded preview may block Gamepad via Permissions Policy.
    try { pad = this.win.navigator.getGamepads?.()?.[0]; } catch { /* keyboard stays active */ }
    const active = pad?.mapping === 'standard';
    const axis = i => {
      const v = active ? pad.axes[i] || 0 : 0;
      return Math.sign(v) * Math.max(0, Math.abs(v) - .16) / .84;
    };
    this.padX = axis(0);
    this.padY = axis(1);
    this.lookDX += axis(2) * 720 * dt;
    this.lookDY += axis(3) * 720 * dt;
    const held = i => active && pad.buttons[i]?.pressed;
    this.padFire = held(7);
    this.padShield = held(4);
    this.padAim = held(6);
    const bits = (held(0)?1:0) | (held(1)?2:0) | (held(5)?4:0) | (held(2)?8:0);
    const pressed = bits & ~this.padBits;
    this.padBits = bits;
    if (pressed & 1) this.jumpQueued = true;
    if (pressed & 2) this.dodgeQueued = true;
    if (pressed & 4) this.shockQueued = true;
    if (pressed & 8) this.actions.add('KeyT');
  }

  getMove() {
    const k = this.keys;
    const kbForward = ((k.has('KeyW') || k.has('ArrowUp')) ? 1 : 0) - ((k.has('KeyS') || k.has('ArrowDown')) ? 1 : 0);
    const kbStrafe = ((k.has('KeyD') || k.has('ArrowRight')) ? 1 : 0) - ((k.has('KeyA') || k.has('ArrowLeft')) ? 1 : 0);
    let forward = kbForward - this.joyY - (this.padY || 0);
    let strafe = kbStrafe + this.joyX + (this.padX || 0);
    forward = Math.max(-1, Math.min(1, forward));
    strafe = Math.max(-1, Math.min(1, strafe));
    const length = Math.hypot(forward, strafe);
    if (length > 1) {
      forward /= length;
      strafe /= length;
    }
    return {
      forward,
      strafe,
      magnitude: Math.min(1, length),
      sprint: k.has('ShiftLeft') || k.has('ShiftRight') || this.touchSprint,
    };
  }

  consumeLook() {
    const dx = this.lookDX;
    const dy = this.invertY ? -this.lookDY : this.lookDY;
    this.lookDX = 0;
    this.lookDY = 0;
    return { dx, dy };
  }

  consumePresses() {
    const presses = {
      jump: this.jumpQueued,
      dodge: this.dodgeQueued,
      shockwave: this.shockQueued,
      recenter: this.recenterQueued,
      switchShoulder: this.switchShoulderQueued,
    };
    this.jumpQueued = false;
    this.dodgeQueued = false;
    this.shockQueued = false;
    this.recenterQueued = false;
    this.switchShoulderQueued = false;
    return presses;
  }

  get fireHeld() {
    return !!this.padFire || this.mouseFire || this.touchFire;
  }

  get aimHeld() {
    return !!this.padAim || this.mouseAim && !this.touchMode;
  }

  get shieldHeld() {
    return !!this.padShield || this.keys.has('KeyE') || this.touchShield;
  }

  hasPendingPresses() {
    return this.jumpQueued || this.dodgeQueued || this.shockQueued || this.recenterQueued || this.switchShoulderQueued;
  }

  destroy() {
    const win = this.win;
    win.removeEventListener('keydown', this._onKeyDown);
    win.removeEventListener('keyup', this._onKeyUp);
    win.removeEventListener('blur', this._onBlur);
    win.removeEventListener('pointermove', this._onPointerMove);
    win.removeEventListener('pointerup', this._onPointerUp);
    win.removeEventListener('pointercancel', this._onPointerUp);
    win.removeEventListener('pointerup', this._onGlobalPointerEnd);
    win.removeEventListener('pointercancel', this._onGlobalPointerEnd);
    this.doc.removeEventListener('pointerlockchange', this._onPointerLockChange);
    if (this.canvas) {
      this.canvas.removeEventListener('pointerdown', this._onCanvasPointerDown);
      this.canvas.removeEventListener('contextmenu', this._onCanvasContextMenu);
    }
  }
}
