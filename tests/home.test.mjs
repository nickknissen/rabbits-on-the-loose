import assert from 'node:assert/strict';
import {test} from 'node:test';
import {arrive,centre,files,flood,inTheAir,stand,stuckLevels,useStyle} from './game.mjs';

// In metres east and south of the middle of the house.
const by = (east, south) => [75+1.36*east,68.2+1.36*south];
const walk = (dx, dy, seconds) => { for (let i=0; i<seconds*60; i++) moveRabbit(dx,dy,.1,1/60); };

for (const style of ['regular','manga','medieval','moon']) test(`the levels of the made-up home can be finished: ${style}`,() => {
  useStyle(style);
  const own = levelSets[style].filter(stage => !stage.start);
  assert.ok(own.length>3 && levelSets[style].length>own.length);
  assert.deepEqual(stuckLevels(style),[]);
  // Closer than this the rabbit has the carrot before it has left the cage.
  for (const {name,points} of own) for (const [x,z] of points)
    assert.ok(Math.hypot(x-home[0],z-home[1])>3,`${name}: a carrot in the cage`);
});

for (const style of ['regular','medieval']) test(`every room of the made-up home can be reached: ${style}`,() => {
  useStyle(style);
  const seen = flood(), {rooms} = files.layout;
  const corner = (u, v) => by(u*.02-7,v*.02-4.5);
  for (const [a,b,c,d] of rooms) {
    const [west,north] = corner(a,b), [east,south] = corner(c,d);
    let open = 0;
    for (let i=0; i<homeCells; i++) {
      const [x,z] = centre(i);
      if (seen[i] && x>west && x<east && z>north && z<south) open++;
    }
    assert.ok(open/(resolution*1.36)**2>1.5,`${open} cells in ${[a,b,c,d]}`);
  }
});

test('everything hidden in the made-up garden can be found',() => {
  useStyle('regular');
  const seen = flood(), {buried,sandbox} = rabbitHome;
  for (const [name,point] of Object.entries(buried)) {
    if (!['coin','car','bone'].includes(name)) {
      assert.ok(seen[cell(point)] && !playFloors[cell(point)],name);
      continue;
    }
    // Into the sand from the lawn, within the reach the page digs at.
    stand([point[0],sandbox[1]+3]);
    while (position[1]>point[1] && !inTheAir()) {
      const [,z] = position;
      moveRabbit(0,-1,.1,1/60);
      assert.ok(position[1]<z,`stopped at ${position}`);
    }
    assert.ok(elevation>.1 && elevation<.26 && Math.hypot(point[0]-sandbox[0],point[1]-sandbox[1])<.95,name);
  }
  // Up the stairs of the play tower, and down the slide.
  stand(by(-21,6));
  walk(-1,0,.65);
  assert.ok(elevation>1.6,`${elevation} up at ${position}`);
  walk(-1,0,1);
  assert.ok(elevation<.3 && position[0]<by(-26,0)[0],`${elevation} up at ${position}`);
  // From the trampoline to the house and the caravan.
  const [x,z] = trampolines[0], landed = [];
  for (let i=0; i<24; i++) {
    stand([x,z]);
    takeOff();
    for (let n=0; n<200 && (velocity || !n); n++) moveRabbit(Math.cos(i*Math.PI/12),Math.sin(i*Math.PI/12),5.5/60*1.35,1/60);
    landed.push(roofBelow(position) ? 'house' : caravanFloors[cell(position)] && elevation>3 ? 'caravan' : 'lawn');
  }
  assert.deepEqual([...new Set(landed)].sort(),['caravan','house','lawn']);
});

test('the walls, the doors and the roof are those of the made-up home',() => {
  useStyle('regular');
  const hall = by(-1.5,-3);
  stand(hall);
  walk(1,0,1);
  assert.ok(position[0]<by(-.4,0)[0],`through the wall to ${position}`);
  stand(hall);
  walk(0,-1,1);
  assert.ok(position[1]<by(0,-5)[1],`not through the door: ${position}`);
  assert.ok(roofAt(hall) && !roofAt(by(-15,0)));
});

test('the rabbit can hop from the drive to the road into town',async () => {
  useStyle('regular');
  const start = by(11,-20), road = by(11,-39);
  stand(start);
  await arrive(road);
  for (let i=0; i<400 && position[1]>road[1]; i++) moveRabbit(0,-1,.1,1/60);
  assert.ok(!atHome(position) && position[1]<=road[1],`stopped at ${position}`);
  assert.ok(Math.abs(terrainAt(...by(11,-33.99))-terrainAt(...by(11,-34.01)))<.05);
});

test('home.js places the made-up home on the ground, with nothing of the town in the way',async () => {
  const {place:[,,up],drawn} = rabbitHome, {terrain} = files.data;
  assert.equal(terrain.z[(terrain.nx*terrain.ny-1)/2],0);
  assert.deepEqual([terrain.west,terrain.north,terrain.datum],[drawn.west,drawn.north,0]);
  useStyle('regular');
  await arrive(by(11,-39),true);
  const nearby = [...town.parts.values()];
  // The ground of the town meets the garden's all along its edge.
  for (let east=-43; east<=43; east+=2)
    assert.ok(Math.abs(terrainAt(...by(east,-33.99))-terrainAt(...by(east,-34.01)))<.05,`a step at ${east}, ${up}`);
  assert.ok(nearby.length && nearby.every(({data}) => data.houses.length === 0 || data.houses.every(({walls}) =>
    walls.every(([a,b]) => a<drawn.west || a>drawn.east || b<drawn.south || b>drawn.north))));
});
