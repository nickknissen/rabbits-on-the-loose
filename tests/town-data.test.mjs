import assert from 'node:assert/strict';
import {readdir} from 'node:fs/promises';
import {test} from 'node:test';
import {files,load,root} from './game.mjs';

const names = (await readdir(new URL('town/',root))).filter(name => /^-?\d+_-?\d+\.json$/.test(name)).map(name => name.slice(0,-5));
const pieces = new Map(await Promise.all(names.map(async name => [name,await load(`town/${name}.json`)])));
const houses = [...pieces.values()].flatMap(piece => piece.houses);

function heights({terrain}) {
  const raw = Buffer.from(terrain.z,'base64');
  return Array.from({length:raw.length/2},(_,i) => raw.readInt16LE(2*i));
}

test('every piece the game asks for is there',() => {
  const {west,north,width,depth} = files.town.map, side = 48*1.36;
  assert.equal(pieces.size,Math.round(width/side)*Math.round(depth/side));
  assert.ok(Number.isFinite(west+north));
});

test('neighbouring pieces share their edge',() => {
  for (const [name,piece] of pieces) {
    const [i,j] = name.split('_').map(Number), {nx} = piece.terrain, z = heights(piece);
    const east = pieces.get(`${i+1}_${j}`), north = pieces.get(`${i}_${j+1}`);
    if (east) assert.deepEqual(z.filter((_,k) => k%nx === nx-1),heights(east).filter((_,k) => k%nx === 0),name);
    if (north) assert.deepEqual(z.slice(0,nx),heights(north).slice(-nx),name);
  }
});

test('the pieces hold only geometry',() => {
  for (const piece of pieces.values())
    assert.deepEqual(Object.keys(piece).filter(key => !['paving','low_hedge'].includes(key)).sort(),
      ['covers','drains','hedges','houses','lamps','roads','terrain','trees']);
  for (const house of houses) {
    // A greenhouse has `glass`.
    assert.deepEqual(Object.keys(house).filter(key => key !== 'glass').sort(),['at','colors','edge','posts','roof','walls']);
    assert.ok(house.walls.length);
  }
});

test('what is placed in the town stands on its pieces',async () => {
  const {gates,tables,caravan,...outlines} = await load('town/placed.json');
  const points = [...gates.map(({at}) => at),...tables,caravan,...Object.values(outlines).flat()];
  assert.ok(points.length>20);
  for (const [e,n] of points) assert.ok(pieces.has(`${Math.floor(e/48)}_${Math.floor(n/48)}`),`${e}, ${n}`);
});

test('every roof reaches out over its walls',() => {
  const toEdge = (u, v, [a,b], [c,d]) => {
    const t = Math.max(0,Math.min(1,((u-a)*(c-a)+(v-b)*(d-b))/((c-a)**2+(d-b)**2 || 1)));
    return Math.hypot(u-a-t*(c-a),v-b-t*(d-b));
  };
  // A greenhouse stands on its walls.
  for (const {roof:{p},walls,edge} of houses.filter(({glass}) => !glass)) {
    const rings = edge.map(ring => ring.map(k => [p[3*k],p[3*k+1]]));
    const depths = walls.map(([a,b,c,d]) => Math.min(...rings.flatMap(ring =>
      ring.map((point,i) => toEdge((a+c)/2,(b+d)/2,point,ring[(i+1)%ring.length]))))).sort((a,b) => a-b);
    assert.ok(depths[depths.length>>1]>10,`${depths[depths.length>>1]} cm`);
  }
  assert.ok(houses.length>800);
});
