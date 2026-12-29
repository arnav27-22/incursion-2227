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
      if (phase === 0) assert.equal(game.mission.totalEnemies,10);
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

test('Architect restores only damaged allies and raises a timed guard', () => {
  const ds = new DroneSystem();
  try {
    ds.spawnWave({index:0,enemies:[{type:'architect',x:0,z:0},{type:'stalker',x:5,z:0}]});
    const [support,ally] = ds.drones;
    ally.brain.hp -= 30;
    support.repairTimer = .01;
    ds.update(.02,0,{x:15,y:0,z:10,alive:true});
    assert.equal(ally.brain.hp,ally.brain.maxHp-5);
    assert.ok(support.ward>0 && support.model.guard.visible);
    support.ward=.01;
    ds.update(.02,.02,{x:15,y:0,z:10,alive:true});
    assert.equal(support.model.guard.visible,false);
    assert.equal(ally.model.legs.length,4);
  } finally { ds.dispose(); }
});

test('Bulwark guard faces incoming fire and leaves a vulnerable rear', () => {
  const ds = new DroneSystem();
  try {
    ds.spawnWave({index:0,enemies:[{type:'bulwark',x:0,z:0}]});
    const d = ds.drones[0];
    const fire = z => {
      const hit = ds.findShotTarget(0,d.y,z,0,0,-Math.sign(z),30);
      return ds.damageDrone(d,20,'hit'+z,hit.component).damage;
    };
    assert.ok(fire(10)<fire(-10));
  } finally { ds.dispose(); }
});

test('support deployments count toward the result and reset between attempts', () => {
  const mission = new MissionState(operations(12));
  const game = Object.assign(Object.create(GameSession.prototype), {
    mission,drones:{spawnWave(wave){assert.equal(wave.enemies.length,2);}},
  });
  game._deployNetwork();
  assert.equal(mission.totalEnemies,12);
  mission.reset();
  assert.equal(mission.totalEnemies,10);
});
