import assert from 'node:assert/strict';
import {before,test} from 'node:test';
import {arrive,inTheAir,stand,useStyle} from './game.mjs';

const stages = Object.entries(levelSets).flatMap(([style,list]) =>
  list.filter(stage => stage.start).map(stage => ({style,...stage})));
// A level of hide-and-seek ends at a hiding place, which can be any of them, and a race at any carrot.
const stopsOf = ({start,points,delivery,goal,hides,rival}) => hides ? hides.flatMap(hide => [start,hide])
  : rival ? [start,rival,...points] : [start,...points,...(delivery ? [delivery.point] : []),goal?.point || home];

// The open ground under every level and find, noted down once, as the styles share it.
const step = 1/3, margin = 40, all = [...stages.flatMap(stopsOf),...townFinds.map(find => find.place || find.point)];
const left = Math.min(...all.map(p => p[0]))-margin, top = Math.min(...all.map(p => p[1]))-margin;
const wide = Math.ceil((Math.max(...all.map(p => p[0]))+margin-left)/step);
const deep = Math.ceil((Math.max(...all.map(p => p[1]))+margin-top)/step);
const open = new Uint8Array(wide*deep);

before(async () => {
  // The game only keeps the pieces around the rabbit, so this takes a block at a time,
  // small enough for the pieces at all its corners to be kept at once.
  const block = 135, at = (i,j) => [left+i*step,top+j*step];
  for (let b=0; b<deep; b+=block) for (let a=0; a<wide; a+=block) {
    for (const [i,j] of [[a,b],[a+block-1,b],[a,b+block-1],[a+block-1,b+block-1]])
      if (!atHome(at(i,j))) await arrive(at(i,j));
    for (let j=b; j<Math.min(deep,b+block); j++) for (let i=a; i<Math.min(wide,a+block); i++)
      open[j*wide+i] = walkable[cell(at(i,j))];
  }
});

function connected(from, to) {
  const spot = ([u,v]) => Math.round((v-top)/step)*wide+Math.round((u-left)/step);
  const seen = new Uint8Array(open.length), goal = spot(to), queue = [spot(from)];
  if (!open[queue[0]]) return false;
  seen[queue[0]] = 1;
  for (const i of queue) {
    if (i === goal) return true;
    for (const next of [i+1,i-1,i+wide,i-wide]) {
      if (seen[next] || !open[next]) continue;
      seen[next] = 1;
      queue.push(next);
    }
  }
  return false;
}

// One hop from somewhere around it reaches a raised carrot.
function caught([u,v,up]) {
  for (let k=0; k<16; k++) {
    stand([u+3*Math.cos(k*Math.PI/8),v+3*Math.sin(k*Math.PI/8)]);
    if (!walkable[cell(position)]) continue;
    takeOff();
    for (let i=0; i<300 && inTheAir(); i++) {
      const far = Math.hypot(u-position[0],v-position[1]);
      moveRabbit(u-position[0],v-position[1],Math.min(far,5.5/60),1/60);
      if (far<1.25 && Math.abs(terrainAt(...position)+elevation-terrainAt(u,v)-up)<1.25) return true;
    }
  }
  return false;
}

test('every style has levels in town',() => {
  assert.deepEqual(Object.values(levelSets).map(list => list.filter(stage => stage.start).length),[7,8,8,8]);
  for (const list of Object.values(levelSets)) for (const kind of ['chasers','buried','night','hides','race'])
    assert.equal(list.filter(stage => stage[kind]).length,1,kind);
});

// The rabbit stands on a mound to dig, and a mound with a find under it is another thing.
test('a buried carrot lies on the ground, away from the finds',() => {
  const mounds = townFinds.filter(find => find.point);
  for (const stage of stages.filter(stage => stage.buried)) for (const point of stage.points) {
    assert.ok(!point[2],`${stage.name}: ${point}`);
    assert.ok(mounds.every(find => Math.hypot(find.point[0]-point[0],find.point[1]-point[1])>2),`${stage.name}: ${point}`);
  }
});

// A chaser dozes on open ground, far enough from the start not to see the rabbit there, and near a carrot.
for (const stage of stages.filter(stage => stage.chasers)) test(`the chasers have a post: ${stage.style}, ${stage.name}`,() => {
  const far = (a,b) => Math.hypot(a[0]-b[0],a[1]-b[1]);
  for (const post of stage.chasers) {
    assert.ok(connected(stage.start,post),`no way to ${post}`);
    assert.ok(far(post,stage.start)>chase.leash,`too near the start: ${post}`);
    assert.ok(stage.points.some(point => far(post,point)<chase.sight),`nothing to guard: ${post}`);
  }
});

for (const stage of stages) test(`every town level can be finished: ${stage.style}, ${stage.name}`,async () => {
  useStyle(stage.style);
  const stops = stopsOf(stage);
  for (let k=1; k<stops.length; k++) assert.ok(connected(stops[k-1],stops[k]),`no way to stop ${k}`);
  for (const point of stage.points) if (point[2]) {
    await arrive(point,true);
    assert.ok(caught(point),`out of reach: ${point}`);
  }
});

// The rabbit digs standing on a mound, and comes well within reach of a place, walking from the schoolyard.
test('every find in town can be walked to',() => {
  const spot = ([u,v]) => Math.round((v-top)/step)*wide+Math.round((u-left)/step);
  const seen = new Uint8Array(open.length), queue = [spot(stages[0].start)];
  seen[queue[0]] = 1;
  for (const i of queue) for (const next of [i+1,i-1,i+wide,i-wide]) {
    if (seen[next] || !open[next]) continue;
    seen[next] = 1;
    queue.push(next);
  }
  const stuck = townFinds.filter(({place,point,reach=3}) => {
    if (point) return !seen[spot(point)];
    for (let far=0; far<=reach-.5; far+=.5) for (let k=0; k<16; k++)
      if (seen[spot([place[0]+far*Math.cos(k*Math.PI/8),place[1]+far*Math.sin(k*Math.PI/8)])]) return false;
    return true;
  });
  assert.deepEqual(stuck.map(find => find.key),[]);
});
