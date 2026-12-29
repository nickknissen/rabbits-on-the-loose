// Where a home and the town meet: turns the town's files to the home's coordinates, and leaves out what the home draws.
// A home draws a rectangle, `drawn` in home.js. One with an `outline` too has files for the plot inside that alone: its
// ground, houses, trees, hedges, paving and placed things. All else in the rectangle is put together here from the town's.
const version = new URL(import.meta.url).search;
const [{townX,townZ},{recognise,clearCourts,thingsOn,obstaclesOf}] = await Promise.all([
  import('./grounds.js'+version),
  import('./landmarks.js'+version),
]);

const size = 4800, metre = 1.36;
const {drawn:{west,east,north,south},outline} = rabbitHome, [placeEast,placeNorth,up] = rabbitHome.place;
const rectangle = [[west,north],[east,north],[east,south],[west,south]];

// Positive to the right of the way from `a` to `b`.
const right = ([a,b],[c,d],[e,n]) => (d-b)*(e-a)-(c-a)*(n-b);
const inside = (ring, point) => ring.every((a,i) => right(a,ring[(i+1)%ring.length],point)>=0);
const atHome = point => inside(rectangle,point);
const onPlot = point => !!outline && inside(outline,point);
if (outline && !outline.every(onPlot)) throw new Error('the outline has to be convex and go clockwise');

// The part of a convex shape on one side of the line through `a` and `b`: to the right for 1, to the left for -1.
function half(points, a, b, side) {
  const kept = [];
  points.forEach((from,i) => {
    const to = points[(i+1)%points.length], p = right(a,b,from)*side, q = right(a,b,to)*side;
    if (p>=0) kept.push(from);
    if (p*q<0) kept.push([0,1].map(k => from[k]+(to[k]-from[k])*p/(p-q)));
  });
  return kept;
}
const triangles = shape => shape.slice(2).flatMap((corner,k) => [shape[0],shape[k+1],corner]);
// The part of a convex shape in a ring, and the parts around it.
function cut(ring, shape) {
  const around = [];
  let rest = shape;
  ring.forEach((a,i) => {
    const b = ring[(i+1)%ring.length], part = half(rest,a,b,-1);
    if (part.length>2) around.push(part);
    rest = half(rest,a,b,1);
  });
  return {rest,around};
}
const beyondHome = shape => cut(rectangle,shape).around;
const withinHome = shape => [cut(rectangle,shape).rest];

// The stretches of a line whose points `keep` says yes to, each with the point it goes on to.
function stretches(points, keep) {
  const runs = [];
  points.slice(1).forEach((end,i) => {
    if (!keep(points[i])) return;
    if (runs.at(-1)?.at(-1) === points[i]) runs.at(-1).push(end);
    else runs.push([points[i],end]);
  });
  return runs;
}

const pairs = list => Array.from({length:list.length/2},(_,i) => [list[2*i],list[2*i+1]]);
const moved = (list,stride,high = 0) =>
  list.map((v,i) => v-(i%stride === 0 ? placeEast : i%stride === 1 ? placeNorth : i%stride === 2 ? -high : 0));
const middle = points => [0,1].map(k => points.reduce((sum,point) => sum+point[k],0)/points.length);
const name = ([e,n]) => e+','+n;

// `low_hedge` is the place in the list of a hedge that is meant to be jumped, which moves as others are left out.
function keepingLow(data, leaveOut) {
  const low = data.hedges[data.low_hedge];
  leaveOut();
  if (low) data.low_hedge = data.hedges.indexOf(low);
}

// Reads a piece's packed heights and colours, and knows its landmarks.
export function open(part, data) {
  const bytes = text => Uint8Array.from(window.atob(text),c => c.charCodeAt(0)).buffer;
  const {z:heights,colors} = data.terrain;
  Object.assign(data.terrain,{z:new Int16Array(bytes(heights)),
    colors:Array.from(new Uint16Array(bytes(colors)),c => (c>>11)<<19 | (c>>5 & 63)<<10 | (c & 31)<<3)});
  Object.assign(data,{hedge_blocks:[],paving:data.paving || []});
  recognise(data.houses);
  keepingLow(data,() => clearCourts(data));
  part.things = thingsOn(part,data);
}

// Turns a piece's data from the town's coordinates to the home's.
function relocate(data, datum) {
  const rise = up-datum, {terrain} = data;
  Object.assign(terrain,{west:terrain.west-placeEast,north:terrain.north-placeNorth,z:terrain.z.map(high => high+up)});
  for (const h of data.houses) {
    h.roof.p = moved(h.roof.p,3,rise);
    h.posts = h.posts.map(post => moved(post,3,rise));
    h.walls = h.walls.map(([a,b,c,d,foot,tops]) =>
      [...moved([a,b,c,d],2),foot+rise,tops.map((v,i) => i%2 ? v+rise : v)]);
  }
  for (const kind of ['trees','lamps','drains','covers']) 
    data[kind] = data[kind].map(([e,n,...rest]) => [e-placeEast,n-placeNorth,...rest]);
  data.hedges = data.hedges.map(line => line.map(point => moved(point,4)));
  data.paving = data.paving.map(([color,points]) => [color,points.map(point => moved(point,2))]);
  for (const road of data.roads) {
    road.triangles = pairs(moved(road.triangles,2));
    road.kerbs = road.kerbs.map(line => pairs(moved(line,2)));
  }
}

// Keeps the houses and other things at a point that `keep` says yes to, and the parts of the roads that `clip` leaves.
// `grown` says it for what a home with a plot has of its own.
function keepOnly(data, keep, clip, grown = keep) {
  data.houses = data.houses.filter(h => grown(moved(h.at,2)));
  data.trees = data.trees.filter(grown);
  data.paving = data.paving.filter(([,points]) => grown(middle(points)));
  for (const kind of ['lamps','drains','covers']) data[kind] = data[kind].filter(keep);
  for (const road of data.roads) {
    const corners = road.triangles, kept = [];
    for (let i=0; i<corners.length; i+=3) kept.push(...clip(corners.slice(i,i+3)).flatMap(triangles));
    road.triangles = kept.flat();
    road.kerbs = road.kerbs.flatMap(line => stretches(line,keep).map(run => run.flat()));
  }
  data.roads = data.roads.filter(road => road.triangles.length);
}

// A piece's data in the home's coordinates, without what the home draws. `hedgesAtHome` has the points of its hedges.
export function settle(data, hedgesAtHome, datum) {
  relocate(data,datum);
  keepOnly(data,point => !atHome(point),beyondHome);
  // A home draws the hedges that begin near it to their end.
  keepingLow(data,() => {
    data.hedges = data.hedges.filter(line => !line.some(point => hedgesAtHome.has(name(point)) || (outline ? onPlot : atHome)(point)));
  });
}

async function read(file) {
  const response = await fetch(new URL('town/'+file+'.json'+version,import.meta.url));
  if (!response.ok) throw new Error(file);
  return response.json();
}

// What stands in the town and takes more than landmarks.js to draw, in the units of a home's own `placed`. Those in the
// rectangle and outside the plot come with the home's own.
function placedAround(own, all) {
  const put = ([e,n]) => [townX(e*100),townZ(n*100)], here = ([e,n]) => {
    const point = [e*100-placeEast,n*100-placeNorth];
    return atHome(point) && !onPlot(point);
  };
  const placed = {...own,
    gates:[...own.gates || [],...all.gates.filter(({at}) => here(at)).map(gate => ({...gate,at:put(gate.at)}))],
    tables:[...own.tables || [],...all.tables.filter(here).map(([e,n,angle]) => [...put([e,n]),angle])]};
  if (!own.caravan && here(all.caravan)) placed.caravan = put(all.caravan);
  for (const kind of ['court','goals','carport','garage','vegetables','coop'])
    if (!own[kind] && here(all[kind][0])) placed[kind] = all[kind].map(put);
  return placed;
}

// Fills `data`, a home's neighborhood.json for the plot in its outline, with the town in the rectangle around it.
export async function fillIn(data) {
  const first = [Math.floor((west+placeEast)/size),Math.floor((south+placeNorth)/size)];
  const last = [Math.ceil((east+placeEast)/size),Math.ceil((north+placeNorth)/size)];
  const parts = [];
  for (let j=last[1]-1; j>=first[1]; j--) for (let i=first[0]; i<last[0]; i++) parts.push({i,j});
  const [all,...pieces] = await Promise.all([read('placed'),...parts.map(({i,j}) => read(i+'_'+j))]);
  const {datum} = data.terrain;
  parts.forEach((part,k) => {
    open(part,pieces[k]);
    relocate(pieces[k],datum);
  });

  // One grid of the ground from all of them. Neighbours share their edge.
  const {step,nx,ny} = pieces[0].terrain, wide = last[0]-first[0], high = last[1]-first[1];
  const ground = {west:first[0]*size-placeEast,north:last[1]*size-placeNorth,step,nx:wide*(nx-1)+1,ny:high*(ny-1)+1,datum,z:[],colors:[]};
  for (let row=0; row<ground.ny; row++) for (let column=0; column<ground.nx; column++) {
    const a = Math.min(wide-1,Math.floor(column/(nx-1))), b = Math.min(high-1,Math.floor(row/(ny-1)));
    const {terrain} = pieces[b*wide+a], k = (row-b*(ny-1))*nx+column-a*(nx-1);
    ground.z.push(terrain.z[k]);
    ground.colors.push(terrain.colors[k]);
  }
  // The plot can have its own, as the ground under a house has to be level. It is null outside.
  const own = data.terrain;
  own.z?.forEach((high,k) => {
    if (high === null) return;
    const column = (own.west-ground.west)/step+k%own.nx, row = (ground.north-own.north)/step+Math.floor(k/own.nx);
    ground.z[row*ground.nx+column] = high;
    ground.colors[row*ground.nx+column] = own.colors[k];
  });
  data.terrain = ground;

  data.placed = placedAround(data.placed,all);
  const {court,carport,tables,caravan} = data.placed;
  const ring = corners => corners && (corners.every(p => inside(corners,p)) ? corners : corners.slice().reverse());
  const under = ring(carport), yard = ring(court);
  const near = ([u,v], list, reach) => list.some(([a,b]) => Math.hypot(u-a,v-b)<reach*metre);
  const towers = rabbitHome.towers.map(({at:[u,,v]}) => [u,v]);
  // The home's own towers, and what `placed` has, take the place of landmarks that stand for the same.
  const spare = ({at:[e,n]}) => {
    const point = [townX(e*100),townZ(n*100)];
    return !near(point,towers,3) && !near(point,[...tables,...caravan ? [caravan] : []],1.5)
      && !(yard && (inside(yard,point) || yard.some((a,i) => {
        const b = yard[(i+1)%4], long = Math.hypot(b[0]-a[0],b[1]-a[1]);
        const along = ((point[0]-a[0])*(b[0]-a[0])+(point[1]-a[1])*(b[1]-a[1]))/long;
        return along>-metre/2 && along<long+metre/2 && Math.abs(right(a,b,point))/long<metre/2;
      })));
  };

  const list = kind => data[kind] ??= [], known = new Set(list('hedges').flat().map(name));
  for (const kind of ['houses','trees','lamps','drains','covers','paving','roads','hedges']) list(kind);
  pieces.forEach((piece,k) => {
    // A hedge reaches past the rectangle to its end. Where it meets the plot the home has it.
    piece.hedges.forEach((line,i) => {
      if (!line.some(atHome)) return;
      if (i === piece.low_hedge) data.low_hedge = data.hedges.length;
      data.hedges.push(...stretches(line,point => !onPlot(point) && !known.has(name(point))));
    });
    keepOnly(piece,atHome,withinHome,point => atHome(point) && !onPlot(point));
    piece.houses = piece.houses.filter(({at:[e,n]}) => !under || !inside(under,[townX(e),townZ(n)]));
    for (const kind of ['houses','trees','lamps','drains','covers','paving','roads']) data[kind].push(...piece[kind]);
    parts[k].things = parts[k].things.filter(spare);
  });
  data.obstacles = obstaclesOf(parts.flatMap(({things}) => things));
  // The pieces that town.js never draws, as the rectangle covers them: their landmarks are drawn with the home.
  data.covered = parts.filter(({i,j}) => i*size-placeEast>=west && (i+1)*size-placeEast<=east
    && j*size-placeNorth>=south && (j+1)*size-placeNorth<=north);
}
