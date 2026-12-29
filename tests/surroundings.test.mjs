// A home with an `outline`, whose files are for its plot alone. This one is made up, in the middle of the town.
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import {test} from 'node:test';

const root = new URL('../game/',import.meta.url);
const json = async url => JSON.parse(await readFile(url,'utf8'));
globalThis.window = globalThis;
globalThis.fetch = async url => ({ok:true,json:() => json(url)});
const place = [600,-400,50], drawn = {west:-7000,east:7000,north:7000,south:-7000};
const outline = [[-2500,1500],[0,2500],[2500,1500],[2500,-2500],[-2500,-2500]];
globalThis.rabbitHome = {place,drawn,outline,towers:[]};
const {fillIn} = await import(new URL('surroundings.js',root));

const onPlot = ([e,n]) => outline.every(([a,b],i) => {
  const [c,d] = outline[(i+1)%outline.length];
  return (d-b)*(e-a)-(c-a)*(n-b)>=0;
});
const inHome = ([e,n]) => e>=drawn.west && e<=drawn.east && n>=drawn.south && n<=drawn.north;
const atHome = ([e,n,...rest]) => [e-place[0],n-place[1],...rest];
const pieces = [];
for (let i=-2; i<2; i++) for (let j=-2; j<2; j++) pieces.push(await json(new URL(`town/${i}_${j}.json`,root)));
const tree = [100,200,400,300,'leafy'], colour = 0x123456;
const data = {terrain:{datum:0,west:-200,north:200,step:200,nx:2,ny:2,z:[777,null,777,777],colors:[colour,null,colour,colour]},
  houses:[],trees:[tree],hedges:[],hedge_blocks:[],paving:[],fences:[],trampolines:[],placed:{stone:[1,2]}};
await fillIn(data);

test('the town goes on around the plot, and the plot has only its own',() => {
  const around = kind => pieces.flatMap(piece => piece[kind]);
  const wanted = around('trees').map(atHome).filter(point => inHome(point) && !onPlot(point));
  const left = around('trees').map(atHome).filter(onPlot);
  assert.ok(wanted.length>10 && left.length,`${wanted.length} around, ${left.length} on the plot`);
  assert.deepEqual(data.trees.slice().sort(),[tree,...wanted].sort());
  const houses = around('houses').map(({at}) => atHome(at)).filter(point => inHome(point) && !onPlot(point));
  assert.ok(houses.length>5);
  assert.equal(data.houses.length,houses.length);
  // Lamps stand by the roads, which are the town's everywhere.
  assert.deepEqual(data.lamps.slice().sort(),around('lamps').map(atHome).filter(inHome).sort());
  assert.ok(data.roads.length);
});

test('the ground is the town\'s but for the points the plot has',() => {
  const {west,north,step,nx,ny,z,colors} = data.terrain;
  assert.equal(z.length,nx*ny);
  assert.equal(colors.length,nx*ny);
  const at = (e,n) => (north-n)/step*nx+(e-west)/step;
  for (const point of [[-200,200],[-200,0],[0,0]]) {
    assert.equal(z[at(...point)],777);
    assert.equal(colors[at(...point)],colour);
  }
  const [{terrain}] = pieces, heights = Buffer.from(terrain.z,'base64');
  const corner = at(terrain.west-place[0],terrain.north-place[1]);
  for (let k=0; k<terrain.nx; k++) assert.equal(z[corner+k],heights.readInt16LE(2*k)+place[2]);
  assert.notEqual(z[at(0,200)],777);
});

test('a hedge stops at the plot',() => {
  assert.ok(data.hedges.length);
  for (const line of data.hedges) for (const point of line.slice(0,-1)) assert.ok(!onPlot(point),`${point}`);
});

test('what is placed elsewhere in the town stays away',() => {
  assert.deepEqual(data.placed,{stone:[1,2],gates:[],tables:[]});
});
