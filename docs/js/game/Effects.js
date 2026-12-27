/**
 * INCURSION 2227 — pooled combat effects.
 * One shader-driven particle pool plus pooled tracers, muzzle-flash sprites
 * and expanding energy rings. No textures are loaded from disk: every glow
 * sprite is generated procedurally on a small canvas at startup.
 */
import * as THREE from '../../vendor/three/three.module.min.js';

const PALETTE = {
  cyan: [0.36, 0.9, 1.0],
  cyanSoft: [0.72, 0.95, 1.0],
  ivory: [1.0, 0.94, 0.84],
  orange: [1.0, 0.5, 0.14],
  crimson: [1.0, 0.2, 0.2],
  white: [1.0, 1.0, 1.0],
};

const PARTICLE_VERTEX = /* glsl */ `
  attribute float aSize;
  attribute float aAlpha;
  attribute vec3 aColor;
  varying vec3 vColor;
  varying float vAlpha;
  uniform float uScale;
  void main() {
    vec4 mvPosition = modelViewMatrix * vec4(position, 1.0);
    gl_Position = projectionMatrix * mvPosition;
    gl_PointSize = aSize * (uScale / max(1.0, -mvPosition.z));
    vColor = aColor;
    vAlpha = aAlpha;
  }
`;

const PARTICLE_FRAGMENT = /* glsl */ `
  varying vec3 vColor;
  varying float vAlpha;
  void main() {
    vec2 p = gl_PointCoord - vec2(0.5);
    float d = length(p);
    if (d > 0.5) discard;
    float glow = smoothstep(0.5, 0.02, d);
    gl_FragColor = vec4(vColor * (0.55 + glow), vAlpha * glow);
  }
`;

function makeGlowTexture(inner, outer) {
  const canvas = document.createElement('canvas');
  canvas.width = 64;
  canvas.height = 64;
  const context = canvas.getContext('2d');
  if (!context) throw new Error('Canvas 2D is unavailable for effect sprites.');
  const gradient = context.createRadialGradient(32, 32, 0, 32, 32, 32);
  gradient.addColorStop(0, inner);
  gradient.addColorStop(0.28, inner);
  gradient.addColorStop(0.62, outer);
  gradient.addColorStop(1, 'rgba(0,0,0,0)');
  context.fillStyle = gradient;
  context.fillRect(0, 0, 64, 64);
  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.needsUpdate = true;
  return texture;
}

export class Effects {
  constructor(scene, { maxParticles = 280 } = {}) {
    this.scene = scene;
    this.maxParticles = maxParticles;
    this.root = new THREE.Group();
    this.root.name = 'Effects';
    scene.add(this.root);
    this._cursor = 0;
    this._textures = [];

    // ---- Particle pool ----------------------------------------------------
    this.pos = new Float32Array(maxParticles * 3);
    this.col = new Float32Array(maxParticles * 3);
    this.size = new Float32Array(maxParticles);
    this.alpha = new Float32Array(maxParticles);
    for (let i = 0; i < maxParticles; i += 1) this.pos[i * 3 + 1] = -1000;

    this.particles = new Array(maxParticles);
    for (let i = 0; i < maxParticles; i += 1) {
      this.particles[i] = { active: false, x: 0, y: 0, z: 0, vx: 0, vy: 0, vz: 0, life: 0, maxLife: 1, size: 0.2, r: 1, g: 1, b: 1, drag: 1, gravity: 0 };
    }

    this._geometry = new THREE.BufferGeometry();
    this._geometry.setAttribute('position', new THREE.BufferAttribute(this.pos, 3));
    this._geometry.setAttribute('aColor', new THREE.BufferAttribute(this.col, 3));
    this._geometry.setAttribute('aSize', new THREE.BufferAttribute(this.size, 1));
    this._geometry.setAttribute('aAlpha', new THREE.BufferAttribute(this.alpha, 1));
    this._geometry.boundingSphere = new THREE.Sphere(new THREE.Vector3(), 500);
    this._material = new THREE.ShaderMaterial({
      vertexShader: PARTICLE_VERTEX,
      fragmentShader: PARTICLE_FRAGMENT,
      uniforms: { uScale: { value: 380 } },
      transparent: true,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
      toneMapped: false,
    });
    this._points = new THREE.Points(this._geometry, this._material);
    this._points.frustumCulled = false;
    this.root.add(this._points);

    // ---- Tracer pool ------------------------------------------------------
    this._tracerGeometry = new THREE.BoxGeometry(0.034, 0.034, 1);
    this._tracerMaterials = {
      player: new THREE.MeshBasicMaterial({ color: 0x74efff, transparent: true, opacity: 0.9, blending: THREE.AdditiveBlending, depthWrite: false, toneMapped: false }),
      enemy: new THREE.MeshBasicMaterial({ color: 0xff6a33, transparent: true, opacity: 0.9, blending: THREE.AdditiveBlending, depthWrite: false, toneMapped: false }),
    };
    this.tracers = [];
    for (let i = 0; i < 14; i += 1) {
      const mesh = new THREE.Mesh(this._tracerGeometry, this._tracerMaterials.player);
      mesh.visible = false;
      mesh.frustumCulled = false;
      this.root.add(mesh);
      this.tracers.push({ mesh, active: false, life: 0, maxLife: 0.08 });
    }

    // ---- Muzzle flash sprite pool ----------------------------------------
    const cyanTex = makeGlowTexture('rgba(235,252,255,1)', 'rgba(57,230,255,0.5)');
    const orangeTex = makeGlowTexture('rgba(255,238,205,1)', 'rgba(255,105,32,0.55)');
    this._textures.push(cyanTex, orangeTex);
    this._spriteMaterials = {
      player: new THREE.SpriteMaterial({ map: cyanTex, color: 0xbdf5ff, transparent: true, opacity: 0.95, blending: THREE.AdditiveBlending, depthWrite: false, toneMapped: false }),
      enemy: new THREE.SpriteMaterial({ map: orangeTex, color: 0xffb070, transparent: true, opacity: 0.95, blending: THREE.AdditiveBlending, depthWrite: false, toneMapped: false }),
    };
    this.flashes = [];
    for (let i = 0; i < 6; i += 1) {
      const sprite = new THREE.Sprite(this._spriteMaterials.player);
      sprite.visible = false;
      this.root.add(sprite);
      this.flashes.push({ sprite, active: false, life: 0, maxLife: 0.08, baseScale: 0.7, grow: 1.7 });
    }

    // ---- Expanding ring pool ---------------------------------------------
    this._ringGeometry = new THREE.RingGeometry(0.87, 1, 40);
    this.rings = [];
    for (let i = 0; i < 6; i += 1) {
      const material = new THREE.MeshBasicMaterial({
        color: 0x39e6ff,
        transparent: true,
        opacity: 0,
        side: THREE.DoubleSide,
        depthWrite: false,
        blending: THREE.AdditiveBlending,
        toneMapped: false,
      });
      const mesh = new THREE.Mesh(this._ringGeometry, material);
      mesh.visible = false;
      mesh.frustumCulled = false;
      this.root.add(mesh);
      this.rings.push({
        mesh,
        material,
        active: false,
        life: 0,
        maxLife: 0.4,
        startScale: 0.5,
        endScale: 2,
        startOpacity: 0.8,
      });
    }

    this._v1 = new THREE.Vector3();
    this._v2 = new THREE.Vector3();
  }

  setViewportHeight(height) {
    this._material.uniforms.uScale.value = Math.max(220, Math.min(620, height * 0.62));
  }

  _spawnParticle(x, y, z, vx, vy, vz, color, size, life, { drag = 1.4, gravity = 0 } = {}) {
    const index = this._cursor;
    this._cursor = (this._cursor + 1) % this.maxParticles;
    const p = this.particles[index];
    p.active = true;
    p.x = x;
    p.y = y;
    p.z = z;
    p.vx = vx;
    p.vy = vy;
    p.vz = vz;
    p.life = life;
    p.maxLife = life;
    p.size = size;
    p.r = color[0];
    p.g = color[1];
    p.b = color[2];
    p.drag = drag;
    p.gravity = gravity;
  }

  /** Generic radial particle burst. */
  spawnBurst(x, y, z, {
    count = 10,
    colors = [PALETTE.cyan],
    speedMin = 1.5,
    speedMax = 5,
    size = 0.2,
    life = 0.35,
    lifeJitter = 0.45,
    gravity = 2.5,
    drag = 2,
    biasX = 0,
    biasY = 0,
    biasZ = 0,
    upBias = 0.25,
  } = {}) {
    for (let i = 0; i < count; i += 1) {
      const theta = Math.random() * Math.PI * 2;
      const cosPhi = Math.random() * 2 - 1;
      const sinPhi = Math.sqrt(Math.max(0, 1 - cosPhi * cosPhi));
      const speed = speedMin + Math.random() * (speedMax - speedMin);
      const color = colors[Math.floor(Math.random() * colors.length)];
      const particleLife = life * (1 - lifeJitter * 0.5 + Math.random() * lifeJitter);
      this._spawnParticle(
        x,
        y,
        z,
        Math.cos(theta) * sinPhi * speed + biasX,
        cosPhi * speed + biasY + upBias * speed,
        Math.sin(theta) * sinPhi * speed + biasZ,
        color,
        size * (0.65 + Math.random() * 0.7),
        particleLife,
        { drag, gravity },
      );
    }
  }

  impactSparks(x, y, z, { enemy = false, count = 9, dirX = 0, dirY = 0, dirZ = 0 } = {}) {
    this.spawnBurst(x, y, z, {
      count,
      colors: enemy ? [PALETTE.orange, PALETTE.crimson, PALETTE.ivory] : [PALETTE.cyan, PALETTE.cyanSoft, PALETTE.ivory],
      speedMin: 2.2,
      speedMax: enemy ? 6.5 : 5.5,
      size: enemy ? 0.23 : 0.17,
      life: 0.34,
      gravity: 3.5,
      drag: 2.4,
      biasX: dirX * -1.2,
      biasY: dirY * -1.2 + 0.6,
      biasZ: dirZ * -1.2,
    });
  }

  muzzleFlash(x, y, z, { enemy = false, scale = 0.62 } = {}) {
    let slot = null;
    for (const flash of this.flashes) {
      if (!flash.active) {
        slot = flash;
        break;
      }
    }
    if (slot) {
      slot.active = true;
      slot.life = enemy ? 0.1 : 0.065;
      slot.maxLife = slot.life;
      slot.baseScale = scale * (enemy ? 1.25 : 1);
      slot.grow = enemy ? 2.2 : 1.9;
      slot.sprite.material = enemy ? this._spriteMaterials.enemy : this._spriteMaterials.player;
      slot.sprite.position.set(x, y, z);
      slot.sprite.scale.setScalar(slot.baseScale);
      slot.sprite.visible = true;
    }
    this.spawnBurst(x, y, z, {
      count: enemy ? 5 : 4,
      colors: enemy ? [PALETTE.orange, PALETTE.crimson] : [PALETTE.cyan, PALETTE.cyanSoft],
      speedMin: 1.0,
      speedMax: enemy ? 4 : 3.2,
      size: 0.14,
      life: enemy ? 0.25 : 0.16,
      gravity: 0.2,
      drag: 4,
    });
  }

  spawnTracer(ax, ay, az, bx, by, bz, { enemy = false } = {}) {
    let slot = null;
    for (const tracer of this.tracers) {
      if (!tracer.active) {
        slot = tracer;
        break;
      }
    }
    if (!slot) return;
    const dx = bx - ax;
    const dy = by - ay;
    const dz = bz - az;
    const length = Math.hypot(dx, dy, dz);
    if (length < 0.2) return;
    slot.active = true;
    slot.life = enemy ? 0.11 : 0.085;
    slot.maxLife = slot.life;
    slot.mesh.material = enemy ? this._tracerMaterials.enemy : this._tracerMaterials.player;
    slot.mesh.position.set((ax + bx) * 0.5, (ay + by) * 0.5, (az + bz) * 0.5);
    this._v1.set(bx, by, bz);
    slot.mesh.lookAt(this._v1);
    slot.mesh.scale.set(enemy ? 1.35 : 1, enemy ? 1.35 : 1, length);
    slot.mesh.visible = true;
  }

  spawnRing(x, y, z, {
    startScale = 0.6,
    endScale = 5.5,
    duration = 0.42,
    color = 0x39e6ff,
    opacity = 0.86,
    horizontal = true,
  } = {}) {
    let slot = null;
    for (const ring of this.rings) {
      if (!ring.active) {
        slot = ring;
        break;
      }
    }
    if (!slot) return;
    slot.active = true;
    slot.life = duration;
    slot.maxLife = duration;
    slot.startScale = startScale;
    slot.endScale = endScale;
    slot.startOpacity = opacity;
    slot.material.color.setHex(color);
    slot.material.opacity = opacity;
    slot.mesh.position.set(x, y, z);
    slot.mesh.rotation.set(horizontal ? -Math.PI / 2 : 0, 0, 0);
    slot.mesh.scale.setScalar(startScale);
    slot.mesh.visible = true;
  }

  explosion(x, y, z, { reinforced = false } = {}) {
    const big = reinforced ? 1.55 : 1;
    this.spawnBurst(x, y, z, {
      count: Math.round(34 * big),
      colors: [PALETTE.orange, PALETTE.crimson, PALETTE.ivory, PALETTE.orange],
      speedMin: 2.8 * big,
      speedMax: 9.5 * big,
      size: reinforced ? 0.36 : 0.27,
      life: 0.72,
      lifeJitter: 0.55,
      gravity: 4.2,
      drag: 1.6,
      upBias: 0.3,
    });
    this.spawnBurst(x, y, z, {
      count: Math.round(10 * big),
      colors: [PALETTE.white, PALETTE.ivory],
      speedMin: 1.0,
      speedMax: 4.5,
      size: reinforced ? 0.24 : 0.18,
      life: 0.38,
      gravity: 0.5,
      drag: 3,
    });
    this.muzzleFlash(x, y, z, { enemy: true, scale: reinforced ? 2.6 : 1.9 });
    this.spawnRing(x, y, z, {
      startScale: 0.5,
      endScale: reinforced ? 6.8 : 4.8,
      duration: 0.42,
      color: reinforced ? 0xffa24c : 0xff6a33,
      opacity: 0.85,
      horizontal: false,
    });
    this.spawnRing(x, Math.max(0.08, y - 2.5), z, {
      startScale: 0.6,
      endScale: reinforced ? 7.2 : 5.2,
      duration: 0.55,
      color: 0xff7a1a,
      opacity: 0.4,
      horizontal: true,
    });
  }

  /** Clears every pooled effect without reallocating buffers (used on retry). */
  reset() {
    for (let i = 0; i < this.maxParticles; i += 1) {
      const p = this.particles[i];
      p.active = false;
      p.life = 0;
      this.alpha[i] = 0;
      this.size[i] = 0;
      this.pos[i * 3 + 1] = -1000;
    }
    this._geometry.attributes.position.needsUpdate = true;
    this._geometry.attributes.aAlpha.needsUpdate = true;
    this._geometry.attributes.aSize.needsUpdate = true;
    for (const tracer of this.tracers) {
      tracer.active = false;
      tracer.life = 0;
      tracer.mesh.visible = false;
    }
    for (const flash of this.flashes) {
      flash.active = false;
      flash.life = 0;
      flash.sprite.visible = false;
    }
    for (const ring of this.rings) {
      ring.active = false;
      ring.life = 0;
      ring.mesh.visible = false;
    }
  }

  update(dt) {
    const step = Math.min(Math.max(Number.isFinite(dt) ? dt : 0, 0), 0.1);
    if (step <= 0) return;

    // Particles
    for (let i = 0; i < this.maxParticles; i += 1) {
      const p = this.particles[i];
      const o = i * 3;
      if (!p.active) {
        this.alpha[i] = 0;
        this.size[i] = 0;
        continue;
      }
      p.life -= step;
      if (p.life <= 0) {
        p.active = false;
        this.alpha[i] = 0;
        this.size[i] = 0;
        this.pos[o + 1] = -1000;
        continue;
      }
      const damping = Math.exp(-p.drag * step);
      p.vx *= damping;
      p.vy = (p.vy - p.gravity * step) * damping;
      p.vz *= damping;
      p.x += p.vx * step;
      p.y += p.vy * step;
      p.z += p.vz * step;
      const t = p.life / p.maxLife;
      this.pos[o] = p.x;
      this.pos[o + 1] = p.y;
      this.pos[o + 2] = p.z;
      this.col[o] = p.r;
      this.col[o + 1] = p.g;
      this.col[o + 2] = p.b;
      this.size[i] = p.size * (0.45 + 0.55 * t);
      this.alpha[i] = Math.min(1, t * 1.8);
    }
    this._geometry.attributes.position.needsUpdate = true;
    this._geometry.attributes.aColor.needsUpdate = true;
    this._geometry.attributes.aSize.needsUpdate = true;
    this._geometry.attributes.aAlpha.needsUpdate = true;

    // Tracers
    for (const tracer of this.tracers) {
      if (!tracer.active) continue;
      tracer.life -= step;
      if (tracer.life <= 0) {
        tracer.active = false;
        tracer.mesh.visible = false;
      }
    }

    // Muzzle flashes
    for (const flash of this.flashes) {
      if (!flash.active) continue;
      flash.life -= step;
      if (flash.life <= 0) {
        flash.active = false;
        flash.sprite.visible = false;
        continue;
      }
      const progress = 1 - flash.life / flash.maxLife;
      flash.sprite.scale.setScalar(flash.baseScale * (1 + progress * flash.grow));
    }

    // Rings
    for (const ring of this.rings) {
      if (!ring.active) continue;
      ring.life -= step;
      if (ring.life <= 0) {
        ring.active = false;
        ring.mesh.visible = false;
        continue;
      }
      const progress = 1 - ring.life / ring.maxLife;
      const eased = 1 - (1 - progress) * (1 - progress);
      const scale = ring.startScale + (ring.endScale - ring.startScale) * eased;
      ring.mesh.scale.setScalar(scale);
      ring.material.opacity = ring.startOpacity * (1 - progress) * (1 - progress);
    }
  }

  dispose() {
    this.scene.remove(this.root);
    this._geometry.dispose();
    this._material.dispose();
    this._tracerGeometry.dispose();
    this._tracerMaterials.player.dispose();
    this._tracerMaterials.enemy.dispose();
    this._spriteMaterials.player.dispose();
    this._spriteMaterials.enemy.dispose();
    this._ringGeometry.dispose();
    for (const texture of this._textures) texture.dispose();
    for (const ring of this.rings) ring.material.dispose();
    this.root.clear();
  }
}

export { PALETTE as EFFECT_PALETTE };
