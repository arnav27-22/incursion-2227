/**
 * INCURSION 2227 — Canvas 2D compatibility renderer.
 * Used when WebGL2 is unavailable or a WebGL2 context cannot be created.
 * It renders a lightweight stylised orbital vista, not the 3D pipeline.
 */
import { createRandom } from '../utilities/noise.js';

const TAU = Math.PI * 2;

function createStars(count, seed) {
  const random = createRandom(seed);
  const stars = [];
  for (let i = 0; i < count; i += 1) {
    const tint = random();
    let rgb = '243, 234, 216';
    if (tint > 0.86) rgb = '255, 146, 82';
    else if (tint > 0.7) rgb = '126, 224, 255';
    stars.push({
      x: random(),
      y: random(),
      radius: 0.45 + random() * 1.25,
      alpha: 0.22 + random() * 0.65,
      twinkleSpeed: 0.4 + random() * 1.3,
      phase: random() * TAU,
      rgb,
    });
  }
  return stars;
}

function drawEllipseStroke(context, radiusX, radiusY, color, lineWidth, start = 0, end = TAU) {
  context.beginPath();
  context.ellipse(0, 0, radiusX, radiusY, 0, start, end);
  context.strokeStyle = color;
  context.lineWidth = lineWidth;
  context.stroke();
}

export class CanvasFallback {
  constructor(canvas, { reducedMotion = false } = {}) {
    this.canvas = canvas;
    this.reducedMotion = reducedMotion;
    this._motionScale = reducedMotion ? 0.3 : 1;
    this.context = canvas.getContext('2d', { alpha: false });
    if (!this.context) {
      throw new Error('Canvas 2D context is unavailable.');
    }
    this._width = 1;
    this._height = 1;
    this._dpr = 1;
    this._elapsed = 0;
    this._layout = { portrait: false, cx: 1, cy: 1, r: 1 };
    this._stars = createStars(135, 2227);
  }

  resize(width, height, devicePixelRatio = 1) {
    this._width = Math.max(1, Math.round(width));
    this._height = Math.max(1, Math.round(height));
    this._dpr = Math.min(1.5, Math.max(1, Number(devicePixelRatio) || 1));
    this.canvas.width = Math.round(this._width * this._dpr);
    this.canvas.height = Math.round(this._height * this._dpr);

    const aspect = this._width / this._height;
    const portrait = aspect < 0.9;
    let cx;
    let cy;
    let r;
    if (portrait) {
      cx = this._width * 0.5;
      cy = this._height * 0.68;
      r = Math.min(this._width * 0.3, this._height * 0.115);
    } else if (aspect < 1.45) {
      cx = this._width * 0.69;
      cy = this._height * 0.52;
      r = Math.min(this._width * 0.21, this._height * 0.25);
    } else {
      cx = this._width * 0.665;
      cy = this._height * 0.52;
      r = Math.min(this._width * 0.235, this._height * 0.27);
    }
    this._layout = { portrait, cx, cy, r: Math.max(24, r) };
  }

  update(dt) {
    const safeDt = Math.min(Math.max(dt, 0), 0.1);
    this._elapsed += safeDt * this._motionScale;
  }

  _drawMoon(context, x, y, radius, front) {
    const alpha = front ? 1 : 0.72;
    const body = context.createRadialGradient(
      x - radius * 0.32,
      y - radius * 0.34,
      radius * 0.08,
      x,
      y,
      radius,
    );
    body.addColorStop(0, `rgba(255, 247, 232, ${alpha})`);
    body.addColorStop(0.5, `rgba(208, 198, 178, ${alpha})`);
    body.addColorStop(1, `rgba(82, 80, 76, ${alpha})`);
    context.beginPath();
    context.arc(x, y, radius, 0, TAU);
    context.fillStyle = body;
    context.fill();
  }

  _drawPlanet(context, radius) {
    // Outer atmospheric bloom.
    const halo = context.createRadialGradient(0, 0, radius * 0.88, 0, 0, radius * 1.22);
    halo.addColorStop(0, 'rgba(57, 230, 255, 0.22)');
    halo.addColorStop(0.45, 'rgba(57, 230, 255, 0.08)');
    halo.addColorStop(1, 'rgba(57, 230, 255, 0)');
    context.beginPath();
    context.arc(0, 0, radius * 1.22, 0, TAU);
    context.fillStyle = halo;
    context.fill();

    // Planet body.
    const body = context.createRadialGradient(
      radius * 0.4,
      -radius * 0.42,
      radius * 0.06,
      -radius * 0.08,
      radius * 0.08,
      radius * 1.15,
    );
    body.addColorStop(0, '#2d7b95');
    body.addColorStop(0.32, '#12506e');
    body.addColorStop(0.68, '#082841');
    body.addColorStop(1, '#030d1b');
    context.beginPath();
    context.arc(0, 0, radius, 0, TAU);
    context.fillStyle = body;
    context.fill();

    context.save();
    context.beginPath();
    context.arc(0, 0, radius, 0, TAU);
    context.clip();

    // Stylised continents in ivory and warm bronze.
    const continents = [
      { x: -0.26, y: -0.2, rx: 0.4, ry: 0.25, rot: -0.48, fill: 'rgba(202, 195, 174, 0.84)' },
      { x: 0.24, y: 0.24, rx: 0.3, ry: 0.4, rot: 0.55, fill: 'rgba(230, 221, 202, 0.78)' },
      { x: 0.43, y: -0.4, rx: 0.23, ry: 0.14, rot: -0.3, fill: 'rgba(192, 185, 163, 0.72)' },
      { x: -0.48, y: 0.43, rx: 0.2, ry: 0.14, rot: 0.22, fill: 'rgba(184, 177, 156, 0.62)' },
    ];
    for (const shape of continents) {
      context.save();
      context.translate(shape.x * radius, shape.y * radius);
      context.rotate(shape.rot);
      context.beginPath();
      context.ellipse(0, 0, shape.rx * radius, shape.ry * radius, 0, 0, TAU);
      context.fillStyle = shape.fill;
      context.fill();
      context.restore();
    }

    context.save();
    context.translate(0.2 * radius, 0.3 * radius);
    context.rotate(0.62);
    context.beginPath();
    context.ellipse(0, 0, radius * 0.12, radius * 0.3, 0, 0, TAU);
    context.fillStyle = 'rgba(198, 114, 56, 0.5)';
    context.fill();
    context.restore();

    // Soft cloud bands.
    context.lineCap = 'round';
    for (let i = 0; i < 4; i += 1) {
      const y = (-0.42 + i * 0.27) * radius;
      context.beginPath();
      context.ellipse(
        (-0.1 + i * 0.08) * radius,
        y,
        radius * (0.72 - i * 0.06),
        radius * 0.085,
        0.08,
        0.1,
        Math.PI * 0.9,
      );
      context.strokeStyle = 'rgba(247, 242, 230, 0.13)';
      context.lineWidth = Math.max(1, radius * 0.045);
      context.stroke();
    }

    // Night-side terminator and cool highlight.
    const shade = context.createLinearGradient(
      radius * 0.75,
      -radius * 0.75,
      -radius * 0.85,
      radius * 0.85,
    );
    shade.addColorStop(0, 'rgba(3, 8, 18, 0)');
    shade.addColorStop(0.48, 'rgba(3, 8, 18, 0.08)');
    shade.addColorStop(1, 'rgba(2, 6, 14, 0.8)');
    context.fillStyle = shade;
    context.fillRect(-radius, -radius, radius * 2, radius * 2);

    const highlight = context.createRadialGradient(
      radius * 0.46,
      -radius * 0.46,
      0,
      radius * 0.46,
      -radius * 0.46,
      radius * 0.75,
    );
    highlight.addColorStop(0, 'rgba(194, 242, 255, 0.34)');
    highlight.addColorStop(1, 'rgba(194, 242, 255, 0)');
    context.fillStyle = highlight;
    context.fillRect(-radius, -radius, radius * 2, radius * 2);
    context.restore();

    // Thin lit rim.
    context.beginPath();
    context.arc(0, 0, radius - 0.5, -2.45, 0.55);
    context.strokeStyle = 'rgba(57, 230, 255, 0.5)';
    context.lineWidth = Math.max(1, radius * 0.014);
    context.stroke();

    context.beginPath();
    context.arc(0, 0, radius - 0.5, 2.0, 3.4);
    context.strokeStyle = 'rgba(255, 122, 26, 0.42)';
    context.lineWidth = Math.max(1, radius * 0.012);
    context.stroke();
  }

  render() {
    const context = this.context;
    const width = this._width;
    const height = this._height;
    const { cx, cy, r } = this._layout;
    const elapsed = this._elapsed;

    context.setTransform(this._dpr, 0, 0, this._dpr, 0, 0);

    // Deep-space background.
    const background = context.createLinearGradient(0, 0, width * 0.25, height);
    background.addColorStop(0, '#061325');
    background.addColorStop(0.55, '#040d1c');
    background.addColorStop(1, '#02060f');
    context.fillStyle = background;
    context.fillRect(0, 0, width, height);

    // Cool halo around the planet plus a warm breach glow upper right.
    const coolGlow = context.createRadialGradient(cx, cy, r * 0.2, cx, cy, r * 2.7);
    coolGlow.addColorStop(0, 'rgba(21, 104, 134, 0.26)');
    coolGlow.addColorStop(0.55, 'rgba(10, 48, 76, 0.12)');
    coolGlow.addColorStop(1, 'rgba(3, 8, 18, 0)');
    context.fillStyle = coolGlow;
    context.fillRect(0, 0, width, height);

    const warmGlow = context.createRadialGradient(
      width * 0.96,
      height * 0.16,
      0,
      width * 0.96,
      height * 0.16,
      Math.max(width, height) * 0.55,
    );
    warmGlow.addColorStop(0, 'rgba(185, 82, 26, 0.22)');
    warmGlow.addColorStop(1, 'rgba(185, 82, 26, 0)');
    context.fillStyle = warmGlow;
    context.fillRect(0, 0, width, height);

    // Stars.
    for (const star of this._stars) {
      const twinkle = this.reducedMotion
        ? 1
        : 0.74 + 0.26 * Math.sin(elapsed * star.twinkleSpeed + star.phase);
      context.beginPath();
      context.arc(star.x * width, star.y * height, star.radius, 0, TAU);
      context.fillStyle = `rgba(${star.rgb}, ${(star.alpha * twinkle).toFixed(3)})`;
      context.fill();
    }

    context.save();
    context.translate(cx, cy);
    context.rotate(-0.3);

    const outerRingX = r * 1.46;
    const outerRingY = r * 0.5;
    const innerRingX = r * 1.28;
    const innerRingY = r * 0.43;

    // Back halves of the orbit rings.
    drawEllipseStroke(context, outerRingX, outerRingY, 'rgba(255, 122, 26, 0.5)', Math.max(1, r * 0.018), Math.PI, TAU);
    drawEllipseStroke(context, r * 1.36, r * 0.46, 'rgba(255, 122, 26, 0.2)', Math.max(1, r * 0.009), 0, TAU);
    drawEllipseStroke(context, innerRingX, innerRingY, 'rgba(57, 230, 255, 0.28)', Math.max(1, r * 0.008), Math.PI, TAU);

    // Orbiting bodies are drawn in front of or behind the planet by depth.
    const moonAngle = 0.55 + elapsed * 0.2;
    const moonX = Math.cos(moonAngle) * r * 1.62;
    const moonY = Math.sin(moonAngle) * r * 0.56;
    const moonFront = Math.sin(moonAngle) > 0;
    const moonRadius = r * 0.082;

    const markerAngle = -0.35 + elapsed * 0.12;
    const markerX = Math.cos(markerAngle) * outerRingX;
    const markerY = Math.sin(markerAngle) * outerRingY;
    const markerFront = Math.sin(markerAngle) > 0;
    const markerCyanAngle = Math.PI + 0.5 + elapsed * 0.09;
    const markerCyanX = Math.cos(markerCyanAngle) * innerRingX;
    const markerCyanY = Math.sin(markerCyanAngle) * innerRingY;
    const markerCyanFront = Math.sin(markerCyanAngle) > 0;

    if (!moonFront) this._drawMoon(context, moonX, moonY, moonRadius, false);
    if (!markerFront) {
      context.beginPath();
      context.arc(markerX, markerY, Math.max(1.4, r * 0.024), 0, TAU);
      context.fillStyle = 'rgba(255, 158, 82, 0.65)';
      context.fill();
    }
    if (!markerCyanFront) {
      context.beginPath();
      context.arc(markerCyanX, markerCyanY, Math.max(1.2, r * 0.019), 0, TAU);
      context.fillStyle = 'rgba(101, 234, 255, 0.65)';
      context.fill();
    }

    this._drawPlanet(context, r);

    // Front halves of the orbit rings.
    drawEllipseStroke(context, outerRingX, outerRingY, 'rgba(255, 122, 26, 0.62)', Math.max(1, r * 0.02), 0, Math.PI);
    drawEllipseStroke(context, r * 1.36, r * 0.46, 'rgba(255, 160, 82, 0.3)', Math.max(1, r * 0.01), 0, Math.PI);
    drawEllipseStroke(context, innerRingX, innerRingY, 'rgba(57, 230, 255, 0.38)', Math.max(1, r * 0.009), 0, Math.PI);

    if (moonFront) this._drawMoon(context, moonX, moonY, moonRadius, true);
    if (markerFront) {
      context.beginPath();
      context.arc(markerX, markerY, Math.max(1.4, r * 0.025), 0, TAU);
      context.fillStyle = 'rgba(255, 164, 92, 0.95)';
      context.fill();
    }
    if (markerCyanFront) {
      context.beginPath();
      context.arc(markerCyanX, markerCyanY, Math.max(1.2, r * 0.02), 0, TAU);
      context.fillStyle = 'rgba(114, 238, 255, 0.95)';
      context.fill();
    }

    context.restore();
  }

  dispose() {
    this.context.setTransform(1, 0, 0, 1, 0, 0);
    this.context.clearRect(0, 0, this.canvas.width, this.canvas.height);
  }
}
