import { test } from 'node:test';
import assert from 'node:assert/strict';
import * as T from '../docs/vendor/three/three.module.min.js';
import { DroneSystem } from '../docs/js/game/DroneSystem.js';
import { GameSession } from '../docs/js/game/GameSession.js';
import { MissionState } from '../docs/js/game/Mission.js';
import { operations } from '../docs/js/game/Operations.js';

test('NEXUS phase recovery and final pulse require a cleared arena and local activation', () => {
  const game = Object.assign(Object.create(GameSession.prototype), {
    chapter:12, mission:new MissionState(operations(12)), nexusPhase:0,
    physics:{ x:0, z:20 }, effects:{ explosion(){}, spawnRing(){} },
    city:{ marker:new T.Group() }, onRadio(){},
  });
  game.mission.waveIndex = 3;
  game.drones = new DroneSystem({enemyHpScale:.83, onEvent(type, payload) {
    if (type === 'stageBreak') game._onDroneEvent(type, payload);
  }});
  try {
    for (let phase=0;phase<3;phase++) {
      game.activated = false;
      assert.equal(game._objectiveReady(),false);
      const boss = game.drones.drones[0];
      assert.equal(boss.model.guardian.phase,phase);
      assert.equal(boss.brain.hp,boss.model.guardian.remaining);
      assert.equal(game.drones.aliveCount,phase===1 ? 3 : 1);
      for (let i=phase*2;i<Math.min(phase*2+2,5);i++) {
        game.drones.damageDrone(boss,500,'shot'+i,i);
      }
    }
    assert.equal(game.drones.aliveCount,0);
    assert.equal(game._objectiveReady(),false);
    game.interact = true;
    assert.equal(game._objectiveReady(),false);
    game.physics.z = 26;
    game.interact = false;
    assert.equal(game._objectiveReady(),false);
    game.interact = true;
    assert.equal(game._objectiveReady(),true);
  } finally {
    game.drones.dispose();
  }
});

test('re-entry skips and natural touchdown both release the aircraft and restore the player', () => {
  for (const skip of [true,false]) {
    const game = Object.assign(Object.create(GameSession.prototype), {
      chapter:9, mission:{waveIndex:0}, scene:new T.Scene(), profile:{tier:'low'},
      city:{marker:new T.Group(), update(){}}, playerModel:{root:new T.Group()},
      camera:new T.PerspectiveCamera(), effects:{update(){},spawnRing(){}},
      _getSettings:()=>({}), _updateCamera(){}, _emitRadio(){},
      input:{actions:new Set(skip?['KeyT']:[]), consumePresses:()=>({}), consumeLook(){}},
    });
    game._startDescent();
    assert.equal(game.playerModel.root.visible,false);
    for (let i=0;game.descent && i<60;i++) game.update(.1);
    assert.equal(game.descent,null);
    assert.equal(game.scene.children.length,0);
    assert.equal(game.playerModel.root.visible,true);
    assert.equal(game.city.marker.visible,true);
  }
});
