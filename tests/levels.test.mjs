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

test('Stormy hops further and Snefnug digs with fewer scoops',() => {
  useStyle('regular');
  // Along the lawn south of the cage, where nothing is in the way of either.
  const far = name => {
    stand([55,76]);
    takeOff();
    for (let frames=0; inTheAir() && frames<300; frames++) moveRabbit(1,0,paceOf(name,{})/60,1/60);
    return position[0]-55;
  };
  const snefnug = far('Snefnug'), stormy = far('Stormy');
  assert.ok(Math.abs(snefnug-4.4)<.15,`${snefnug}`);
  assert.ok(Math.abs(stormy/snefnug-1.25)<.02,`${stormy}`);
  // On the ground, indoors and off the trampoline they are as fast as each other.
  stand([55,76]);
  for (const how of [{},{indoors:true},{spurt:true}]) assert.equal(paceOf('Stormy',how),paceOf('Snefnug',how));
  assert.deepEqual([paceOf('Stormy',{}),paceOf('Stormy',{indoors:true}),paceOf('Stormy',{spurt:true})],[5.5,2.6,8.25]);
  leaping = true;
  velocity = 5;
  assert.equal(paceOf('Stormy',{}),paceOf('Snefnug',{}));
  stand(home.slice());

  assert.deepEqual([scoopsFor('Snefnug'),scoopsFor('Stormy'),scoopsFor('Snefnug',true),scoopsFor('Stormy',true)],[2,3,1,2]);
});

test('the shortest way through a level follows its rules',() => {
  const cage = [0,0], points = [[10,0],[5,0],[20,0]];
  assert.equal(routeLength({points},cage),40);
  assert.equal(routeLength({points,trail:true},cage),50);
  // One at a time, each is carried to the goal before the next.
  assert.equal(routeLength({points,capacity:1},cage),70);
  assert.equal(routeLength({points,capacity:3},cage),40);
  assert.equal(routeLength({points:[[10,0]],delivery:{point:[10,10]}},cage),20+Math.hypot(10,10));
  assert.equal(routeLength({points,start:[30,0],goal:{point:[0,0]}},cage),30);
});

test('a faster time gives more stars',() => {
  // Ten seconds at the rabbit's pace.
  const stage = {points:[[27.5,0]]}, cage = [0,0];
  assert.deepEqual(parTimes(stage,cage),[17,26]);
  assert.deepEqual([1,17,17.1,26,26.1,500].map(time => starsFor(stage,cage,time)),[3,3,2,2,1,1]);
  // A second more for a carrot in the air.
  assert.deepEqual(parTimes({points:[[27.5,0,3]]},cage),[19,29]);
  assert.deepEqual(parTimes({...stage,par:[5,9]},cage),[5,9]);
  // Two seconds more to dig up a carrot.
  assert.deepEqual(parTimes({...stage,buried:true},cage),[20,31]);
  // Hide-and-seek is timed by the hiding place furthest away: five seconds off here.
  assert.deepEqual(parTimes({start:[0,0],points:[],hides:[[11,0],[0,-27.5]]},cage),[12,22]);
  // A race gives its stars for the rival instead.
  for (const stage of Object.values(levelSets).flat().filter(stage => !stage.race)) {
    const [three,two] = parTimes(stage,home);
    assert.ok(three>5 && three<two && two<300,stage.name);
  }
});
