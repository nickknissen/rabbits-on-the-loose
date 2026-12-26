import assert from 'node:assert/strict';
import {before,test} from 'node:test';
import {arrive,useStyle} from './game.mjs';

const far = (a,b) => Math.hypot(a[0]-b[0],a[1]-b[1]);
const frame = 1/60, {easy,normal,hard} = race.rivals;
const styles = Object.keys(levelSets), stageOf = style => levelSets[style].find(stage => stage.race);
const stage = stageOf('regular'), low = stage.points.filter(point => !point[2]);
let yard;
before(async () => {
  useStyle('regular');
  await arrive(stage.start,true);
  yard = surveyRace(stage);
});

// Open ground from rows of text, one square a letter, where # is closed. The outermost squares must be.
const drawn = rows => ({open:Uint8Array.from(rows.join(''),letter => letter !== '#'),
  wide:rows[0].length,deep:rows.length,left:0,top:0,step:1});
const field = drawn([
  '############',
  '#..........#',
  '#....##....#',
  '#....##....#',
  '#....##....#',
  '#..........#',
  '############']);
// Every square a walk along a path touches is open.
function keepsToOpen(ground, from, path) {
  for (const to of path) {
    for (let t=0; t<=1; t+=.002) assert.ok(ground.open[squareOf(ground,from.map((v,i) => v+(to[i]-v)*t))],`${from} to ${to}`);
    from = to;
  }
}
const lengthOf = (from, path) => path.reduce(([sum,a],b) => [sum+far(a,b),b],[0,from])[0];

test('a way goes around what is in between, without touching it',() => {
  const {goal,path} = findWay(field,[2,3],[[9,3]]);
  assert.deepEqual(goal,[9,3]);
  assert.deepEqual(path.at(-1),[9,3]);
  assert.ok(path.length>1);
  keepsToOpen(field,[2,3],path);
  const length = lengthOf([2,3],path);
  assert.ok(length>7 && length<9.5,`${length}`);
  // With nothing in between it is one straight line.
  assert.deepEqual(findWay(field,[1,1],[[9,1]]).path,[[9,1]]);
});

test('a way does not slip between two corners, and there may be none',() => {
  const corners = drawn(['######','#..#.#','#..#.#','##..##','#...##','######']);
  assert.equal(findWay(corners,[1,1],[[4,1]]),null);
  keepsToOpen(corners,[1,1],findWay(corners,[1,1],[[1,4]]).path);
  assert.equal(findWay(field,[2,3],[[5,3]]),null);
  assert.equal(findWay(field,[2,3],[]),null);
});

test('the nearest is the one with the shortest way there',() => {
  // The first is nearer in a straight line, but behind the wall.
  assert.deepEqual(findWay(field,[4,3],[[7,3],[1,3]]).goal,[1,3]);
});

test('the yard is the ground the rabbit walks on',async () => {
  let open = 0;
  for (let i=0; i<yard.open.length; i++) {
    if (!yard.open[i]) continue;
    open++;
    const middle = [yard.left+i%yard.wide*yard.step,yard.top+Math.floor(i/yard.wide)*yard.step];
    for (const a of [-.49,0,.49]) for (const b of [-.49,0,.49])
      assert.ok(walkable[cell([middle[0]+a*yard.step,middle[1]+b*yard.step])],`${middle}`);
  }
  assert.ok(open>yard.open.length/2);
  // Nothing is noted down until the town is there.
  assert.equal(surveyRace({...stage,start:inTown(-400,500)}),null);
});

for (const style of styles) test(`the other rabbit gets to every carrot on the ground: ${style}`,async () => {
  useStyle(style);
  const stage = stageOf(style);
  await arrive(stage.start,true);
  const ground = surveyRace(stage), racer = newRacer(stage.rival);
  let left = stage.points.slice(), seconds = 0;
  while (left.some(point => !point[2]) && seconds<120) {
    const point = advanceRacer(racer,left,ground,hard,frame);
    assert.ok(walkable[cell(racer.at)],`off the ground at ${racer.at}`);
    if (point) {
      assert.ok(!point[2] && far(point,racer.at)<race.reach);
      left = left.filter(other => other !== point);
    }
    seconds += frame;
  }
  // The rest are the player's alone, and it stops where it is.
  assert.ok(left.length && left.every(point => point[2]),`${left}`);
  const {at} = racer;
  for (let t=0; t<2; t+=frame) assert.equal(advanceRacer(racer,left,ground,hard,frame),undefined);
  assert.deepEqual(racer.at,at);
  assert.equal(stage.points.length%2,1);
  useStyle('regular');
});

test('it runs to the nearest carrot, and turns to another when that one is taken',() => {
  const racer = newRacer(stage.rival);
  advanceRacer(racer,low,yard,normal,frame);
  const first = racer.goal, length = point => lengthOf(racer.at,findWay(yard,racer.at,[point]).path);
  assert.ok(low.every(point => length(first)<=length(point)+.5));
  for (let t=0; t<.5; t+=frame) advanceRacer(racer,low,yard,normal,frame);
  assert.equal(racer.goal,first);
  const rest = low.filter(point => point !== first);
  advanceRacer(racer,rest,yard,normal,frame);
  assert.ok(rest.includes(racer.goal));
  let taken;
  for (let t=0; t<30 && !taken; t+=frame) taken = advanceRacer(racer,rest,yard,normal,frame);
  assert.equal(taken,racer.at && rest.find(point => far(point,racer.at)<race.reach));
});

test('only pace and pause change with the difficulty',() => {
  for (const [how,pace,pause] of [[easy,.65,1.2],[normal,.85,.7],[hard,1,.3]]) {
    const racer = newRacer(stage.rival);
    let left = low.slice(), point;
    advanceRacer(racer,left,yard,how,frame);
    const {goal} = racer, from = racer.at;
    advanceRacer(racer,left,yard,how,.5);
    assert.ok(Math.abs(far(racer.at,from)-5.5*pace*.5)<.05,how.label);
    while (!point) point = advanceRacer(racer,left,yard,how,frame);
    assert.equal(point,goal);
    left = left.filter(other => other !== point);
    // It stands for as long as its pause and no longer.
    const stop = racer.at;
    let rested = 0;
    while (far(racer.at,stop)<1e-9) {
      advanceRacer(racer,left,yard,how,frame);
      rested += frame;
    }
    assert.ok(Math.abs(rested-pause)<.05,`${how.label}: ${rested}`);
  }
});

test('a race ends as soon as one has more than half',() => {
  assert.equal(raceEnd(4,4,9),null);
  assert.equal(raceEnd(5,3,9),'won');
  assert.equal(raceEnd(3,5,9),'lost');
  assert.equal(raceEnd(0,0,9),null);
});

test('the stars are for the hardest rival beaten, and stay',() => {
  assert.deepEqual(['easy','normal','hard'].map(key => raceStars(undefined,key)),[1,2,3]);
  assert.equal(raceStars(3,'easy'),3);
  assert.equal(raceStars(1,'normal'),2);
  assert.equal(raceStars(2,undefined),2);
});

// A player who runs like the other rabbit, with a pace and pause of their own, but also takes the raised carrots.
function play(player, rival) {
  const own = newRacer(stage.start), other = newRacer(stage.rival);
  const flat = new Map(stage.points.map(point => [point,point[2] ? point.slice(0,2) : point]));
  let left = stage.points.slice(), mine = 0, theirs = 0, seconds = 0;
  const end = () => raceEnd(mine,theirs,stage.points.length);
  for (; !end() && seconds<200; seconds+=frame) {
    const got = advanceRacer(own,left.map(point => flat.get(point)),yard,player,frame);
    if (got) {
      left = left.filter(point => flat.get(point) !== got);
      mine++;
      if (end()) break;
    }
    const lost = advanceRacer(other,left,yard,rival,frame);
    if (lost) {
      left = left.filter(point => point !== lost);
      theirs++;
    }
  }
  assert.equal(mine+theirs+left.length,stage.points.length);
  return {end:end(),mine,theirs};
}
test('easy is for everyone and hard is close',() => {
  const fast = {pace:1,pause:0}, slow = {pace:.55,pause:1};
  assert.deepEqual([easy,normal,hard].map(rival => play(fast,rival).end),['won','won','won']);
  assert.ok(play(fast,easy).theirs<=2);
  assert.ok(play(fast,hard).theirs>=3);
  // Someone who dawdles beats the easy one, and only that.
  assert.deepEqual([easy,normal,hard].map(rival => play(slow,rival).end),['won','lost','lost']);
});
