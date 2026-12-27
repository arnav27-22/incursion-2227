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
  for(let c=0;c<5;c++){
    for(let i=0;i<LIMITS[c];i++){
      const cp=startPoint(c,i);
      const next=sanitizeSave({...save,checkpoint:cp});
      assert.equal(next.checkpoint.waveIndex,i);
      assert.equal(next.checkpoint.chapter,c);
    }
    save=recordVictory(save,c,123);
    assert.equal(recordVictory(save,c,10).scores[c],123);
  }
  assert.ok(save.completed);
  assert.equal(progress(save).unlocked,4);
});
