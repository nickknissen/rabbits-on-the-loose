import assert from 'node:assert/strict';
import {test} from 'node:test';
import {inTheAir,stand,stuckLevels,useStyle} from './game.mjs';

for (const style of ['regular','manga','medieval','moon']) test(`every level can be finished: ${style}`,() => {
  useStyle(style);
  assert.ok(levelSets[style].some(stage => !stage.start));
  assert.deepEqual(stuckLevels(style),[]);
});

function hop(from, dx, dz) {
  stand(from);
  takeOff();
  let top = 0, frames = 0, through = false;
  // Bumping into a ceiling also stops the rabbit for an instant.
  while (inTheAir() && frames<900) {
    moveRabbit(dx,dz,dx || dz ? 5.5/60*(leaping ? 1.35 : 1) : 0,1/60);
    top = Math.max(top,elevation);
    through ||= elevation>2.7 && !roofBelow(position) && inDoorway(position);
    frames++;
  }
  return {top,through,seconds:frames/60,end:position,landed:elevation === floorAt(position),roof:roofBelow(position)};
}
function hops(style) {
  useStyle(style);
  const around = Array.from({length:24},(_,i) => [Math.cos(i*Math.PI/12),Math.sin(i*Math.PI/12)]);
  const [x,z] = trampolines[0];
  return {
    still:hop([55,76],0,0),
    south:hop([55,76],0,1),
    bedroom:around.map(([a,b]) => hop([70.92,70.92],a,b)),
    leaps:around.map(([a,b]) => hop([x,z],a,b)),
  };
}

test('gravity is low on the moon',() => {
  const regular = hops('regular'), moon = hops('moon');
  assert.ok(Math.abs(regular.still.top-1.6)<.02);
  assert.ok(Math.abs(moon.still.top-5.33)<.02);
  assert.ok(Math.abs(moon.still.seconds-2.67)<.05);
  // Over the hedge south of the lawn in one hop.
  assert.ok(regular.south.end[1]<82 && moon.south.end[1]>88);
  // Indoors the ceiling and the wall above the doors are in the way. The trampoline stays within the world.
  assert.ok(moon.bedroom.every(({landed,roof,through,top}) => landed && !roof && !through && top<4));
  assert.ok(moon.leaps.every(({landed,top}) => landed && top<13));
  assert.ok(moon.leaps.some(({roof}) => roof));
  assert.deepEqual(hops('regular'),regular);
});
