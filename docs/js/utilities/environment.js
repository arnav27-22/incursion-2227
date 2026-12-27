/**
 * INCURSION 2227 — procedural environment reflections.
 * Builds a small warm-sunset / cool-sky light probe entirely in code (no HDR
 * download) and pre-filters it with Three.js PMREM so metallic visor, titanium
 * and glass materials get believable, roughness-correct reflections.
 */
import * as THREE from '../../vendor/three/three.module.min.js';

const VERTEX = /* glsl */ `
  varying vec3 vDir;
  void main() {
    vDir = normalize(position);
    gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
  }
`;

const FRAGMENT = /* glsl */ `
  precision highp float;
  varying vec3 vDir;
  uniform vec3 uZenith;
  uniform vec3 uHorizon;
  uniform vec3 uGround;
  uniform vec3 uSunColor;
  uniform vec3 uSunDir;
  uniform vec3 uCityColor;

  void main() {
    vec3 dir = normalize(vDir);
    float h = dir.y;
    // Sky gradient: cool zenith to warm horizon glow.
    vec3 col = mix(uHorizon, uZenith, smoothstep(-0.05, 0.75, h));
    // Below the horizon: dark ground with a faint city bounce colour.
    col = mix(col, uGround, 1.0 - smoothstep(-0.35, 0.02, h));
    // Warm band hugging the horizon toward the sun.
    float sunAz = max(dot(normalize(vec3(dir.x, 0.0, dir.z)), normalize(vec3(uSunDir.x, 0.0, uSunDir.z))), 0.0);
    col += uSunColor * pow(sunAz, 3.0) * 0.45 * smoothstep(-0.25, 0.06, h) * (1.0 - smoothstep(0.06, 0.5, h));
    // Thin city light band just above the horizon for specular interest.
    col += uCityColor * smoothstep(0.02, 0.12, h) * (1.0 - smoothstep(0.12, 0.28, h)) * 0.35;
    // Sun disc + glow.
    float sun = max(dot(dir, normalize(uSunDir)), 0.0);
    col += uSunColor * (pow(sun, 600.0) * 9.0 + pow(sun, 24.0) * 0.9 + pow(sun, 6.0) * 0.22);
    gl_FragColor = vec4(col, 1.0);
  }
`;

const SUN_DIR = Object.freeze(new THREE.Vector3(0.62, 0.37, 0.81).normalize());

/**
 * Creates a PMREM environment texture for the sunset research district.
 * The caller owns the returned texture and disposes it after the renderer.
 * @param {THREE.WebGLRenderer} renderer
 * @returns {THREE.Texture | null}
 */
export function createEnvironmentMap(renderer) {
  if (!renderer) return null;
  let pmrem = null;
  let target = null;
  try {
    pmrem = new THREE.PMREMGenerator(renderer);
    pmrem.compileCubemapShader?.();

    const envScene = new THREE.Scene();
    const skyMat = new THREE.ShaderMaterial({
      vertexShader: VERTEX,
      fragmentShader: FRAGMENT,
      side: THREE.BackSide,
      depthWrite: false,
      uniforms: {
        uZenith: { value: new THREE.Color(0x16335e) },
        uHorizon: { value: new THREE.Color(0xe8955a) },
        uGround: { value: new THREE.Color(0x0b1018) },
        uSunColor: { value: new THREE.Color(0xffc27a) },
        uSunDir: { value: SUN_DIR.clone() },
        uCityColor: { value: new THREE.Color(0x3a6c9c) },
      },
    });
    const dome = new THREE.Mesh(new THREE.SphereGeometry(20, 32, 16), skyMat);
    envScene.add(dome);

    // A few bright panels add crisp anisotropic-looking streaks on metal.
    const panelMat = new THREE.MeshBasicMaterial({ color: 0xbcd8ff });
    const panelGeo = new THREE.BoxGeometry(2.4, 0.5, 0.05);
    for (let i = 0; i < 5; i += 1) {
      const angle = -0.9 + i * 0.45;
      const panel = new THREE.Mesh(panelGeo, panelMat);
      panel.position.set(Math.sin(angle) * 12, 5.5 + (i % 2) * 1.8, -Math.cos(angle) * 12);
      panel.lookAt(0, 1, 0);
      envScene.add(panel);
    }
    const warmMat = new THREE.MeshBasicMaterial({ color: 0xffa458 });
    const warmGeo = new THREE.BoxGeometry(1.2, 3.2, 0.05);
    for (let i = 0; i < 4; i += 1) {
      const angle = 0.6 + i * 0.55;
      const panel = new THREE.Mesh(warmGeo, warmMat);
      panel.position.set(Math.sin(angle) * 13, 2.2, -Math.cos(angle) * 13);
      panel.lookAt(0, 1.5, 0);
      envScene.add(panel);
    }

    target = pmrem.fromScene(envScene, 0.035, 0.1, 60);
    dome.geometry.dispose();
    skyMat.dispose();
    panelGeo.dispose();
    panelMat.dispose();
    warmGeo.dispose();
    warmMat.dispose();
    // The texture belongs to a framebuffer. Release both when callers discard the probe.
    const texture = target.texture;
    const release = () => {
      texture.removeEventListener('dispose', release);
      target.dispose();
    };
    texture.addEventListener('dispose', release);
    return texture;
  } catch (error) {
    console.warn('[INCURSION 2227] Environment probe unavailable; using analytic lights only.', error);
    target?.dispose?.();
    return null;
  } finally {
    pmrem?.dispose?.();
  }
}

/**
 * Applies the shared probe to a scene. When the effective profile disables
 * environment reflections (Low), intensity drops sharply so lighting still
 * reads but GPU cost and visual difference match the settings label.
 */
export function applyEnvironment(scene, texture, profile) {
  if (!scene) return;
  scene.environment = texture || null;
  const intensity = profile?.envReflections === false ? 0.28 : 1;
  if ('environmentIntensity' in scene) scene.environmentIntensity = intensity;
}

/** Shared sun direction for skies, lighting rigs and probes. */
export const SUNSET_SUN_DIRECTION = SUN_DIR;
export const SUNSET_SUN_POSITION = Object.freeze(SUN_DIR.clone().multiplyScalar(86));
