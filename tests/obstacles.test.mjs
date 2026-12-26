import assert from 'node:assert/strict';
import {test} from 'node:test';
import {arrive,before,beyond,files,inTheAir,neighborhood,spot,stand,stretches,useStyle} from './game.mjs';

// Both sides of every stretch of fence over two metres.
const fences = neighborhood.fences.flatMap(({line,height}) =>
  stretches(line).filter(({length}) => length>=2.7).map(stretch => ({...stretch,height:height*.0136})));

test('fences stop the rabbit',() => {
  useStyle('regular');
  let tried = 0;
  for (const fence of fences) {
    stand(before(fence,1));
    if (!walkable[cell(position)]) continue;
    takeOff();
    moveRabbit(...fence.across,2,.6);
    assert.ok(beyond(fence)<=0,`over the fence at ${fence.middle}`);
    tried++;
  }
  assert.ok(tried);
});

// The low hedge is meant to be jumped, and from the top of a steep bank any hedge can be.
test('hedges stop the rabbit',() => {
  useStyle('regular');
  const {hedges,low_hedge} = neighborhood;
  const sides = hedges.filter((line,index) => index !== low_hedge).flatMap(stretches)
    .map(stretch => ({...stretch,half:stretch.end[3]*.0136/2}));
  let tried = 0;
  for (const hedge of sides) {
    stand(before(hedge,hedge.half+.4));
    if (!atHome(position) || !walkable[cell(position)]) continue;
    if (Math.abs(terrainAt(...position)-terrainAt(...before(hedge,-hedge.half-.4)))>.5) continue;
    takeOff();
    moveRabbit(...hedge.across,hedge.half*2+1,.6);
    assert.ok(beyond(hedge)<=0,`over the hedge at ${hedge.middle}`);
    tried++;
  }
  assert.ok(tried>8);
});

for (const style of ['regular','medieval','moon']) test(`parked cars are solid: ${style}`,() => {
  useStyle(style);
  assert.equal(files.cars.length,2);
  for (const [x,z,w,d,angle,top] of files.cars) {
    const c = Math.cos(angle), s = Math.sin(angle);
    const inside = ([u,v]) => Math.abs((u-x)*c-(v-z)*s)<w/2 && Math.abs((u-x)*s+(v-z)*c)<d/2;
    const height = () => terrainAt(...position)+elevation;
    let tries = 0, landed = 0;
    for (let k=0; k<16; k++) for (const jump of [false,true]) {
      const a = k*Math.PI/8;
      stand([x+4.5*Math.cos(a),z+4.5*Math.sin(a)]);
      if (!walkable[cell(position)] || roofAt(position)) continue;
      if (jump) takeOff();
      tries++;
      for (let n=0; n<240; n++) {
        const far = Math.hypot(x-position[0],z-position[1]);
        moveRabbit(x-position[0],z-position[1],Math.min(far,5.5/60),1/60);
        assert.ok(!inside(position) || height()>=top-.1,`into the car at ${x}, ${z}`);
      }
      if (inside(position) && !velocity) {
        landed++;
        assert.ok(Math.abs(height()-top)<.05);
      }
    }
    assert.ok(tries>8);
    // Only a moon hop is high enough for the roof.
    assert.equal(landed>0,style === 'moon');
  }
});

// Hops at every fence, close up and with a run-up.
function fenceHops() {
  const hops = [];
  for (const fence of fences) for (const back of [1,3]) {
    stand(before(fence,back));
    if (!walkable[cell(position)]) continue;
    takeOff();
    let past = null, longest = 0;
    for (let n=0; inTheAir() && n<600; n++) {
      const from = position;
      moveRabbit(...fence.across,5.5/60,1/60);
      if (past !== null) continue;
      longest = Math.max(longest,Math.hypot(position[0]-from[0],position[1]-from[1]));
      if (beyond(fence)>0) past = elevation;
    }
    assert.equal(elevation,floorAt(position),'landed');
    assert.ok(past === null || past>fence.height-.1,`through the fence at ${fence.middle}`);
    hops.push({past,longest});
  }
  return hops;
}

test('moon hops clear the fences',() => {
  useStyle('moon');
  const moon = fenceHops();
  assert.ok(moon.length>6);
  // Over the top in even steps, never lifted through the fence.
  assert.ok(moon.every(({past,longest}) => past && longest<.1));
  useStyle('regular');
  // An ordinary jump only gets over where the ground falls away before the fence.
  const regular = fenceHops();
  assert.ok(regular.filter(({past}) => past === null).length>regular.length/2);
});

// At every trunk standing on open, level ground: into it just below and just above where the leaves begin.
function trunkPasses() {
  const passes = [];
  for (const [x,z,r,bare] of files.trunks) {
    const reach = r+.5, start = [x-reach,z], end = [x+reach,z];
    if (![start,end].every(p => p[0]>west+4 && p[0]<west+width-4 && p[1]>north+4 && p[1]<north+depth-4
      && walkable[cell(p)] && !roofAt(p))) continue;
    if (Math.abs(terrainAt(...start)-terrainAt(...end))>.1) continue;
    const through = height => {
      stand(start.slice(),height);
      // Straight ahead without falling or sliding round the trunk.
      for (let n=0; n<40; n++) {
        const next = [position[0]+reach/20,z];
        if (!canEnter(next)) return false;
        position = next;
      }
      return true;
    };
    passes.push({below:through(bare-.3),above:through(bare+.3)});
  }
  return passes;
}

test('moon hops clear the tree trunks',() => {
  useStyle('moon');
  const moon = trunkPasses();
  assert.ok(moon.length>20);
  assert.ok(!moon.some(({below}) => below));
  assert.ok(moon.filter(({above}) => above).length>moon.length*.9);
  useStyle('regular');
  assert.ok(!trunkPasses().some(({below,above}) => below || above));
});

for (const style of ['regular','medieval']) test(`gates, benches and the low hedge: ${style}`,async () => {
  useStyle(style);
  const {placed:{gates,tables},hedges,low_hedge} = neighborhood;
  assert.equal(gates.length,2);
  // They stand at the edge, where the ground is the town's.
  for (const {at:[x,z],angle} of gates) {
    await arrive([x,z]);
    for (const t of [-.3,0,.3]) assert.ok(walkable[cell([x+t*Math.cos(angle),z-t*Math.sin(angle)])],`gate at ${x}, ${z}`);
  }
  // From the grass beside each bench: a jump towards the table lands on the seat.
  assert.ok(tables.length);
  for (const [x,z,r] of tables) for (const side of [-1,1]) {
    const s = side*Math.sin(r), c = side*Math.cos(r);
    stand([x+s*2.7,z+c*2.7]);
    takeOff();
    for (let i=0; i<48; i++) moveRabbit(-s,-c,i<19 ? 1.7/19 : 0,1/60);
    assert.ok(elevation>.5 && elevation<.8,`bench at ${x}, ${z}: ${elevation}`);
  }
  const line = hedges[low_hedge];
  assert.ok(floors[cell(spot([0,1].map(k => (line[0][k]+line[1][k])/2)))]<1.2);
});
