import test from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from '../docs/vendor/three/three.module.min.js';
import { AegisModel, AEGIS_TRIANGLE_BUDGET } from '../docs/js/game/AegisModel.js';
import { AegisAnimator } from '../docs/js/game/AegisAnimator.js';
import { GameSession } from '../docs/js/game/GameSession.js';
import { QUALITY_PROFILES, resolveEffectiveProfile } from '../docs/js/core/QualityManager.js';
import { cameraBoomFraction } from '../docs/js/game/Collision.js';

for (const quality of ['low','medium','high']) {
  test(quality + ' suit respects its budget and retains an animated muzzle', () => {
    const model = new AegisModel({ quality });
    const animator = new AegisAnimator(model);
    const origin = model.getMuzzleWorldPosition(new THREE.Vector3());
    let meshes = 0;
    model.root.traverse(node => {
      if (!node.isMesh) return;
      meshes++;
      assert.ok(Number.isFinite(node.geometry.boundingSphere.radius));
    });
    assert.ok(meshes <= 23);
    assert.ok(model.triangleCount <= AEGIS_TRIANGLE_BUDGET[quality][1]);
    animator.update(.05, { aiming: true, grounded: true });
    assert.ok(model.getMuzzleWorldPosition(new THREE.Vector3()).distanceTo(origin) > .01);
    model.dispose();
    assert.equal(model.root.children.length, 0);
  });
}

test('independent detail overrides leave defaults intact', () => {
  const profile = resolveEffectiveProfile(QUALITY_PROFILES.low, {
    shadowQuality: 'medium', antialiasing: 'on', particleDensity: .5,
  });
  assert.equal(profile.shadowMapSize,1024);
  assert.equal(profile.antialias,true);
  assert.equal(profile.particleScale,QUALITY_PROFILES.low.particleScale / 2);
  assert.equal(QUALITY_PROFILES.low.shadows,false);
});

test('a camera with an unobstructed target cannot fire through muzzle cover', () => {
  const cover = {minX: -.3, maxX: .3, minZ: .4, maxZ: .8, maxY: 2};
  assert.equal(cameraBoomFraction({x:0,y:1,z:0},{x:0,y:0,z:1},[cover],0),.4);
  const camera = new THREE.PerspectiveCamera();
  camera.position.set(1,1.42,-3);
  camera.lookAt(1,1.42,9);
  let impact;
  const game = {
    player:{consumeShotEnergy:()=>true}, physics:{x:0,y:0,z:0},
    shotSequence:0, recoil:0, camera, colliders:[cover],
    _shotDir:new THREE.Vector3(), _aimPoint:new THREE.Vector3(), _muzzlePos:new THREE.Vector3(),
    _getSettings:()=>({}), _emitSound(){}, _addShake(){},
    playerModel:{getMuzzleWorldPosition:v=>v.set(0,1.42,1)},
    drones:{findShotTarget:()=>({t:12}),damageDrone:()=>assert.fail('hit through cover')},
    effects:{impactSparks:(x,y,z)=>{impact=z;},muzzleFlash(){},spawnTracer(){}},
  };
  GameSession.prototype._tryFire.call(game,true);
  assert.ok(impact > .37 && impact <= .4);
});

import { applyKnockback, createPlayerPhysicsState, stepPlayerPhysics } from '../docs/js/game/PlayerPhysics.js';

test('acceleration is independent of heading and impulses push away from a hit', () => {
  const straight = createPlayerPhysicsState();
  const diagonal = createPlayerPhysicsState();
  stepPlayerPhysics(straight, {moveX:1}, 1/60);
  stepPlayerPhysics(diagonal, {moveX:1, moveZ:1}, 1/60);
  assert.ok(Math.abs(straight.vx - Math.hypot(diagonal.vx, diagonal.vz)) < 1e-6);
  applyKnockback(straight, 3, straight.z, 20);
  assert.ok(straight.vx < 0);
  const before = straight.vx;
  applyKnockback(straight, straight.x, straight.z, 10);
  assert.equal(straight.vx, before);
});
