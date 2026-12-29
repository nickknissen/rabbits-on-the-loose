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
  ['green',[-19,-405],[4.5,-420]],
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

test('the rabbit walks under the covered way at the school',async () => {
  useStyle('regular');
  const way = [[-55.3,95],[-55.3,98],[-54.3,113.3],[-43.5,113.3],[-41,143],[-40.5,146]].map(inMetres);
  await arrive(inMetres([-48,120]),true);
  // Up to the wall of the building it comes from.
  assert.ok(!walkable[cell(way[0])]);
  for (const [k,to] of way.slice(1).entries()) {
    assert.ok(walkable[cell(to)] && roofAt(to).under>3,`a roof over stop ${k}`);
    if (!k) stand(to);
    for (let i=0; i<600; i++) {
      const far = Math.hypot(to[0]-position[0],to[1]-position[1]);
      moveRabbit(to[0]-position[0],to[1]-position[1],Math.min(far,.1),1/60);
    }
    assert.ok(Math.hypot(to[0]-position[0],to[1]-position[1])<.1,`stop ${k}`);
  }
  assert.ok(!walkable[cell(inMetres([-55.78,109.27]))],'a post');
});

test('the carports near the green are open to the road and closed at the back',async () => {
  useStyle('regular');
  await arrive(inMetres([-20,-301]),true);
  for (const [road,middle,back] of [
    [[-18,-289],[-23.5,-290.6],[-26.3,-291.2]],
    [[-15.8,-300],[-20.6,-301.2],[-23.4,-301.9]],
    [[-13.6,-308.8],[-18.2,-309.6],[-21.5,-310.6]],
  ].map(points => points.map(inMetres))) {
    assert.ok(roofAt(middle).under>3);
    assert.ok(!roofAt(road));
    stand(road);
    for (let i=0; i<400; i++) {
      const far = Math.hypot(middle[0]-position[0],middle[1]-position[1]);
      moveRabbit(middle[0]-position[0],middle[1]-position[1],Math.min(far,.1),1/60);
    }
    assert.ok(Math.hypot(middle[0]-position[0],middle[1]-position[1])<.1);
    assert.ok(!walkable[cell(back)]);
  }
});

test('the hedges on the green stop the rabbit',async () => {
  useStyle('regular');
  await arrive(inMetres([-6,-405]),true);
  for (const point of [[-12.6,-399.2],[.5,-405],[-2.5,-423]]) assert.ok(hedgeTops[cell(inMetres(point))],`${point}`);
  // The one between the green and the play area is low enough to jump.
  const [low,other] = [[.5,-405],[-12.6,-399.2]].map(point => floors[cell(inMetres(point))]);
  assert.ok(low<1.2 && other>1.8,`${low} and ${other}`);
});

test('the jumping pillow throws the rabbit higher than the ground does',async () => {
  const hop = () => {
    takeOff();
    const from = elevation;
    let top = from;
    for (let i=0; i<600 && (velocity || elevation>floorAt(position)); i++) {
      moveRabbit(0,0,0,1/60);
      top = Math.max(top,elevation);
    }
    return top-from;
  };
  for (const style of ['regular','moon']) {
    useStyle(style);
    const pillow = inMetres([-63,51.5]), beside = inMetres([-63,45.5]);
    await arrive(pillow,true);
    stand(beside.slice());
    const low = hop();
    takeOff();
    for (let i=0; i<400; i++) {
      const far = Math.hypot(pillow[0]-position[0],pillow[1]-position[1]);
      moveRabbit(pillow[0]-position[0],pillow[1]-position[1],Math.min(far,.09),1/60);
    }
    assert.ok(Math.hypot(pillow[0]-position[0],pillow[1]-position[1])<.1 && elevation>.9,`${style}: up on it`);
    assert.ok(hop()>low*1.8,style);
  }
  useStyle('regular');
});

test('the wall around the churchyard is jumped over, or passed at its gates',async () => {
  useStyle('regular');
  // From outside to inside, straight through each gate and over the wall on every side.
  const gates = [[[-74.7,-124.5],[-74.5,-118.5]],[[-67.9,-28.5],[-68.3,-34.5]],[[-52.6,-129],[-51.8,-123]],[[9,-83.5],[3,-84]]];
  const walls = [[[-62,-127.5],[-61,-121]],[[-20,-32.5],[-20.4,-38]],[[5.5,-60],[-.5,-61]],[[11,-100],[4.5,-100]],
    [[-143.3,-75],[-138.6,-75.4]]];
  const cross = (from,to,jump) => {
    stand(from.slice());
    if (jump) takeOff();
    for (let i=0; i<400; i++) {
      const far = Math.hypot(to[0]-position[0],to[1]-position[1]);
      moveRabbit(to[0]-position[0],to[1]-position[1],Math.min(far,.1),1/60);
      // Again in front of the wall, and off it on the other side.
      if (jump && !velocity && i%30 === 0) takeOff();
    }
    return Math.hypot(to[0]-position[0],to[1]-position[1])<.2;
  };
  for (const line of [...gates,...walls]) {
    const [from,to] = line.map(inMetres), gate = gates.includes(line);
    await arrive(from,true);
    assert.equal(cross(from,to,false),gate,`on foot from ${line[0]}`);
    if (!gate) assert.ok(cross(from,to,true),`with a jump from ${line[0]}`);
  }
});
