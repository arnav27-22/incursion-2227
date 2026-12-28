/**
 * INCURSION 2227 — original lightweight Web Audio sound engine.
 * Every effect is synthesised at runtime with oscillators and filtered noise;
 * there are no downloaded or sampled assets. The context is created lazily
 * after the first user gesture so autoplay policies are respected.
 */
function clamp01(value) {
  return Math.min(1, Math.max(0, Number(value) || 0));
}

export class AudioEngine {
  constructor({ masterVolume = 0.8, sfxVolume = 0.9, ambienceVolume = 0.7, interfaceVolume = 0.85, ...mix } = {}) {
    this.masterVolume = clamp01(masterVolume);
    this.sfxVolume = clamp01(sfxVolume);
    this.ambienceVolume = clamp01(ambienceVolume);
    this.interfaceVolume = clamp01(interfaceVolume);
    this.mix = mix;
    this.ctx = null;
    this.master = null;
    this.sfxBus = null;
    this.noiseBuffer = null;
    this.droneNodes = null;
    this.ready = false;
    this.paused = false;
    this.stride = 0;
    this.ambientTimer = 4;
    this.listener = null;
    this.grounded = true;
  }

  get supported() {
    return typeof window !== 'undefined' && Boolean(window.AudioContext || window.webkitAudioContext);
  }

  /** Call from a click/keydown/touch handler. Safe to call repeatedly. */
  unlock() {
    if (!this.supported) return false;
    // Where the User Activation API exists, wait for a real gesture before
    // creating the context so browsers never log an autoplay warning.
    const activation = typeof navigator !== 'undefined' ? navigator.userActivation : null;
    if (activation && activation.hasBeenActive === false) return false;
    try {
      if (!this.ctx) {
        const Ctor = window.AudioContext || window.webkitAudioContext;
        this.ctx = new Ctor();
        this.master = this.ctx.createGain();
        this.master.gain.value = this.paused ? 0 : this.masterVolume;
        const limiter = this.ctx.createDynamicsCompressor();
        limiter.threshold.value = -10;
        limiter.ratio.value = 8;
        limiter.attack.value = 0.002;
        this.master.connect(limiter);
        limiter.connect(this.ctx.destination);
        this.interfaceBus = this.ctx.createGain();
        this.interfaceBus.gain.value = this.interfaceVolume;
        this.interfaceBus.connect(this.master);
        this.ambienceBus = this.ctx.createGain();
        this.ambienceBus.gain.value = this.ambienceVolume;
        this.ambienceBus.connect(this.master);
        this.sfxBus = this.ctx.createGain();
        this.sfxBus.gain.value = this.sfxVolume;
        this.sfxBus.connect(this.master);
        this.voices = 0;
        this.channels = {};
        for (const name of ['weapons','character','enemies','aircraft','cinematics','dialogue','music']) {
          const bus = this.channels[name] = this.ctx.createGain();
          bus.gain.value = clamp01(this.mix[name + 'Volume'] ?? 1);
          bus.connect(name === 'music' ? this.master : this.sfxBus);
        }
        this._buildNoiseBuffer();
        this._buildDroneHum();
        this.ready = true;
      }
      if (this.ctx.state === 'suspended') {
        this.ctx.resume().catch(() => {});
      }
      return true;
    } catch {
      this.ready = false;
      return false;
    }
  }

  _buildNoiseBuffer() {
    const sampleRate = this.ctx.sampleRate;
    const length = Math.floor(sampleRate * 1.0);
    const buffer = this.ctx.createBuffer(1, length, sampleRate);
    const data = buffer.getChannelData(0);
    let last = 0;
    for (let i = 0; i < length; i += 1) {
      // Slightly smoothed white noise sounds less harsh than raw random values.
      const white = Math.random() * 2 - 1;
      last = last * 0.35 + white * 0.65;
      data[i] = last;
    }
    this.noiseBuffer = buffer;
  }

  _buildDroneHum() {
    const ctx = this.ctx;
    const oscA = ctx.createOscillator();
    oscA.type = 'sawtooth';
    oscA.frequency.value = 48;
    const oscB = ctx.createOscillator();
    oscB.type = 'triangle';
    oscB.frequency.value = 96.5;
    const filter = ctx.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.value = 190;
    filter.Q.value = 1.8;
    const gain = ctx.createGain();
    gain.gain.value = 0;
    oscA.connect(filter);
    oscB.connect(filter);
    filter.connect(gain);
    gain.connect(this.sfxBus);
    oscA.start();
    oscB.start();
    // A single filtered noise source supplies the wind between towers.
    this.wind = ctx.createBufferSource();
    this.wind.buffer = this.noiseBuffer;
    this.wind.loop = true;
    const air = ctx.createBiquadFilter();
    air.type = 'lowpass';
    air.frequency.value = 570;
    this.windGain = ctx.createGain();
    this.windGain.gain.value = 0;
    this.wind.connect(air).connect(this.windGain).connect(this.ambienceBus);
    this.wind.start();
    this.droneNodes = { oscA, oscB, filter, gain };
  }

  setVolumes({ masterVolume = this.masterVolume, sfxVolume = this.sfxVolume, ambienceVolume = this.ambienceVolume, interfaceVolume = this.interfaceVolume, ...mix } = {}) {
    Object.assign(this.mix, mix);
    if (this.channels) {
      for (const [name, bus] of Object.entries(this.channels)) {
        bus.gain.setTargetAtTime(clamp01(this.mix[name + 'Volume'] ?? 1), this.ctx.currentTime, .03);
      }
    }
    this.masterVolume = clamp01(masterVolume);
    this.sfxVolume = clamp01(sfxVolume);
    this.ambienceVolume = clamp01(ambienceVolume);
    this.interfaceVolume = clamp01(interfaceVolume);
    if (!this.ready || !this.ctx) return;
    const now = this.ctx.currentTime;
    try {
      this.master.gain.setTargetAtTime(this.paused ? 0 : this.masterVolume, now, 0.03);
      this.interfaceBus.gain.setTargetAtTime(this.interfaceVolume, now, 0.03);
      this.ambienceBus.gain.setTargetAtTime(this.ambienceVolume, now, 0.03);
      this.sfxBus.gain.setTargetAtTime(this.sfxVolume, now, 0.03);
    } catch {
      // Param automation can fail if the context is closing; harmless.
    }
  }

  setPaused(paused) {
    this.paused = Boolean(paused);
    if (!this.ready || !this.ctx) return;
    const now = this.ctx.currentTime;
    try {
      this.master.gain.setTargetAtTime(this.paused ? 0 : this.masterVolume, now, 0.03);
      if (this.paused) this.droneNodes.gain.gain.setTargetAtTime(0, now, 0.05);
    } catch {
      // Ignore automation errors on closed contexts.
    }
  }

  /** Updates the continuous drone hum (proximity 0..1, active boolean). */
  updateDroneHum(active, proximity = 0) {
    if (!this.ready || !this.ctx || !this.droneNodes) return;
    const now = this.ctx.currentTime;
    const prox = clamp01(proximity);
    const target = this.paused || !active ? 0 : (0.02 + prox * 0.055);
    try {
      if (!active) this.windGain.gain.setTargetAtTime(0, now, 0.12);
      this.droneNodes.gain.gain.setTargetAtTime(target, now, 0.14);
      this.droneNodes.oscA.frequency.setTargetAtTime(44 + prox * 16, now, 0.2);
      this.droneNodes.oscB.frequency.setTargetAtTime(89 + prox * 28, now, 0.2);
    } catch {
      // Ignore.
    }
  }

  _track(node) {
    this.voices++;
    node.onended = () => { this.voices--; node.disconnect(); };
  }

  // Original sparse synth bed. Schedule only the current chord to keep pause responsive.
  score(dt, chapter, danger) {
    if (!this.ready || this.paused) return;
    this.beat = (this.beat || 0) - dt;
    if (this.beat > 0) return;
    const urgent = danger || chapter === 8 || chapter === 12;
    this.beat = urgent ? 1.2 : 3.2;
    this.bar = ((this.bar || 0) + 1) % 4;
    const base = [55, 65.41, 49, 41.2][this.bar] * (chapter >= 5 && chapter <= 8 ? 2 : 1);
    const target = this.channels.music;
    this._tone({ target, freq:base, attack:.22, duration:this.beat*1.3, volume:.052 });
    this._tone({ target, freq:base*3.002, attack:.35, duration:this.beat, volume:.017 });
    if (urgent) this._tone({ target, freq:base*2, endFreq:base, delay:.6, duration:.29, volume:.045 });
  }

  radioCue() {
    this._noise({ target:this.channels?.dialogue, duration:.12, volume:.045, freq:2100, endFreq:830 });
  }

  _tone({
    freq = 440,
    endFreq = freq,
    type = 'sine',
    duration = 0.2,
    volume = 0.2,
    delay = 0,
    attack = 0.006,
    target = null,
  } = {}) {
    if (!this.ready || !this.ctx || this.ctx.state === 'closed' || this.voices >= 32) return;
    try {
      const ctx = this.ctx;
      const start = ctx.currentTime + delay;
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = type;
      osc.frequency.setValueAtTime(Math.max(20, freq), start);
      if (endFreq !== freq) {
        osc.frequency.exponentialRampToValueAtTime(Math.max(20, endFreq), start + duration);
      }
      gain.gain.setValueAtTime(0.0001, start);
      gain.gain.exponentialRampToValueAtTime(Math.max(0.0002, volume), start + Math.min(attack, duration * 0.3));
      gain.gain.exponentialRampToValueAtTime(0.0001, start + duration);
      osc.connect(gain);
      gain.connect(target || this.sfxBus);
      this._track(osc);
      osc.start(start);
      osc.stop(start + duration + 0.03);
    } catch {
      // Audio failure should never interrupt gameplay.
    }
  }

  _noise({
    duration = 0.2,
    volume = 0.2,
    filterType = 'bandpass',
    freq = 1200,
    endFreq = freq,
    q = 0.9,
    delay = 0,
    attack = 0.005,
    target = null,
  } = {}) {
    if (!this.ready || !this.ctx || !this.noiseBuffer || this.ctx.state === 'closed' || this.voices >= 32) return;
    try {
      const ctx = this.ctx;
      const start = ctx.currentTime + delay;
      const source = ctx.createBufferSource();
      source.buffer = this.noiseBuffer;
      source.loop = true;
      const filter = ctx.createBiquadFilter();
      filter.type = filterType;
      filter.frequency.setValueAtTime(Math.max(30, freq), start);
      if (endFreq !== freq) {
        filter.frequency.exponentialRampToValueAtTime(Math.max(30, endFreq), start + duration);
      }
      filter.Q.value = q;
      const gain = ctx.createGain();
      gain.gain.setValueAtTime(0.0001, start);
      gain.gain.exponentialRampToValueAtTime(Math.max(0.0002, volume), start + Math.min(attack, duration * 0.3));
      gain.gain.exponentialRampToValueAtTime(0.0001, start + duration);
      source.connect(filter);
      filter.connect(gain);
      gain.connect(target || this.sfxBus);
      this._track(source);
      source.start(start, Math.random() * 0.4);
      source.stop(start + duration + 0.03);
    } catch {
      // Ignore audio failures.
    }
  }

  // Distance attenuation and view-relative stereo position at emission time.
  _spatial(source) {
    if (!this.ready || !this.listener || !source) return this.channels?.enemies;
    const dx = source.x - this.listener.x;
    const dz = source.z - this.listener.z;
    const distance = Math.hypot(dx, dz) || 0.001;
    const gain = this.ctx.createGain();
    gain.gain.value = 1 / (1 + distance * 0.048);
    if (!this.ctx.createStereoPanner) {
      gain.connect(this.channels?.enemies);
      return gain;
    }
    const pan = this.ctx.createStereoPanner();
    pan.pan.value = Math.min(1, Math.max(-1, (dx * this.rightX + dz * this.rightZ) / distance));
    gain.connect(pan).connect(this.channels?.enemies);
    return gain;
  }

  updateWorld(dt, player, camera) {
    if (!this.ready || this.paused) return;
    this.listener = player;
    this.rightX = camera.matrixWorld.elements[0];
    this.rightZ = camera.matrixWorld.elements[2];
    const speed = Math.hypot(player.vx, player.vz);
    const time = this.ctx.currentTime;
    this.windGain.gain.setTargetAtTime(0.052 + Math.min(speed, 8) * 0.005 + 0.015 * Math.sin(time), time, 0.3);
    this.ambientTimer -= dt;
    if (this.ambientTimer <= 0) {
      this.ambientTimer = 7 + Math.random() * 7;
      const target = this.ambienceBus;
      this._noise({ target, duration: 2.5, volume: 0.17, filterType: 'lowpass', freq: 360, endFreq: 85 });
      this._tone({ target, duration: 2.8, attack: 0.75, freq: 399, endFreq: 650, volume: 0.015, delay: 0.5 });
      this._tone({ target, type: 'triangle', duration: 1.2, freq: 119, volume: 0.026 });
    }
    const landing = !this.grounded && player.grounded;
    this.grounded = player.grounded;
    if (!player.grounded || player.dodgeTimer > 0) return;
    this.stride += speed * dt;
    if (!landing && this.stride < (speed > 5 ? 1.92 : 1.55)) return;
    this.stride = 0;
    const paved = Math.abs(player.x) < 28 && player.z > -33 && player.z < 16;
    const pitch = (paved ? 158 : 122) * (0.94 + Math.random() * 0.12);
    this._tone({ target: this.channels?.character, freq: pitch, endFreq: 58, volume: landing ? 0.19 : 0.088, duration: 0.15 });
    this._noise({ target: this.channels?.character, freq: paved ? 1420 : 750, endFreq: 300, volume: 0.125, duration: 0.14 });
    this._tone({ target: this.channels?.character, freq: pitch * 8, endFreq: pitch * 4, type: 'triangle', duration: 0.07, volume: 0.033, delay: 0.028 });
    this._noise({ target: this.channels?.character, freq: 730, endFreq: 1700, volume: 0.036, duration: 0.17, delay: 0.074 });
  }

  // ---- Public sound effects ------------------------------------------------

  playSwitch(){this._noise({ target: this.channels?.weapons,freq:1780,endFreq:500,duration:.11,volume:.09});}
  playArc(){this._tone({ target: this.channels?.weapons,type:'sawtooth',freq:840,endFreq:46,duration:.23,volume:.09});}
  playBeam(){this._tone({ target: this.channels?.weapons,type:'triangle',freq:360,endFreq:220,duration:.09,volume:.064});}
  playOverdrive(){this._tone({ target: this.channels?.weapons,freq:52,endFreq:670,duration:.85,volume:.16});}
  playTerminal(){
    this._tone({freq:620,endFreq:910,duration:.15,volume:.08});
    this._tone({freq:1190,duration:.11,delay:.16,volume:.06});
  }
  playDoor(){this._noise({duration:1.55,freq:160,endFreq:1400,volume:.19});}
  playLock(){this._tone({ target: this.channels?.aircraft,freq:1140,duration:.21,volume:.07});}
  playIgnition(){
    this._noise({ target: this.channels?.aircraft,freq:110,endFreq:1860,duration:2.6,volume:.26});
    this._tone({ target: this.channels?.aircraft,type:'triangle',freq:35,endFreq:312,duration:2.9,volume:.14});
  }
  flight(f){
    if(!this.ready||!f.powered||this.paused)return;
    const t=this.ctx.currentTime;
    const air=Math.exp(-f.altitude/9000);
    this.windGain.gain.setTargetAtTime((.03+f.speed*.0006)*air,t,.14);
    this.droneNodes.oscA.frequency.setTargetAtTime(48+f.speed*.21,t,.12);
    this.droneNodes.oscB.frequency.setTargetAtTime(80+f.speed*.47,t,.12);
    this.droneNodes.gain.gain.setTargetAtTime((f.boost?.12:.061)*f.ignition/3,t,.12);
  }
  stopFlight(){this.updateDroneHum(false,0);}

  playUi() {
    this._tone({ target: this.interfaceBus, freq: 620, endFreq: 440, type: 'triangle', duration: 0.06, volume: 0.085 });
  }

  playMenu() {
    this._tone({ target: this.interfaceBus, freq: 196, endFreq: 262, type: 'sine', duration: 0.16, volume: 0.07, delay: 0.02 });
    this._tone({ target: this.interfaceBus, freq: 294, endFreq: 392, type: 'triangle', duration: 0.22, volume: 0.055, delay: 0.08 });
  }

  playRifle() {
    this._tone({ target: this.channels?.weapons, freq: 970 + Math.random() * 130, endFreq: 190, type: 'triangle', duration: 0.13, volume: 0.15 });
    this._tone({ target: this.channels?.weapons, freq: 190, endFreq: 67, duration: 0.15, volume: 0.15 });
    this._noise({ target: this.channels?.weapons, freq: 1840, endFreq: 520, volume: 0.07, duration: 0.26, delay: 0.035 });
    this._tone({ target: this.channels?.weapons, freq: 2200, endFreq: 520, type: 'square', duration: 0.055, volume: 0.055 });
    this._noise({ target: this.channels?.weapons, duration: 0.055, volume: 0.1, filterType: 'highpass', freq: 2200, endFreq: 1100 });
  }

  playEnemyRifle(source) {
    const target = this._spatial(source);
    this._tone({ target, freq: 360, endFreq: 95, type: 'sawtooth', duration: 0.2, volume: 0.13 });
    this._noise({ target, duration: 0.1, volume: 0.08, filterType: 'bandpass', freq: 900, endFreq: 380, q: 1.1 });
  }

  playImpact() {
    this._noise({ duration: 0.085, volume: 0.13, filterType: 'bandpass', freq: 1900, endFreq: 620, q: 1.2 });
    this._tone({ freq: 760, endFreq: 300, type: 'triangle', duration: 0.07, volume: 0.07 });
  }

  playHitConfirm() {
    this._tone({ freq: 1250, endFreq: 1680, type: 'triangle', duration: 0.055, volume: 0.09 });
  }

  playJump() {
    this._tone({ target: this.channels?.character, freq: 190, endFreq: 360, type: 'sine', duration: 0.14, volume: 0.09 });
  }

  playDodge() {
    this._noise({ target: this.channels?.character, duration: 0.16, volume: 0.1, filterType: 'bandpass', freq: 500, endFreq: 1600, q: 0.8 });
  }

  playShieldOn() {
    this._tone({ target: this.channels?.character, freq: 250, endFreq: 720, type: 'sine', duration: 0.24, volume: 0.11 });
    this._tone({ target: this.channels?.character, freq: 500, endFreq: 1440, type: 'triangle', duration: 0.2, volume: 0.045 });
  }

  playShieldHit() {
    this._tone({ target: this.channels?.character, freq: 460, endFreq: 160, type: 'triangle', duration: 0.16, volume: 0.14 });
    this._noise({ target: this.channels?.character, duration: 0.09, volume: 0.08, filterType: 'highpass', freq: 1800 });
  }

  playShieldBreak() {
    this._tone({ target: this.channels?.character, freq: 340, endFreq: 70, type: 'sawtooth', duration: 0.34, volume: 0.16 });
    this._noise({ target: this.channels?.character, duration: 0.2, volume: 0.12, filterType: 'bandpass', freq: 1600, endFreq: 300, q: 1 });
  }

  playShockwave() {
    this._tone({ target: this.channels?.character, freq: 130, endFreq: 36, type: 'sine', duration: 0.55, volume: 0.32 });
    this._tone({ target: this.channels?.character, freq: 760, endFreq: 1900, type: 'sawtooth', duration: 0.26, volume: 0.06 });
    this._noise({ target: this.channels?.character, duration: 0.5, volume: 0.22, filterType: 'lowpass', freq: 1000, endFreq: 140, q: 0.7 });
  }

  playPlayerHit() {
    this._tone({ target: this.channels?.character, freq: 170, endFreq: 52, type: 'sine', duration: 0.22, volume: 0.3 });
    this._noise({ target: this.channels?.character, duration: 0.11, volume: 0.14, filterType: 'bandpass', freq: 520, endFreq: 180, q: 0.9 });
  }

  playExplosion(reinforced = false, source) {
    const target = this._spatial(source);
    const big = reinforced ? 1.35 : 1;
    this._noise({ target, duration: 0.62 * big, volume: 0.3, filterType: 'lowpass', freq: 1500, endFreq: 90, q: 0.7 });
    this._noise({ target, duration: 0.24, volume: 0.14, filterType: 'bandpass', freq: 2400, endFreq: 500, q: 0.7 });
    this._tone({ target, freq: 96, endFreq: 30, type: 'sine', duration: 0.5 * big, volume: 0.3 });
  }

  playLowHealth() {
    this._tone({ freq: 680, type: 'square', duration: 0.085, volume: 0.05 });
    this._tone({ freq: 510, type: 'square', duration: 0.1, volume: 0.045, delay: 0.13 });
  }

  playDroneAlert(source) {
    const target = this._spatial(source);
    this._tone({ target, freq: 920, endFreq: 1080, type: 'square', duration: 0.07, volume: 0.05 });
    this._tone({ target, freq: 1080, endFreq: 880, type: 'square', duration: 0.07, volume: 0.045, delay: 0.11 });
  }

  playWaveStart() {
    this._tone({ target: this.channels?.cinematics, freq: 140, endFreq: 420, type: 'sawtooth', duration: 0.42, volume: 0.1 });
    this._tone({ target: this.channels?.cinematics, freq: 280, endFreq: 840, type: 'triangle', duration: 0.38, volume: 0.055, delay: 0.08 });
  }

  playVictory() {
    const notes = [392, 523.25, 659.25, 783.99, 1046.5];
    notes.forEach((freq, index) => {
      this._tone({ target: this.channels?.cinematics, freq, type: 'triangle', duration: 0.42, volume: 0.13, delay: index * 0.13 });
      this._tone({ target: this.channels?.cinematics, freq: freq / 2, type: 'sine', duration: 0.5, volume: 0.06, delay: index * 0.13 });
    });
    this._tone({ target: this.channels?.cinematics, freq: 130.81, type: 'sine', duration: 1.15, volume: 0.09, delay: 0.05, attack: 0.15 });
  }

  playDefeat() {
    const notes = [220, 185, 146.83, 110];
    notes.forEach((freq, index) => {
      this._tone({ target: this.channels?.cinematics, freq, endFreq: freq * 0.94, type: 'sawtooth', duration: 0.46, volume: 0.085, delay: index * 0.2 });
      this._tone({ target: this.channels?.cinematics, freq: freq / 2, type: 'sine', duration: 0.5, volume: 0.1, delay: index * 0.2 });
    });
    this._tone({ target: this.channels?.cinematics, freq: 55, type: 'sine', duration: 1.2, volume: 0.16, delay: 0.36, attack: 0.1 });
  }

  destroy() {
    try {
      if (this.ctx) {
        this.wind?.stop();
        this.droneNodes?.oscA.stop();
        this.droneNodes?.oscB.stop();
        this.ctx.close().catch(() => {});
      }
    } catch {
      // Ignore.
    }
    this.wind = this.windGain = this.noiseBuffer = this.listener = null;
    this.ambienceBus = this.interfaceBus = this.master = this.sfxBus = null;
    this.channels = null;
    this.ctx = null;
    this.ready = false;
    this.droneNodes = null;
  }
}
