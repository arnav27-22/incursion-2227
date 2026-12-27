import test from 'node:test';
import assert from 'node:assert/strict';
import { flightState, fly, strike, nextLeg, ALTITUDES } from '../docs/js/game/FlightPhysics.js';

const HOLD = { pitch: 0, bank: 0, throttle: 0, brake: false, boost: false, shield: false, fire: false, missile: false };

function cold() {
  const f = flightState(0);
  f.powered = true; // Engine toggle happens in the session before ignition accumulates.
  return f;
}

function run(f, c, seconds) {
  const step = 1 / 60;
  for (let i = 0; i < Math.round(seconds * 60); i++) fly(f, { ...HOLD, ...c }, step);
  return f;
}

test('a cold aircraft stays parked until ignition completes', () => {
  const parked = flightState(0);
  run(parked, { throttle: 1 }, 2);
  assert.equal(parked.speed, 0, 'unpowered engines never spool');
  const f = cold();
  run(f, { throttle: 1 }, 2);
  assert.ok(f.ignition > 0 && f.ignition < 3);
  run(f, { throttle: 1 }, 1.2);
  assert.ok(f.ignition >= 3);
  assert.ok(f.speed > 0);
});

test('throttle accelerates, drag caps speed and auto-level lifts off', () => {
  const f = cold();
  run(f, { throttle: 1 }, 6);
  assert.ok(f.speed > 60, 'rotation speed reached');
  assert.ok(f.airborne && f.altitude > 0, 'held throttle auto-rotates and lifts off');
  const fast = flightState(1);
  run(fast, { throttle: 1 }, 30);
  assert.ok(fast.speed > 200, 'cruise builds');
  assert.ok(fast.speed < 500, 'drag bounds top speed');
});

test('pitch climbs, banking yaws and gear retracts above 18 m', () => {
  const f = flightState(1);
  f.speed = 160; f.airborne = true;
  run(f, { pitch: 0.5, throttle: 1 }, 8);
  assert.ok(f.climb > 0);
  assert.ok(f.altitude > 18);
  assert.equal(f.gear, 0);
  const banked = flightState(1);
  banked.speed = 200; banked.airborne = true; banked.altitude = 400;
  run(banked, { bank: 1, throttle: 1 }, 2);
  assert.ok(banked.yaw < 0, 'right bank turns right');
});

test('touching down after takeoff destroys the hull', () => {
  const f = flightState(1);
  f.auto = false; // Manual pitch down: descent only ends at the ground.
  f.pitch = -0.4;
  f.altitude = 30; f.airborne = true; f.climb = -40;
  run(f, {}, 3);
  assert.equal(f.hull, 0);
  assert.equal(f.altitude, 0);
});

test('boost spends charge, shield drains and impacts have a grace window', () => {
  const f = flightState(1);
  f.powered = true; f.ignition = 3; f.speed = 200; f.altitude = 2000; f.airborne = true;
  run(f, { boost: true, throttle: 1 }, 2);
  assert.ok(f.charge < 100);
  const g = flightState(1);
  g.shieldOn = true;
  strike(g, 20);
  assert.equal(g.shield, 30);
  assert.equal(g.hull, 100);
  strike(g, 5);
  assert.equal(g.hull, 100, 'impact window blocks follow-up hits');
  g.impact = 0;
  strike(g, 40);
  assert.equal(g.hull, 90);
});

test('legs gate on altitude and cumulative kills, then victory at stage 3', () => {
  const f = flightState(0);
  f.altitude = ALTITUDES[1];
  assert.ok(!nextLeg(f, 0));
  assert.ok(nextLeg(f, 1));
  f.stage = 1; f.altitude = ALTITUDES[1];
  assert.ok(!nextLeg(f, 3), 'needs the cloud-deck altitude too');
  f.altitude = ALTITUDES[2];
  assert.ok(!nextLeg(f, 1), 'needs 3 kills before the cloud leg');
  assert.ok(nextLeg(f, 3));
  f.stage = 2; f.altitude = ALTITUDES[3];
  assert.ok(nextLeg(f, 5));
  assert.ok(!nextLeg(f, 4));
});
