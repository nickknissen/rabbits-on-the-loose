import * as T from './three.module.min.js';

const version = new URL(import.meta.url).search;
const [
  {buildHedges,buildSpruces,terrainSampler,x:homeX,z:homeZ,townX:x,townZ:z},
  {villageBoundaries},
  {outline,forgetOutlines},
  {blossom,joinery},
  {cobbles},
  moon,
  {repaint,randomizer},
  {recognise,clip,clearCourts,onPitch,thingsOn,obstaclesOf,springy,pavingOn,drawLandmarks,shapes},
] = await Promise.all([
  import('./grounds.js'+version),
  import('./boundaries.js'+version),
  import('./cel.js'+version),
  import('./anime.js'+version),
  import('./medieval.js'+version),
  import('./moon.js'+version),
  import('./shared.js'+version),
  import('./landmarks.js'+version),
]);

// Square pieces in centimetres east and north of the middle of the town.
const size = 4800, columns = [-12,12], rows = [-17,17];
const unit = .0136, side = size*unit;
// Everything the pieces cover, for the map, and the part of it the rabbit can reach.
const map = {west:x(columns[0]*size),north:z(rows[1]*size),
  width:(columns[1]-columns[0])*side,depth:(rows[1]-rows[0])*side};
const limits = {west:x(-50000),east:x(50000),north:z(75000),south:z(-75000)};

// The haze hides everything 93 units away.
const sight = 96;
const inUnits = ({west,east,north,south}) => ({west:homeX(west),east:homeX(east),north:homeZ(north),south:homeZ(south)});
const drawn = inUnits(rabbitHome.drawn), measured = inUnits(rabbitHome.measured), {deep} = rabbitHome;

const resolution = 6, cells = Math.ceil(side*resolution)+1;
const pageSize = cells*cells;

const within = (box,u,v) => u>=box.west && u<=box.east && v>=box.north && v<=box.south;
const key = (i,j) => i+'_'+j;
const spot = ([u,v]) => [Math.floor((u-x(0))/side),Math.floor((z(0)-v)/side)];
const exists = (i,j) => i>=columns[0] && i<columns[1] && j>=rows[0] && j<rows[1];
const boxOf = (i,j) => ({west:x(i*size),east:x((i+1)*size),north:z((j+1)*size),south:z(j*size)});
const distance = ({west,east,north,south},[u,v]) => Math.hypot(Math.max(west-u,0,u-east),Math.max(north-v,0,v-south));
const covers = (a,b) => b.west>=a.west && b.east<=a.east && b.north>=a.north && b.south<=a.south;

function unpack({z:heights,colors,...terrain}) {
  const bytes = text => Uint8Array.from(window.atob(text),c => c.charCodeAt(0)).buffer;
  return {...terrain,z:new Int16Array(bytes(heights)),
    colors:Array.from(new Uint16Array(bytes(colors)),c => (c>>11)<<19 | (c>>5 & 63)<<10 | (c & 31)<<3)};
}

const atHome = ([e,n]) => {
  const {west,east,north,south} = rabbitHome.drawn;
  return e>=west && e<=east && n>=south && n<=north;
};
// The parts of a triangle outside what the home draws, as triangles.
function aroundHome(triangle) {
  const {west,east,north,south} = rabbitHome.drawn, parts = [];
  let rest = triangle;
  for (const [axis,limit,side] of [[0,west,-1],[0,east,1],[1,south,-1],[1,north,1]]) {
    parts.push(clip(rest,axis,limit,side));
    rest = clip(rest,axis,limit,-side);
  }
  return parts.flatMap(part => part.slice(2).flatMap((corner,k) => [part[0],part[k+1],corner]));
}

// Turns a piece's data from the town's coordinates to the home's, without what the home draws itself.
function settle(data, hedgesAtHome, datum) {
  const [east,north,up] = rabbitHome.place, rise = up-datum;
  const moved = (list,stride,high = 0) => list.map((v,i) => v-(i%stride === 0 ? east : i%stride === 1 ? north : i%stride === 2 ? -high : 0));
  const pairs = list => Array.from({length:list.length/2},(_,i) => [list[2*i],list[2*i+1]]);
  const {terrain} = data;
  Object.assign(terrain,{west:terrain.west-east,north:terrain.north-north,z:terrain.z.map(high => high+up)});
  data.houses = data.houses.filter(h => !atHome(moved(h.at,2)));
  for (const h of data.houses) {
    h.roof.p = moved(h.roof.p,3,rise);
    h.posts = h.posts.map(post => moved(post,3,rise));
    h.walls = h.walls.map(([a,b,c,d,foot,tops]) =>
      [...moved([a,b,c,d],2),foot+rise,tops.map((v,i) => i%2 ? v+rise : v)]);
  }
  for (const kind of ['trees','lamps','drains','covers'])
    data[kind] = data[kind].map(([e,n,...rest]) => [e-east,n-north,...rest]).filter(point => !atHome(point));
  // A home draws the hedges that begin near it to their end.
  data.hedges = data.hedges.map(line => line.map(point => moved(point,4)))
    .filter(line => !line.some(point => atHome(point) || hedgesAtHome.has(point[0]+','+point[1])));
  for (const road of data.roads) {
    const corners = pairs(moved(road.triangles,2)), kept = [];
    for (let i=0; i<corners.length; i+=3) kept.push(...aroundHome(corners.slice(i,i+3)));
    road.triangles = kept.flat();
    road.kerbs = road.kerbs.flatMap(line => {
      const points = pairs(moved(line,2)), runs = [];
      points.slice(1).forEach((end,i) => {
        if (atHome(points[i])) return;
        if (runs.at(-1)?.at(-1) === points[i]) runs.at(-1).push(end);
        else runs.push([points[i],end]);
      });
      return runs.map(run => run.flat());
    });
  }
  data.roads = data.roads.filter(({triangles}) => triangles.length);
}

// The town around the neighbourhood, in pieces that are fetched as the rabbit comes near. Needs no WebGL.
// `solids` and `roofsOf` turn a piece's data into obstacles and a roof sampler; `home` is the neighbourhood's own.
export function openTown({homeGround,home,hedges,solids,roofsOf}) {
  const parts = new Map(), hedgesAtHome = new Set(hedges.flat().map(([e,n]) => e+','+n));
  const partAt = (u,v) => parts.get(key(...spot([u,v])));
  function groundAt(u,v) {
    const part = !within(measured,u,v) && partAt(u,v);
    return part?.ground ? part.ground(u,v) : homeGround(u,v);
  }
  groundAt.datum = homeGround.datum;

  async function fetchPart(part) {
    try {
      const response = await fetch(new URL('town/'+part.name+'.json'+version,import.meta.url));
      if (!response.ok) throw new Error(part.name);
      const data = await response.json();
      data.terrain = unpack(data.terrain);
      Object.assign(data,{hedge_blocks:[],paving:[]});
      recognise(data.houses);
      clearCourts(data);
      part.things = thingsOn(part,data);
      settle(data,hedgesAtHome,homeGround.datum);
      part.ground = terrainSampler(data.terrain);
      part.solids = solids(data,data.houses);
      const {bars,poles} = obstaclesOf(part.things);
      part.solids.hedges.push(...bars);
      part.solids.trunks.push(...poles);
      part.roofs = roofsOf(data.houses,groundAt);
      part.data = data;
    } catch (error) {
      console.warn('town',error);
      // Asked for again when the rabbit is still here in a while.
      setTimeout(() => { if (parts.get(part.name) === part) parts.delete(part.name); },4000);
    }
  }

  // Asks for the pieces in sight, nearest first, and lets go of those left behind. editor.js sees further than play.
  let last;
  function follow(position, reach = sight) {
    if (last && Math.hypot(position[0]-last[0],position[1]-last[1])<2 && reach === last[3] && performance.now()-last[2]<5000) return;
    last = [...position,performance.now(),reach];
    const rings = Math.ceil(reach/side)+1;
    const [i,j] = spot(position), wanted = [], ring = part => Math.max(Math.abs(part.i-i),Math.abs(part.j-j));
    // Two pieces each way, as the obstacles in a piece also come from those around it.
    const leaving = !covers(deep,{west:position[0],east:position[0],north:position[1],south:position[1]});
    for (let a=i-rings; a<=i+rings; a++) for (let b=j-rings; b<=j+rings; b++) {
      if (!exists(a,b) || parts.has(key(a,b))) continue;
      const part = {name:key(a,b),i:a,j:b,box:boxOf(a,b)}, far = distance(part.box,position);
      if (leaving && ring(part)<3 || far<reach && !covers(drawn,part.box)) wanted.push([far,part]);
    }
    for (const [name,part] of parts) if (ring(part)>rings) parts.delete(name);
    wanted.sort((a,b) => a[0]-b[0]);
    for (const [,part] of wanted) {
      parts.set(part.name,part);
      fetchPart(part);
    }
  }

  function around(part) {
    const near = [];
    for (let a=-1; a<=1; a++) for (let b=-1; b<=1; b++) {
      if (!exists(part.i+a,part.j+b)) continue;
      const other = parts.get(key(part.i+a,part.j+b));
      if (!other?.solids) return null;
      near.push(other.solids);
    }
    return [home,...near];
  }

  // What stops the rabbit in one piece, in cells like the grid in movement.js.
  // `tops` has the trunks' cells, with the height low gravity lets the rabbit pass over them.
  function survey(part, all, tracer, hedgeHeight) {
    const {west,north} = part.box, {disc,outline} = tracer({west,north,columns:cells,rows:cells});
    const floors = new Float32Array(pageSize), walkable = new Uint8Array(pageSize).fill(1), hedgeTops = new Uint8Array(pageSize);
    for (const {hedges} of all) for (const hedge of hedges) {
      const top = hedgeHeight(hedge);
      outline(hedge.points,hedge.width/2+.08,i => {
        floors[i] = Math.max(floors[i],top);
        if (!hedge.ledge) hedgeTops[i] = 1;
        walkable[i] = 0;
      });
    }
    const close = i => {
      floors[i] = Infinity;
      hedgeTops[i] = walkable[i] = 0;
    };
    for (const {footprints} of all) for (const points of footprints) outline(points,.5,close);
    if (!covers(limits,part.box)) for (let i=0; i<pageSize; i++)
      if (!within(limits,west+i%cells/resolution,north+Math.floor(i/cells)/resolution)) close(i);
    const tops = new Map();
    for (const {trunks} of all) for (const [u,v,r,bare] of trunks) disc([u,v],r+.08+.5/resolution,i => {
      if (floors[i] === Infinity) return;
      tops.set(i,Math.max(bare,floors[i],tops.get(i) || 0));
      walkable[i] = 0;
    });
    return {floors,walkable,hedgeTops,tops};
  }

  // Keeps the pieces next to the rabbit in the page's grid, from the cell `first` on.
  function pages({first,floors,walkable,hedgeTops,lowGravityTops,fitTops,tracer,hedgeHeight}) {
    const slots = Array(Math.floor((floors.length-first)/pageSize)).fill(null);
    const release = slot => {
      for (const i of slots[slot].tops) lowGravityTops.delete(i);
      slots[slot].part.first = undefined;
      slots[slot] = null;
    };
    return {
      follow(position) {
        follow(position);
        slots.forEach((held,slot) => {
          if (held && (parts.get(held.part.name) !== held.part || distance(held.part.box,position)>side)) release(slot);
        });
        // One piece at a time, so no frame waits long.
        const near = [...parts.values()].filter(part => part.first === undefined && part.solids)
          .map(part => [distance(part.box,position),part]).filter(([far]) => far<side*.6).sort((a,b) => a[0]-b[0]);
        for (const [,part] of near) {
          const all = around(part), slot = slots.indexOf(null);
          if (!all || slot<0) continue;
          const page = survey(part,all,tracer,hedgeHeight), start = first+slot*pageSize;
          floors.set(page.floors,start);
          walkable.set(page.walkable,start);
          hedgeTops.set(page.hedgeTops,start);
          for (const [i,top] of page.tops) lowGravityTops.set(start+i,top);
          slots[slot] = {part,tops:[...page.tops.keys()].map(i => start+i)};
          part.first = start;
          fitTops();
          break;
        }
      },
      // A point's cell in the grid, or 0, which is solid, where the town is not here yet.
      cell([u,v]) {
        const part = partAt(u,v);
        if (part?.first === undefined) return 0;
        return part.first+Math.round((v-part.box.north)*resolution)*cells+Math.round((u-part.box.west)*resolution);
      },
      // What stops the rabbit in any piece, for editor.js: `walkable` is 0 there, in rows of `cells`. Null until the
      // pieces around it are here.
      survey(part) {
        const all = around(part);
        return all && {...survey(part,all,tracer,hedgeHeight),cells};
      },
    };
  }

  function roofAt(point) {
    const [i,j] = spot(point);
    for (let a=i-1; a<=i+1; a++) for (let b=j-1; b<=j+1; b++) {
      const roof = parts.get(key(a,b))?.roofs?.(point);
      if (roof) return roof;
    }
    return null;
  }

  // Whether the ground at a point is here. Elsewhere `groundAt` can only guess.
  const known = (u,v) => within(measured,u,v) || !!partAt(u,v)?.ground;
  return {groundAt,roofAt,pages,parts,map,limits,known,follow,drawn,springy};
}

// Draws the pieces in sight in the current style, one a frame. `builders` are world.js's own for the neighbourhood.
export function townscape(scene, {parts,groundAt}, renderer, {garden,house,finishes,batch,shared}) {
  for (const shape of shapes) shared.add(shape);
  const standing = new Map();
  let fences, stones;
  const looks = {
    manga({cherries,screens,group}) {
      repaint(cherries,blossom)(true);
      for (const screen of screens) repaint(screen,joinery)(true);
      outline(group);
    },
    medieval({streets}) {
      stones ??= cobbles(renderer);
      for (const material of streets) Object.assign(material,{map:stones}).color.setHex(0xffffff);
    },
    moon({ground,hedges,natural,screens,streets,random}) {
      moon.dustOver(ground,random)(true);
      moon.rockOver(hedges)(true);
      for (const part of natural) repaint(part,part.name === 'spruce' ? moon.spires : moon.crystals)(true);
      for (const screen of screens) repaint(screen,moon.airlocks)(true);
      for (const material of streets) material.color.setHex(0x8d93c4);
    },
  };

  function build(part, style) {
    const {data,box,i,j} = part, group = new T.Group(), random = randomizer(1+(i+20)*97+(j+20)*7919);
    group.name = 'town';
    scene.add(group);
    const paving = pavingOn(part,style.id);
    const bare = ([u,v]) => within(drawn,u,v) || onPitch([(u-x(0))/unit/100,(z(0)-v)/unit/100]);
    const plain = garden(group,{...data,paving},bare,groundAt,{west:box.west,north:box.north,width:side,depth:side,
      flowers:40,random,skip:(u,v) => within(measured,u,v)});
    const clearSpruces = buildSpruces(group,data.trees.filter(tree => tree[4] === 'spruce'),groundAt);
    const natural = group.children.filter(child => child.isInstancedMesh).concat(plain.cherries);
    if (style.id === 'medieval') fences ??= villageBoundaries();
    const hedges = buildHedges(group,data,groundAt,style.id === 'medieval' ? fences : undefined);
    const screens = data.houses.map(h => house(group,h,groundAt,finishes));
    drawLandmarks(group,{list:part.things,houses:data.houses,roofs:part.roofs},groundAt,style.id,batch);
    plain.lights.visible = style.id === 'regular';
    looks[style.id]?.({...plain,group,hedges,screens,natural,random});
    return {part,group,hedges,screens,clearSpruces};
  }

  function drop(name) {
    const {group} = standing.get(name);
    standing.delete(name);
    scene.remove(group);
    finishes.release(group);
    forgetOutlines(group);
    group.traverse(mesh => {
      if (!mesh.isMesh) return;
      if (!shared.has(mesh.geometry)) mesh.geometry.dispose();
      if (mesh.isInstancedMesh) mesh.dispose();
    });
  }

  return {
    // Returns the piece built in this frame, if any.
    follow(position, style, reach = sight) {
      for (const [name,{part}] of standing) if (parts.get(name) !== part) drop(name);
      let next, best = reach;
      for (const part of parts.values()) {
        if (!part.data || standing.has(part.name) || covers(drawn,part.box)) continue;
        // Along the neighbourhood's edge a piece may have nothing of its own.
        if (covers(measured,part.box) && !['houses','trees','hedges','roads','lamps'].some(kind => part.data[kind].length)) continue;
        const far = distance(part.box,position);
        if (far<best) [next,best] = [part,far];
      }
      if (!next) return null;
      const made = build(next,style);
      standing.set(next.name,made);
      return made;
    },
    has:name => standing.has(name),
    // The pieces around a point, for the camera to look past.
    near(position) {
      return [...standing.values()].filter(({part}) => distance(part.box,position)<12);
    },
    clear() {
      for (const name of [...standing.keys()]) drop(name);
    },
  };
}
