/**
 * INCURSION 2227 — player combat resources, shield and ability rules.
 * Pure state: no DOM, Three.js or browser globals. Imported by the game and Node tests.
 */
import { clamp } from './Collision.js';

export const PLAYER_STATS = Object.freeze({
  maxHealth: 100,
  maxEnergy: 100,
  maxShield: 50,
  walkSpeed: 4.4,
  sprintSpeed: 7.2,
  energyRegenPerSecond: 22,
  energyRegenDelay: 0.65,
  shieldDrainPerSecond: 9,
  shieldDamageEnergyCost: 0.3,
  shieldRegenPerSecond: 14,
  shieldRegenDelay: 2.8,
  fireEnergyCost: 4,
  shockwaveEnergyCost: 25,
  shockwaveCooldown: 6,
});

export class PlayerState {
  constructor(stats = PLAYER_STATS) {
    this.stats = stats;
    this.reset();
  }

  reset(snapshot = null) {
    const s = this.stats;
    this.health = clamp(Number(snapshot?.health ?? s.maxHealth), 0, s.maxHealth);
    this.energy = clamp(Number(snapshot?.energy ?? s.maxEnergy), 0, s.maxEnergy);
    this.shield = clamp(Number(snapshot?.shield ?? s.maxShield), 0, s.maxShield);
    this.shieldActive = false;
    this.shockwaveCooldown = 0;
    this.energyRegenDelay = 0;
    this.shieldRegenDelay = 0;
    this.lastDamageAmount = 0;
  }

  get isAlive() {
    return this.health > 0;
  }

  get shieldRaised() {
    return this.shieldActive && this.shield > 0 && this.energy > 0;
  }

  snapshot() {
    return { health: this.health, energy: this.energy, shield: this.shield };
  }

  update(dt) {
    const step = clamp(Number.isFinite(dt) ? dt : 0, 0, 0.1);
    if (step <= 0) return;
    const s = this.stats;

    this.shockwaveCooldown = Math.max(0, this.shockwaveCooldown - step);
    this.energyRegenDelay = Math.max(0, this.energyRegenDelay - step);
    this.shieldRegenDelay = Math.max(0, this.shieldRegenDelay - step);
    this.lastDamageAmount = Math.max(0, this.lastDamageAmount - step * 48);

    if (!this.isAlive) {
      this.shieldActive = false;
      return;
    }

    if (this.shieldActive) {
      this.energy = Math.max(0, this.energy - s.shieldDrainPerSecond * step);
      if (this.energy <= 0 || this.shield <= 0) {
        this.shieldActive = false;
      }
      return;
    }

    if (this.energyRegenDelay <= 0 && this.energy < s.maxEnergy) {
      this.energy = Math.min(s.maxEnergy, this.energy + s.energyRegenPerSecond * step);
    }
    if (this.shieldRegenDelay <= 0 && this.shield < s.maxShield) {
      this.shield = Math.min(s.maxShield, this.shield + s.shieldRegenPerSecond * step);
    }
  }

  /** Hold-to-raise shield. Returns true when the requested state is active. */
  setShield(active) {
    if (!active) {
      this.shieldActive = false;
      return false;
    }
    if (!this.isAlive || this.energy <= 0 || this.shield <= 0) {
      this.shieldActive = false;
      return false;
    }
    this.shieldActive = true;
    return true;
  }

  /**
   * Applies one damage instance. When the shield is raised it absorbs damage
   * first (and consumes energy per point absorbed). Returns a detailed result
   * so callers can trigger feedback and never deduct twice.
   */
  takeDamage(amount) {
    const value = Math.max(0, Number(amount) || 0);
    const result = {
      requested: value,
      absorbed: 0,
      shieldDamage: 0,
      healthDamage: 0,
      shieldBroken: false,
      died: false,
    };
    if (!this.isAlive || value <= 0) return result;

    this.shieldRegenDelay = this.stats.shieldRegenDelay;
    let remaining = value;

    if (this.shieldActive && this.shield > 0 && this.energy > 0) {
      const absorbed = Math.min(this.shield, remaining);
      this.shield -= absorbed;
      remaining -= absorbed;
      this.energy = Math.max(0, this.energy - absorbed * this.stats.shieldDamageEnergyCost);
      result.absorbed = absorbed;
      result.shieldDamage = absorbed;
      this.energyRegenDelay = Math.max(this.energyRegenDelay, this.stats.energyRegenDelay);
      if (this.shield <= 0 || this.energy <= 0) {
        result.shieldBroken = true;
        this.shieldActive = false;
        this.shieldRegenDelay = this.stats.shieldRegenDelay;
      }
    }

    if (remaining > 0) {
      const before = this.health;
      this.health = Math.max(0, this.health - remaining);
      result.healthDamage = before - this.health;
    }

    this.lastDamageAmount = value;
    if (this.health <= 0) {
      this.health = 0;
      this.shieldActive = false;
      result.died = true;
    }
    return result;
  }

  /** Weapon energy cost; returns false without spending when energy is low. */
  consumeShotEnergy(cost = this.stats.fireEnergyCost) {
    if (!this.isAlive || this.energy < cost) return false;
    this.energy = Math.max(0, this.energy - cost);
    this.energyRegenDelay = this.stats.energyRegenDelay;
    return true;
  }

  /** Radial energy shockwave: spends energy and starts cooldown. */
  tryShockwave() {
    if (!this.isAlive || this.shockwaveCooldown > 0) return false;
    if (this.energy < this.stats.shockwaveEnergyCost) return false;
    this.energy -= this.stats.shockwaveEnergyCost;
    this.shockwaveCooldown = this.stats.shockwaveCooldown;
    this.energyRegenDelay = Math.max(this.energyRegenDelay, 0.9);
    return true;
  }

  /** Adds energy/health only through explicit gameplay rewards (currently none). */
  restore(snapshot) {
    const s = this.stats;
    if (typeof snapshot.health === 'number') this.health = clamp(snapshot.health, 0, s.maxHealth);
    if (typeof snapshot.energy === 'number') this.energy = clamp(snapshot.energy, 0, s.maxEnergy);
    if (typeof snapshot.shield === 'number') this.shield = clamp(snapshot.shield, 0, s.maxShield);
  }
}
