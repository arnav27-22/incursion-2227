/**
 * INCURSION 2227 — Incursion Drone brain / state machine.
 * Pure logic (no DOM or Three.js) driving both the 3D drone and unit tests.
 *
 * States: patrol → detect → approach → aim → telegraph → attack → reposition
 *         (plus damaged interrupt and destroyed terminal state).
 */
export const DRONE_STATES = Object.freeze([
  'patrol',
  'detect',
  'approach',
  'aim',
  'telegraph',
  'attack',
  'reposition',
  'damaged',
  'destroyed',
]);

function unit(label,maxHp,speed,preferredRange,attackDamage,attackCooldown,telegraphDuration,score){
  return Object.freeze({label,maxHp,speed,preferredRange,attackDamage,attackCooldown,telegraphDuration,
    aimDuration:.38,projectileSpeed:23,projectileRadius:.32,score});
}
export const DRONE_SPECS = Object.freeze({
  atlas:unit('ATLAS-9',390,1.8,22,20,2.2,1.25,900),
  nexus:unit('NEXUS PRIME',740,1.6,24,26,2.1,1.2,1600),
  scout:unit('Scout',38,7,12,7,2,.7,75),
  sentinel:unit('Sentinel',94,3.4,16,14,2,.9,145),
  architect:unit('Architect',105,3.2,16,8,3,.91,230),
  spectre:unit('Spectre',88,7.4,3.8,14,1.8,.7,170),
  stalker:unit('Stalker',94,7.2,4.2,17,1.85,.75,180),
  colossus:unit('Colossus',410,2.2,17,18,2.8,1.1,650),
  temporal:unit('Temporal Hunter',155,6.8,5,16,1.8,.8,320),
  hunter:unit('Hunter',62,6.2,4,15,2,.78,125),
  titan:unit('Titan',245,2.3,14,22,2.8,1.15,380),
  reaver:unit('Reaver',140,6.6,9,16,1.7,.72,240),
  bulwark:unit('Bulwark',320,2.0,15,24,2.6,1.1,460),
  basic: Object.freeze({
    label: 'Incursion Drone',
    maxHp: 60,
    speed: 4.4,
    preferredRange: 10.5,
    attackDamage: 12,
    attackCooldown: 1.95,
    telegraphDuration: 0.8,
    aimDuration: 0.32,
    projectileSpeed: 22,
    projectileRadius: 0.3,
    score: 100,
  }),
  reinforced: Object.freeze({
    label: 'Reinforced Incursion Drone',
    maxHp: 160,
    speed: 3.3,
    preferredRange: 9.0,
    attackDamage: 18,
    attackCooldown: 2.25,
    telegraphDuration: 1.0,
    aimDuration: 0.36,
    projectileSpeed: 26,
    projectileRadius: 0.38,
    score: 250,
  }),
});

export class DroneBrain {
  constructor({ type = 'basic', id = 'drone', repositionDir = 1, hpScale = 1 } = {}) {
    if (!DRONE_SPECS[type]) throw new Error(`Unknown drone type: ${type}`);
    this.type = type;
    this.id = id;
    this.spec = DRONE_SPECS[type];
    // Difficulty scaling only changes enemy hull; boss pools scale in Guardian.
    this.hpScale = Math.max(0.25, Number(hpScale) || 1);
    this.repositionDir = repositionDir >= 0 ? 1 : -1;
    this.processedHits = new Set();
    this.reset();
  }

  get maxHp() {
    return this.spec.maxHp === undefined ? 1 : Math.max(1, Math.round(this.spec.maxHp * this.hpScale));
  }

  reset() {
    this.hp = this.maxHp;
    this.state = 'patrol';
    this.stateTime = 0;
    this.attackCooldown = this.spec.attackCooldown * 0.45;
    this.totalTime = 0;
    this.damageTaken = 0;
    this.hitsTaken = 0;
    this.lastDamageTime = -10;
    this.processedHits.clear();
  }

  _enter(state) {
    this.state = state;
    this.stateTime = 0;
  }

  takeDamage(amount, hitId = null) {
    const value = Math.max(0, Number(amount) || 0);
    if (this.state === 'destroyed' || value <= 0) {
      return { applied: false, destroyed: this.state === 'destroyed', damage: 0, hp: this.hp };
    }
    if (hitId !== null && hitId !== undefined) {
      const key = String(hitId);
      if (this.processedHits.has(key)) {
        return { applied: false, destroyed: false, damage: 0, hp: this.hp };
      }
      this.processedHits.add(key);
      if (this.processedHits.size > 96) {
        const oldest = this.processedHits.values().next().value;
        this.processedHits.delete(oldest);
      }
    }
    const applied = Math.min(this.hp, value);
    this.hp = Math.max(0, this.hp - value);
    this.damageTaken += applied;
    this.hitsTaken += 1;
    this.lastDamageTime = this.totalTime;

    if (this.hp <= 0) {
      this.hp = 0;
      this._enter('destroyed');
      return { applied: true, destroyed: true, damage: applied, hp: 0 };
    }

    // Any non-lethal hit interrupts an aim/telegraph and staggers briefly.
    this._enter('damaged');
    return { applied: true, destroyed: false, damage: applied, hp: this.hp };
  }

  /**
   * Advances the state machine. ctx: { distance, hasLineOfSight, playerAlive }.
   * Returns 'fire' on the exact frame an attack should be emitted, else null.
   */
  update(dt, ctx = {}) {
    if (this.state === 'destroyed') return null;
    const step = Math.min(Math.max(Number(dt) || 0, 0), 0.1);
    this.stateTime += step;
    this.totalTime += step;
    this.attackCooldown = Math.max(0, this.attackCooldown - step);

    const distance = Math.max(0, Number(ctx.distance) || 0);
    const los = Boolean(ctx.hasLineOfSight);
    const alive = ctx.playerAlive !== false;
    const spec = this.spec;

    switch (this.state) {
      case 'patrol':
        if (alive && (distance < 40 || los)) this._enter('detect');
        break;

      case 'detect':
        if (!alive) {
          this._enter('patrol');
        } else if (this.stateTime >= 0.45) {
          this._enter('approach');
        }
        break;

      case 'approach':
        if (!alive) {
          this._enter('patrol');
        } else if (los && distance <= spec.preferredRange) {
          this._enter('aim');
        } else if (this.stateTime > 8) {
          this._enter('reposition');
        }
        break;

      case 'aim':
        if (!alive) {
          this._enter('patrol');
        } else if (!los && this.stateTime > 0.55) {
          this._enter('reposition');
        } else if (this.stateTime >= spec.aimDuration && this.attackCooldown <= 0) {
          if (los) this._enter('telegraph');
          else this._enter('reposition');
        }
        break;

      case 'telegraph':
        if (!alive) {
          this._enter('patrol');
        } else if (!los) {
          // Never fire through solid cover: abort the wind-up if line of sight breaks.
          this._enter('reposition');
        } else if (this.stateTime >= spec.telegraphDuration) {
          this._enter('attack');
          this.attackCooldown = spec.attackCooldown;
          return 'fire';
        }
        break;

      case 'attack':
        if (this.stateTime >= 0.28) {
          this._enter('reposition');
          this.repositionDir = -this.repositionDir;
        }
        break;

      case 'reposition':
        if (!alive) {
          this._enter('patrol');
        } else if (los && distance <= spec.preferredRange + 6 && this.stateTime >= 0.85) {
          this._enter('aim');
        } else if (this.stateTime >= 2.4) {
          this._enter('approach');
        }
        break;

      case 'damaged':
        if (this.stateTime >= 0.24) {
          this._enter('reposition');
          this.repositionDir = -this.repositionDir;
        }
        break;

      default:
        this._enter('patrol');
    }

    return null;
  }

  /** Telegraph progress 0..1 for visuals and warnings. */
  get telegraphProgress() {
    if (this.state !== 'telegraph') return 0;
    return Math.min(1, this.stateTime / this.spec.telegraphDuration);
  }
}
