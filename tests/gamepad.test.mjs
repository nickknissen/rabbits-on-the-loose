import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import {test} from 'node:test';
import vm from 'node:vm';

const url = new URL('../game/gamepad.js',import.meta.url);
vm.runInThisContext(await readFile(url,'utf8') + '\nglobalThis.gamepad = gamepad;',{filename:url.pathname});
const {read,hat,deadZone,nearest,wayOf} = gamepad;

const pad = (id, mapping, down = [], axes = [0,0,0,0]) => ({id, mapping, axes,
  buttons:Array.from({length:17},(_,i) => ({pressed:down.includes(i), value:Number(down.includes(i))}))});
const names = ['bottom','right','left','top','select','start'];
const pressed = (id, mapping, down) => {
  const state = read(pad(id,mapping,down));
  return names.filter(name => state[name]).join();
};
const xbox = '045e-028e-Microsoft X-Box 360 pad';
const firefox = '2dc8-2840-8Bitdo SNES30 GamePad';
const chrome = '8Bitdo SNES30 GamePad (Vendor: 2dc8 Product: 2840)';

test('the standard buttons go by where they sit',() => {
  assert.deepEqual([0,1,2,3,8,9].map(i => pressed(xbox,'standard',[i])),names);
});

test('with a right stick the shoulder buttons dig, use the power and fly',() => {
  const pro = '8Bitdo SN30 Pro (Vendor: 2dc8 Product: 6101)';
  for (const [id,mapping,l1,r1,l2,r2] of [[xbox,'standard',4,5,6,7],[pro,'',6,7,8,9]]) {
    const at = i => { const {turn,climb,dig,power} = read(pad(id,mapping,[i])); return [turn,climb,dig,power]; };
    assert.deepEqual([l1,l2,r1,r2].map(at),[[0,1,false,false],[0,-1,false,false],[0,0,true,false],[0,0,false,true]],id);
    const {lookX,lookY,x,y} = read(pad(id,mapping,[],[0,0,1,0]));
    assert.deepEqual([lookX,lookY,x,y],[1,0,0,0],id);
    assert.equal(read(pad(id,mapping,[],[0,0,.1,.1])).lookX,0);
  }
  // Chrome on Windows and macOS has the other half of the stick on axis 5.
  assert.equal(read(pad(pro,'',[],[0,0,0,0,0,-1,0,0,0,9/7])).lookY,-1);
});

test('without a right stick the shoulder buttons turn',() => {
  for (const [id,mapping,l,r] of [[chrome,'',6,7],[firefox,'standard',4,5],['USB Joystick','',4,5]]) {
    assert.deepEqual([l,r].map(i => read(pad(id,mapping,[i])).turn),[-1,1],id);
    const {climb,dig,power} = read(pad(id,mapping,[r],[0,0,1,1]));
    assert.deepEqual([climb,dig,power],[1,false,false],id);
    assert.equal(read(pad(id,mapping,[],[0,0,1,1])).lookX,0,id);
  }
});

test('the SN30 has its first button on the right',() => {
  for (const id of [firefox,chrome,'8Bitdo SN30 Pro (Vendor: 2dc8 Product: 6101)'])
    assert.deepEqual([1,0,4,3,10,11].map(i => pressed(id,'',[i])),names,id);
  assert.equal(read(pad(chrome,'',[6])).turn,-1);
  assert.equal(read(pad(chrome,'',[7])).turn,1);
  // Firefox on Linux calls it standard, with only those two swapped.
  assert.deepEqual([1,0,2,3,8,9].map(i => pressed(firefox,'standard',[i])),names);
  // Chrome puts the buttons in place itself when it says standard.
  assert.deepEqual([0,1,2,3,8,9].map(i => pressed('Pro Controller (STANDARD GAMEPAD Vendor: 057e Product: 2009)','standard',[i])),names);
});

test('an unknown pad is read as if it were standard, without a D-pad on buttons',() => {
  assert.deepEqual([0,1,2,3,8,9].map(i => pressed('USB Joystick','',[i])),names);
  assert.deepEqual(read(pad('USB Joystick','',[12])).y,0);
});

test('a D-pad is full tilt on buttons and on axes',() => {
  assert.deepEqual([12,13,14,15].map(i => wayOf(read(pad(xbox,'standard',[i])))),['up','down','left','right']);
  const {x,y} = read(pad(xbox,'standard',[12,15]));
  assert.ok(Math.abs(Math.hypot(x,y)-1)<1e-9 && x>0 && y<0);
  for (const [id,mapping] of [[firefox,'standard'],[firefox,''],[chrome,''],['USB Joystick','']]) {
    const state = read(pad(id,mapping,[],[-1,0]));
    assert.deepEqual([state.x,state.y],[-1,0]);
  }
});

test('a D-pad on one axis has eight steps, and rests outside them',() => {
  assert.deepEqual(Array.from({length:8},(_,i) => hat(-1+i*2/7).join()),
    ['0,-1','1,-1','1,0','1,1','0,1','-1,1','-1,0','-1,-1']);
  assert.deepEqual([9/7,23/7,0,-2].map(value => hat(value).join()),['0,0','0,0','0,0','0,0']);
  const axes = value => [0,0,0,0,0,0,0,0,0,value], memory = {};
  assert.equal(busyWay(axes(9/7),memory),'');
  assert.deepEqual([-1,-3/7,1/7,5/7].map(value => busyWay(axes(value),memory)),['up','right','down','left']);
  // Not seen at rest, it may be a trigger.
  assert.equal(busyWay(axes(-1),{}),'');
});
const busyWay = (axes, memory) => wayOf(read(pad(chrome,'',[],axes),memory));

test('a D-pad on the last two axes counts once it has been at rest',() => {
  const memory = {};
  assert.equal(busyWay([0,0,0,0,-1,-1],{}),'');
  assert.equal(busyWay([0,0,0,0,-1,-1,0,0],memory),'');
  assert.equal(busyWay([0,0,0,0,-1,-1,0,1],memory),'down');
  assert.equal(busyWay([0,0,0,0,-1,-1,-1,0],memory),'left');
});

test('a stick rests near the middle and has every speed after it',() => {
  assert.deepEqual(deadZone(.15,-.1),[0,0]);
  const half = Math.hypot(...deadZone(.5,0));
  assert.ok(half>.3 && half<.5);
  assert.ok(Math.abs(Math.hypot(...deadZone(1,1))-1)<1e-9);
  assert.deepEqual(deadZone(NaN,0),[0,0]);
});

test('the focus moves to the nearest button that way',() => {
  const box = (left,top,width = 100,height = 40) => ({left,top,right:left+width,bottom:top+height});
  const from = box(100,100), list = [box(100,160),box(100,40),box(220,100),box(-20,100),box(300,150)];
  assert.deepEqual(['down','up','right','left'].map(way => nearest(from,list,way)),[0,1,2,3]);
  assert.equal(nearest(box(0,0),[box(0,-60)],'down'),-1);
  // One wide row below several short ones is reached from each of them.
  assert.equal(nearest(box(400,0),[box(0,60,500)],'down'),0);
});
