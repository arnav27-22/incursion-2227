/**
 * INCURSION 2227 — stylised atmospheric rim glow.
 * Original shader. Applied to an inverted shell with additive blending.
 */
export const atmosphereVertexShader = /* glsl */ `
  varying vec3 vWorldNormal;
  varying vec3 vWorldPosition;

  void main() {
    vec4 worldPosition = modelMatrix * vec4(position, 1.0);
    vWorldPosition = worldPosition.xyz;
    vWorldNormal = normalize(mat3(modelMatrix) * normal);
    gl_Position = projectionMatrix * viewMatrix * worldPosition;
  }
`;

export const atmosphereFragmentShader = /* glsl */ `
  precision highp float;

  uniform vec3 uCoolColor;
  uniform vec3 uWarmColor;
  uniform vec3 uLightDirection;
  uniform float uIntensity;

  varying vec3 vWorldNormal;
  varying vec3 vWorldPosition;

  void main() {
    vec3 normal = normalize(vWorldNormal);
    vec3 viewDirection = normalize(cameraPosition - vWorldPosition);
    vec3 lightDirection = normalize(uLightDirection);

    float rim = pow(1.0 - clamp(dot(normal, viewDirection), 0.0, 1.0), 2.35);
    float lightAmount = smoothstep(-0.35, 0.80, dot(normal, lightDirection));
    vec3 tint = mix(uWarmColor, uCoolColor, smoothstep(-0.20, 0.62, dot(normal, lightDirection)));

    float alpha = clamp(rim * uIntensity * (0.55 + 0.70 * lightAmount), 0.0, 1.0);
    gl_FragColor = vec4(tint * 1.12, alpha);
  }
`;
