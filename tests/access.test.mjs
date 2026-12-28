import test from 'node:test';
import assert from 'node:assert/strict';
import { Input } from '../docs/js/game/Input.js';
import { sanitizeSettings } from '../docs/js/game/Settings.js';

test('access settings survive JSON and reject bad types', () => {
  const settings = sanitizeSettings({ highContrast:true, invertY:true, reduceFlashes:true });
  assert.deepEqual(sanitizeSettings(JSON.parse(JSON.stringify(settings))), settings);
  assert.equal(sanitizeSettings({invertY:'false'}).invertY,false);
});

test('standard pad release or permissions denial preserves keyboard input', () => {
  const input = Object.assign(Object.create(Input.prototype), {
    win:{ navigator:{getGamepads:()=>[{mapping:'standard',axes:[1,0,0,.8],buttons:{7:{pressed:true}}}]} },
    mouseFire:false,touchFire:false,keys:new Set(['KeyW']), lookDX:0,lookDY:0,joyX:0,joyY:0,invertY:true,
  });
  input.pollPad(.016);
  assert.ok(input.fireHeld && input.consumeLook().dy < 0 && input.getMove().strafe > 0);
  input.win.navigator.getGamepads = () => { throw Error('denied'); };
  input.pollPad(.016);
  assert.equal(input.fireHeld,false);
  assert.equal(input.getMove().forward,1);
});

import { sanitizeSave, createEmptySave } from '../docs/js/game/Settings.js';
import { startPoint } from '../docs/js/game/Campaign.js';

test('only valid boss stages and rift budgets migrate through v1', () => {
  const saved = (chapter,wave,extra) => sanitizeSave({ ...createEmptySave(),
    scores:Array(10).fill(100), checkpoint:{...startPoint(chapter,wave),...extra} }).checkpoint;
  assert.equal(saved(7,3,{part:4}).part,4);
  assert.equal(saved(7,3,{part:5}).part,undefined);
  assert.equal(saved(6,3,{part:2}).part,undefined);
  const cp = saved(8,2,{seconds:26.25,absorbed:true});
  assert.equal(cp.seconds,26.25);
  assert.equal(cp.absorbed,true);
  assert.equal(saved(8,2,{seconds:Infinity}).seconds,undefined);
});

test('swapped keyboard bindings and independent volumes survive reload', () => {
  const s = sanitizeSettings({attackLayout:'swap',musicVolume:.35,characterVolume:0,dialogueVolume:2});
  const restored = sanitizeSettings(JSON.parse(JSON.stringify(s)));
  const input = Object.assign(Object.create(Input.prototype),{attackLayout:restored.attackLayout});
  assert.equal(input.keyFor('KeyQ'),'KeyE');
  assert.equal(input.keyFor('KeyE'),'KeyQ');
  assert.equal(input.keyFor('KeyW'),'KeyW');
  assert.deepEqual([restored.musicVolume,restored.characterVolume,restored.dialogueVolume],[.35,0,1]);
});
