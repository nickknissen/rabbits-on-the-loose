import assert from 'node:assert/strict';
import test from 'node:test';
import {root} from './game.mjs';

const T = await import(new URL('three.module.min.js',root));
const {createViewpoint} = await import(new URL('viewpoint.js',root));

const limits = {west:-500,east:500,north:-500,south:500};
// A hill in the middle, sloping down on all sides.
const heightAt = (u,v) => 20*Math.exp(-(u*u+v*v)/20000);
function open(view, others) {
  const viewpoint = createViewpoint({camera:new T.PerspectiveCamera(51,1,.1,170),heightAt,limits,...others});
  Object.assign(viewpoint,{width:1000,height:600});
  viewpoint.go({at:[30,40],yaw:.7,tilt:.8,far:120,height:heightAt(30,40),...view});
  return viewpoint;
}
const near = (a, b, by) => a.forEach((value,i) => assert.ok(Math.abs(value-b[i])<by,`${a} is not ${b}`));

test('what is held stays under the pointer as the view moves', () => {
  for (const tilt of [.4,.8,Math.PI/2]) {
    const view = open({tilt}), from = [300,400], place = view.onto(from,heightAt(30,40));
    for (const at of [[320,380],[700,300],[100,590]]) {
      view.hold(place,at);
      view.settle();
      near(view.onto(at,place[1]),place,.01);
      near([view.focus[1]],[heightAt(view.focus[0],view.focus[2])],.05);
    }
  }
});

test('a zoom keeps the place under the pointer, and has a nearest and a furthest', () => {
  const view = open(), at = [800,200], place = view.onto(at,5), {far} = view;
  view.zoom(.5,place,at);
  view.settle();
  near(view.onto(at,5),place,.01);
  assert.ok(view.far<far*.7);
  for (let i=0; i<60; i++) view.zoom(.8,view.focus,view.middle);
  view.settle();
  assert.ok(view.far>=4 && view.far<8,String(view.far));
  for (let i=0; i<60; i++) view.zoom(1.3,view.focus,view.middle);
  view.settle();
  assert.ok(view.far<=900 && view.far>850,String(view.far));
});

test('the middle stays in the town', () => {
  const view = open();
  view.hold([0,0,0],[20000,-9000]);
  view.settle();
  assert.ok(Math.abs(view.focus[0])<=500 && Math.abs(view.focus[2])<=500);
});

test('the camera stays over the ground and out of the houses', () => {
  const {focus:[u,y,v],far,yaw,tilt} = open({far:10,tilt:.3},{roofAt:() => 9}), away = far*Math.cos(tilt);
  assert.ok(y+far*Math.sin(tilt)>heightAt(u+away*Math.sin(yaw),v+away*Math.cos(yaw))+9);
});
