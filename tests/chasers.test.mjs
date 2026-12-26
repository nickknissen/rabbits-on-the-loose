import assert from 'node:assert/strict';
import {test} from 'node:test';
import {centre,useStyle} from './game.mjs';

useStyle('regular');
const far = (a,b) => Math.hypot(a[0]-b[0],a[1]-b[1]);
const frame = 1/60;
// A stretch of lawn at least `length` units long from west to east, with its west end given.
function lawn(length) {
  for (let i=0; i<columns*rows; i++) {
    let open = 0;
    while (walkable[i+open] && !floors[i+open] && open<=length*resolution) open++;
    if (open>length*resolution) return centre(i);
  }
  throw new Error('no lawn');
}
const post = lawn(30);
const east = units => [post[0]+units,post[1]];
// Runs a chaser until it says something, for at most `seconds`.
function until(chaser, rabbit, seconds, move = () => {}) {
  for (let t=0; t<seconds; t+=frame) {
    move();
    const event = advanceChaser(chaser,[rabbit],frame);
    if (event) return event;
  }
}

test('a chaser dozes until a rabbit comes near',() => {
  const chaser = newChaser(post), rabbit = {point:east(chase.sight+1),elevation:0};
  assert.equal(until(chaser,rabbit,3),undefined);
  assert.equal(chaser.mood,'rest');
  assert.deepEqual(chaser.at,post);
  rabbit.point = east(chase.sight-1);
  assert.equal(until(chaser,rabbit,1),'seen');
  assert.equal(chaser.mood,'chase');
});

test('a chaser catches a rabbit that stays, then walks back and rests',() => {
  const chaser = newChaser(post), rabbit = {point:east(6),elevation:0};
  assert.equal(until(chaser,rabbit,1),'seen');
  assert.equal(until(chaser,rabbit,3),'caught');
  assert.ok(far(chaser.at,rabbit.point)<chase.reach);
  assert.equal(chaser.mood,'back');
  // It takes no notice of the rabbit on the way back, nor for a while after.
  assert.equal(until(chaser,rabbit,5/chase.stroll+chase.rest-.3),undefined);
  assert.equal(chaser.mood,'rest');
  assert.ok(far(chaser.at,post)<.1);
  assert.equal(until(chaser,rabbit,1),'seen');
});

test('a rabbit that runs gets away',() => {
  const chaser = newChaser(post), rabbit = {point:east(3),elevation:0};
  assert.equal(until(chaser,rabbit,1),'seen');
  const run = () => { rabbit.point = [rabbit.point[0]+5.5*frame,rabbit.point[1]]; };
  assert.equal(until(chaser,rabbit,3.5,run),undefined);
  assert.ok(far(rabbit.point,post)>chase.leash);
  assert.equal(chaser.mood,'back');
});

test('a chaser tires of a long chase',() => {
  // A clearing nine units across, for the rabbit to run in circles around the chaser.
  const wide = 9*resolution, corner = walkable.findIndex((open,i) => {
    if (!open || i>=columns*rows) return false;
    for (let row=0; row<=wide; row+=3) for (let column=0; column<=wide; column+=3)
      if (!walkable[i+row*columns+column]) return false;
    return true;
  });
  assert.ok(corner>0);
  const middle = centre(corner+wide/2*columns+wide/2), chaser = newChaser(middle);
  const rabbit = {point:[middle[0]+4,middle[1]],elevation:0};
  assert.equal(until(chaser,rabbit,1),'seen');
  let angle = 0;
  const circle = () => {
    angle += 5.5*frame/4;
    rabbit.point = [middle[0]+4*Math.cos(angle),middle[1]+4*Math.sin(angle)];
  };
  assert.equal(until(chaser,rabbit,chase.wind-.5,circle),undefined);
  assert.equal(chaser.mood,'chase');
  assert.equal(until(chaser,rabbit,1,circle),undefined);
  assert.equal(chaser.mood,'back');
});

test('a rabbit up on something is left alone',() => {
  const chaser = newChaser(post), rabbit = {point:east(4),elevation:1.2};
  assert.equal(until(chaser,rabbit,3),undefined);
  assert.equal(chaser.mood,'rest');
  rabbit.elevation = 0;
  assert.equal(until(chaser,rabbit,1),'seen');
  // A hop is over in 0.8 seconds. The chaser waits out one, but not a rabbit that stays up.
  rabbit.elevation = 1.2;
  assert.equal(until(chaser,rabbit,.8),undefined);
  assert.equal(chaser.mood,'chase');
  assert.equal(until(chaser,rabbit,1),undefined);
  assert.equal(chaser.mood,'back');
});

test('a chaser does not see through a hedge, or walk through one',() => {
  // A tall hedge with open ground three units to either side.
  const side = 3*resolution;
  const i = hedgeTops.findIndex((hedge,i) => hedge && i<columns*rows && floors[i]>1.5 && walkable[i-side] && walkable[i+side]);
  assert.ok(i>0);
  const chaser = newChaser(centre(i-side)), rabbit = {point:centre(i+side),elevation:0};
  assert.ok(far(chaser.at,rabbit.point)<chase.sight);
  assert.equal(until(chaser,rabbit,3),undefined);
  // Once it is after a rabbit it does not cross the hedge to it.
  Object.assign(chaser,{mood:'chase',chased:0,lost:0});
  for (let t=0; t<3; t+=frame) {
    assert.notEqual(advanceChaser(chaser,[rabbit],frame),'caught');
    assert.ok(walkable[cell(chaser.at)]);
  }
});

test('the nearest rabbit is chased, and only the player\'s own is reported caught',() => {
  const chaser = newChaser(post), own = {point:east(7),elevation:0}, guest = {point:east(4),elevation:0};
  let event;
  for (let t=0; t<4 && chaser.mood!=='back'; t+=frame) event = advanceChaser(chaser,[own,guest],frame) || event;
  assert.equal(event,'seen');
  assert.ok(far(chaser.at,guest.point)<chase.reach);
});

test('a level with chasers gets more time for its stars',() => {
  const stage = levelSets.regular.find(stage => stage.chasers);
  const [three] = parTimes(stage,home), [plain] = parTimes({...stage,chasers:undefined},home);
  assert.ok(three>plain);
});
