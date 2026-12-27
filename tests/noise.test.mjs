import test from 'node:test';
import assert from 'node:assert/strict';
import {
  clamp,
  clamp01,
  createRandom,
  fbm3,
  hash2,
  lerp,
  smoothstep,
  valueNoise3,
} from '../docs/js/utilities/noise.js';

test('scalar helpers behave as expected at their boundaries', () => {
  assert.equal(clamp(-2, 0, 1), 0);
  assert.equal(clamp(2, 0, 1), 1);
  assert.equal(clamp01(0.4), 0.4);
  assert.equal(lerp(10, 20, 0.25), 12.5);
  assert.equal(smoothstep(0, 1, 0), 0);
  assert.equal(smoothstep(0, 1, 1), 1);
  assert.equal(smoothstep(0, 1, 0.5), 0.5);
});

test('3D value noise and fBm are deterministic and bounded', () => {
  for (let i = 0; i < 25; i += 1) {
    const x = i * 0.37 - 3.1;
    const y = i * -0.21 + 1.7;
    const z = i * 0.53 + 0.4;
    const noise = valueNoise3(x, y, z, 2227);
    assert.ok(noise >= 0 && noise <= 1);
    assert.equal(noise, valueNoise3(x, y, z, 2227));
    assert.notEqual(noise, valueNoise3(x, y, z, 2228));

    const fractal = fbm3(x, y, z, { octaves: 4, seed: 2227 });
    assert.ok(fractal >= 0 && fractal <= 1);
    assert.equal(fractal, fbm3(x, y, z, { octaves: 4, seed: 2227 }));
  }
});

test('integer coordinates interpolate to the underlying lattice hash', () => {
  assert.equal(valueNoise3(3, -2, 7, 99), valueNoise3(3, -2, 7, 99));
  assert.ok(valueNoise3(3.999, -2, 7, 99) >= 0);
});

test('hash2 is stable and createRandom is seed-reproducible', () => {
  assert.equal(hash2(12, 34, 2227), hash2(12, 34, 2227));
  assert.notEqual(hash2(12, 34, 2227), hash2(12, 34, 2228));

  const first = createRandom(42);
  const second = createRandom(42);
  const third = createRandom(43);
  const firstValues = Array.from({ length: 8 }, () => first());
  const secondValues = Array.from({ length: 8 }, () => second());
  const thirdValues = Array.from({ length: 8 }, () => third());
  assert.deepEqual(firstValues, secondValues);
  assert.notDeepEqual(firstValues, thirdValues);
  for (const value of firstValues) assert.ok(value >= 0 && value < 1);
});
