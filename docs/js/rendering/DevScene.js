/**
 * INCURSION 2227 — Phase 0 development scene.
 * A lightweight orbital vista used to prove the rendering pipeline.
 * It is not gameplay and does not represent the final art direction of every mission.
 */
import * as THREE from '../../vendor/three/three.module.min.js';
import { createPlanetTextures } from './PlanetTexture.js';
import { createRandom, lerp } from '../utilities/noise.js';
import {
  atmosphereFragmentShader,
  atmosphereVertexShader,
} from '../../shaders/atmosphere.glsl.js';
import {
  backdropFragmentShader,
  backdropVertexShader,
} from '../../shaders/backdrop.glsl.js';

const COLORS = Object.freeze({
  navy: 0x030812,
  ivory: 0xf3ead8,
  warmWhite: 0xffe2bd,
  orange: 0xff7a1a,
  cyan: 0x39e6ff,
  coolFill: 0x7db7ff,
});

function createStarSprite() {
  const canvas = document.createElement('canvas');
  canvas.width = 64;
  canvas.height = 64;
  const context = canvas.getContext('2d');
  if (!context) throw new Error('Canvas 2D is unavailable for star sprites.');
  const gradient = context.createRadialGradient(32, 32, 0, 32, 32, 32);
  gradient.addColorStop(0, 'rgba(255,255,255,1)');
  gradient.addColorStop(0.28, 'rgba(255,255,255,0.88)');
  gradient.addColorStop(0.6, 'rgba(255,255,255,0.22)');
  gradient.addColorStop(1, 'rgba(255,255,255,0)');
  context.fillStyle = gradient;
  context.fillRect(0, 0, 64, 64);
  const texture = new THREE.CanvasTexture(canvas);
  texture.name = 'star-sprite';
  texture.needsUpdate = true;
  return texture;
}

export class DevScene {
  constructor(renderer, profile, { reducedMotion = false } = {}) {
    this.profile = profile;
    this._reducedMotion = false;
    this._motionScale = 1;
    this.reducedMotion = reducedMotion;

    this.scene = new THREE.Scene();
    this.scene.background = new THREE.Color(COLORS.navy);

    this.camera = new THREE.PerspectiveCamera(36, 1, 0.1, 140);
    this._baseCameraPosition = new THREE.Vector3(0, 0.45, 9.6);
    this._lookTarget = new THREE.Vector3(0, -0.04, 0);
    this.camera.position.copy(this._baseCameraPosition);
    this.camera.lookAt(this._lookTarget);

    this._pointer = new THREE.Vector2();
    this._pointerTarget = new THREE.Vector2();
    this._elapsed = 0;

    this._buildBackdrop();
    this._buildLights();
    this._buildStarfield();
    this._buildOrbitalSystem(renderer);
  }

  /** Toggling the setting at runtime also scales orbital motion, not only parallax. */
  get reducedMotion() {
    return this._reducedMotion;
  }

  set reducedMotion(value) {
    this._reducedMotion = Boolean(value);
    this._motionScale = this._reducedMotion ? 0.25 : 1;
    if (this._reducedMotion) {
      this._pointer?.set(0, 0);
      this._pointerTarget?.set(0, 0);
    }
  }

  _buildBackdrop() {
    this._backdropMaterial = new THREE.ShaderMaterial({
      vertexShader: backdropVertexShader,
      fragmentShader: backdropFragmentShader,
      uniforms: { uTime: { value: 0 } },
      depthTest: false,
      depthWrite: false,
      toneMapped: false,
    });
    const backdrop = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), this._backdropMaterial);
    backdrop.name = 'space-backdrop';
    backdrop.frustumCulled = false;
    backdrop.renderOrder = -10;
    this.scene.add(backdrop);
  }

  _buildLights() {
    const hemisphere = new THREE.HemisphereLight(COLORS.coolFill, 0x02050c, 0.62);
    this.scene.add(hemisphere);

    const keyLight = new THREE.DirectionalLight(COLORS.warmWhite, 2.65);
    keyLight.position.set(5.2, 4.1, 6.2);
    this.scene.add(keyLight);

    const rimLight = new THREE.DirectionalLight(COLORS.cyan, 1.35);
    rimLight.position.set(-5.0, 1.2, -3.8);
    this.scene.add(rimLight);

    this._keyDirection = new THREE.Vector3(0.54, 0.43, 0.72).normalize();
  }

  _buildStarfield() {
    const count = this.profile.starCount;
    const random = createRandom(2227);
    const positions = new Float32Array(count * 3);
    const colors = new Float32Array(count * 3);

    const palette = [
      [0.95, 0.92, 0.85],
      [0.80, 0.90, 1.0],
      [0.72, 0.92, 1.0],
      [0.86, 0.80, 0.72],
    ];

    const tint = new THREE.Color();
    for (let i = 0; i < count; i += 1) {
      const z = random() * 2 - 1;
      const angle = random() * Math.PI * 2;
      const radial = Math.sqrt(Math.max(0, 1 - z * z));
      const distance = lerp(24, 62, random());

      positions[i * 3] = radial * Math.cos(angle) * distance;
      positions[i * 3 + 1] = radial * Math.sin(angle) * distance;
      positions[i * 3 + 2] = z * distance;

      const pick = random();
      let baseColor;
      if (pick < 0.08) baseColor = [0.35, 0.88, 1.0];
      else if (pick < 0.16) baseColor = [1.0, 0.58, 0.32];
      else baseColor = palette[Math.floor(random() * palette.length)];

      const brightness = lerp(0.32, 1.0, random() ** 1.7);
      tint.setRGB(baseColor[0], baseColor[1], baseColor[2]).multiplyScalar(brightness);
      colors[i * 3] = tint.r;
      colors[i * 3 + 1] = tint.g;
      colors[i * 3 + 2] = tint.b;
    }

    const geometry = new THREE.BufferGeometry();
    geometry.setAttribute('position', new THREE.BufferAttribute(positions, 3));
    geometry.setAttribute('color', new THREE.BufferAttribute(colors, 3));

    this._starSprite = createStarSprite();
    const material = new THREE.PointsMaterial({
      size: 0.075,
      sizeAttenuation: true,
      map: this._starSprite,
      transparent: true,
      alphaTest: 0.015,
      depthWrite: false,
      vertexColors: true,
      blending: THREE.AdditiveBlending,
      toneMapped: false,
      fog: false,
    });

    this.starfield = new THREE.Points(geometry, material);
    this.starfield.name = 'starfield';
    this.starfield.frustumCulled = false;
    this.scene.add(this.starfield);
  }

  _buildOrbitalSystem(renderer) {
    const [planetWidth, planetHeight] = this.profile.planetGeometry;
    const [atmoWidth, atmoHeight] = this.profile.atmosphereGeometry;
    const [moonWidth, moonHeight] = this.profile.moonGeometry;
    const [textureWidth, textureHeight] = this.profile.planetTexture;

    this.system = new THREE.Group();
    this.system.name = 'orbital-system';
    this.system.rotation.set(0.16, 0, -0.3);
    this.scene.add(this.system);

    this._planetTextures = createPlanetTextures(renderer, textureWidth, textureHeight, 2227);

    const planetMaterial = new THREE.MeshStandardMaterial({
      map: this._planetTextures.map,
      emissiveMap: this._planetTextures.emissiveMap,
      emissive: 0xffffff,
      emissiveIntensity: 1.45,
      roughness: 0.89,
      metalness: 0.04,
      bumpMap: this._planetTextures.map,
      bumpScale: 0.032,
    });

    this.planetTilt = new THREE.Group();
    this.planetTilt.rotation.set(0.12, 0, -0.3);
    this.system.add(this.planetTilt);

    this.planet = new THREE.Mesh(new THREE.SphereGeometry(2.0, planetWidth, planetHeight), planetMaterial);
    this.planet.name = 'preview-planet';
    this.planet.rotation.y = 0.72;
    this.planetTilt.add(this.planet);

    this._atmosphereMaterial = new THREE.ShaderMaterial({
      vertexShader: atmosphereVertexShader,
      fragmentShader: atmosphereFragmentShader,
      uniforms: {
        uCoolColor: { value: new THREE.Color(COLORS.cyan) },
        uWarmColor: { value: new THREE.Color(COLORS.orange) },
        uLightDirection: { value: this._keyDirection.clone() },
        uIntensity: { value: 0.82 },
      },
      side: THREE.BackSide,
      blending: THREE.AdditiveBlending,
      transparent: true,
      depthWrite: false,
      toneMapped: false,
    });
    this.atmosphere = new THREE.Mesh(
      new THREE.SphereGeometry(2.13, atmoWidth, atmoHeight),
      this._atmosphereMaterial,
    );
    this.atmosphere.name = 'atmosphere-rim';
    this.planetTilt.add(this.atmosphere);

    // Orbit rings live in their own tilted plane inside the orbital system.
    this.ringPlane = new THREE.Group();
    this.ringPlane.rotation.x = Math.PI / 2;
    this.system.add(this.ringPlane);

    this._ringMaterials = [];
    const ringSpecs = [
      { inner: 2.62, outer: 2.7, color: COLORS.orange, opacity: 0.5, order: 1 },
      { inner: 2.82, outer: 2.855, color: COLORS.orange, opacity: 0.24, order: 1 },
      { inner: 2.95, outer: 3.0, color: COLORS.cyan, opacity: 0.3, order: 2 },
    ];
    for (const spec of ringSpecs) {
      const material = new THREE.MeshBasicMaterial({
        color: spec.color,
        transparent: true,
        opacity: spec.opacity,
        side: THREE.DoubleSide,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
        toneMapped: false,
      });
      this._ringMaterials.push(material);
      const ring = new THREE.Mesh(
        new THREE.RingGeometry(spec.inner, spec.outer, this.profile.ringSegments, 1),
        material,
      );
      ring.renderOrder = spec.order;
      this.ringPlane.add(ring);
    }

    // Two glowing orbital markers add motion and scale to the ring plane.
    this.markerOrbit = new THREE.Group();
    this.ringPlane.add(this.markerOrbit);
    const markerGeometry = new THREE.SphereGeometry(0.042, 8, 6);
    const markerSpecs = [
      { radius: 2.78, angle: 0.35, color: COLORS.orange },
      { radius: 2.975, angle: Math.PI + 0.4, color: COLORS.cyan },
    ];
    this._markerMaterials = [];
    for (const spec of markerSpecs) {
      const material = new THREE.MeshBasicMaterial({
        color: spec.color,
        transparent: true,
        opacity: 0.95,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
        toneMapped: false,
      });
      this._markerMaterials.push(material);
      const marker = new THREE.Mesh(markerGeometry, material);
      marker.position.set(Math.cos(spec.angle) * spec.radius, Math.sin(spec.angle) * spec.radius, 0.015);
      marker.renderOrder = 3;
      this.markerOrbit.add(marker);
    }

    // The moon follows a smaller inclined orbit so it stays in frame on portrait screens.
    this.moonPlane = new THREE.Group();
    this.moonPlane.rotation.set(0.44, 0, -0.22);
    this.system.add(this.moonPlane);

    this.moonOrbit = new THREE.Group();
    this.moonOrbit.rotation.y = 0.65;
    this.moonPlane.add(this.moonOrbit);

    const moonMaterial = new THREE.MeshStandardMaterial({
      color: COLORS.ivory,
      roughness: 0.92,
      metalness: 0.02,
      emissive: 0x2a2118,
      emissiveIntensity: 0.4,
    });
    this.moon = new THREE.Mesh(new THREE.SphereGeometry(0.185, moonWidth, moonHeight), moonMaterial);
    this.moon.name = 'preview-moon';
    this.moon.position.set(3.55, 0, 0);
    this.moonOrbit.add(this.moon);
  }

  setPointer(normalizedX, normalizedY) {
    this._pointerTarget.set(
      Math.max(-1, Math.min(1, normalizedX)),
      Math.max(-1, Math.min(1, normalizedY)),
    );
  }

  resize(width, height) {
    const safeWidth = Math.max(1, width);
    const safeHeight = Math.max(1, height);
    const aspect = safeWidth / safeHeight;
    this.camera.aspect = aspect;
    this.camera.updateProjectionMatrix();

    if (aspect < 0.9) {
      // Portrait: planet sits in the clear band between the hero copy and the
      // telemetry dock; sized so orbit rings stay off the preview note.
      this.system.position.set(0, -1.15, 0);
      this.system.scale.setScalar(0.42);
      this.moonPlane.scale.setScalar(0.56);
    } else if (aspect < 1.45) {
      const offsetX = Math.min(1.3, Math.max(0.8, aspect * 0.95));
      this.system.position.set(offsetX, 0.1, 0);
      this.system.scale.setScalar(0.82);
      this.moonPlane.scale.setScalar(0.82);
    } else {
      this.system.position.set(1.55, 0.02, 0);
      this.system.scale.setScalar(0.96);
      this.moonPlane.scale.setScalar(1);
    }
  }

  update(dt, elapsed) {
    const safeDt = Math.min(Math.max(dt, 0), 0.1);
    this._elapsed = elapsed;

    this.planet.rotation.y += safeDt * 0.085 * this._motionScale;
    this.moonOrbit.rotation.y -= safeDt * 0.17 * this._motionScale;
    this.moon.rotation.y += safeDt * 0.12 * this._motionScale;
    this.markerOrbit.rotation.z = elapsed * 0.11 * this._motionScale;
    this.starfield.rotation.y = elapsed * 0.006 * this._motionScale;

    this._backdropMaterial.uniforms.uTime.value = elapsed * this._motionScale;
    this._atmosphereMaterial.uniforms.uIntensity.value =
      0.82 + Math.sin(elapsed * 0.55) * 0.035 * this._motionScale;

    // Smooth pointer parallax, disabled for reduced-motion users.
    const parallax = this.reducedMotion ? 0 : 1;
    const targetX = this.reducedMotion ? 0 : this._pointerTarget.x;
    const targetY = this.reducedMotion ? 0 : this._pointerTarget.y;
    const smoothing = 1 - Math.exp(-safeDt * 2.6);
    this._pointer.x += (targetX - this._pointer.x) * smoothing;
    this._pointer.y += (targetY - this._pointer.y) * smoothing;

    this.camera.position.set(
      this._baseCameraPosition.x + this._pointer.x * 0.38 * parallax,
      this._baseCameraPosition.y - this._pointer.y * 0.22 * parallax,
      this._baseCameraPosition.z,
    );
    this.camera.lookAt(this._lookTarget);
  }

  render(renderer) {
    renderer.render(this.scene, this.camera);
  }

  dispose() {
    const geometries = new Set();
    const materials = new Set();
    const textures = new Set();

    this.scene.traverse((object) => {
      if (object.geometry) geometries.add(object.geometry);
      const objectMaterials = Array.isArray(object.material) ? object.material : [object.material];
      for (const material of objectMaterials) {
        if (!material) continue;
        materials.add(material);
        for (const value of Object.values(material)) {
          if (value && value.isTexture) textures.add(value);
        }
      }
    });

    for (const geometry of geometries) geometry.dispose();
    for (const texture of textures) texture.dispose();
    for (const material of materials) material.dispose();
    this.scene.clear();
  }
}
