import test from 'node:test';
import assert from 'node:assert/strict';
import * as T from '../docs/vendor/three/three.module.min.js';
import { SpaceSession } from '../docs/js/game/SpaceSession.js';
import { energyTransport } from '../docs/js/game/Convoy.js';
import { Stratos } from '../docs/js/game/Stratos.js';

test('Helix intercepts the secondary shot and shield timing protects cargo', () => {
  const bolt = {mesh:new T.Mesh(), pos:new T.Vector3(), vel:new T.Vector3()};
  const session = Object.assign(Object.create(SpaceSession.prototype), {
    transport:energyTransport(), cargo:100, f:{shield:30,shieldOn:true}, _v:new T.Vector3(),
    effects:{spawnTracer(){},spawnRing(){}}, camera:new T.PerspectiveCamera(), bolts:[bolt],
  });
  const attack = () => {
    session._spawnBolt({spec:{damage:16},pos:new T.Vector3(-12,2,150)},1);
    for (let i=0; i<160; i++) session._stepBolts(1/60);
    assert.equal(bolt.active,false);
  };
  attack();
  assert.equal(session.cargo,100);
  assert.equal(session.f.shield,25);
  session.f.shieldOn=false;
  attack();
  assert.equal(session.cargo,84);
  session.transport.traverse(o=>{o.geometry?.dispose();o.material?.dispose();});
  bolt.mesh.geometry.dispose();
  bolt.mesh.material.dispose();
});

test('airframe damage and weapon doors reset after a fresh launch', () => {
  const plane = new Stratos('low');
  plane.pose(0,0,1,0,{hull:20,impact:.4},.5);
  assert.ok(plane.scorch.visible && plane.plumes[0].scale.y < plane.plumes[1].scale.y);
  assert.ok(plane.doors[0].rotation.z > 0);
  plane.pose(1,0,0);
  assert.equal(plane.scorch.visible,false);
  assert.equal(plane.doors[0].rotation.z,0);
  plane.dispose();
});
