/**
 * INCURSION 2227 â€” Security Cyborg glTF avatar.
 *
 * External asset: "Security Cyborg" by fletcherkinnear (Sketchfab), CC Attribution 4.0.
 * The source glTF (Mixamo skeleton, 29.9k triangles, one 3.33 s clip) is re-packed
 * into docs/assets/avatars/cyborg (single binary buffer, WebP textures).
 * Loaded lazily through the vendored Three.js r188 GLTFLoader; failures fall back
 * to the procedural AEGIS-7 model so gameplay never blocks on an asset download.
 */
import * as T from '../../vendor/three/three.module.min.js';
import { GLTFLoader } from '../../vendor/three/addons/loaders/GLTFLoader.js';

export const CYBORG_URL = new URL('../../assets/avatars/cyborg/cyborg.gltf', import.meta.url).href;
export const CYBORG_CREDIT = '"Security Cyborg" by fletcherkinnear (Sketchfab) â€” CC Attribution 4.0';
const CYBORG_SCALE = 0.00185;

function simplifyBoneName(name) {
  return String(name || '').replace(/_\d+$/, '');
}

export class CyborgModel {
  constructor(gltf) {
    this.root = new T.Group();
    this.root.name = 'CyborgAvatar';
    this.inner = gltf.scene || gltf.scenes?.[0];
    if (!this.inner) throw new Error('Cyborg glTF has no scene');
    this.inner.scale.setScalar(CYBORG_SCALE);
    // Source faces -Z and is centimetre-scaled; turn it to face +Z like AEGIS-7.
    this.inner.rotation.y = Math.PI;
    this.root.add(this.inner);

    this.clip = gltf.animations?.[0] || null;
    this.mixer = this.clip ? new T.AnimationMixer(this.inner) : null;
    this.action = this.mixer ? this.mixer.clipAction(this.clip) : null;
    if (this.action) {
      this.action.setLoop(T.LoopRepeat, Infinity);
      this.action.play();
    }

    this.bones = {};
    this.meshes = [];
    this._geometries = new Set();
    this._materials = new Set();
    this._textures = new Set();
    this.inner.traverse((object) => {
      if (object.isBone) this.bones[simplifyBoneName(object.name)] = object;
      if (!object.isMesh) return;
      object.castShadow = true;
      object.receiveShadow = true;
      // Skinned bounds in glTF are rest-pose bounds; avoid premature culling.
      object.frustumCulled = false;
      this.meshes.push(object);
      if (object.geometry) this._geometries.add(object.geometry);
      const materials = Array.isArray(object.material) ? object.material : [object.material];
      for (const material of materials) {
        if (!material) continue;
        this._materials.add(material);
        for (const key of ['map', 'normalMap', 'roughnessMap', 'metalnessMap', 'emissiveMap', 'alphaMap', 'aoMap']) {
          if (material[key]) this._textures.add(material[key]);
        }
        if (material.name === 'Glow') {
          material.color?.set(0x74f4ff);
          material.emissive?.set(0x48e8ff);
          material.emissiveIntensity = 2.2;
          material.toneMapped = false;
        } else if (material.name === 'GUN' || material.name === 'Secondary' || material.name === 'Body' || material.name === 'Head') {
          material.envMapIntensity = 0.9;
        }
      }
    });

    this.gunMesh = this.inner.getObjectByName('afew_GUN_0') || null;
    this.primaryWeaponMeshes = this.meshes.filter((mesh) => {
      const materials = Array.isArray(mesh.material) ? mesh.material : [mesh.material];
      return mesh === this.gunMesh || mesh.name === 'Head_GUN_0' || materials.some((m) => m && m.name === 'GUN');
    });
    // Root-space socket for the shared weapon modules (Arsenal/Gear), in metres.
    const weaponSocket = new T.Object3D();
    weaponSocket.name = 'CyborgWeaponSocket';
    weaponSocket.position.set(0.06, 1.28, 0.30);
    this.root.add(weaponSocket);
    const headBone = this.bones['mixamorig:Head'] || new T.Group();
    this.groups = {
      Weapon: weaponSocket,
      Helmet: headBone,
      Jetpack: new T.Group(),
    };
    let bodyMaterial = null;
    for (const material of this._materials) {
      if (material.name === 'Body') { bodyMaterial = material; break; }
    }
    this.materials = { shell: bodyMaterial || new T.MeshStandardMaterial({ color: 0x9fb0c2, roughness: 0.5 }) };
    this._shellPlaceholder = bodyMaterial ? null : this.materials.shell;
    // Exhaust anchor for the shared jetpack flame effect while airborne.
    this.groups.Jetpack.position.set(0, 1.35, -0.25);
    this.root.add(this.groups.Jetpack);

    this._muzzle = new T.Object3D();
    this._muzzle.name = 'CyborgMuzzle';
    this._muzzle.position.set(0.24, 1.36, 0.58);
    this.root.add(this._muzzle);
    this.muzzle = this._muzzle;
    this.triangleCount = 0;
    for (const geometry of this._geometries) {
      const index = geometry.index;
      const position = geometry.attributes?.position;
      if (position) this.triangleCount += Math.floor((index ? index.count : position.count) / 3);
    }
  }

  /** World position of the rifle muzzle (requires current world matrices). */
  getMuzzleWorldPosition(target) {
    return this._muzzle.getWorldPosition(target);
  }

  /** Hide the imported sidearm while a shared weapon module is mounted on the socket. */
  setPrimaryWeaponVisible(visible) {
    const show = Boolean(visible);
    for (const mesh of this.primaryWeaponMeshes || []) mesh.visible = show;
  }

  dispose() {
    this.mixer?.stopAllAction();
    this.root.removeFromParent();
    this._shellPlaceholder?.dispose();
    this._shellPlaceholder = null;
    for (const texture of this._textures) texture.dispose();
    for (const material of this._materials) material.dispose();
    for (const geometry of this._geometries) geometry.dispose();
    this._textures.clear();
    this._materials.clear();
    this._geometries.clear();
    this.root.clear();
  }
}

export async function loadCyborgModel() {
  const loader = new GLTFLoader();
  const gltf = await loader.loadAsync(CYBORG_URL);
  return new CyborgModel(gltf);
}

const BONE_KEYS = [
  'mixamorig:Hips', 'mixamorig:Spine', 'mixamorig:Spine1', 'mixamorig:Spine2',
  'mixamorig:Neck', 'mixamorig:Head',
  'mixamorig:LeftShoulder', 'mixamorig:RightShoulder',
  'mixamorig:LeftArm', 'mixamorig:RightArm',
  'mixamorig:LeftForeArm', 'mixamorig:RightForeArm',
  'mixamorig:LeftHand', 'mixamorig:RightHand',
  'mixamorig:LeftUpLeg', 'mixamorig:RightUpLeg',
  'mixamorig:LeftLeg', 'mixamorig:RightLeg',
  'mixamorig:LeftFoot', 'mixamorig:RightFoot',
];

/**
 * Procedural layer on top of the glTF clip. Mirrors AegisAnimator's state contract
 * so GameSession and CharacterViewer can swap avatars without changing callers.
 */
export class CyborgAnimator {
  constructor(model, { reducedMotion = false } = {}) {
    this.model = model;
    this.groups = model.groups;
    this.reducedMotion = Boolean(reducedMotion);
    this.time = 0;
    this.phase = 0;
    this.landing = 0;
    this.current = { rootPitch: 0, rootRoll: 0, crouch: 0 };
    this._delta = new T.Quaternion();
    this._euler = new T.Euler();
    this._base = new Map();
    this.reset();
  }

  setReducedMotion(reducedMotion) {
    this.reducedMotion = Boolean(reducedMotion);
  }

  reset() {
    this.time = 0;
    this.phase = 0;
    this.landing = 0;
    this.current = { rootPitch: 0, rootRoll: 0, crouch: 0 };
    if (this.model.action) {
      this.model.action.reset();
      this.model.action.play();
    }
    if (this.model.mixer) this.model.mixer.setTime(0);
    this._apply({}, 1);
  }

  _rotate(bone, x, y, z) {
    if (!bone) return;
    if (!x && !y && !z) return;
    this._euler.set(x, y, z, 'XYZ');
    this._delta.setFromEuler(this._euler);
    bone.quaternion.multiply(this._delta);
  }

  update(dt, state = {}) {
    const step = Math.min(Math.max(Number(dt) || 0, 0), 0.1);
    if (step <= 0) return;
    this.time += step;
    this.landing = Math.max(0, this.landing - step * 4.4);
    if (state.landed) this.landing = 1;
    const motion = this.reducedMotion ? 0.55 : 1;

    // Advance the baked gesture clip (gun pose) as the skeletal base.
    this.model.mixer?.update(step);

    const speed = Math.max(0, Number(state.speed) || 0);
    const localX = Number(state.localX) || 0;
    const localZ = Number(state.localZ) || 0;
    const walkSpeed = 4.4;
    const sprintSpeed = 7.2;
    const move = Math.min(1.65, speed / walkSpeed) * motion;
    const run = Math.min(1, Math.max(0, (speed - walkSpeed * 0.85) / (sprintSpeed - walkSpeed * 0.85)));
    const aiming = Boolean(state.aiming);
    const shield = Boolean(state.shield);
    const defeated = Boolean(state.defeated);
    const grounded = state.grounded !== false;
    const recoil = Math.min(1.4, Math.max(0, Number(state.recoil) || 0));
    const damage = Math.min(1, Math.max(0, Number(state.damage) || 0));

    const o = {};
    if (grounded && move > 0.03) {
      const rate = 3.5 + speed * 1.32 + run * 1.35;
      this.phase += step * rate * (state.sprinting ? 1.04 : 1);
      if (this.phase > Math.PI * 200) this.phase -= Math.PI * 200;
    }
    const phase = this.phase;
    const s = Math.sin(phase);
    const cph = Math.cos(phase);
    const stride = s * (localZ < -0.25 ? -1 : 1);

    // Idle breathing / sway layered over the clip for a livelier stance.
    const breathe = Math.sin(this.time * 1.85) * motion;
    o.spineX = 0.012 + 0.01 * breathe;
    o.headY = Math.sin(this.time * 0.62) * 0.05 * motion;
    o.hipsY = 0.008 * breathe;

    if (grounded && move > 0.03) {
      const amp = (0.42 + run * 0.34) * Math.min(1, move) * (aiming ? 0.62 : 1) * (shield ? 0.6 : 1);
      const knee = (0.5 + run * 0.8) * Math.min(1.2, move) * (aiming ? 0.66 : 1) * (shield ? 0.65 : 1);
      o.lThighX = -amp * stride;
      o.rThighX = amp * stride;
      o.lShinX = knee * Math.max(0, Math.sin(phase + 0.9));
      o.rShinX = knee * Math.max(0, Math.sin(phase + Math.PI + 0.9));
      o.lFootX = -0.3 * (o.lThighX + o.lShinX);
      o.rFootX = -0.3 * (o.rThighX + o.rShinX);
      o.hipsY -= 0.025 * Math.min(1, move) - (0.018 + run * 0.03) * Math.abs(cph) * Math.min(1, move);
      o.spineX += -0.05 * run * Math.min(1, move);
      o.hipsZ = -Math.max(-1, Math.min(1, localX / walkSpeed)) * 0.05;
      // Subtle arm counter-swing when not holding an aim pose.
      if (!aiming && !shield) {
        const arm = (0.12 + run * 0.24) * Math.min(1, move);
        o.lArmX = arm * stride;
        o.rArmX = -arm * 0.5 * stride;
      }
    }
    if (!grounded) {
      const rising = (Number(state.vy) || 0) > 0;
      o.lThighX = rising ? -0.55 : -0.32;
      o.rThighX = rising ? -0.18 : 0.05;
      o.lShinX = rising ? 0.95 : 0.55;
      o.rShinX = rising ? 0.55 : 0.7;
    }
    if (grounded && this.landing > 0.01) {
      const land = this.landing;
      o.crouch = 0.105 * land;
      o.lThighX -= 0.34 * land;
      o.rThighX -= 0.28 * land;
      o.lShinX += 0.62 * land;
      o.rShinX += 0.56 * land;
      o.spineX += 0.12 * land;
    }
    if (shield) {
      o.lArmX = (o.lArmX || 0) - 0.95;
      o.lForeX = -0.35;
      o.crouch = (o.crouch || 0) + 0.05;
    }
    if (state.crouched) {
      o.crouch = (o.crouch || 0) + 0.27;
      o.lThighX = (o.lThighX || 0) - 0.75; o.rThighX = (o.rThighX || 0) - 0.75;
      o.lShinX = (o.lShinX || 0) + 1.35; o.rShinX = (o.rShinX || 0) + 1.35;
    }
    if (state.dodging) { o.crouch = (o.crouch || 0) + 0.12; o.spineX += 0.25; }
    if (recoil > 0.001) { o.spineX += -0.03 * recoil; o.rArmX = (o.rArmX || 0) + 0.08 * recoil; }
    if (damage > 0.001) {
      o.spineZ = Math.sin(this.time * 57) * 0.08 * damage * motion;
      o.headX = 0.12 * damage;
    }

    // Smooth root posture and blend crouch.
    const ease = 1 - Math.exp(-step * 12);
    const tgt = {
      rootPitch: defeated ? -1.32 : 0,
      rootRoll: defeated ? 0.08 : 0,
      crouch: defeated ? 0.05 : Math.min(0.5, o.crouch || 0),
    };
    for (const key of Object.keys(tgt)) {
      this.current[key] += (tgt[key] - this.current[key]) * (defeated ? 1 - Math.exp(-step * 5.5) : ease);
    }
    this._apply(o, defeated ? 0.2 : 1);
  }

  _apply(o, strength) {
    const b = this.model.bones;
    const c = this.current;
    this.model.root.rotation.x = c.rootPitch;
    this.model.root.rotation.z = c.rootRoll;
    const k = strength;
    this._rotate(b['mixamorig:Spine'], (o.spineX || 0) * k, 0, (o.spineZ || 0) * k);
    this._rotate(b['mixamorig:Head'], (o.headX || 0) * k, (o.headY || 0) * k, 0);
    this._rotate(b['mixamorig:LeftUpLeg'], (o.lThighX || 0) * k, 0, 0);
    this._rotate(b['mixamorig:RightUpLeg'], (o.rThighX || 0) * k, 0, 0);
    this._rotate(b['mixamorig:LeftLeg'], (o.lShinX || 0) * k, 0, 0);
    this._rotate(b['mixamorig:RightLeg'], (o.rShinX || 0) * k, 0, 0);
    this._rotate(b['mixamorig:LeftFoot'], (o.lFootX || 0) * k, 0, 0);
    this._rotate(b['mixamorig:RightFoot'], (o.rFootX || 0) * k, 0, 0);
    this._rotate(b['mixamorig:LeftArm'], (o.lArmX || 0) * k, 0, 0);
    this._rotate(b['mixamorig:RightArm'], (o.rArmX || 0) * k, 0, 0);
    this._rotate(b['mixamorig:LeftForeArm'], (o.lForeX || 0) * k, 0, 0);
    this._rotate(b['mixamorig:RightForeArm'], (o.rForeX || 0) * k, 0, 0);
    // Crouch: lower the hips in scaled world units and tuck the torso forward.
    const hips = b['mixamorig:Hips'];
    if (hips) {
      if (!this._hipsBase) {
        this._hipsBase = { y: hips.position.y, z: hips.position.z };
      }
      const drop = (c.crouch + (o.hipsY || 0)) * 30;
      hips.position.y = this._hipsBase.y - drop;
    }
  }
}

