import test from 'node:test';
import assert from 'node:assert/strict';
import { progress, recordVictory, startPoint, LIMITS, sectorId } from '../docs/js/game/Campaign.js';
import { sanitizeSave, createEmptySave } from '../docs/js/game/Settings.js';

test('v1 victories unlock only the next sector',()=>{
  const old=sanitizeSave({version:1,completed:true,bestScore:1200});
  assert.equal(old.unlocked,1);
  assert.equal(old.scores[0],1200);
  assert.equal(sanitizeSave({...old,completed:false,checkpoint:startPoint(4)}),null);
});
test('each checkpoint round-trips, replays never stack score',()=>{
  let save=createEmptySave();
  for(let c=0;c<LIMITS.length;c++){
    for(let i=0;i<LIMITS[c];i++){
      const cp=startPoint(c,i);
      const next=sanitizeSave({...save,checkpoint:cp});
      assert.equal(next.checkpoint.waveIndex,i);
      assert.equal(next.checkpoint.chapter,c);
    }
    save=recordVictory(save,c,123);
    assert.equal(recordVictory(save,c,10).scores[c],123);
    if(c<LIMITS.length-1){
      assert.equal(save.completed,false);
      assert.equal(save.checkpoint.chapter,c+1);
      assert.equal(progress(save).unlocked,c+1);
      assert.equal(progress(save).finalSuit,false);
    }
  }
  assert.ok(save.completed);
  assert.equal(progress(save).unlocked,LIMITS.length-1);
  assert.equal(progress(save).finalSuit,true);
  assert.equal(save.checkpoint,null);
  assert.throws(()=>recordVictory(createEmptySave(),1,10),/Locked mission/);
  assert.throws(()=>recordVictory(createEmptySave(),LIMITS.length-1,10),/Locked mission/);
});
test('the campaign runs 13 chapters and future chapters stay locked until earned',()=>{
  let save=createEmptySave();
  for(let c=0;c<8;c++)save=recordVictory(save,c,500);
  assert.equal(progress(save).unlocked,8);
  assert.equal(sanitizeSave({...save,checkpoint:startPoint(9)}),null);
  assert.ok(sanitizeSave({...save,checkpoint:startPoint(8,2)}));
  save=recordVictory(save,8,900);
  assert.equal(progress(save).unlocked,9);
  assert.equal(sanitizeSave({...save,checkpoint:startPoint(10)}),null);
});

import { Arsenal } from '../docs/js/game/Arsenal.js';
import { PlayerState } from '../docs/js/game/PlayerState.js';
import { Guardian } from '../docs/js/game/Guardian.js';
import { operations } from '../docs/js/game/Operations.js';
import { DroneSystem } from '../docs/js/game/DroneSystem.js';
import { Stratos } from '../docs/js/game/Stratos.js';
import { Hangar } from '../docs/js/game/Hangar.js';
import * as T from '../docs/vendor/three/three.module.min.js';

test('heat, beam charge, nova magazine and one airborne boost',()=>{
  const a=new Arsenal(), player=new PlayerState();
  a.select(2); assert.ok(!a.trigger(player));
  a.update(.55,true);assert.ok(a.trigger(player));
  a.select(3);for(let i=0;i<5;i++){a.update(1,false);assert.ok(a.trigger(player));}
  assert.ok(!a.trigger(player));
  const g={player,physics:{},_emitSound(){}};
  const energy=player.energy;
  a.ability('KeyB',g);a.ability('KeyB',g);
  assert.equal(energy-player.energy,22);
  a.ability('KeyG',g);assert.equal(a.fieldCd,12);
});
test('ATLAS exposes only current parts and caps damage at each break',()=>{
  const b=new Guardian();
  assert.equal(b.hit(4,500),0);
  for(let i=0;i<5;i++){assert.equal(b.phase,Math.floor(i/2));b.hit(i,500);}
  assert.equal(b.remaining,0);
});
test('load each ground encounter, advance AI, release previous group',()=>{
  const ds=new DroneSystem();
  for(const i of [0,1,2,3,9,10,11,12]){
    const list=operations(i);
    assert.equal(list.length,LIMITS[i]);
    for(const w of list){
      ds.spawnWave(w);assert.equal(ds.aliveCount,w.enemies.length);
      for(let j=0;j<20;j++)ds.update(1/60,j/60,{x:0,y:0,z:0,alive:true});
      ds.clearAll();assert.equal(ds.aliveCount,0);
    }
  }
  ds.dispose();
});
test('hangar door collision and skippable pilot entry',()=>{
  const scene=new T.Scene();
  const city={scene,root:scene,materials:{},profile:{tier:'low'},_mesh(parent,g,m,x,y,z){
    const o=new T.Mesh(g,m);parent.add(o);return o;
  },addCollider(){return {};}};
  const hangar=new Hangar(city);
  const game={camera:new T.PerspectiveCamera(),_emitSound(){}};
  hangar.activate(4,game);hangar.update(2);
  assert.ok(hangar.block.minY>3);
  hangar.activate(5,game);hangar.update(1);assert.ok(hangar.busy);
  hangar.skip=true;hangar.update(.01);assert.ok(!hangar.busy);
  assert.equal(hangar.plane.canopy.rotation.x,0*-1);
  hangar.plane.dispose();
});
