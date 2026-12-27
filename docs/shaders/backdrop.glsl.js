/**
 * INCURSION 2227 — full-screen deep-space backdrop.
 * Original shader. Rendered first with depth testing disabled.
 */
export const backdropVertexShader = /* glsl */ `
  varying vec2 vUv;

  void main() {
    vUv = uv;
    gl_Position = vec4(position.xy, 1.0, 1.0);
  }
`;

export const backdropFragmentShader = /* glsl */ `
  precision highp float;

  varying vec2 vUv;
  uniform float uTime;

  float hash21(vec2 p) {
    p = fract(p * vec2(123.34, 456.21));
    p += dot(p, p + 45.32);
    return fract(p.x * p.y);
  }

  void main() {
    vec2 uv = vUv;

    // Deep navy base with a cooler horizon.
    vec3 color = mix(vec3(0.006, 0.016, 0.040), vec3(0.014, 0.047, 0.098), smoothstep(0.02, 0.96, uv.y + 0.12));

    // Cyan gravity well behind the planet, kept to the right of the hero copy.
    vec2 halo = (uv - vec2(0.635, 0.50)) * vec2(1.22, 1.0);
    color += vec3(0.018, 0.170, 0.225) * exp(-dot(halo, halo) * 4.2) * 0.62;

    // Warm incursion glow entering from the upper right.
    vec2 ember = uv - vec2(0.98, 0.18);
    color += vec3(0.360, 0.130, 0.032) * exp(-dot(ember, ember) * 8.5) * 0.50;

    // Slow dimensional haze bands; intentionally low contrast.
    float wave = 0.66 + 0.045 * sin(uv.x * 4.6 + uTime * 0.035);
    float band = smoothstep(0.075, 0.0, abs(uv.y - wave));
    color += vec3(0.030, 0.180, 0.220) * band * smoothstep(0.18, 0.92, uv.x) * 0.20;

    // Soft vignette to frame typography and UI.
    vec2 centered = (uv - 0.5) * vec2(1.12, 1.0);
    float vignette = smoothstep(1.02, 0.30, length(centered));
    color *= mix(0.56, 1.0, vignette);

    // Subtle ordered dithering prevents gradient banding on 8-bit displays.
    float dither = (hash21(gl_FragCoord.xy) - 0.5) / 255.0;
    gl_FragColor = vec4(color + dither, 1.0);
  }
`;
