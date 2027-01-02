import * as T from './three.module.min.js';

// The page's version goes on to every file that changes with this one, so a browser never mixes old and new.
const version = new URL(import.meta.url).search;
const [
  {buildInterior,findBarriers,roofSampler,surfaceGrid,cage},
  {buildFences,buildHedges,buildPaving,buildSpruces,buildTrampolines,buildTerrain,terrainSampler,x,z},
  {styles,dressRabbit,houseFinishes},
  {buildTransport},
  {buildStreets,gallowsHill},
  {buildVillage},
  hall,
  {villageBoundaries},
  {setCel,outline,followOutlines,hideOutlines},
  {buildAnime,blossom,joinery},
  tatami,
  moon,
  station,
  {repaint,randomizer},
  rooms,
  {openTown,townscape},
  {fillIn},
  {buildCar},
] = await Promise.all([
  import('./interior.js'+version),
  import('./grounds.js'+version),
  import('./styles.js'+version),
  import('./transport.js'+version),
  import('./medieval.js'+version),
  import('./village.js'+version),
  import('./hall.js'+version),
  import('./boundaries.js'+version),
  import('./cel.js'+version),
  import('./anime.js'+version),
  import('./tatami.js'+version),
  import('./moon.js'+version),
  import('./station.js'+version),
  import('./shared.js'+version),
  import('./rooms.js'+version),
  import('./town.js'+version),
  import('./surroundings.js'+version),
  import('./car.js'+version),
]);

export {styles};

// The house keeps its place around (75, 68).
export const {area} = rabbitHome;
const height = cm => cm * .0136;
const box = new T.BoxGeometry();
const sphere = new T.SphereGeometry(.5, 16, 12);
const crown = new T.DodecahedronGeometry(.5);
const cylinder = new T.CylinderGeometry(.5, .5, 1, 10);
const cone = new T.ConeGeometry(.5, 1, 12);

function mesh(parent, geometry, color, position, size) {
  const part = new T.Mesh(geometry, new T.MeshLambertMaterial({color, side: T.DoubleSide}));
  part.position.set(...position);
  part.scale.set(...size);
  part.castShadow = part.receiveShadow = true;
  parent.add(part);
  return part;
}

function batch(parent, geometry, items) {
  if (!items.length) return;
  if (items.length > 200) {
    const chunks = new Map();
    for (const item of items) {
      const [x,,z] = item[1];
      const key = Math.floor(x/16)*100 + Math.floor(z/16);
      if (!chunks.has(key)) chunks.set(key,[]);
      chunks.get(key).push(item);
    }
    if (chunks.size > 1) {
      for (const chunk of chunks.values()) batch(parent,geometry,chunk);
      return;
    }
  }
  const group = new T.InstancedMesh(geometry, new T.MeshLambertMaterial(), items.length);
  const piece = new T.Object3D();
  items.forEach(([color, position, size, angle = 0, tilt = 0, roll = 0], i) => {
    piece.position.set(...position);
    piece.scale.set(...size);
    piece.rotation.set(roll,angle,tilt,'YXZ');
    piece.updateMatrix();
    group.setMatrixAt(i, piece.matrix);
    group.setColorAt(i, new T.Color(color));
  });
  group.castShadow = group.receiveShadow = true;
  parent.add(group);
}

function surface(parent, vertices, color) {
  const geo = new T.BufferGeometry();
  geo.setAttribute('position', new T.Float32BufferAttribute(vertices, 3));
  geo.computeVertexNormals();
  return mesh(parent, geo, color, [0,0,0], [1,1,1]);
}

function isHome({walls}) {
  const [east,north] = walls[0];
  return Math.abs(east)<rabbitHome.house.east && Math.abs(north)<rabbitHome.house.north;
}

// A photo's colour, lifted to the game's sunny light.
function sunny(color, light, strength) {
  const c = new T.Color(color), hsl = c.getHSL({});
  return c.setHSL(hsl.h,Math.min(.6,hsl.s*strength),Math.min(.8,hsl.l+light));
}

function house(scene, {at, roof, walls, edge, posts, colors, look}, groundAt, finishes) {
  const group = new T.Group();
  // For editor.js, which tells what was clicked on.
  group.userData.house = {at,name:look?.name};
  scene.add(group);
  group.position.y = houseGround({walls},groundAt);
  const base = Math.min(...walls.map(w => w[4]));
  const point = i => [x(roof.p[i*3]), height(roof.p[i*3+2]-base), z(roof.p[i*3+1])];
  const tiles = surface(group, roof.t.flatMap(point), look?.roof ?? sunny(colors[0],.04,1.1));
  finishes.register(tiles,'roof',1,look?.tints);
  const uv = [];
  const facade = [], trim = [], details = [], arches = [];
  for (const [a,b,top] of posts) {
    const h = height(top-base);
    if (h>0) details.push([0x9b8d7d,[x(a),h/2,z(b)],[.2,h,.2]]);
  }
  for (const ring of edge) {
    ring.forEach((v,i) => {
      const a = point(v), b = point(ring[(i+1)%ring.length]);
      const low = ([u,v,w]) => [u,v-.28,w];
      trim.push(...a,...low(a),...b,...b,...low(a),...low(b));
    });
  }
  for (const [index,[a,b,c,d,,tops]] of walls.entries()) {
    const length = Math.hypot(c-a,d-b);
    const at = (s,h) => [x(a+(c-a)*s/length),h,z(b+(d-b)*s/length)];
    for (let i=0; i+3<tops.length; i+=2) {
      const [u,h,v,k] = tops.slice(i,i+4);
      const left = at(u,height(h-base)), right = at(v,height(k-base));
      // Match the 192 × 160 cm repeat of the home wall texture.
      const start = u/192, end = v/192;
      const high = (h-base)/160, far = (k-base)/160;
      uv.push(start,0,end,0,start,high,start,high,end,0,end,far);
      facade.push(...at(u,0),...at(v,0),...left,...left,...at(v,0),...right);
    }
    const angle = Math.atan2(d-b,c-a);
    if (look) {
      const high = s => {
        let i = 0;
        while (i+4<tops.length && tops[i+2]<s) i += 2;
        const [u,h,v,k] = tops.slice(i,i+4);
        return height(h+(k-h)*(s-u)/(v-u)-base);
      };
      look.facade({
        box:(color,s,y,w,h,depth) => details.push([color,at(s,y),[w,h,depth],angle]),
        round:(color,s,y,w,h,depth) => arches.push([color,at(s,y),[w,depth,h],angle,0,Math.PI/2]),
      },index,length,high);
      continue;
    }
    const panes = Math.floor(length/260);
    for (let i=0; i<panes; i++) {
      const s = length*(i+.5)/panes;
      const door = i === 0 && panes > 2;
      const frame = (color,y,w,h,depth) => details.push([color,at(s,y),[w,h,depth],angle]);
      frame(0xf4f1ea,door?1.46:1.9,1.96,door?2.92:2.13,.14);
      frame(door?0x5d6468:0x5c7f96,door?1.4:1.9,1.7,door?2.8:1.86,.18);
      if (!door) {
        frame(0xfff9ea,1.9,.09,1.9,.22);
        frame(0xfff9ea,2.2,1.8,.09,.22);
        frame(0xb9b3a8,.8,2.15,.1,.3);
      }
    }
  }
  const wall = surface(group,facade,look?.wall ?? sunny(colors[1],.05,2.4));
  wall.geometry.setAttribute('uv',new T.Float32BufferAttribute(uv,2));
  finishes.register(wall,look?.role || 'wall',1,look?.tints);
  finishes.register(surface(group,trim,0x6a6e73),'trim');
  batch(group,box,details);
  batch(group,cylinder,arches);
  return group;
}

function leafyTree(h,r) {
  const size = Math.min(9,Math.max(3,height(r)*1.6));
  return {size,top:Math.min(11,Math.max(size*.7,height(h)*.65))};
}

// How far up a trunk is bare, before the leaves begin.
function bareTrunk([,,h,r,kind]) {
  if (kind === 'spruce') return height(h)*.1;
  if (kind === 'apple') return height(h)*.42;
  const {size,top} = leafyTree(h,r);
  return top-size/2;
}

const lawn = {...area,flowers:2000,random:randomizer(391)};
function garden(scene, data, inside, groundAt, {west,north,width,depth,flowers:count,random,skip} = lawn) {
  const ground = buildTerrain(scene,data.terrain,skip) || mesh(scene,box,0x93c951,[40,-.26,34],[600,.5,540]);
  ground.castShadow = false;
  const streets = [];
  const paved = buildPaving(scene,data,groundAt,streets);
  const leaves = [], wood = [], flowers = [], apples = [], cherryLeaves = [], cherryTrees = [];
  for (const [n,[a,b,h,r,kind]] of data.trees.entries()) {
    if (kind === 'spruce') continue;
    const u = x(a), v = z(b);
    if (kind === 'apple') {
      const tall = height(h), wide = height(r), middle = [u,tall*.64,v];
      wood.push([0x7d5a3c,[u,tall*.25,v],[.32,tall*.5,.32]]);
      const puffs = [[0,.12,0,.8],[.24,0,.1,.62],[-.2,-.02,.2,.62],[-.1,.02,-.25,.62],[.18,.03,-.2,.58]];
      puffs.forEach(([i,j,k,s],n) => leaves.push([[0x5fa23c,0x6fb044,0x7fbd4b][n%3],
        [u+i*wide,middle[1]+j*tall,v+k*wide],[wide*s,tall*s*.85,wide*s],n]));
      for (let n=0; n<46; n++) {
        // Apples on the outside of the crown, in a spiral from top to bottom.
        const up = .75-n/46*1.35, turn = n*2.4, out = Math.sqrt(1-up*up);
        apples.push([n%4 ? 0xd8352c : 0xe9b23a,
          [u+Math.cos(turn)*out*wide*.49,middle[1]+up*tall*.36,v+Math.sin(turn)*out*wide*.49],[.24,.24,.24]]);
      }
      continue;
    }
    const {size,top} = leafyTree(h,r);
    wood.push([0x865434,[u,top/2,v],[.65,top,.65]]);
    if (n%3) cherryTrees.push([u,top+groundAt(u,v),v,size]);
    for (let i=0; i<4; i++) {
      const k = size*(i===0?1:.72);
      // Two trees in three can blossom.
      (n%3 ? cherryLeaves : leaves).push([[0x478e48,0x62a53b,0x81b83e,0x92be42][i],
        [u+Math.sin(i*2)*size*.3,top+i*size*.09,v+Math.cos(i*2)*size*.25],[k,k,k],random()*6]);
    }
  }
  for (let i=0;i<count;i++) {
    const u = west+random()*width, v = north+random()*depth;
    if (inside([u,v]) || paved([u,v]) || paved([u+1,v+1])) continue;
    const color = [0xfff1e8,0xffd132,0xff887e,0xfef5ff][i%4];
    for(let j=0;j<3;j++) {
      const a=u+random(), b=v+random();
      flowers.push([color,[a,.18,b],[.25,.25,.25]]);
      leaves.push([0x629f37,[a+.1,.13,b],[.16,.45,.15]]);
    }
  }
  const heads = [], poles = [], lights = new T.Group();
  scene.add(lights);
  for (const [a,b] of data.lamps) {
    poles.push([0x8b9196,[x(a),3,z(b)],[.15,6,.15]]);
    heads.push([0xf3efe2,[x(a),6.15,z(b)],[.62,.42,.62]]);
  }
  const cherries = new T.Group();
  scene.add(cherries);
  for (const items of [heads,poles,apples,wood,leaves,cherryLeaves,flowers])
    for (const item of items) item[1][1] += groundAt(item[1][0],item[1][2]);
  batch(lights,cylinder,heads);
  batch(lights,cylinder,poles);
  batch(scene,sphere,apples);
  batch(scene,cylinder,wood);
  batch(scene,crown,leaves);
  batch(cherries,crown,cherryLeaves);
  batch(scene,crown,flowers);
  return {ground,streets,lights,cherries,cherryTrees};
}

function lop(scene, dark) {
  const body = new T.Group();
  body.userData.dark = dark;
  scene.add(body);
  const fur = dark ? 0x39323a : 0xfff7ee;
  const spots = dark ? 0x918a88 : 0x98989d;
  const oval = (color, position, size) => mesh(body,sphere,color,position,size);
  // Named for styles.js, which hangs a scarf on the one and a hat on the other.
  oval(fur,[0,1.02,-.35],[1.82,1.77,2.3]).name = 'torso';
  oval(spots,[0,1.57,-.66],[1.33,.68,1.15]);
  oval(fur,[0,1.56,.69],[1.92,1.74,1.67]).name = 'skull';
  oval(0xfff6eb,[0,1.04,-1.47],[.76,.76,.76]);

  for (const side of [-1,1]) {
    oval(fur,[side*.6,.66,-.6],[.98,1.24,1.35]);
    oval(spots,[side*.83,.85,-.63],[.57,.82,.95]);
    oval(fur,[side*.65,.24,-.36],[.74,.47,1.42]);
    oval(fur,[side*.46,.23,.69],[.56,.46,.91]);
    oval(spots,[side*.46,1.74,1.25],[.78,.78,.42]);
    oval(0x291e27,[side*.46,1.73,1.44],[.34,.4,.23]);
    oval(0xffffff,[side*.46-.045,1.81,1.548],[.11,.11,.08]);
    oval(dark?0x625155:0xfff8ee,[side*.2,1.37,1.45],[.58,.48,.34]);
    const ear = oval(spots,[side*1.01,1.37,.7],[.67,1.94,.83]);
    ear.rotation.z = side*.18;
    oval(dark?0x635155:0xe9baba,[side*1.06,1.25,.985],[.39,1.24,.3]).rotation.z = side*.18;
  }
  oval(0xf48a92,[0,1.51,1.64],[.27,.18,.15]);
  // About 19 cm from nose to tail at 1.36 world units per metre.
  body.scale.setScalar(.075);
  body.userData.parts = body.children.slice();
  body.userData.joints = [joint(body)];
  body.userData.life = newLife();
  return body;
}

// Gathers the head, ears and front paws of a rabbit or its costume in groups that can turn. A group has its origin
// where the rabbit has, so a part keeps its place in the model, and a thing to wear can be added to the head.
function joint(model) {
  const group = (name, parent, pivot) => {
    const part = new T.Group();
    part.name = name;
    part.userData.pivot = new T.Vector3(...pivot).sub(model.position);
    parent.add(part);
    return part;
  };
  const parts = model.children.slice(), sides = [-1,1];
  const head = group('head',model,[0,1.15,.1]);
  const ears = sides.map(side => group('ear',head,[side*.85,2.1,.7]));
  const paws = sides.map(side => group('paw',model,[side*.46,.5,.45]));
  for (const part of parts) {
    const at = part.position.clone().add(model.position), right = Number(at.x>0);
    if (at.y<.6 && at.z>=.5) paws[right].add(part);
    else if (at.y>1.2 && at.z>0) (Math.abs(at.x)>1 && at.y<1.4 ? ears[right] : head).add(part);
  }
  return {head,ears,paws};
}

function bend({position,rotation,userData:{pivot}}, pitch, yaw, roll, up = 0, out = 0) {
  rotation.set(pitch,yaw,roll);
  position.copy(pivot).applyEuler(rotation).negate().add(pivot);
  position.y += up;
  position.z += out;
}

// Seconds. A rabbit left alone grooms itself, and again after a rest.
const nibbleTime = .7, binkyTime = 1.4, twitchTime = .45, groomAfter = 6, groomTime = 3.6, groomRest = 8;
// `still` is how long the rabbit has stood still, and `twitch` when in that time an ear moves.
// `nibble` and `binky` are what is left of them.
const newLife = () => ({still:0, twitch:1+3*Math.random(), side:0, nibble:0, binky:0, antic:null});

// Moves the parts of a rabbit after its body has been placed. Only for show: the rules know nothing of it.
function enliven(body, dt, stirred) {
  const {life,joints} = body.userData, costume = body.getObjectByName('costume');
  if (joints[1]?.costume !== costume) joints.splice(1,1,...costume ? [{costume,...joint(costume)}] : []);
  life.nibble = Math.max(0,life.nibble-dt);
  life.binky = Math.max(0,life.binky-dt);
  if (stirred || life.nibble || life.binky) Object.assign(life,{still:0,twitch:1+3*Math.random()});
  else life.still += dt;
  if (life.still>life.twitch+twitchTime) Object.assign(life,{twitch:life.still+2+4*Math.random(),side:Math.floor(2*Math.random())});
  const grooming = life.still<groomAfter ? 0 : (life.still-groomAfter)%(groomTime+groomRest);
  life.antic = life.binky ? 'binky' : life.nibble ? 'nibble' : grooming && grooming<groomTime ? 'groom'
    : life.still>life.twitch ? 'twitch' : null;

  let pitch = 0, yaw = 0, roll = 0, reach = 0, rub = 0, tuck = 0;
  const flare = [0,0];
  body.rotation.z = 0;
  if (life.antic === 'binky') {
    // Two jumps, twisting the hips one way and the head the other, and then the reverse.
    const phase = 2*Math.PI*(1-life.binky/binkyTime), twist = Math.sin(phase), up = Math.abs(twist);
    body.position.y += .34*up;
    body.rotateY(.7*twist);
    body.rotateX(-.3*Math.sin(2*phase));
    body.rotateZ(.45*twist);
    yaw = -.8*twist;
    tuck = .7*up;
    flare.fill(1.1*up);
  } else if (life.antic === 'nibble') {
    const phase = 1-life.nibble/nibbleTime;
    pitch = .5*Math.sin(Math.PI*phase)+.09*Math.sin(8*Math.PI*phase);
  } else if (life.antic === 'groom') {
    const ease = Math.min(1,grooming/.35,(groomTime-grooming)/.35);
    body.rotateX(-.3*ease);
    pitch = ease*(.38+.09*Math.sin(9*grooming));
    roll = ease*.12*Math.sin(4.5*grooming);
    reach = ease;
    rub = ease*.13*Math.sin(9*grooming);
  } else if (life.antic === 'twitch') {
    const phase = (life.still-life.twitch)/twitchTime;
    flare[life.side] = .55*Math.abs(Math.sin(2*Math.PI*phase))*(1-.4*phase);
  }
  for (const {head,ears,paws} of joints) {
    bend(head,pitch,yaw,roll);
    ears.forEach((ear,i) => bend(ear,0,0,(i ? 1 : -1)*flare[i]));
    paws.forEach((paw,i) => bend(paw,-1.1*reach-tuck,0,(i ? .2 : -.2)*reach,.45*reach+(i ? rub : -rub),.85*reach));
  }
}

// A chaser of movement.js by its look in styles.js, about twice the size of a rabbit. It faces +z, as the rabbits do.
function prowler(scene, {fur, patch, eye=0x2a2418, ears, tail, robot}) {
  const body = new T.Group();
  body.name = 'chaser';
  scene.add(body);
  const oval = (color, position, size) => mesh(body,sphere,color,position,size);
  if (robot) {
    mesh(body,cylinder,fur,[0,.45,0],[3,.5,3]);
    oval(patch,[0,.7,0],[2.2,1.3,2.2]);
    mesh(body,cylinder,0x30324a,[0,1.7,-.5],[.08,1.2,.08]);
    oval(eye,[0,2.35,-.5],[.3,.3,.3]);
    oval(eye,[0,.75,1.05],[.7,.4,.3]);
  } else {
    oval(fur,[0,1.25,-.2],[1.5,1.4,2.9]);
    oval(patch,[0,.95,.3],[1.1,.9,1.7]);
    oval(fur,[0,1.95,1.45],[1.35,1.25,1.3]);
    oval(patch,[0,1.75,2],[.75,.6,.6]);
    oval(0x2a2025,[0,1.85,2.3],[.22,.16,.14]);
    for (const side of [-1,1]) {
      oval(eye,[side*.34,2.12,1.98],[.22,.26,.14]);
      const ear = ears === 'floppy' ? oval(patch,[side*.66,1.95,1.4],[.34,.95,.62])
        : mesh(body,cone,fur,[side*.42,2.72,1.4],[.5,.75,.36]);
      ear.rotation.z = ears === 'floppy' ? side*.25 : -side*.2;
      for (const z of [-1.2,.85]) mesh(body,cylinder,fur,[side*.45,.4,z],[.36,.8,.36]);
    }
    const bushy = tail === 'bushy';
    const end = oval(bushy ? fur : patch,[0,bushy ? 1.7 : 2,bushy ? -2.2 : -1.8],bushy ? [.8,.8,1.9] : [.26,1.6,.26]);
    end.rotation.x = bushy ? .5 : -.35;
    if (bushy) oval(0xfff6eb,[0,2.2,-3],[.55,.55,.7]);
  }
  body.scale.setScalar(.2);
  return body;
}

function prize(scene, returning) {
  const group = new T.Group();
  scene.add(group);
  if (returning) {
    mesh(group,box,0xffdd85,[0,0,0],[1.8,1.6,1.8]);
    mesh(group,new T.ConeGeometry(1.9,1.4,4),0xf4512e,[0,1.45,0],[1,1,1]).rotation.y=Math.PI/4;
    mesh(group,box,0x6a3826,[0,-.25,0],[.65,1.1,1.86]);
  } else {
    mesh(group,cone,0xff700d,[0,0,0],[1.28,2.6,1.28]).rotation.z=Math.PI;
    for (const i of [-1,0,1]) mesh(group,sphere,0x399339,[i*.36,1.7,0],[.45,1.35,.4]).rotation.z=-i*.6;
    group.rotation.z = -.36;
  }
  group.scale.setScalar(.32);
  return group;
}

function houseGround({walls},groundAt) {
  if (groundAt.datum !== undefined) return height(Math.min(...walls.map(w => w[4]))+groundAt.datum);
  return groundAt(walls.reduce((sum,w) => sum+x(w[0]),0)/walls.length,
    walls.reduce((sum,w) => sum+z(w[1]),0)/walls.length);
}

// Sample the measured roof triangles in the same coordinates used to draw each house.
function neighborhoodRoofs(houses,groundAt) {
  const roofs = houses.map(({roof,walls}) => {
    const base = Math.min(...walls.map(w => w[4])), offset = houseGround({walls},groundAt);
    const points = [];
    for (let i=0; i<roof.p.length; i+=3)
      points.push([x(roof.p[i]),height(roof.p[i+2]-base)+offset,z(roof.p[i+1])]);
    const faces = [];
    for (let i=0; i<roof.t.length; i+=3) {
      const [a,b,c] = roof.t.slice(i,i+3).map(index => points[index]);
      const area = (b[0]-a[0])*(c[2]-a[2])-(b[2]-a[2])*(c[0]-a[0]);
      if (Math.abs(area)>.0001) faces.push([a,b,c,area]);
    }
    return {faces, west:Math.min(...points.map(p => p[0]))-.3,
      east:Math.max(...points.map(p => p[0]))+.3, north:Math.min(...points.map(p => p[2]))-.3,
      south:Math.max(...points.map(p => p[2]))+.3};
  });
  return ([u,v]) => {
    let top = -Infinity, under = Infinity;
    for (const roof of roofs) {
      if (u<roof.west || u>roof.east || v<roof.north || v>roof.south) continue;
      for (const [a,b,c,area] of roof.faces) {
        const s = ((u-a[0])*(c[2]-a[2])-(v-a[2])*(c[0]-a[0]))/area;
        const t = ((b[0]-a[0])*(v-a[2])-(b[2]-a[2])*(u-a[0]))/area;
        if (s<-.02 || t<-.02 || s+t>1.02) continue;
        const y = a[1]+s*(b[1]-a[1])+t*(c[1]-a[1]);
        top = Math.max(top,y);
        under = Math.min(under,y);
      }
    }
    return Number.isFinite(top) ? {top,under} : null;
  };
}

// What the rabbit cannot walk through in one of the files with houses, trees and hedges.
function solids(data, houses) {
  return {
    trunks: [
      ...data.trees.map(tree => {
        const [a,b,,r,kind] = tree;
        return [x(a),z(b),kind === 'spruce' ? Math.max(.1,height(r)*.022) : kind === 'apple' ? .16 : .33,bareTrunk(tree)];
      }),
      // The posts under a roof without walls.
      ...houses.flatMap(({walls,posts}) => posts.map(([a,b,top]) => [x(a),z(b),.1,height(top-Math.min(...walls.map(w => w[4])))])),
    ],
    hedges: [
      ...data.hedges.flatMap((line,index) => line.slice(1).map(([a,b,,w],i) =>
        ({points:[[x(line[i][0]),z(line[i][1])],[x(a),z(b)]],width:height(Math.max(w,line[i][3])),
          low:index === data.low_hedge,top:height(Math.max(line[i][2],line[i+1][2]))*1.02}))),
      ...data.hedge_blocks.map(({points,height:high}) => ({points:points.map(([a,b]) => [x(a),z(b)]),width:0,top:height(high)*1.02})),
    ],
    footprints: houses.map(h => h.walls.map(([a,b]) => [x(a),z(b)])),
  };
}

// The world's files, and what the rabbit cannot walk through. Needs no WebGL.
export async function loadWorld() {
  const [data,layout,model] = await Promise.all(['neighborhood','interior','house'].map(async name => {
    const response = await fetch(new URL(rabbitHome.folder+name+'.json'+version,import.meta.url));
    if (!response.ok) throw new Error(name);
    return response.json();
  }));
  if (rabbitHome.outline) await fillIn(data);
  const neighbors = data.houses.filter(h => !isHome(h));
  const homeGround = terrainSampler(data.terrain), home = solids(data,neighbors);
  home.hedges.push(...data.obstacles?.bars || []);
  home.trunks.push(...data.obstacles?.poles || []);
  homeGround.datum = data.terrain?.datum;
  const town = openTown({homeGround,home,hedges:data.hedges,solids,roofsOf:neighborhoodRoofs}), {groundAt} = town;
  const homeRoof = roofSampler(model), otherRoofs = neighborhoodRoofs(neighbors,groundAt);
  const placed = data.placed;
  const collision = findBarriers(layout,model);
  const sites = landmarks(placed,groundAt);
  collision.furniture.push(...gardenObjects(placed),...sites.blocks);
  return {
    sites,data,layout,model,neighbors,hill:gallowsHill(groundAt),
    ...collision,
    ...home,
    town,
    groundAt,
    roofAt: point => {
      const roof = homeRoof(point) || otherRoofs(point) || town.roofAt(point);
      if (!roof) return null;
      const ground = groundAt(...point);
      return {top:roof.top-ground,under:roof.under-ground};
    },
    trampolines: (data.trampolines || []).map(([a,b,across]) => [x(a),z(b),height(across)/2]),
    surfaces: (columns,rows,resolution,floors) => {
      const grid = surfaceGrid(model,box,cylinder,area,columns,rows,resolution,floors,groundAt);
      benchSurfaces(grid.tops,placed.tables,groundAt,columns,resolution);
      return grid;
    },
    // Tops include the pointed stakes some styles have.
    fences: (data.fences || []).map(({line,height:high}) =>
      ({points:line.map(([a,b]) => [x(a),z(b)]),top:height(high)+.2})),
  };
}

export async function createWorld(canvas, {town,sites,data,layout,model,neighbors,hill,barriers,furniture,roofAt,groundAt}) {
  const mobile = window.matchMedia('(any-pointer: coarse)').matches;
  const gl = canvas.getContext('webgl2', {antialias:!mobile, alpha:false});
  if (!gl) return null;
  const renderer = new T.WebGLRenderer({canvas,context:gl,antialias:true});
  const info = gl.getExtension('WEBGL_debug_renderer_info');
  const software = info && /swiftshader|llvmpipe/i.test(gl.getParameter(info.UNMASKED_RENDERER_WEBGL));
  renderer.setPixelRatio(software ? .65 : Math.min(mobile ? 1.25 : 1.5,window.devicePixelRatio));
  renderer.shadowMap.enabled = !software && !mobile;
  renderer.shadowMap.type = T.PCFShadowMap;
  const scene = new T.Scene();
  scene.background = new T.Color();
  scene.fog = new T.Fog(0xffffff,32,93);
  const camera = new T.PerspectiveCamera(51,1,.1,170);
  const sun = new T.DirectionalLight(0xffffff,2.15);
  const skyLight = new T.HemisphereLight(0xffffff,0xffffff,1.78);
  scene.add(sun,sun.target,skyLight);
  sun.castShadow = true;
  sun.shadow.mapSize.set(1024,1024);
  Object.assign(sun.shadow.camera,{left:-32,right:32,top:32,bottom:-32,near:1,far:115});
  sun.shadow.normalBias = .045;
  sun.shadow.bias = -.0004;
  const {updateSites,caravan,landmarks} = sites.draw(scene);
  let wagon;
  const playBoules = petanque(scene,groundAt,data.placed.court);
  const modern = new T.Group();
  scene.add(modern);
  const regularGates = addGarden(modern,groundAt,data.placed);
  let updateGates = regularGates;
  const finishes = houseFinishes(renderer);
  const interior = buildInterior(layout,model,scene,renderer,box,cylinder,finishes,rooms,batch);
  const obstacles = barriers.concat(furniture);
  // Obstacles filed in 4-unit squares: a flower is checked only against those in its own square and the ones around it.
  const squares = new Map(), square = (i,j) => i*100000+j;
  for (const obstacle of obstacles) {
    const k = square(Math.floor(obstacle[0]/4),Math.floor(obstacle[1]/4));
    if (!squares.has(k)) squares.set(k,[]);
    squares.get(k).push(obstacle);
  }
  const blocked = ([pu,pv]) => {
    const i = Math.floor((pu+.5)/4), j = Math.floor((pv+.5)/4);
    for (let di=-1; di<=1; di++) for (let dj=-1; dj<=1; dj++)
      if ((squares.get(square(i+di,j+dj)) || []).some(([u,v]) => Math.hypot(u-pu-.5,v-pv-.5)<1.6)) return true;
    return false;
  };
  const {ground,streets,lights,cherries,cherryTrees} = garden(scene,data,p => interior.inside(p) || interior.paved(p) ||
    (data.trampolines || []).some(([a,b,across]) => Math.hypot(x(a)-p[0]-.5,z(b)-p[1]-.5)<height(across)/2+.9) ||
    blocked(p),groundAt);
  const screens = neighbors.map(h => h.glass ? greenhouse(scene,h,groundAt) : house(scene,h,groundAt,finishes));
  const greenery = buildHedges(scene,data,groundAt);
  const roofs = neighbors.flatMap((h,i) => h.glass ? [] : [{
    points:h.roof.t.map(k => h.roof.p.slice(k*3,k*3+3)),
    base:Math.min(...h.walls.map(w => w[4])),level:screens[i].position.y,
  }]);
  // Where the mountain or the Earth stands: ahead of the rabbit as a game begins.
  const outlook = [-Math.sin(cage.yaw+.5),-Math.cos(cage.yaw+.5)];
  let hedges = greenery;
  const faded = new WeakMap();
  function prepareBoundaries(meshes) {
    for (const mesh of meshes) {
      const material = mesh.material;
      mesh.userData.opaque = material;
      if (!faded.has(material)) faded.set(material,Object.assign(material.clone(),
        {transparent:true,opacity:.18,depthWrite:false,forceSinglePass:true}));
    }
  }
  prepareBoundaries(greenery);
  const outskirts = townscape(scene,town,renderer,{garden,house,greenhouse,finishes,batch,shared:new Set([box,sphere,crown,cylinder,cone])});
  buildFences(modern,data,groundAt);
  buildTrampolines(modern,data,groundAt);
  const clearSpruces = buildSpruces(scene,data.trees.filter(tree => tree[4] === 'spruce'),groundAt);
  const actors = new T.Group();
  scene.add(actors);
  const bunnies = [lop(actors,false),lop(actors,true)];
  const shadow = new T.Mesh(new T.CircleGeometry(1.15,20),
    new T.MeshBasicMaterial({color:0x43260a,transparent:true,opacity:.23}));
  shadow.rotation.x = -Math.PI/2;
  actors.add(shadow);
  const carrots = Array.from({length:9},()=>prize(actors,false));
  const finish = prize(actors,true);
  const flag = new T.Group();
  actors.add(flag);
  mesh(flag,cylinder,0xf9eed6,[0,.86,0],[.07,1.72,.07]);
  mesh(flag,box,0xf44d37,[.37,1.48,0],[.76,.46,.045]);

  const sparks = Array.from({length:12}, () => {
    const spark = new T.Mesh(crown,new T.MeshBasicMaterial());
    actors.add(spark);
    return spark;
  });
  const clods = Array.from({length:10}, () => {
    const clod = new T.Mesh(crown,new T.MeshLambertMaterial());
    clod.visible = false;
    actors.add(clod);
    return clod;
  });
  const marks = new T.Group();
  actors.add(marks);
  const soil = new T.MeshLambertMaterial({color:0x7b5a3c});
  const pit = new T.MeshBasicMaterial({color:0x3d2a1c});
  const disc = new T.CircleGeometry(.5,16).rotateX(-Math.PI/2);
  let burst = null;
  const guests = new Map();
  const lamps = data.lamps.map(([a,b]) => [x(a),z(b)]);
  const surroundings = {data,groundAt,sites:landmarks,batch,lamps,caravan,roofs,cherryTrees,facing:outlook};
  // The fences, trampolines and garden of a style. Returns what moves its gates.
  function yard(parent,stakes,drum,look) {
    buildFences(parent,data,groundAt,stakes);
    buildTrampolines(parent,data,groundAt,drum);
    return addGarden(parent,groundAt,data.placed,look);
  }
  // What stands in for the modern neighborhood in each style, built the first time it is chosen.
  const builders = {
    medieval() {
      const cobbles = buildStreets(scene,renderer,streets,lamps,hill,groundAt,batch,data.placed.gates);
      const village = buildVillage(scene,surroundings);
      const walls = buildHedges(village,data,groundAt,villageBoundaries());
      prepareBoundaries(walls);
      const gates = yard(village,{name:'timber-stakes',colors:[0x875531,0x68401e,0x935930],tip:0xd0985c},
        {name:'hide-lacing',rim:0x68351c,skin:0xca8956,ties:0xffdf98},
        {table:0x783c21,post:0x706256,door:0x82421f,hinges:true});
      cobbles.animate(0,camera);
      return {
        hedges:walls,
        gates,
        rooms:{build:hall.buildHall,finishes:hall.finishes,playground:hall.playground,openTrellis:true},
        animate:cobbles.animate,
        show(on) {
          cobbles.show(on);
          village.visible = on;
          for (const screen of screens) screen.userData.herbs?.(on);
        },
      };
    },
    manga() {
      const anime = buildAnime(scene,surroundings);
      const gates = yard(anime.root,{name:'bamboo-fence',colors:[0xc9b852,0xb5a344,0xdacb6c],tip:0xf4e7a6},
        {name:'drum-studs',rim:0xd42a3c,skin:0xfff2d6,ties:0xffc83d},{table:0xb9683f,post:0x3a2b33,door:0xe2402c});
      const paints = [repaint(cherries,blossom),...screens.map(screen => repaint(screen,joinery))];
      let inked = false;
      return {
        gates,
        rooms:{build:tatami.buildTatami,finishes:tatami.furnishings,playground:tatami.playground},
        animate(now,camera,position,indoors) {
          anime.animate(now,camera,position,indoors);
          followOutlines(camera.position);
        },
        show(on) {
          anime.show(on);
          for (const paint of paints) paint(on);
          setCel(on);
          if (on && !inked) {
            for (const part of scene.children) if (part !== actors) outline(part);
            for (const prop of [...carrots,finish,flag]) outline(prop);
            inked = true;
          }
          if (!on) hideOutlines();
        },
      };
    },
    moon() {
      const random = randomizer(41), natural = scene.children.filter(part => part.isInstancedMesh);
      const base = moon.buildMoon(scene,{...surroundings,random});
      const gates = yard(base.root,{name:'light-fence',colors:[0xf4f3ff,0xc9cce6,0x7f86ad],tip:0x5ef0ff},
        {name:'launch-pad',rim:0xff8a2b,skin:0x262b5c,ties:0x5ef0ff},{table:0xc9cce6,post:0x7f86ad,door:0xff8a2b});
      const swaps = [moon.dustOver(ground,random),moon.rockOver(greenery),repaint(cherries,moon.crystals),
        ...natural.map(part => repaint(part,part.name === 'spruce' ? moon.spires : moon.crystals)),
        ...screens.map(screen => repaint(screen,moon.airlocks))];
      const asphalt = streets.map(material => material.color.getHex());
      return {
        gates,
        rooms:{build:station.buildStation,finishes:station.furnishings,playground:station.playground},
        transport:base.transport,
        animate:base.animate,
        show(on) {
          base.show(on);
          for (const swap of swaps) swap(on);
          streets.forEach((material,i) => material.color.setHex(on ? 0x8d93c4 : asphalt[i]));
        },
      };
    },
  };
  const themes = new Map();
  // The pieces of the town around the rabbit, which the camera has to look past.
  let beside = [];
  const clearView = list => {
    for (const {screens,hedges} of list) {
      for (const screen of screens) screen.visible = true;
      for (const hedge of hedges) hedge.material = hedge.userData.opaque;
    }
  };
  function followTown(position) {
    const made = outskirts.follow(position,style);
    if (made) prepareBoundaries(made.hedges);
    const near = outskirts.near(position);
    clearView(beside.filter(piece => !near.includes(piece)));
    beside = near;
  }
  let style, theme, night = false;
  // The sky and the daylight of the style, or the dark of a level at night. This build of three has no lamps,
  // so the dark is a fog that leaves only what is near to be seen. What the rabbit is after glows through it.
  function light() {
    scene.background.set(night ? 0x0a0e24 : style.sky);
    scene.fog.color.set(night ? 0x0a0e24 : style.fog);
    scene.fog.near = night ? 2 : 32;
    scene.fog.far = night ? 18 : 93;
    sun.intensity = night ? .5 : 2.15;
    skyLight.intensity = night ? .9 : 1.78;
    for (const item of [...carrots,finish,flag]) item.traverse(part => {
      if (!part.material) return;
      // A style may have given it a material of its own that cannot glow.
      part.material.emissive?.copy(part.material.color).multiplyScalar(night ? .7 : 0);
      part.material.fog = !night;
      part.material.needsUpdate = true;
    });
  }
  const prowlers = [];
  // The cars that have been built, by style and name. Each is built when it is needed, and whoever has a car takes one
  // that is free for every picture, so the player's and the others' are the same to draw.
  const garage = new Map();
  function takeCar(car) {
    const key = style.id+' '+car.name, built = garage.get(key) || [];
    garage.set(key,built);
    let free = built.find(({group}) => !group.visible);
    if (!free) {
      free = buildCar(car.name,style.cars[car.name]);
      built.push(free);
      actors.add(free.group);
    }
    free.group.visible = true;
    free.pose(car,stanceOf(car));
    return free;
  }
  const leaveCars = taken => { for (const {group} of taken.splice(0)) group.visible = false; };
  // The car that is driven, as it is in movement.js, and `ridden` as it is drawn. `stanceOf` is how a car stands on the
  // ground, also from there.
  let vehicle = null, ridden = null, stanceOf;
  const own = [];
  function showCars(cars, stance) {
    leaveCars(own);
    stanceOf = stance;
    vehicle = cars.find(({riding}) => riding) || null;
    own.push(...cars.map(takeCar));
    ridden = own[cars.indexOf(vehicle)];
  }
  // Puts a rabbit in the driver's seat with its paws on the wheel. `holder` is what moves it about, if not itself.
  function seat(bunny, {group,driver}, steer, holder = bunny) {
    holder.position.set(...driver).applyEuler(group.rotation).add(group.position);
    bunny.rotation.set(group.rotation.x-.42,group.rotation.y,group.rotation.z,'YXZ');
    for (const {paws} of bunny.userData.joints) paws.forEach((paw,i) => bend(paw,-.5,0,0,.55,.35+.12*(i ? 1 : -1)*steer));
  }
  function setStyle(next) {
    if (style === next) return;
    style = next;
    outskirts.clear();
    outskirts.dress(data,style);
    beside = [];
    finishes.apply(style);
    if (builders[style.id] && !themes.has(style.id)) themes.set(style.id,builders[style.id]());
    theme = themes.get(style.id);
    interior.setTheme(theme?.rooms);
    for (const other of themes.values()) if (other !== theme) other.show(false);
    theme?.show(true);
    lights.visible = modern.visible = !theme;
    for (const site of landmarks) site.model.visible = !theme;
    hedges = theme?.hedges || greenery;
    for (const hedge of greenery) hedge.visible = hedges === greenery;
    updateGates = theme?.gates || regularGates;
    interior.setTransport(style.horseDrawn ? buildTransport : theme?.transport);
    caravan.visible = !theme;
    if (style.horseDrawn && !wagon) {
      wagon = buildTransport(scene,[{kind:'camper',at:[0,0,0],turn:0}]);
      wagon.position.copy(caravan.position);
      wagon.rotation.copy(caravan.rotation);
      wagon.scale.setScalar(1.36);
    }
    if (wagon) wagon.visible = !!style.horseDrawn;
    light();
    sun.color.set(style.sunlight);
    skyLight.color.set(style.ambient);
    skyLight.groundColor.set(style.bounce);
    soil.color.setHex(style.soil ?? 0x7b5a3c);
    for (const body of bunnies) dressRabbit(body,style);
    for (const guest of guests.values()) dressRabbit(guest.body,style);
    actors.remove(...prowlers.splice(0));
  }
  setStyle(styles[0]);

  // What one of the player's rabbits wears: a list from wardrobe.js. It may still sit where it last hid.
  function setWear(dark, items) {
    const hider = guests.get('hider');
    for (const body of [bunnies[Number(dark)],...hider?.dark === dark ? [hider.body] : []]) {
      body.userData.wear = items;
      dressRabbit(body,style);
    }
  }
  // Draws one of the player's rabbits in what it wears on a 2D canvas, from the front and a little to the side.
  // It sits still in a scene of its own, and the page has to be showing something other than the world.
  let studio;
  function portrait(picture, dark) {
    if (!studio) {
      studio = {scene:new T.Scene(),camera:new T.PerspectiveCamera(25,1,.1,5),sun:new T.DirectionalLight(0xffffff,2.15)};
      studio.sitters = [lop(studio.scene,false),lop(studio.scene,true)];
      studio.scene.background = new T.Color();
      studio.sun.position.set(-1,2,2);
      studio.scene.add(studio.sun,new T.HemisphereLight(0xffffff,0xe6dcc8,1.78));
      studio.camera.position.set(.52,.36,.72);
      studio.camera.lookAt(0,.15,0);
    }
    studio.scene.background.set(style.id === 'moon' ? 0x6f5fc0 : 0xd9efd2);
    studio.sitters.forEach((body,i) => { body.visible = i === Number(dark); });
    const body = studio.sitters[Number(dark)];
    body.userData.wear = bunnies[Number(dark)].userData.wear;
    dressRabbit(body,style);
    // `draw` sets the size back.
    renderer.setSize(picture.clientWidth*2,picture.clientHeight*2,false);
    studio.camera.aspect = picture.clientWidth/picture.clientHeight;
    studio.camera.updateProjectionMatrix();
    renderer.render(studio.scene,studio.camera);
    picture.width = canvas.width;
    picture.height = canvas.height;
    picture.getContext('2d').drawImage(canvas,0,0);
  }

  // The chasers of a level, as movement.js moves them. One that dozes lies flat, and one on the run bounds.
  function showChasers(chasers, now) {
    chasers.forEach(({at:[u,v],facing,mood},i) => {
      const body = prowlers[i] ||= prowler(actors,style.chaser);
      const pace = mood === 'chase' ? .016 : .008;
      body.visible = true;
      body.position.set(u,groundAt(u,v)+(mood === 'rest' ? 0 : Math.abs(Math.sin(now*pace+i))*(mood === 'chase' ? .1 : .03)),v);
      body.rotation.y = facing;
      body.scale.y = body.scale.x*(mood === 'rest' ? .62+.03*Math.sin(now*.002+i) : 1);
    });
    prowlers.forEach((body,i) => { if (i>=chasers.length) body.visible = false; });
  }

  function nameTag(name) {
    const label = document.createElement('canvas'), context = label.getContext('2d');
    label.width = 256;
    label.height = 64;
    context.font = '700 38px Fredoka, "Trebuchet MS", sans-serif';
    context.textAlign = 'center';
    context.textBaseline = 'middle';
    context.lineWidth = 8;
    context.lineJoin = 'round';
    context.strokeStyle = '#193f36';
    context.fillStyle = '#fff9e7';
    context.strokeText(name,128,34,240);
    context.fillText(name,128,34,240);
    const map = new T.CanvasTexture(label);
    map.colorSpace = T.SRGBColorSpace;
    // This build of three has no sprites: a thin box that is turned to the camera each frame.
    const tag = new T.Mesh(box,new T.MeshBasicMaterial({map,transparent:true,depthWrite:false}));
    tag.scale.set(.64,.16,.001);
    tag.position.y = .34;
    return tag;
  }
  // Another player's car on its way to where it was last heard of. That comes some fifteen times a second and never quite
  // evenly, so it aims to be there a little after the next word is due, and keeps an even speed.
  function followCar(ride, heard, dt) {
    const fresh = !ride || Math.hypot(heard.at[0]-ride.at[0],heard.at[1]-ride.at[1])>4;
    if (fresh) return {...heard,rolled:0,goal:heard,left:0,waited:0};
    ride.waited += dt;
    const {goal} = ride;
    if (heard.at[0] !== goal.at[0] || heard.at[1] !== goal.at[1] || heard.facing !== goal.facing || heard.steer !== goal.steer) {
      ride.left = Math.max(.05,Math.min(.25,1.3*ride.waited));
      ride.goal = heard;
      ride.waited = 0;
    }
    const part = ride.left>dt ? dt/ride.left : 1, turn = heard.facing-ride.facing;
    const [du,dv] = heard.at.map((value,i) => part*(value-ride.at[i]));
    ride.left = Math.max(0,ride.left-dt);
    ride.at = [ride.at[0]+du,ride.at[1]+dv];
    ride.facing += part*Math.atan2(Math.sin(turn),Math.cos(turn));
    ride.steer += part*(heard.steer-ride.steer);
    ride.rolled += du*Math.sin(ride.facing)+dv*Math.cos(ride.facing);
    ride.riding = heard.riding;
    return ride;
  }
  // The other players' rabbits, eased towards where each was last heard from, and the cars they drive or have left.
  function showGuests(others, dt) {
    for (const guest of guests.values()) {
      leaveCars(guest.cars);
      for (const sign of guest.signs) sign.visible = false;
    }
    for (const [id,guest] of guests) {
      if (others.some(other => other.id === id && other.dark === guest.dark)) continue;
      guest.tag.material.map.dispose();
      actors.remove(guest.group,...guest.signs);
      guests.delete(id);
    }
    for (const {id,name,point:[u,v],elevation,dark,cars=[]} of others) {
      let guest = guests.get(id);
      if (!guest) {
        const group = new T.Group(), tag = nameTag(name);
        group.name = 'guest';
        actors.add(group);
        group.add(tag);
        guest = {group,tag,cars:[],signs:[],rides:new Map(),body:lop(group,dark),dark,u,v,y:elevation,facing:0,stride:0};
        // The one that hides is the player's other rabbit. Real guests' clothes are not known here.
        if (id === 'hider') guest.body.userData.wear = bunnies[Number(dark)].userData.wear;
        dressRabbit(guest.body,style);
        // The player's own best run is seen through.
        if (id === 'ghost') guest.body.traverse(part => part.material && Object.assign(part.material,{transparent:true,opacity:.45}));
        guests.set(id,guest);
      }
      guest.rides = new Map(cars.map(car => [car.key,followCar(guest.rides.get(car.key),car,dt)]));
      const rides = [...guest.rides.values()], driven = rides.findIndex(({riding}) => riding);
      guest.cars.push(...rides.map(takeCar));
      // A car that is left somewhere has its owner's name over it, as it looks like the player's own.
      guest.cars.forEach(({group},i) => {
        if (!guest.signs[i]) {
          guest.signs[i] = new T.Mesh(box,guest.tag.material);
          guest.signs[i].scale.copy(guest.tag.scale);
          actors.add(guest.signs[i]);
        }
        const sign = guest.signs[i];
        sign.visible = i !== driven;
        sign.position.copy(group.position);
        sign.position.y += .62;
        sign.quaternion.copy(camera.quaternion);
      });
      if (driven>=0) {
        const {at,facing,steer} = rides[driven];
        // Where it gets out from, and which way it then looks.
        [guest.u,guest.v] = at;
        guest.y = elevation;
        guest.facing = facing;
        enliven(guest.body,dt,true);
        seat(guest.body,guest.cars[driven],steer,guest.group);
        guest.tag.quaternion.copy(camera.quaternion);
        continue;
      }
      const du = u-guest.u, dv = v-guest.v, far = Math.hypot(du,dv), ease = far>4 ? 1 : .25;
      guest.u += du*ease;
      guest.v += dv*ease;
      guest.y += (elevation-guest.y)*ease;
      if (far>.01) {
        guest.facing = Math.atan2(du,dv);
        guest.stride += far*ease*3.1*(style.gait?.pace || 1);
      }
      const hop = far>.01 ? Math.abs(Math.sin(guest.stride))*(style.gait?.lift || .12) : 0;
      guest.group.position.set(guest.u,groundAt(guest.u,guest.v)+.043+guest.y+hop,guest.v);
      guest.tag.quaternion.copy(camera.quaternion);
      guest.body.rotation.set(0,guest.facing,0,'XYZ');
      if (id !== 'ghost') enliven(guest.body,dt,calm.matches || far>.01 || Math.abs(elevation-guest.y)>.01);
    }
  }
  const ray = new T.Raycaster();
  let yaw = cage.yaw, drag, pinch, last, facing = 0, stride = 0;
  // Left drag orbits independently of the angle behind the rabbit.
  let heading = yaw, pitch = 0, zoom = 1, driving = false;
  let firstPerson = false, eyePitch = 0, eyeFov = 70, celebrationUntil = 0, celebrationColor = 0xffffff;
  // `clock` is when the last picture was drawn and `shown` what was in it. `steered` is whether the player has moved since.
  const calm = window.matchMedia('(prefers-reduced-motion: reduce)');
  let clock = 0, shown, steered = false;
  function resetTouches() {
    drag = pinch = null;
    canvas.style.cursor = '';
  }
  canvas.oncontextmenu = event => event.preventDefault();
  canvas.addEventListener('wheel', event => {
    if (event.ctrlKey || event.metaKey) return;
    event.preventDefault();
    magnify(Math.exp(event.deltaY * (event.deltaMode ? 16 : 1) * (firstPerson ? .0007 : .001)));
  }, {passive:false});
  function magnify(factor) {
    if (firstPerson) {
      eyeFov = Math.max(45,Math.min(90,eyeFov*factor));
      camera.fov = eyeFov;
      camera.updateProjectionMatrix();
    } else zoom = Math.max(.65,Math.min(2.4,zoom*factor));
  }
  // Radians to the right and down.
  function look(right, down) {
    yaw -= right;
    if (firstPerson) eyePitch = Math.max(-1.3,Math.min(1.3,eyePitch-down));
    else pitch = Math.max(-.24,Math.min(.65,pitch+down));
  }
  const span = () => Math.max(1,Math.hypot(pinch.x-drag.x,pinch.y-drag.y));
  canvas.onpointerdown = event => {
    if (drag && !drag.mouse && !pinch && event.pointerType !== 'mouse') {
      canvas.setPointerCapture(event.pointerId);
      pinch = {id:event.pointerId,x:event.clientX,y:event.clientY};
      pinch.span = span();
      return;
    }
    if (drag || (event.button !== 0 && event.button !== 2)) return;
    canvas.setPointerCapture(event.pointerId);
    drag = {id:event.pointerId,x:event.clientX,y:event.clientY,buttons:event.buttons,
      mouse:event.pointerType === 'mouse'};
    if (drag.mouse) canvas.style.cursor = 'none';
    if (drag.buttons & 2) heading = yaw;
  };
  canvas.onpointermove = event => {
    if (pinch && (event.pointerId === pinch.id || event.pointerId === drag.id)) {
      const finger = event.pointerId === pinch.id ? pinch : drag;
      finger.x = event.clientX;
      finger.y = event.clientY;
      const apart = span();
      magnify(pinch.span/apart);
      pinch.span = apart;
      return;
    }
    if (drag?.id !== event.pointerId) return;
    // The second mouse button sends pointermove while the first is down.
    drag.buttons = event.buttons;
    const dx = event.clientX-drag.x, dy = event.clientY-drag.y;
    drag.x = event.clientX;
    drag.y = event.clientY;
    look(dx*(drag.mouse ? .005 : .009),dy*(firstPerson || drag.mouse ? .004 : .006));
    if (firstPerson || !drag.mouse || (drag.buttons & 2)) heading = yaw;
  };
  canvas.onpointerup = canvas.onpointercancel = canvas.onlostpointercapture = event => {
    if (pinch?.id === event.pointerId) pinch = null;
    else if (drag?.id !== event.pointerId) return;
    else if (pinch) {
      // The finger still down carries on looking around.
      Object.assign(drag,{id:pinch.id,x:pinch.x,y:pinch.y});
      pinch = null;
    } else resetTouches();
  };

  // For scripts/draw_map.js, which draws the 2D map, and for editor.js.
  const stage = {scene,camera,renderer,sun,actors,ground,roof:interior.roof,data,stands:outskirts.has};
  // The world from above and without a rabbit, for editor.js, from wherever it placed the camera: the pieces of the town
  // within `reach` of a point, with shadows as far as `shade`. Says whether another piece was built.
  let shaded = '';
  function overlook(now, point, reach, shade) {
    const width = canvas.clientWidth, h = canvas.clientHeight, ratio = renderer.getPixelRatio();
    if (Math.floor(width*ratio) !== canvas.width || Math.floor(h*ratio) !== canvas.height) renderer.setSize(width,h,false);
    actors.visible = false;
    const made = outskirts.follow(point,style,reach);
    // So many pieces take long to draw, and nothing that moves here casts a shadow worth drawing them twice for.
    const wide = 2**(Math.ceil(Math.log2(shade/32)*2)/2), [u,v] = point.map(value => Math.round(value/8)*8);
    const casting = [u,v,wide,style.id].join();
    renderer.shadowMap.autoUpdate = false;
    if (made || casting !== shaded) {
      const terrain = groundAt(u,v), {shadow} = sun, side = 32*wide;
      shaded = casting;
      renderer.shadowMap.needsUpdate = true;
      sun.position.set(u-24*wide,terrain+42*wide,v+16*wide);
      sun.target.position.set(u,terrain,v);
      Object.assign(shadow.camera,{left:-side,right:side,top:side,bottom:-side,far:115*wide});
      shadow.camera.updateProjectionMatrix();
    }
    // As if indoors, where nothing drifts in the air.
    theme?.animate(now,camera,point,true);
    renderer.render(scene,camera);
    return !!made;
  }
  function draw(now, position, dark, targets, powered, elevation, floor, others = [], flying = false) {
    const [u,v] = position, terrain = groundAt(u,v);
    const width = canvas.clientWidth, h = canvas.clientHeight;
    if (!width || !h) return;
    if (Math.floor(width * renderer.getPixelRatio()) !== canvas.width || Math.floor(h * renderer.getPixelRatio()) !== canvas.height) {
      renderer.setSize(width,h,false);
      camera.aspect = width/h;
      camera.updateProjectionMatrix();
    }
    const dt = Math.max(0,Math.min(.12,(now-clock)/1000));
    clock = now;
    shown = [...arguments];
    followTown(position);
    updateGates(position);
    updateSites(position);
    interior.updateDoors(position);
    showGuests(others,dt);
    const roof = roofAt(position);
    // Above the eaves: on the roof, or on the way there from the trampoline.
    const aloft = flying || (roof ? elevation>=roof.top-.2 : elevation>3.2);
    const indoors = !aloft && interior.inside(position);
    const distance = last ? Math.hypot(u-last[0],v-last[1]) : 0;
    const riding = !!vehicle?.riding;
    if (riding) facing = vehicle.facing;
    else if (driving) facing = heading + Math.PI;
    if (distance > .001 && !riding) {
      if (!driving) facing = Math.atan2(u-last[0],v-last[1]);
      stride += distance*3.1*(style.gait?.pace || 1);
    }
    last = position;
    const bunny = bunnies[Number(dark)];
    bunnies[0].visible = !firstPerson && !dark;
    bunnies[1].visible = !firstPerson && dark;
    shadow.visible = !firstPerson && !flying && !riding;
    shadow.scale.setScalar(.08);
    shadow.position.set(u,terrain+floor+.076,v);
    const hop = !flying && !riding && distance && elevation===floor ? Math.abs(Math.sin(stride))*(style.gait?.lift || .12) : 0;
    bunny.position.set(u,terrain+.043+elevation+hop,v);
    bunny.rotation.order = 'XYZ';
    bunny.rotation.y = facing;
    const digging = burst && now-burst.start<500 ? (now-burst.start)/500 : -1;
    bunny.rotation.x = flying ? (distance ? .16 : 0) : digging>=0 ? .3+.12*Math.sin(now*.04) : distance ? -.14*Math.sin(stride*2) : 0;
    bunny.scale.y = bunny.scale.x*(1+.018*Math.sin(now*.004));
    enliven(bunny,dt,calm.matches || steered || riding || !!distance || flying || elevation!==floor || digging>=0);
    if (riding) seat(bunny,ridden,vehicle.steer);
    steered = false;
    clods.forEach((clod,i) => {
      clod.visible = digging>=0;
      if (!clod.visible) return;
      const reach = .1+digging*(.22+.03*(i%4));
      clod.position.set(burst.u+Math.cos(i*2.4)*reach,
        burst.y+.04+digging*(1-digging)*(.7+.12*(i%3)),burst.v+Math.sin(i*2.4)*reach);
      clod.scale.setScalar(.075-.03*digging);
    });
    carrots.forEach((item,i) => {
      const target = targets[i];
      item.visible = !!target && !target.returning;
      if (item.visible) {
        const [a,b,up=0] = target.point;
        item.position.set(a,groundAt(a,b)+up+.67+.08*Math.sin(now*.004+i),b);
        item.rotation.y = now*.002;
      }
    });
    flag.visible = !!targets[0]?.picnic;
    if (flag.visible) {
      flag.position.set(targets[0].point[0],groundAt(...targets[0].point),targets[0].point[1]);
      flag.rotation.y = yaw;
    }
    sparks.forEach((spark,i) => {
      const celebrating = now < celebrationUntil;
      spark.visible = (powered || celebrating) && !firstPerson;
      if (!spark.visible) return;
      const phase = (now/850 + i/12)%1;
      spark.material.color.setHex(celebrating ? celebrationColor : dark ? 0xffc954 : 0x94f8ff);
      spark.scale.setScalar(.035+.055*(1-phase));
      if (dark && !celebrating) {
        const side = i%2 ? .14 : -.14;
        spark.position.set(u+side*Math.cos(facing)-phase*Math.sin(facing),terrain+elevation+.15+.12*phase,
          v-side*Math.sin(facing)-phase*Math.cos(facing));
      } else {
        const r = .3 + (1-phase)*.75;
        spark.position.set(u+Math.cos(i*2.4)*r,terrain+elevation+.16+.3*phase,v+Math.sin(i*2.4)*r);
      }
    });
    finish.visible = !!targets[0]?.returning && !flag.visible;
    if (finish.visible) finish.position.set(targets[0].point[0],groundAt(...targets[0].point)+.8+.08*Math.sin(now*.004),targets[0].point[1]);
    for (const mark of marks.children) mark.position.y = groundAt(mark.position.x,mark.position.z)+mark.userData.rise;
    sun.position.set(u-24,terrain+42,v+16);
    sun.target.position.set(u,terrain,v);
    if (firstPerson) {
      // Follow deliberate jumps without bouncing the view on every stride.
      camera.position.set(u,terrain+.19+elevation,v);
      // From the driver's seat, over the steering wheel.
      if (riding) {
        const {group,driver:[right,up,ahead]} = ridden;
        camera.position.set(right,up+.23,ahead-.06).applyEuler(group.rotation).add(group.position);
      }
      camera.rotation.set(eyePitch,yaw,0,'YXZ');
    } else {
      followRabbit(u,v,indoors,elevation,aloft,terrain,flying);
    }
    for (const clear of [clearSpruces,...beside.map(piece => piece.clearSpruces)])
      clear([u,v],[camera.position.x,camera.position.z]);
    theme?.animate(now,camera,position,indoors);
    renderer.render(scene,camera);
  }

  function followRabbit(u,v,indoors,elevation,aloft,terrain,flying) {
    const forward = new T.Vector3(Math.sin(yaw),0,Math.cos(yaw));
    const center = new T.Vector3(u,terrain+.14+elevation,v);
    // Pull back gradually as the rabbit clears the opening onto the lawn.
    const cageView = aloft ? 0 : Math.max(0,1-cage.distance(u,v,elevation)/3);
    const range = indoors ? Math.min(zoom,1.3) : zoom;
    const angle = Math.min(1.42,(flying ? .63 : indoors ? .44 : .42) + pitch + cageView*.76);
    const distanceToCamera = cageView*2.35*Math.min(1.16,zoom) + (1-cageView)*(indoors ? 2.32 : 3.02)*range;
    camera.position.copy(center).addScaledVector(forward,distanceToCamera*Math.cos(angle));

    // Keep the camera on the rabbit's side of any wall it backs up against.
    for (const [x,z,w,d,angle] of aloft ? [] : elevation ? barriers : obstacles) {
      if (Math.abs(u-x)>w+d+distanceToCamera || Math.abs(v-z)>w+d+distanceToCamera) continue;
      const c = Math.cos(angle), s = Math.sin(angle);
      const dx = camera.position.x-u, dz = camera.position.z-v;
      let start = 0, end = 1;
      for (const [offset,slope,radius] of [
        [(u-x)*c-(v-z)*s,dx*c-dz*s,w/2+.03],
        [(u-x)*s+(v-z)*c,dx*s+dz*c,d/2+.03],
      ]) {
        if (Math.abs(slope)<.00001) {
          if (Math.abs(offset)>radius) end = -1;
        } else {
          const a = (-radius-offset)/slope, b = (radius-offset)/slope;
          start = Math.max(start,Math.min(a,b));
          end = Math.min(end,Math.max(a,b));
        }
      }
      if (start<=end) {
        camera.position.x = u + dx*Math.max(0,start-.06);
        camera.position.z = v + dz*Math.max(0,start-.06);
      }
    }
    const setback = Math.hypot(camera.position.x-u,camera.position.z-v);
    camera.position.y = center.y + distanceToCamera*Math.sin(angle);
    camera.position.y += Math.max(0,1.3-setback)*.72*(1-cageView);
    if (indoors || cageView>0) camera.position.y = Math.min(terrain+3.05,camera.position.y);
    if (aloft) {
      // The roof may rise behind the rabbit.
      const behind = roofAt([camera.position.x,camera.position.z]);
      if (behind) camera.position.y = Math.max(camera.position.y,groundAt(camera.position.x,camera.position.z)+behind.top+.7);
    }
    if (!indoors && cageView===0) camera.position.y = Math.max(camera.position.y,groundAt(camera.position.x,camera.position.z)+.3);
    const ahead = cageView*.35 + (1-cageView)*Math.min(.95,setback*.5+.05);
    camera.lookAt(center.clone().addScaledVector(forward,-ahead));
    const sight = camera.position.clone().sub(center);
    ray.set(center,sight.normalize());
    ray.far = center.distanceTo(camera.position);
    for (const screen of screens.concat(...beside.map(piece => piece.screens))) {
      screen.visible = !ray.intersectObject(screen).length;
    }
    // A hidden hedge looks like a passage. Keep its silhouette around the rabbit.
    for (const hedge of hedges.concat(...beside.map(piece => piece.hedges))) {
      const opaque = hedge.userData.opaque;
      hedge.material = ray.intersectObject(hedge).length ? faded.get(opaque) : opaque;
    }
  }

  return {
    ...interior,
    setStyle,
    setWear,
    portrait,
    setNight(on) {
      if (night === on) return;
      night = on;
      light();
    },
    showChasers,
    showCars,
    // Turns the camera in behind the car as it drives, unless the player is looking around with a finger or the mouse.
    follow({facing:ahead,speed}, dt) {
      steered = true;
      driving = false;
      const off = Math.atan2(Math.sin(ahead-Math.PI-yaw),Math.cos(ahead-Math.PI-yaw));
      if (!drag) yaw += off*(1-Math.exp(-(firstPerson ? 12 : Math.min(3.5,Math.abs(speed)))*dt));
      heading = yaw;
    },
    playBoules,
    resetTouches,
    stage,
    draw,
    overlook,
    celebrate(color) {
      celebrationColor = color;
      celebrationUntil = performance.now()+4000;
    },
    // What the player's rabbit is doing of its own accord: 'twitch', 'groom', 'nibble', 'binky' or null.
    get antic() { return bunnies.find(body => body.visible)?.userData.life.antic ?? null; },
    nibble() {
      if (!calm.matches) for (const body of bunnies) body.userData.life.nibble = nibbleTime;
    },
    // Begins the jump for joy at the end of a level, or returns false if it would not be seen.
    binky() {
      if (!shown || firstPerson || calm.matches) return false;
      for (const body of bunnies) Object.assign(body.userData.life,{nibble:0,binky:binkyTime});
      this.celebrate(0xffdc54);
      return true;
    },
    // Draws the last picture of a level again, with the rabbit turning to the camera, until the celebration is over.
    encore(now) {
      if (!shown) return false;
      const [before,position,dark,,,elevation,floor,others,,...rest] = shown;
      const dt = Math.max(0,Math.min(.12,(now-before)/1000)), turn = yaw-facing;
      driving = false;
      facing += Math.atan2(Math.sin(turn),Math.cos(turn))*(1-Math.exp(-7*dt));
      draw(now,position,dark,[],false,Math.max(floor,elevation-6*dt),floor,
        others?.filter(other => other.id !== 'ghost'),false,...rest);
      return performance.now()<celebrationUntil;
    },
    // Each site is {point, floor, open, mound}: an unopened mound is a heap of soil, an opened site a hole.
    markDigs(sites) {
      marks.clear();
      for (const {point:[u,v],floor,open,mound} of sites) {
        if (!open && !mound) continue;
        const mark = new T.Mesh(open ? disc : sphere,open ? pit : soil);
        const wide = open ? (mound ? .44 : .3) : .56;
        mark.position.set(u,0,v);
        // Its height is set as it is drawn, since the ground in town may not have loaded yet.
        mark.userData.rise = floor+(open ? .02 : 0);
        mark.scale.set(wide,open ? 1 : .3,wide);
        mark.name = open ? 'dig-hole' : 'dig-mound';
        marks.add(mark);
      }
    },
    scatter([u,v], y, sandy) {
      burst = {u,v,y,start:performance.now()};
      for (const clod of clods) clod.material.color.setHex(style.soil ?? (sandy ? 0xc9a868 : 0x7b5a3c));
    },
    togglePerspective() {
      firstPerson = !firstPerson;
      heading = yaw;
      camera.fov = firstPerson ? eyeFov : 51;
      camera.updateProjectionMatrix();
      clearView([{screens,hedges},...beside]);
      return firstPerson;
    },
    // Looks out of the cage, or from one point towards another.
    reset(from, to) {
      playBoules.reset();
      last = shown = null;
      for (const body of bunnies) body.userData.life = newLife();
      celebrationUntil = 0;
      heading = yaw = from ? Math.atan2(from[0]-to[0],from[1]-to[1]) : cage.yaw;
      facing = heading + Math.PI;
      eyePitch = pitch = 0;
      zoom = 1;
    },
    get cameraYaw() { return yaw; },
    get cameraPitch() { return firstPerson ? -eyePitch : pitch; },
    // For the right stick of a gamepad. As with a finger, forward is then where the camera looks.
    look(right, down) {
      look(right,down);
      heading = yaw;
    },
    direction(dx,dy,turn,dt,keyboard) {
      const aiming = drag?.mouse && (drag.buttons & 2);
      steered ||= !!(dx || dy || turn || keyboard);
      driving = keyboard || aiming;
      if (aiming) dx += turn;
      else {
        const rotation = turn*dt*2.8;
        heading -= rotation;
        if (firstPerson || !drag?.mouse) {
          yaw -= rotation;
          const offset = Math.atan2(Math.sin(heading-yaw),Math.cos(heading-yaw));
          if (keyboard) yaw += offset*(1-Math.exp(-12*dt));
          else if (dx || dy) heading = yaw;
        }
      }
      const angle = driving ? heading : yaw;
      return [dx*Math.cos(angle)+dy*Math.sin(angle),dy*Math.cos(angle)-dx*Math.sin(angle)];
    },
  };
}

// The gate posts and the tables with their benches, as [x,z,width,depth,angle,height,y,color].
function gardenObjects({gates,tables}) {
  const parts = [];
  for (const {at:[gx,gz],angle,width,color} of gates) {
    for (const side of [-1,1]) {
      const u = gx+side*width/2*Math.cos(angle), v = gz-side*width/2*Math.sin(angle);
      parts.push([u,v,.16,.16,angle,1.72,0,color],[u,v,.2,.2,angle,.08,1.72,0x353639]);
    }
  }
  for (const [tx,tz,r] of tables) {
    const plank = (u,v,w,d,h,y,color) =>
      parts.push([tx+u*Math.cos(r)+v*Math.sin(r),tz-u*Math.sin(r)+v*Math.cos(r),w,d,r,h,y,color]);
    for (let i=-2; i<=2; i++) plank(0,i*.216,2.7,.207,.09,.94,i%2 ? 0xc68846 : 0xe6a45e);
    for (const side of [-1,1]) {
      for (const v of [.88,1.13]) plank(0,side*v,2.7,.24,.085,.54,0xc98b4d);
      plank(side*.97,0,.14,2.43,.14,.4,0x724629);
      for (const v of [-1,1]) {
        plank(side*.97,v*.88,.14,.14,.41,0,0x724629);
        plank(side*.97,v*.36,.14,.14,.94,0,0x724629);
      }
    }
  }
  return parts;
}

// Draws the gates and tables. The gates swing open as the rabbit comes near.
// `look` repaints them: {table,post,door,hinges}.
function addGarden(scene, groundAt, placed, look) {
  for (const [u,v,w,d,r,h,y,color] of gardenObjects(placed)) {
    const table = placed.tables.find(([a,b]) => Math.hypot(u-a,v-b)<1.9);
    // A table's planks share the level of its middle, even on sloping grass.
    const base = table ? groundAt(table[0],table[1]) : groundAt(u,v);
    mesh(scene,box,look ? (table ? look.table : look.post) : color,[u,base+y+h/2,v],[w,h,d]).rotation.y = r;
  }
  const doors = placed.gates.map(({at:[gx,gz],angle,width,color}) => {
    if (look) color = look.door;
    const frame = new T.Group(), door = new T.Group();
    scene.add(frame);
    frame.position.set(gx,groundAt(gx,gz),gz);
    frame.rotation.y = angle;
    frame.add(door);
    const span = width-.2;
    door.position.x = -span/2;
    for (const y of [.39,1.23]) mesh(door,box,color,[span/2,y,0],[span,.13,.09]);
    const count = Math.ceil(span/.19);
    for (let i=0; i<count; i++) {
      const t = (i+.5)/count, h = 1.36+.15*Math.sin(Math.PI*t);
      mesh(door,box,color,[span*t,.085+h/2,.055],[span/count*.79,h,.07]);
    }
    mesh(door,box,0xf5bd62,[span-.17,1.05,.12],[.15,.09,.09]);
    if (look?.hinges) {
      door.name = 'iron-hinged-gate';
      for (const y of [.39,1.23]) {
        mesh(door,box,0x29232a,[span*.32,y,.05],[span*.64,.112,.184]);
        for (const t of [.06,.28,.58]) mesh(door,sphere,0xf1bd55,[span*t,y,.05],[.061,.061,.215]);
      }
    }
    return door;
  });
  return ([u,v]) => placed.gates.forEach(({at:[gx,gz]},i) => {
    doors[i].rotation.y = Math.max(0,Math.min(1,(4.8-Math.hypot(u-gx,v-gz))/2.2))*Math.PI/2;
  });
}

// A house marked as glass: a greenhouse on its walls, with pots along its sides.
function greenhouse(scene, {walls,roof}, groundAt) {
  const group = new T.Group();
  scene.add(group);
  group.position.y = houseGround({walls},groundAt);
  const base = Math.min(...walls.map(w => w[4]));
  const point = i => [x(roof.p[3*i]),height(roof.p[3*i+2]-base),z(roof.p[3*i+1])];
  const pots = [], plants = [], metal = 0xe6eee8;
  const glass = (vertices,color,opacity) => {
    const pane = surface(group,vertices,color);
    pane.castShadow = false;
    Object.assign(pane.material,{transparent:true,opacity,depthWrite:false});
  };
  const beam = (a,b,width=.078) => {
    const p = new T.Vector3(...a), q = new T.Vector3(...b);
    const bar = mesh(group,box,metal,p.clone().lerp(q,.5).toArray(),[width,p.distanceTo(q),width]);
    bar.quaternion.setFromUnitVectors(new T.Vector3(0,1,0),q.sub(p).normalize());
  };
  const mix = (a,b,t) => a.map((value,i) => value+(b[i]-value)*t);
  const foot = ([u,,v]) => [u,0,v];
  glass(roof.t.flatMap(point),0x92e6f4,.48);
  beam(point(4),point(5),.115);
  for (let i=0; i<4; i++) {
    const a = point(i), b = point((i+1)%4), aa = foot(a), bb = foot(b);
    const end = i%2 === 0, steps = end ? 4 : 7;
    glass([...a,...aa,...b,...aa,...bb,...b],0xb3e9ee,.35);
    beam(a,b,.105);
    beam(aa,bb,.19);
    beam(mix(a,aa,.57),mix(b,bb,.57));
    if (end) {
      const peak = point(4+i/2);
      glass([...a,...b,...peak],0xabdeeb,.46);
      beam(a,peak);
      beam(b,peak);
      beam(mix(a,b,.5),peak);
    }
    for (let k=0; k<steps; k++) {
      const t = k/steps, p = mix(a,b,t);
      beam(foot(p),p);
      if (end) continue;
      beam(p,mix(point(i === 1 ? 4 : 5),point(i === 1 ? 5 : 4),t),.065);
      const [u,,v] = mix(mix(a,b,t+.065),mix(point(4),point(5),.5),.34);
      pots.push([0xba6746,[u,.33,v],[.6,.68,.6]]);
      for (let j=0; j<3; j++)
        plants.push([j === 1 ? 0x509131 : 0x77b631,[u+.18*Math.cos(j*2),.86+j*.21,v+.18*Math.sin(j*2)],[.62,.65,.62]]);
    }
  }
  const frame = group.children.slice();
  group.userData.herbs = enabled => {
    for (const part of frame) {
      if (part.material.transparent) part.visible = !enabled;
      else part.material.color.set(enabled ? 0x78441e : metal);
    }
  };
  batch(group,cylinder,pots);
  batch(group,crown,plants);
  return group;
}

// The pétanque court with five boules and a ring to roll the red-and-grey one into.
function petanque(scene, groundAt, court) {
  const rails = [], specks = [];
  const mix = (a,b,t) => a.map((n,i) => n+t*(b[i]-n));
  for (let i=0; i<4; i++) {
    const a = court[i], b = court[(i+1)%4], length = Math.hypot(a[0]-b[0],a[1]-b[1]), steps = Math.ceil(length/.75);
    for (let j=0; j<steps; j++) {
      const [u,v] = mix(a,b,(j+.5)/steps);
      rails.push([0x96623b,[u,groundAt(u,v)+.044,v],[length/steps+.015,.088,.12],Math.atan2(a[1]-b[1],b[0]-a[0])]);
    }
  }
  batch(scene,box,rails);
  const at = (s,t) => mix(mix(court[0],court[1],s),mix(court[3],court[2],s),t);
  const random = randomizer(812);
  for (let i=0; i<650; i++) {
    const [u,v] = at(random(),random()), d = .025+random()*.04;
    specks.push([i%2 ? 0xc1a478 : 0xffe6af,[u,groundAt(u,v)+.008,v],[d,.016,d],random()*6]);
  }
  batch(scene,box,specks);
  const balls = [];
  for (const [a,b,color] of [[.5,.75,0xe74126],[.6,.74,0x697885],[.38,.73,0x495969],[.5,.78,0xb7bed1],[.37,.68,0x95a3af]]) {
    const [u,v] = at(a,b), d = b === .75 ? .092 : .15;
    const ball = mesh(scene,sphere,color,[u,groundAt(u,v)+d/2+.012,v],[d,d,d]);
    if (d>.1) balls.push({ball,home:[u,v],vx:0,vz:0});
  }
  const [u,v] = at(.5,.12), ring = [];
  for (let i=0; i<36; i++) {
    const a = i*Math.PI/18, p = u+.38*Math.cos(a), q = v+.38*Math.sin(a);
    ring.push([0xef562d,[p,groundAt(p,q)+.021,q],[.072,.022,.038],-a-Math.PI/2]);
  }
  batch(scene,box,ring);
  return boules(balls,[u,v],at,groundAt);
}

// Benches and table tops the rabbit can jump onto. Heights are over the terrain at each cell.
function benchSurfaces(tops, tables, ground, columns, resolution) {
  for (const [tx,tz,r] of tables) {
    const y = ground(tx,tz), c = Math.cos(r), s = Math.sin(r);
    const a = Math.round((tx-area.west)*resolution), b = Math.round((tz-area.north)*resolution);
    for (let i=a-13; i<=a+13; i++) for (let j=b-13; j<=b+13; j++) {
      const u = area.west+i/resolution, v = area.north+j/resolution;
      const along = Math.abs((u-tx)*c-(v-tz)*s), across = Math.abs((u-tx)*s+(v-tz)*c);
      if (along>1.44 || across>1.35) continue;
      tops[j*columns+i] = (across<.65 ? 1.03 : .625)+y-ground(u,v);
    }
  }
}

// The stone, football goals, carport, caravan, garage, vegetable beds and chicken coop.
function landmarks(placed, ground) {
  const blocks = [], models = [], moving = [], landmarks = [];
  let caravan;
  const white = 0xfff9ea, steel = 0x535e66, oak = 0xad733c, red = 0xb8442c, black = 0x373338;
  function model([mx,mz], r) {
    const c = Math.cos(r), s = Math.sin(r), base = ground(mx,mz);
    const point = (u,v) => [mx+c*u+s*v,mz-s*u+c*v];
    const floor = (u,v) => ground(...point(u,v))-base;
    const block = (u,v,w,d) => blocks.push([...point(u,v),w,d,r]);
    const parts = [], dots = [], leaves = [], special = [];
    const plank = (u,y,v,w,h,d,color,angle=0) => parts.push([color,[u,y,v],[w,h,d],angle]);
    const round = (u,y,v,w,h,d,color) => dots.push([color,[u,y,v],[w,h,d]]);
    const post = (u,v,top,w,color) => {
      const bottom = floor(u,v)-.08;
      plank(u,(bottom+top)/2,v,w,top-bottom,w,color);
    };
    models.push(scene => {
      const group = new T.Group();
      group.position.set(mx,base,mz);
      group.rotation.y = r;
      scene.add(group);
      batch(group,box,parts);
      batch(group,sphere,dots);
      batch(group,crown,leaves);
      for (const draw of special) draw(group);
    });
    return {point,floor,block,plank,round,post,leaves,special:draw => special.push(draw)};
  }
  function footprint([a,b,c,d]) {
    const dist = (p,q) => Math.hypot(p[0]-q[0],p[1]-q[1]);
    const middle = [0,1].map(k => (a[k]+b[k]+c[k]+d[k])/4);
    const angle = Math.atan2(a[1]-b[1]+d[1]-c[1],b[0]-a[0]+c[0]-d[0]);
    return {...model(middle,angle),w:(dist(a,b)+dist(d,c))/2,d:(dist(a,d)+dist(b,c))/2,middle};
  }
  {
    const {block,special} = model(placed.stone,1.16);
    block(0,0,2.25,1.35);
    special(group => {
      const stone = mesh(group,new T.DodecahedronGeometry(.5,1),0x9a9084,[0,.72,0],[2.67,2.28,1.72]);
      stone.material.flatShading = true;
      const canvas = document.createElement('canvas');
      canvas.width = 768;
      canvas.height = 352;
      const context = canvas.getContext('2d');
      context.textAlign = 'center';
      context.fillStyle = '#efe3c9';
      context.fillRect(0,0,768,352);
      context.strokeStyle = '#514738';
      context.lineWidth = 7;
      context.strokeRect(14,14,740,324);
      context.fillStyle = '#312f2d';
      context.font = 'bold 127px Georgia,serif';
      const [name,number] = rabbitHome.stone;
      context.fillText(name,384,146,682);
      context.font = 'bold 180px Georgia,serif';
      context.fillText(number,384,305);
      const texture = new T.CanvasTexture(canvas);
      texture.colorSpace = T.SRGBColorSpace;
      mesh(group,box,white,[0,.91,.85],[1.84,.85,.055]).material.map = texture;
    });
  }
  // Each goal faces the other.
  placed.goals.forEach(([gx,gz],k) => {
    const [ox,oz] = placed.goals[1-k];
    const {block,post,plank,special} = model([gx,gz],Math.atan2(ox-gx,oz-gz));
    const w = 2.35, h = 2.49, d = 1.38;
    for (const sign of [-1,1]) {
      post(w*sign,0,h,.12,white);
      block(sign*w,-d/2,.12,d);
      plank(sign*w,.05,-d/2,.09,.09,d,white);
    }
    plank(0,h,0,w*2+.12,.13,.13,white);
    plank(0,.05,-d,w*2,.09,.09,white);
    block(0,-d,w*2,.12);
    special(group => {
      landmarks.push({name:'archery',model:group});
      const net = document.createElement('canvas');
      net.width = net.height = 64;
      const context = net.getContext('2d');
      context.fillStyle = '#fff';
      context.fillRect(0,0,5,64);
      context.fillRect(0,0,64,5);
      const map = new T.CanvasTexture(net);
      map.wrapS = map.wrapT = T.RepeatWrapping;
      const vertices = [], uv = [];
      const triangle = (...points) => {
        for (const [px,py,pz,pu,pv] of points) {
          vertices.push(px,py,pz);
          uv.push(pu,pv);
        }
      };
      const left = [-w,h,0,0,12], right = [w,h,0,20,12], back = [-w,0,-d,0,0], corner = [w,0,-d,20,0];
      triangle(left,back,corner,left,corner,right,[-w,0,0,6,0],back,left,[w,0,0,14,0],right,corner);
      const sheet = surface(group,vertices,white);
      sheet.geometry.setAttribute('uv',new T.Float32BufferAttribute(uv,2));
      Object.assign(sheet.material,{map,transparent:true,opacity:.85,depthWrite:false});
      sheet.castShadow = false;
    });
  });
  for (const [corners,open] of [[placed.carport,true],[placed.garage,false]]) {
    const {w,d,middle,post,plank,block,special} = footprint(corners);
    const h = 3.45;
    if (open) {
      for (const side of [-1,1]) {
        for (const v of [-d/2+.24,0,d/2-.24]) {
          const u = side*(w/2-.24);
          post(u,v,h,.22,oak);
          block(u,v,.24,.24);
        }
        plank(side*(w/2-.24),h-.15,0,.26,.3,d,oak);
      }
      for (let v=-d/2; v<=d/2; v+=.84) plank(0,h-.06,v,w,.16,.12,oak);
    } else {
      block(0,0,w,d);
      plank(0,h/2-.16,0,w,h+.32,d,0xb47c5d);
      for (const side of [-1,1]) {
        plank(side*w/2,1.8,0,.12,1.32,3.8,white);
        for (const v of [-1.22,0,1.22]) plank(side*(w/2+.07),1.8,v,.055,1.1,1.1,0x7094a1);
      }
      plank(0,1.52,d/2,w*.81,3.18,.24,white);
      for (let k=0; k<8; k++) plank(0,.18+k*.36,d/2+.11,w*.76,.34,.12,0x67747a);
      plank(0,.68,d/2+.19,.68,.09,.07,black);
    }
    special(group => {
      const site = {name:open ? 'stable' : 'smithy',model:group,w,d};
      landmarks.push(site);
      const roof = new T.Group();
      group.add(roof);
      const beams = [[0x46525b,[0,h+.13,0],[w+.28,.27,d+.36]]];
      for (let u=-w/2; u<=w/2; u+=.48) beams.push([steel,[u,h+.28,0],[.055,.052,d+.36]]);
      batch(roof,box,beams);
      // The carport's roof hides while the rabbit is under it.
      if (open) moving.push(([u,v]) => {
        roof.visible = Math.hypot(u-middle[0],v-middle[1])>5.9;
        for (const cover of site.covers || []) cover.visible = roof.visible;
      });
    });
  }
  {
    const {plank,block,special} = model(placed.caravan,.25);
    special(group => { caravan = group; });
    block(0,0,7.45,3.04);
    plank(0,1.86,0,7.45,2.79,3.04,white);
    plank(0,3.29,0,7.19,.12,2.93,0xe3e6e2);
    plank(.55,3.42,0,1.48,.21,.97,0xaec9d3);
    plank(-4.2,.51,0,1.32,.16,.13,steel);
    for (const side of [-1,1]) {
      const v = side*1.53;
      plank(0,.85,v,7.45,.29,.05,0x527a90);
      plank(0,1.13,v,7.45,.06,.05,0xf5b951);
      for (const u of [-2.27,1.12]) {
        plank(u,2.2,v,1.83,1.16,.09,steel);
        plank(u,2.2,side*1.6,1.66,1,.09,0x779cae);
      }
      plank(3.72*side,2.21,0,.12,1.08,2.17,0x617f96);
      special(group => {
        for (const [r,color,offset] of [[1.03,black,1.48],[.58,0xbac0c3,1.62]])
          mesh(group,cylinder,color,[.36,.51,side*offset],[r,.26,r]).rotation.x = Math.PI/2;
      });
    }
    plank(-.61,1.76,1.56,1.26,2.56,.11,steel);
    plank(-.61,1.76,1.63,1.1,2.42,.09,white);
    plank(-.61,2.33,1.7,.64,.77,.06,0x779cae);
    plank(-.98,1.59,1.7,.19,.09,.08,black);
  }
  {
    const [a,b,c,d] = placed.vegetables;
    const mix = (p,q,t) => p.map((value,i) => value+t*(q[i]-value));
    for (let row=0; row<5; row++) {
      const t = (row+.5)/5, left = mix(a,d,t), right = mix(b,c,t);
      const length = Math.hypot(right[0]-left[0],right[1]-left[1])-.7;
      const {plank,leaves,round,block} = model(mix(left,right,.5),Math.atan2(left[1]-right[1],right[0]-left[0]));
      block(0,0,length,1.12);
      plank(0,.1,0,length,.3,1.14,0x68452d);
      for (const s of [-1,1]) {
        plank(0,.17,.57*s,length,.42,.09,oak);
        plank(s*length/2,.17,0,.1,.42,1.18,oak);
      }
      for (let u=-length/2+.39; u<length/2-.2; u+=.57) {
        for (const v of [-.24,.24]) {
          const y = .42+.05*Math.sin(5*u+row), green = [0x679536,0x52863d,0x90ba41][row%3];
          leaves.push([green,[u,y,v],[.52,.47,.47],u]);
          if (row%2) round(u+.06,y+.19,v,.22,.21,.23,row === 1 ? 0xe4552e : 0xf9b742);
          else leaves.push([0x95c757,[u-.09,y+.13,v],[.36,.27,.39],u]);
        }
      }
    }
  }
  {
    const {w,d,post,block,plank,round,special} = footprint(placed.coop);
    const a = w*.43, b = d*.39;
    for (const s of [-1,1]) {
      for (let k=0; k<=8; k++) post(-a+2*a*k/8,s*b,1.44,.105,oak);
      for (let k=1; k<5; k++) post(s*a,-b+2*b*k/5,1.44,.105,oak);
      for (const y of [.22,.64,1.04,1.34]) {
        plank(0,y,s*b,a*2,.056,.055,oak);
        plank(s*a,y,0,.055,.056,b*2,oak);
      }
      block(0,s*b,a*2,.1);
      block(s*a,0,.1,b*2);
    }
    block(-2.6,-.6,4.35,3.8);
    plank(-2.6,1.86,-.6,4.3,2.61,3.77,red);
    for (const s of [-1,1]) {
      for (const t of [-1,1]) post(-2.6+s*2.08,-.6+t*1.83,3.32,.19,white);
      plank(-2.6,1.93,-.6+s*1.9,1.58,1.2,.09,white);
      for (const k of [-1,1]) plank(-2.6+k*.35,1.93,-.6+s*1.96,.6,.94,.06,0x547581);
      plank(-2.6+2.17*s,1.16,-.6,.09,1.34,1.04,white);
      plank(-2.6+2.22*s,1.14,-.6,.07,1.18,.88,black);
    }
    for (let k=0; k<8; k++) plank(-.27+k*.21,.55-k*.067,-.6,.22,.12,1.14,oak);
    special(group => {
      const panels = new T.Group();
      panels.position.copy(group.position);
      panels.rotation.copy(group.rotation);
      group.parent.add(panels);
      landmarks.push({name:'henhouse',model:panels});
      for (const s of [-1,1]) {
        mesh(panels,box,steel,[-2.6,3.74,-.6+1.06*s],[4.92,.17,2.57]).rotation.x = .47*s;
        const u = -2.6+s*2.15;
        surface(group,[u,3.12,-2.5,u,3.12,1.3,u,4.29,-.6],red);
      }
    });
    // Four hens.
    for (const [u,v,color] of [[2.3,-1.7,white],[3.85,.1,0xe29d4d],[1.14,1.95,white],[.5,-2.3,0xa46236]]) {
      round(u,.45,v,.73,.68,.59,color);
      round(u+.3,.82,v,.43,.45,.43,color);
      round(u+.35,1.05,v,.22,.18,.15,red);
      round(u+.54,.81,v,.21,.11,.11,0xf5b939);
      for (const s of [-1,1]) {
        round(u+.4,.88,v+s*.17,.067,.067,.067,black);
        plank(u,.115,v+s*.1,.046,.24,.046,0xfdac26);
      }
    }
  }
  return {blocks,draw(scene) {
    for (const draw of models) draw(scene);
    return {caravan,landmarks,updateSites(point) { for (const update of moving) update(point); }};
  }};
}

// Rolls the boules the rabbit pushes. Returns true once one stops in the ring.
function boules(balls, target, at, ground) {
  const [tx,tz] = target, [ax,az] = at(.5,0), [bx,bz] = at(.5,1);
  const length = Math.hypot(bx-ax,bz-az), u = (bx-ax)/length, v = (bz-az)/length;
  let won = false;
  const place = (b,px,pz) => b.ball.position.set(px,ground(px,pz)+.087,pz);
  // Sweeps the rabbit's motion in short steps, so even a sprint can hit a boule.
  function tick(start, end, altitude, dt) {
    if (won || dt<=0) return false;
    const dx = end[0]-start[0], dz = end[1]-start[1], dist = Math.hypot(dx,dz);
    const steps = Math.ceil(dt*120), sec = dt/steps;
    for (let i=1; i<=steps; i++) {
      const px = start[0]+dx*i/steps, pz = start[1]+dz*i/steps;
      for (const b of balls) {
        let {x:ballX,z:ballZ} = b.ball.position;
        if (altitude<.15 && Math.hypot(ballX-px,ballZ-pz)<.24 && dist>.0001 && dist<2 && (ballX-px)*dx+(ballZ-pz)*dz>0) {
          let ex = dx/dist, ez = dz/dist;
          const r = Math.hypot(tx-ballX,tz-ballZ);
          // A nearly straight push aims at the ring, forgiving small joystick errors.
          if (r>.01 && ((tx-ballX)*ex+(tz-ballZ)*ez)/r>.94) {
            ex = (tx-ballX)/r;
            ez = (tz-ballZ)/r;
          }
          const speed = Math.min(9,dist/dt*1.5);
          b.vx = ex*speed;
          b.vz = ez*speed;
        }
        const speed = Math.hypot(b.vx,b.vz);
        if (speed<.01) continue;
        ballX += b.vx*sec;
        ballZ += b.vz*sec;
        if (Math.hypot(ballX-tx,ballZ-tz)<.38) {
          won = true;
          place(b,tx,tz);
          b.ball.material.color.setHex(0xffbf22);
          return true;
        }
        // The timber edges bounce a boule back, so it can always be reached.
        for (const [nx,nz,lo,hi] of [[u,v,.26,length-.26],[-v,u,-1.46,1.46]]) {
          const t = (ballX-ax)*nx+(ballZ-az)*nz;
          if (t<lo || t>hi) {
            const offset = Math.max(lo,Math.min(hi,t))-t;
            ballX += nx*offset;
            ballZ += nz*offset;
            const bounce = 1.65*(nx*b.vx+nz*b.vz);
            b.vx -= nx*bounce;
            b.vz -= nz*bounce;
          }
        }
        const drag = Math.max(0,1-2.25*sec/speed);
        b.vx *= drag;
        b.vz *= drag;
        b.ball.rotation.x += b.vz*sec/.075;
        b.ball.rotation.z -= b.vx*sec/.075;
        place(b,ballX,ballZ);
      }
    }
    return false;
  }
  for (const b of balls) b.tint = b.ball.material.color.clone();
  tick.reset = () => {
    won = false;
    for (const b of balls) {
      b.vx = b.vz = 0;
      b.ball.material.color.copy(b.tint);
      place(b,...b.home);
    }
  };
  return tick;
}
