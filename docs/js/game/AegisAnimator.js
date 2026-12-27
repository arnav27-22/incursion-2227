/**
 * INCURSION 2227 — procedural AEGIS-7 animation.
 * Time-based, frame-rate independent joint curves blended with exponential
 * smoothing. Covers idle, walk/run/sprint/strafing, jump, landing, aiming,
 * recoil, damage, shield, dodge and defeat.
 */

const POSE_KEYS = [
  'rootPitch', 'rootRoll',
  'pelvisY', 'pelvisPitch', 'pelvisRoll', 'pelvisYaw',
  'spineX', 'spineY', 'spineZ',
  'chestX', 'chestY', 'chestZ',
  'headX', 'headY', 'headZ',
  'lShoulderX', 'lShoulderY', 'lShoulderZ',
  'rShoulderX', 'rShoulderY', 'rShoulderZ',
  'lUpperX', 'lUpperY', 'lUpperZ',
  'rUpperX', 'rUpperY', 'rUpperZ',
  'lForeX', 'lForeY', 'lForeZ',
  'rForeX', 'rForeY', 'rForeZ',
  'lHandX', 'lHandY', 'lHandZ',
  'rHandX', 'rHandY', 'rHandZ',
  'lThighX', 'lThighY', 'lThighZ',
  'rThighX', 'rThighY', 'rThighZ',
  'lShinX', 'rShinX',
  'lFootX', 'rFootX', 'lFootZ', 'rFootZ',
  'weaponKick',
];

function makePose() {
  const pose = {};
  for (const key of POSE_KEYS) pose[key] = 0;
  return pose;
}

function clamp(value, min, max) {
  return Math.min(max, Math.max(min, value));
}

const PELVIS_BASE_Y = 0.98;

export class AegisAnimator {
  /**
   * @param {import('./AegisModel.js').AegisModel} model
   * @param {{ reducedMotion?: boolean }} options
   */
  constructor(model, { reducedMotion = false } = {}) {
    this.model = model;
    this.groups = model.groups;
    this.reducedMotion = Boolean(reducedMotion);
    this.current = makePose();
    this.target = makePose();
    this.phase = 0;
    this.time = 0;
    this.landing = 0;
    this.weaponBase = {
      x: this.groups.Weapon.position.x,
      y: this.groups.Weapon.position.y,
      z: this.groups.Weapon.position.z,
    };
    this.reset();
  }

  setReducedMotion(reducedMotion) {
    this.reducedMotion = Boolean(reducedMotion);
  }

  reset() {
    for (const key of POSE_KEYS) {
      this.current[key] = 0;
      this.target[key] = 0;
    }
    this.phase = 0;
    this.landing = 0;
    this._apply();
  }

  /**
   * Advances and applies the pose.
   * state: {
   *   speed, sprinting, aiming, shield, defeated, grounded, vy,
   *   localX, localZ, recoil (0..1), damage (0..1), landed (boolean)
   * }
   */
  update(dt, state = {}) {
    const step = clamp(Number.isFinite(dt) ? dt : 0, 0, 0.1);
    if (step <= 0) return;
    this.time += step;
    this.landing = Math.max(0, this.landing - step * 4.4);
    if (state.landed) this.landing = 1;
    if (state.landingLevel) this.landing = Math.max(this.landing, clamp(state.landingLevel, 0, 1));

    const motion = this.reducedMotion ? 0.55 : 1;
    const t = this.target;
    const c = this.current;
    for (const key of POSE_KEYS) t[key] = 0;

    const time = this.time;
    const speed = Math.max(0, Number(state.speed) || 0);
    const localX = Number(state.localX) || 0;
    const localZ = Number(state.localZ) || 0;
    const walkSpeed = 4.4;
    const sprintSpeed = 7.2;
    const move = clamp(speed / walkSpeed, 0, 1.65) * motion;
    const run = clamp((speed - walkSpeed * 0.85) / (sprintSpeed - walkSpeed * 0.85), 0, 1);
    const aiming = Boolean(state.aiming);
    const shield = Boolean(state.shield);
    const defeated = Boolean(state.defeated);
    const grounded = state.grounded !== false;
    const recoil = clamp(Number(state.recoil) || 0, 0, 1.4);
    const damage = clamp(Number(state.damage) || 0, 0, 1);

    // --- Idle base ---------------------------------------------------------
    const breathe = Math.sin(time * 1.85) * motion;
    const sway = Math.sin(time * 0.62);
    t.pelvisY = 0.006 * breathe;
    t.spineX = 0.012;
    t.chestX = -0.018 - 0.012 * breathe;
    t.headY = sway * 0.055 * motion;
    t.headX = -0.02;
    t.lUpperX = 0.035 + 0.02 * breathe;
    t.rUpperX = 0.02 - 0.015 * breathe;
    t.lUpperZ = -0.075;
    t.rUpperZ = 0.085;
    t.lForeX = -0.2 - 0.025 * breathe;
    t.rForeX = -0.3 - 0.02 * breathe;
    t.lForeZ = 0.04;
    t.rForeZ = -0.04;
    t.lThighZ = -0.025;
    t.rThighZ = 0.025;
    t.lShinX = 0.035;
    t.rShinX = 0.035;
    t.lFootX = -0.035;
    t.rFootX = -0.035;

    // --- Locomotion cycle --------------------------------------------------
    if (move > 0.025 && grounded) {
      const strideRate = 3.5 + speed * 1.32 + run * 1.35;
      this.phase += step * strideRate * (state.sprinting ? 1.04 : 1);
      if (this.phase > Math.PI * 200) this.phase -= Math.PI * 200;
    }
    const phase = this.phase;
    const s = Math.sin(phase);
    const cph = Math.cos(phase);
    if (grounded && move > 0.025) {
      const strafing = Math.abs(localX) > Math.abs(localZ) * 0.9 && Math.abs(localX) > 0.6;
      const direction = localZ < -0.25 && !strafing ? -1 : 1;
      const amp = (0.43 + run * 0.34) * clamp(move, 0, 1) * (aiming ? 0.58 : 1) * (shield ? 0.55 : 1);
      const kneeAmp = (0.48 + run * 0.78) * clamp(move, 0, 1.2) * (aiming ? 0.62 : 1) * (shield ? 0.6 : 1);
      const stride = s * direction;
      const reach = (0.86 + run * 0.22) * clamp(move, 0, 1) * (aiming ? 0.58 : 1) * (shield ? 0.5 : 1);
      t.lThighX += -amp * stride;
      t.rThighX += amp * stride;
      t.lShinX += kneeAmp * Math.max(0, Math.sin(phase + 0.9));
      t.rShinX += kneeAmp * Math.max(0, Math.sin(phase + Math.PI + 0.9));
      // Foot planting: cancel the accumulated leg pitch so the stance foot stays
      // flat while the trailing leg rolls onto its toe during push-off.
      const plantLeg = (thighKey, shinKey, footKey, legPhase) => {
        const toeOff = Math.max(0, Math.sin(legPhase - 0.35)) * 0.34 * (0.5 + run * 0.5) * clamp(move, 0, 1);
        const strike = Math.max(0, Math.sin(legPhase + 2.2)) * 0.12 * clamp(move, 0, 1);
        t[footKey] = -0.035 - (t[thighKey] * reach + (t[shinKey] - 0.035)) * 0.94 + toeOff - strike;
      };
      plantLeg('lThighX', 'lShinX', 'lFootX', phase);
      plantLeg('rThighX', 'rShinX', 'rFootX', phase + Math.PI);
      t.pelvisY += (0.018 + run * 0.034) * Math.abs(cph) * clamp(move, 0, 1) - 0.024 * clamp(move, 0, 1);
      t.pelvisYaw += 0.075 * stride * clamp(move, 0, 1);
      t.pelvisRoll += -clamp(localX / walkSpeed, -1, 1) * 0.055 - 0.028 * stride * run;
      t.spineY += -0.1 * stride * clamp(move, 0, 1);
      t.chestY += -0.13 * stride * clamp(move, 0, 1);
      t.pelvisPitch += -0.02 - 0.085 * run * clamp(move, 0, 1);
      t.chestX += -0.06 * run - 0.025 * clamp(move, 0, 1);
      t.chestZ += clamp(localX / walkSpeed, -1, 1) * 0.035;
      t.headX += 0.045 * run * clamp(move, 0, 1);
      t.headY += -0.03 * stride * run * clamp(move, 0, 1);

      if (strafing) {
        // Side-step emphasis when aiming and strafing.
        const side = Math.sign(localX);
        t.lThighZ += 0.11 * Math.abs(stride) * side;
        t.rThighZ += 0.11 * Math.abs(stride) * side;
        t.pelvisRoll += -side * 0.05;
        t.pelvisYaw += side * 0.07 * Math.abs(localZ > 0 ? 1 : 0.6);
      }

      // Arm swing (overridden below when aiming or shielding).
      const armAmp = (0.24 + run * 0.42) * clamp(move, 0, 1) * (shield ? 0.45 : 1);
      t.lUpperX += armAmp * stride;
      t.rUpperX += -armAmp * 0.55 * stride;
      t.lForeX += -0.16 - 0.55 * run * clamp(move, 0, 1);
      t.rForeX += -0.1 - 0.3 * run * clamp(move, 0, 1);
      t.lShoulderZ += 0.03 * stride;
      t.rShoulderZ += -0.03 * stride;
      t.headY += 0.035 * stride * clamp(move, 0, 1);
    }

    // --- Airborne ----------------------------------------------------------
    if (!grounded) {
      const rising = (Number(state.vy) || 0) > 0;
      t.pelvisY += 0.03;
      t.lThighX = rising ? -0.42 : -0.26;
      t.rThighX = rising ? -0.12 : 0.06;
      t.lShinX = rising ? 0.78 : 0.48;
      t.rShinX = rising ? 0.46 : 0.62;
      t.lFootX = -0.2;
      t.rFootX = -0.3;
      t.chestX = -0.08;
      t.headX = rising ? 0.08 : -0.08;
      if (!aiming && !shield) {
        t.lUpperZ = -0.38;
        t.rUpperZ = 0.36;
        t.lUpperX = rising ? -0.25 : 0.12;
        t.rUpperX = rising ? -0.12 : 0.25;
        t.lForeX = -0.55;
        t.rForeX = -0.5;
      }
    }

    // --- Landing compression ----------------------------------------------
    if (grounded && this.landing > 0.01) {
      const land = this.landing;
      t.pelvisY -= 0.105 * land;
      t.lThighX -= 0.34 * land;
      t.rThighX -= 0.28 * land;
      t.lShinX += 0.62 * land;
      t.rShinX += 0.56 * land;
      t.lFootX -= 0.2 * land;
      t.rFootX -= 0.18 * land;
      t.chestX += 0.13 * land;
      t.spineX += 0.05 * land;
      t.pelvisPitch += 0.04 * land;
    }

    // --- Aiming / firing ---------------------------------------------------
    if (aiming) {
      t.lUpperX = -1.18;
      t.lUpperY = 0.12;
      t.lUpperZ = 0.5;
      t.lForeX = -0.58;
      t.lForeZ = -0.16;
      t.lHandX = -0.12;
      t.rUpperX = -1.06;
      t.rUpperY = -0.08;
      t.rUpperZ = -0.25;
      t.rForeX = -0.46;
      t.rForeZ = 0.08;
      t.rHandX = 0.04;
      t.rShoulderZ = -0.04;
      t.lShoulderZ = 0.05;
      t.chestX = -0.035;
      t.chestY += 0.06;
      t.spineX = 0.035;
      t.headX = -0.03;
      t.headY *= 0.3;
    }

    // --- Weapon inspection: rifle cradled across the chest for close viewing --
    if (state.weaponInspect) {
      t.lShoulderX = -0.05;
      t.rShoulderX = -0.04;
      t.lUpperX = -0.72;
      t.lUpperY = 0.66;
      t.lUpperZ = 0.34;
      t.lForeX = -1.22;
      t.lForeZ = -0.2;
      t.lHandX = -0.12;
      t.rUpperX = -0.88;
      t.rUpperY = -0.36;
      t.rUpperZ = -0.2;
      t.rForeX = -0.98;
      t.rForeZ = 0.2;
      t.rHandX = 0.1;
      t.chestX = -0.02;
      t.chestY = 0.1;
      t.spineX = 0.02;
      t.headX = 0.08;
      t.headY = 0.16;
    }

    // --- Energy shield -----------------------------------------------------
    if (shield) {
      t.lShoulderX = -0.08;
      t.lShoulderZ = 0.06;
      t.lUpperX = -1.32;
      t.lUpperY = 0.1;
      t.lUpperZ = 0.22;
      t.lForeX = -0.3;
      t.lForeZ = -0.04;
      t.lHandX = -0.28;
      t.pelvisY -= 0.055;
      t.pelvisPitch += 0.04;
      t.chestX += 0.06;
      t.headX += 0.02;
      t.lThighX = -0.2;
      t.rThighX = 0.16;
      t.lShinX = 0.36;
      t.rShinX = 0.3;
      t.lFootX = -0.12;
      t.rFootX = -0.2;
      if (!aiming) {
        t.rUpperX = -0.25;
        t.rForeX = -0.55;
        t.rUpperZ = 0.16;
      }
    }

    // Brace the lower body during a dash, then extend the free palm on discharge.
    if (state.crouched) {
      t.pelvisY -= .29;
      t.lThighX -= .92; t.rThighX -= .92;
      t.lShinX += 1.65; t.rShinX += 1.65;
      t.lFootX -= .73; t.rFootX -= .73;
      t.chestX += .35;
    }
    if (state.dodging) {
      t.pelvisY -= .13;
      t.chestX += .32;
      t.lThighX -= .59;
      t.rShinX += .62;
      t.lUpperX += .45;
    }
    if (state.discharge > 0) {
      const burst = state.discharge;
      t.lUpperX -= burst * 1.42;
      t.lUpperZ -= burst * .64;
      t.lForeX *= 1 - burst;
      t.chestY += burst * .24;
      t.pelvisY -= burst * .07;
    }

    // --- Recoil, damage, defeat -------------------------------------------
    if (recoil > 0.001) {
      t.rUpperX += 0.11 * recoil;
      t.rForeX += 0.06 * recoil;
      t.chestX -= 0.035 * recoil;
      t.headX += 0.025 * recoil;
      t.weaponKick = recoil * 0.095;
    }
    if (damage > 0.001) {
      const jitter = Math.sin(time * 57) * 0.085 * damage * motion;
      t.chestZ += jitter;
      t.rootRoll += jitter * 0.8;
      t.pelvisY -= 0.03 * damage;
      t.headX += 0.16 * damage;
      t.lUpperZ -= 0.12 * damage;
      t.rUpperZ += 0.12 * damage;
    }
    if (defeated) {
      t.rootPitch = -1.34;
      t.rootRoll = 0.08;
      t.pelvisY = -0.055;
      t.pelvisPitch = 0.08;
      t.spineX = -0.06;
      t.chestX = -0.08;
      t.headX = -0.24;
      t.headY = 0.18;
      t.lUpperX = 0.18;
      t.lUpperZ = -0.55;
      t.lForeX = -0.35;
      t.rUpperX = -0.32;
      t.rUpperZ = 0.5;
      t.rForeX = -0.5;
      t.lThighX = -0.12;
      t.lThighZ = -0.2;
      t.lShinX = 0.28;
      t.rThighX = -0.02;
      t.rThighZ = 0.16;
      t.rShinX = 0.14;
      t.lFootX = 0.25;
      t.rFootX = 0.2;
      t.weaponKick = 0;
    }

    // --- Smooth blend and apply -------------------------------------------
    const blend = 1 - Math.exp(-step * (defeated ? 5.5 : 14));
    for (const key of POSE_KEYS) c[key] += (t[key] - c[key]) * blend;
    this._apply();
  }

  _apply() {
    const g = this.groups;
    const c = this.current;

    this.model.root.rotation.x = c.rootPitch;
    this.model.root.rotation.z = c.rootRoll;
    g.Pelvis.position.y = PELVIS_BASE_Y + c.pelvisY;
    g.Pelvis.rotation.set(c.pelvisPitch, c.pelvisYaw, c.pelvisRoll);
    g.Spine.rotation.set(c.spineX, c.spineY, c.spineZ);
    g.Chest.rotation.set(c.chestX, c.chestY, c.chestZ);
    g.Neck.rotation.set(c.headX * 0.35, c.headY * 0.35, c.headZ * 0.35);
    g.Helmet.rotation.set(c.headX * 0.65, c.headY * 0.65, c.headZ * 0.65);

    g.LeftShoulder.rotation.set(c.lShoulderX, c.lShoulderY, c.lShoulderZ);
    g.RightShoulder.rotation.set(c.rShoulderX, c.rShoulderY, c.rShoulderZ);
    g.LeftUpperArm.rotation.set(c.lUpperX, c.lUpperY, c.lUpperZ);
    g.RightUpperArm.rotation.set(c.rUpperX, c.rUpperY, c.rUpperZ);
    g.LeftForearm.rotation.set(c.lForeX, c.lForeY, c.lForeZ);
    g.RightForearm.rotation.set(c.rForeX, c.rForeY, c.rForeZ);
    g.LeftHand.rotation.set(c.lHandX, c.lHandY, c.lHandZ);
    g.RightHand.rotation.set(c.rHandX, c.rHandY, c.rHandZ);

    g.LeftThigh.rotation.set(c.lThighX, c.lThighY, c.lThighZ);
    g.RightThigh.rotation.set(c.rThighX, c.rThighY, c.rThighZ);
    g.LeftShin.rotation.x = c.lShinX;
    g.RightShin.rotation.x = c.rShinX;
    g.LeftFoot.rotation.set(c.lFootX, 0, c.lFootZ);
    g.RightFoot.rotation.set(c.rFootX, 0, c.rFootZ);

    // Keep the rifle level in world space by counter-rotating the wrist chain,
    // so aiming with the right arm raised still points the barrel forward.
    const chainX =
      c.pelvisPitch + c.spineX + c.chestX + c.rShoulderX + c.rUpperX + c.rForeX + c.rHandX;
    // Also counter most of the roll so the rifle stays upright when aiming.
    const chainZ = c.rootRoll + c.pelvisRoll + c.spineZ + c.chestZ + c.rShoulderZ + c.rUpperZ + c.rForeZ + c.rHandZ;
    g.Weapon.rotation.x = -chainX + 0.035;
    g.Weapon.rotation.z = -chainZ * 0.82;
    g.Weapon.position.set(
      this.weaponBase.x,
      this.weaponBase.y + c.weaponKick * 0.12,
      this.weaponBase.z - c.weaponKick,
    );
  }
}
