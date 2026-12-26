import assert from 'node:assert/strict';
import {test} from 'node:test';
import {arrive,inMetres,load,stand,useStyle} from './game.mjs';

// Not a static import, which would run before game.mjs has read home.js.
const {things} = await import('../game/landmarks.js');

// By the middle of each and open ground beside it.
for (const [name,inside,beside] of [
  ['church',[-33,-83],[-33,-100]],
  ['school',[-19,149],[-22,127]],
  ['shop',[38,-5],[10,-8]],
]) test(`landmarks are solid: ${name}`,async () => {
  useStyle('regular');
  const goal = inMetres(inside), start = inMetres(beside);
  await arrive(start,true);
  assert.ok(!walkable[cell(goal)] && roofAt(goal).top>2);
  assert.ok(walkable[cell(start)]);
  stand(start);
  for (let i=0; i<400; i++) moveRabbit(goal[0]-position[0],goal[1]-position[1],.1,1/60);
  assert.ok(Math.hypot(position[0]-goal[0],position[1]-goal[1])>2);
});

test('landmarks stand clear of houses and the neighbourhood',async () => {
  const names = new Set(things.map(({at:[e,n]}) => Math.floor(e/48)+'_'+Math.floor(n/48)));
  const pieces = await Promise.all([...names].map(name => load(`town/${name}.json`)));
  const rings = pieces.flatMap(piece => piece.houses.map(h => h.walls.map(w => [w[0]/100,w[1]/100])));
  const inside = (ring,[e,n]) => ring.reduce((odd,[a,b],i) => {
    const [c,d] = ring[(i+1)%ring.length];
    return (b>n) !== (d>n) && e<(c-a)*(n-b)/(d-b)+a ? !odd : odd;
  },false);
  const {drawn:{west,east,north,south},place} = rabbitHome;
  const atHome = (e,n) => e>west && e<east && n>south && n<north;
  assert.deepEqual(things.filter(({kind,at:[e,n]}) => kind !== 'awning'
    && (atHome(e*100-place[0],n*100-place[1]) || rings.some(ring => inside(ring,[e,n])))),[]);
});

// Floods the open cells from one place until it reaches the other.
function reachable(start, goal) {
  const step = .3, seen = new Set(['0,0']), queue = [[0,0]];
  for (const [i,j] of queue) {
    if (Math.hypot(start[0]+i*step-goal[0],start[1]+j*step-goal[1])<.6) return true;
    for (const [a,b] of [[i+1,j],[i-1,j],[i,j+1],[i,j-1]]) {
      if (seen.has(a+','+b) || Math.hypot(a,b)*step>70 || !walkable[cell([start[0]+a*step,start[1]+b*step])]) continue;
      seen.add(a+','+b);
      queue.push([a,b]);
    }
  }
  return false;
}
for (const [name,start,goal] of [
  ['church',[-54.5,-128],[-33,-94.5]],
  ['school',[20,124],[-20,105]],
  ['kindergarten',[46,322],[80,331]],
  ['sports hall',[-126,46],[-121,29]],
  ['care home',[20,-196],[16,-194]],
  ['village hall',[8,9],[-6,20]],
  ['shop',[7,-16],[24,-15]],
]) test(`landmarks can be reached on foot: ${name}`,async () => {
  useStyle('regular');
  // The grid grows as the rabbit walks, and from here it has both ends.
  await arrive(inMetres([0,1].map(k => (start[k]+goal[k])/2)),true);
  assert.ok(reachable(inMetres(start),inMetres(goal)));
});

test('the rabbit jumps onto a bench in the schoolyard',async () => {
  useStyle('regular');
  const bench = inMetres([-21,126]), south = inMetres([-21,125.2]);
  await arrive(south,true);
  function walk(jump) {
    stand(south);
    if (jump) takeOff();
    for (let i=0; i<240; i++) {
      const [u,v] = [bench[0]-position[0],bench[1]-position[1]], far = Math.hypot(u,v);
      moveRabbit(u/(far || 1),v/(far || 1),far>.1 ? .7 : 0,1/60);
    }
    return Math.hypot(bench[0]-position[0],bench[1]-position[1]);
  }
  assert.ok(walk(false)>.2);
  assert.equal(elevation,0);
  assert.ok(walk(true)<.2);
  assert.ok(elevation>.5 && elevation<.8 && !hedgeTops[cell(position)]);
});
