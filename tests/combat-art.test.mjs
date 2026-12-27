import test from 'node:test';
import assert from 'node:assert/strict';
import { DroneSystem } from '../docs/js/game/DroneSystem.js';
import { AudioEngine } from '../docs/js/game/AudioEngine.js';

test('drone mounts share batches across retries and track the player', () => {
  const system = new DroneSystem();
  const wave = { index: 0, enemies: [{ type: 'basic', x: 0, z: 0 }, { type: 'reinforced', x: 3, z: 0 }] };
  system.spawnWave(wave);
  const count = system.assets.geometries.length;
  const drone = system.drones[0].model;
  const muzzle = drone.group.position.clone();
  const before = drone.getMuzzleWorldPosition(0, muzzle).y;
  drone.update(0.1, 0.1, { name: 'aim', pitch: 0.7 });
  assert.ok(drone.getMuzzleWorldPosition(0, muzzle).y < before);
  for (let i = 0; i < 5; i++) system.spawnWave(wave);
  assert.equal(system.assets.geometries.length, count);
  system.dispose();
  assert.equal(system.group.children.length, 0);
});

test('volume changes stay independent and do not unlock audio', () => {
  const audio = new AudioEngine({ sfxVolume: 0.33, interfaceVolume: 0.5 });
  audio.setVolumes({ ambienceVolume: -1, masterVolume: 2 });
  assert.equal(audio.ambienceVolume, 0);
  assert.equal(audio.masterVolume, 1);
  assert.equal(audio.sfxVolume, 0.33);
  assert.equal(audio.interfaceVolume, 0.5);
  assert.equal(audio.ctx, null);
  audio.destroy();
});
