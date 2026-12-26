import * as T from "./three.module.min.js";
const {corner,pixel:[left,top],metresPerPixel,bearing:degrees} = rabbitHome.plan;
const bearing = degrees * Math.PI / 180;
const m = 1.36;
const px = metresPerPixel * m;
const cos = Math.cos(bearing), sin = Math.sin(bearing);
const originX = 75 + corner[0]*m, originZ = 68.2 + corner[1]*m;

function plan(u,v) {
  return [originX + px*((u-left)*cos-(v-top)*sin),
          originZ + px*((u-left)*sin+(v-top)*cos)];
}

// The bricks of the outer walls and posts as a texture 1.92 m wide and 24 courses (1.6 m) high: Danish standard bricks,
// 228 × 54 mm with 12 mm joints, in a yellow and red mix.
const BRICK = { w: 1.92, h: 1.6, colors: ["#d9bd93", "#d3b48a", "#dec59d", "#cda882", "#c59c7a", "#d6b78e", "#c9ad8b", "#e2cba6"], joint: "#c6b699" };
function brickTexture(T, renderer) {
  const c = document.createElement("canvas"), k = 1024 / BRICK.w, g = c.getContext("2d");
  c.width = 1024; c.height = Math.round(BRICK.h * k);
  g.fillStyle = BRICK.joint; g.fillRect(0, 0, c.width, c.height);
  let seed = 7;
  const random = () => (seed = seed * 48271 % 2147483647) / 2147483647;
  for (let row = 0; row < 24; row++) for (let i = 0; i < 8; i++) {
    g.fillStyle = BRICK.colors[Math.floor(random() * BRICK.colors.length)];
    const x = (i * 0.24 + (row % 2) * 0.12 + 0.006) * k, y = (row * BRICK.h / 24 + 0.006) * k, w = 0.228 * k, h = (BRICK.h / 24 - 0.012) * k;
    g.fillRect(x, y, w, h); g.fillRect(x - c.width, y, w, h); // the last brick of every other course goes on at the left
  }
  const map = new T.CanvasTexture(c);
  map.wrapS = map.wrapT = T.RepeatWrapping; map.colorSpace = T.SRGBColorSpace;
  map.anisotropy = Math.min(8, renderer.capabilities.getMaxAnisotropy());
  return map;
}

// The house model is in metres from the corner that `plan` in home.js names.
function addGeometry(group, chunks, brick, finishes, roof = false) {
  const geometries = {};
  for (const [kind, data] of Object.entries(chunks)) {
    const geometry = new T.BufferGeometry();
    geometry.setAttribute('position',new T.Float32BufferAttribute(data.positions,3));
    geometry.setIndex(data.indices);
    geometry.computeVertexNormals();
    const options = {side:T.DoubleSide};
    if (kind === 'brick') {
      geometry.setAttribute('uv',new T.Float32BufferAttribute(data.uv,2));
      options.map = brick;
    } else {
      const color = new T.Color();
      const colors = new Float32Array(data.colors.length*3);
      data.colors.forEach((value,i) => color.setHex(value).toArray(colors,i*3));
      geometry.setAttribute('color',new T.Float32BufferAttribute(colors,3));
      options.vertexColors = true;
    }
    const clear = kind==='glass' || kind==='zone';
    if (clear) Object.assign(options,{transparent:true,opacity:kind==='glass'?.45:.12,depthWrite:false});
    const mesh = new T.Mesh(geometry,new T.MeshLambertMaterial(options));
    if (kind === 'brick') finishes.register(mesh,'wall');
    if (roof && kind === 'solid') {
      // Only tile the exported slate faces. Leave skylights, fascia and ceilings alone.
      const slate = 0x59606b;
      let start = 0;
      while (start < data.indices.length) {
        const tiled = data.colors[data.indices[start]] === slate;
        let end = start+3;
        while (end < data.indices.length && (data.colors[data.indices[end]] === slate) === tiled) end+=3;
        geometry.addGroup(start,end-start,tiled ? 1 : 0);
        start = end;
      }
      finishes.register(mesh,'roof',m);
    }
    mesh.castShadow = !clear;
    mesh.receiveShadow = true;
    group.add(mesh);
    geometries[kind] = geometry;
  }
  return geometries;
}

function addFurniture(group, geometry, pieces) {
  const mesh = new T.InstancedMesh(geometry,new T.MeshLambertMaterial(),pieces.length);
  const transform = new T.Object3D().matrix;
  pieces.forEach((piece,i) => {
    mesh.setMatrixAt(i,transform.fromArray(piece,1));
    mesh.setColorAt(i,new T.Color(piece[0]));
  });
  mesh.castShadow = mesh.receiveShadow = true;
  group.add(mesh);
  return mesh;
}

const {run} = rabbitHome;
const spawn = {x:-run.depth/4, z:.74};
const back = run.behind+run.depth/2, right = run.length/2-run.left;
const runCenter = plan(run.pixel[0]+back*m/px,run.pixel[1]+right*m/px);

// The front lid folds back over the rear lid. Spawn under the open half,
// facing the lawn and clear of the middle brick post.
export const cage = {
  home: [runCenter[0]+(cos*spawn.x-sin*spawn.z)*m,runCenter[1]+(sin*spawn.x+cos*spawn.z)*m],
  yaw: Math.PI/2-bearing,
  lid: run.height*m,
  distance(u,v,elevation) {
    const [x,z] = runLocal(u,v);
    return Math.max(0,(Math.abs(x)-run.depth/2)*m,(Math.abs(z)-run.length/2)*m,elevation-.85);
  },
  at([u,v]) {
    const [x,z] = runLocal(u,v);
    const edge = run.depth/2, end = run.length/2;
    if (Math.abs(x)>edge+.08 || Math.abs(z)>end+.08) return null;
    const wall = Math.abs(x)>edge-.12 || Math.abs(z)>end-.12;
    // Guided routes cross the lawn-facing rail away from the brick posts.
    const crossing = x < -edge+.12 && Math.abs(z-spawn.z)<.32;
    return {wall,crossing,covered:x>-.07};
  },
};

function runLocal(u,v) {
  return [((u-runCenter[0])*cos+(v-runCenter[1])*sin)/m,
          ((v-runCenter[1])*cos-(u-runCenter[0])*sin)/m];
}

function runFrame() {
  const frame = new T.Group();
  frame.position.set((runCenter[0]-originX)/m,0,(runCenter[1]-originZ)/m);
  frame.rotation.y = -bearing;
  return frame;
}

function rabbitRun(root,box) {
  const {depth:w,length:d,height:h} = run;
  const frame = runFrame();
  root.add(frame);

  const parts = [], piece = new T.Object3D();
  function beam(x,y,z,width,height,depth,color) {
    piece.position.set(x,y,z);
    piece.scale.set(width,height,depth);
    piece.updateMatrix();
    parts.push([color,...piece.matrix.elements]);
  }
  const rail = .045, lid = .023, top = h-lid;
  const a = (w-rail)/2, b = (d-rail)/2;
  for (const sign of [-1,1]) {
    for (const y of [rail/2,top-rail/2]) {
      beam(a*sign,y,0,rail,rail,d,0xc79962);
      beam(0,y,b*sign,w-2*rail,rail,rail,0xb88955);
    }
    for (const z of [-b,0,b]) {
      beam(sign*a,top/2,z,rail,top-2*rail,rail,0xa67647);
      for (const y of [rail+.03,top-rail-.03]) {
        beam(sign*(a-.025),y,z,.006,.06,.04,0x93979a);
      }
    }
    beam(0,top/2,sign*b,rail,top-2*rail,rail,0xb58450);
  }
  // Stack the folded panel on the rear frame, with hinges along the centre.
  for (const y of [h-lid/2,h+lid/2]) {
    for (const x of [a-.018,.024]) beam(x,y,0,rail,lid,d-.036,0xe0bd87);
    for (const z of [-b+.018,b-.018]) beam(w/4-.009,y,z,w/2-.11,lid,rail,0xdab17a);
  }
  for (const z of [-b+.1,0,b-.1]) beam(0,h,z,.012,.042,.08,0x93979a);
  addFurniture(frame,box,parts);

  // One repeating wire texture keeps the openings transparent at rabbit height.
  const tile = document.createElement('canvas');
  tile.width = tile.height = 32;
  const ctx = tile.getContext('2d');
  ctx.fillStyle = '#646b71';
  ctx.fillRect(0,0,2,32);
  ctx.fillRect(0,0,32,2);
  const map = new T.CanvasTexture(tile);
  map.colorSpace = T.SRGBColorSpace;
  map.wrapS = map.wrapT = T.RepeatWrapping;
  const positions = [], uv = [];
  function panel(x,y,z,dx,dy,dz) {
    for (const [i,j] of [[0,0],[1,0],[1,1],[0,0],[1,1],[0,1]]) {
      positions.push(x+i*dx,y+j*dy,z+(dx ? j : i)*dz);
      uv.push(i*(dx || dz)/.025,j*(dy || dz)/.025);
    }
  }
  for (const x of [-a,a]) panel(x,0,-b,0,top,2*b);
  for (const z of [-b,b]) panel(-a,0,z,2*a,top,0);
  panel(0,h,-b,a,0,2*b);
  const net = new T.BufferGeometry();
  net.setAttribute('position',new T.Float32BufferAttribute(positions,3));
  net.setAttribute('uv',new T.Float32BufferAttribute(uv,2));
  net.computeVertexNormals();
  const wire = new T.Mesh(net,new T.MeshLambertMaterial({map,side:T.DoubleSide,transparent:true,depthWrite:false}));
  frame.add(wire);
}

// Walls and posts stay solid at every height.
export function findBarriers(data, house) {
  // The wall above the doorways, 2.1 metres up, is as solid as the rest.
  const barriers = [], lintels = {height:2.1*m,boxes:[]};
  for (const [vertical,fixed,a,b,kind,outer] of data.walls) {
    const mid = (a+b)/2;
    const [x,z] = vertical ? plan(fixed,mid) : plan(mid,fixed);
    (kind==='door' ? lintels.boxes : barriers).push([x,z,(b-a)*px,(outer?.34:.12)*m,-bearing-(vertical?Math.PI/2:0)]);
  }
  for (const [u,v,w] of house.posts) barriers.push([...plan(u,v),w*m,w*m,-bearing]);
  const furniture = data.furniture.map(([u,v,w,d,angle]) =>
    [...plan(u,v),w*m/100,d*m/100,-bearing-angle*Math.PI/180]);
  // The parked cars and what other styles put in their place, with the height of the roof in the world.
  const cars = data.parked.filter(({kind}) => kind === 'car').map(({at:[u,y,v],turn}) =>
    [originX+u*m,originZ+v*m,4.4*m,1.84*m,turn*Math.PI/180,(y+1.49)*m]);
  return {barriers,lintels,furniture,cars,cage};
}

// The highest and lowest roof face over a point, or null beside the roof.
export function roofSampler(house) {
  const faces = [];
  for (const {positions,indices} of Object.values(house.roof)) {
    for (let i=0; i<indices.length; i+=3) {
      const [a,b,c] = indices.slice(i,i+3).map(j =>
        [originX+positions[j*3]*m,positions[j*3+1]*m,originZ+positions[j*3+2]*m]);
      const area = (b[0]-a[0])*(c[2]-a[2])-(b[2]-a[2])*(c[0]-a[0]);
      if (Math.abs(area)>.0001) faces.push([a,b,c,area]);
    }
  }
  return ([x,z]) => {
    let top = -Infinity, under = Infinity;
    for (const [a,b,c,area] of faces) {
      const s = ((x-a[0])*(c[2]-a[2])-(z-a[2])*(c[0]-a[0]))/area;
      const t = ((b[0]-a[0])*(z-a[2])-(b[2]-a[2])*(x-a[0]))/area;
      // The slack closes the seams between the roof's parts.
      if (s<-.02 || t<-.02 || s+t>1.02) continue;
      const y = a[1]+s*(b[1]-a[1])+t*(c[1]-a[1]);
      top = Math.max(top,y);
      under = Math.min(under,y);
    }
    return top>0 ? {top,under} : null;
  };
}

// Sample the flat faces once, including the spa rim (solid) and water (glass).
// All heights use the same world coordinates as the rendered house.
export function surfaceGrid(house, box, cylinder, area, columns, rows, resolution, floors, groundAt = () => 0) {
  const heights = new Float32Array(columns*rows);
  const a = new T.Vector3(), b = new T.Vector3(), c = new T.Vector3();
  const transform = new T.Object3D().matrix;
  const side = (a,b,x,z) => (b.x-a.x)*(z-a.z)-(b.z-a.z)*(x-a.x);
  function sample(positions, indices, instance, sloped = false, minHeight = -.05, maxHeight = 2.3) {
    if (instance) transform.fromArray(instance,1);
    function vertex(p,i) {
      p.fromArray(positions,indices[i]*3);
      if (instance) p.applyMatrix4(transform);
      const u=originX+p.x*m, v=originZ+p.z*m;
      p.y -= groundAt(u,v)/m;
      p.x = (u-area.west)*resolution;
      p.z = (v-area.north)*resolution;
    }
    for (let i=0; i<indices.length; i+=3) {
      vertex(a,i);
      vertex(b,i+1);
      vertex(c,i+2);
      if (Math.min(a.y,b.y,c.y)<minHeight || Math.max(a.y,b.y,c.y)>maxHeight) continue;
      if (!sloped && (a.y<.07 || Math.abs(a.y-b.y)>.001 || Math.abs(a.y-c.y)>.001)) continue;
      const winding = Math.sign(side(a,b,c.x,c.z));
      if (!winding) continue;
      const area2 = side(a,b,c.x,c.z);
      if (sloped) {
        const dyx = ((b.y-a.y)*(c.z-a.z)-(c.y-a.y)*(b.z-a.z))/area2;
        const dyz = ((b.x-a.x)*(c.y-a.y)-(c.x-a.x)*(b.y-a.y))/area2;
        if (Math.hypot(dyx,dyz)*resolution*m>1.5) continue;
      }
      const right = Math.max(a.x,b.x,c.x), bottom = Math.max(a.z,b.z,c.z);
      for (let z=Math.ceil(Math.min(a.z,b.z,c.z)); z<=bottom; z++) {
        for (let x=Math.ceil(Math.min(a.x,b.x,c.x)); x<=right; x++) {
          const index = z*columns+x;
          const y = sloped ? (a.y + side(a,{x,z},c.x,c.z)/area2*(b.y-a.y) + side(a,b,x,z)/area2*(c.y-a.y))*m : a.y*m;
          if (y>heights[index] && side(a,b,x,z)*winding>=0 &&
              side(b,c,x,z)*winding>=0 && side(c,a,x,z)*winding>=0) {
            heights[index] = y;
          }
        }
      }
    }
  }
  // The spa footprint only outlines its sides. The water fills the open middle.
  sample(house.base.glass.positions,house.base.glass.indices);
  for (let i=0; i<heights.length; i++) {
    if (heights[i] && !floors[i]) floors[i] = heights[i];
  }
  sample(house.base.solid.positions,house.base.solid.indices);
  for (const [kind,geometry] of Object.entries({box,cylinder})) {
    for (const piece of house.furniture[kind]) sample(geometry.attributes.position.array,geometry.index.array,piece);
  }
  const tops = heights.slice();
  heights.fill(0);
  if (house.playSurfaces) sample(house.playSurfaces.positions,house.playSurfaces.indices,null,true);
  // Some slide ends are a little above the ground. Join their low edges to the lawn.
  const edges = heights.slice();
  for (let i=0; i<edges.length; i++) {
    if (!edges[i] || edges[i]>.7) continue;
    const x = i%columns, z = Math.floor(i/columns);
    for (let dz=-5; dz<=5; dz++) for (let dx=-5; dx<=5; dx++) {
      const u=x+dx, v=z+dz;
      if (u<0 || u>=columns || v<0 || v>=rows) continue;
      const j=v*columns+u, y=edges[i]-.7*Math.hypot(dx,dz)/resolution;
      if (!edges[j] && !floors[j] && y>heights[j]) heights[j]=y;
    }
  }
  const play = heights.slice();
  heights.fill(0);
  if (house.caravanSurfaces)
    sample(house.caravanSurfaces.positions,house.caravanSurfaces.indices,null,true,1.5,3);
  const caravan = heights.slice();
  heights.fill(0);
  if (house.boatSurfaces)
    sample(house.boatSurfaces.positions,house.boatSurfaces.indices,null,true,.55,2.3);
  return {tops,play,caravan,boat:heights};
}

export function buildInterior(data, house, scene, renderer, box, cylinder, finishes, {refinish,roomKit}, batch) {
  const root = new T.Group();
  scene.add(root);
  root.position.set(originX,0,originZ);
  root.scale.setScalar(m);
  rabbitRun(root,box);
  const brick = brickTexture(T,renderer);
  const {solid,glass} = addGeometry(root,house.base,brick,finishes);
  // Only the two towers and the greenhouse use the editor palette below.
  const day = solid.attributes.color, panes = glass.index;
  let openTrellis;
  const fitted = new Map();
  function fit({build,finishes:palette,playground}) {
    const indoors = (x,z) => inside([originX+x*m,originZ+z*m]);
    const {colors,positions,indices} = house.base.solid;
    const paint = refinish(day,colors,indoors,positions,palette), color = new T.Color();
    for (const [start,end] of data.sceneryRanges.solid) {
      for (let i=start; i<end; i++) {
        const tint = playground.get(colors[indices[i]]);
        if (tint) color.setHex(tint).toArray(paint.array,indices[i]*3);
      }
    }
    const rooms = roomKit(root,data,px/m,bearing);
    build(rooms,box,cylinder,batch);
    return {
      paint,
      decor:rooms.group,
      furniture:furniture.map(({day,pieces}) => refinish(day,pieces,indoors,undefined,palette)),
    };
  }
  // A theme refits the rooms and repaints the play towers. Without one, everything looks as in the editor.
  function setTheme(theme) {
    if (theme && !fitted.has(theme)) fitted.set(theme,fit(theme));
    const current = fitted.get(theme);
    for (const {decor} of fitted.values()) decor.visible = decor === current?.decor;
    furniture.forEach((item,i) => { item.mesh.instanceColor = current?.furniture[i] || item.day; });
    solid.setAttribute('color',current?.paint || day);
    if (theme?.openTrellis && !openTrellis) {
      const indices = house.base.glass.indices.slice();
      for (const [start,end] of data.sceneryRanges.glass.slice().reverse()) indices.splice(start,end-start);
      glass.setIndex(indices);
      openTrellis = glass.index;
    }
    glass.setIndex(theme?.openTrellis ? openTrellis : panes);
  }
  const original = solid.index;
  const convoys = new Map();
  let withoutVehicles;
  // `build` draws a style's own vehicles in the parking spaces. Without it, the modern ones stand there.
  function setTransport(build) {
    if (build && !withoutVehicles) {
      // Only change rendered triangles. The grid still samples the original data.
      const indices = house.base.solid.indices.slice();
      for (const {start,end} of data.parked.slice().reverse()) indices.splice(start,end-start);
      solid.setIndex(indices);
      withoutVehicles = solid.index;
    }
    if (build && !convoys.has(build)) convoys.set(build,build(root,data.parked));
    for (const [builder,convoy] of convoys) convoy.visible = builder === build;
    solid.setIndex(build ? withoutVehicles : original);
  }
  const roof = new T.Group();
  root.add(roof);
  addGeometry(roof,house.roof,brick,finishes,true);
  const furniture = [[box,house.furniture.box],[cylinder,house.furniture.cylinder]].map(([geometry,pieces]) => {
    const mesh = addFurniture(root,geometry,pieces);
    return {mesh,pieces,day:mesh.instanceColor};
  });

  // Only the moving panels open. The jambs and transoms remain in the wall.
  const doors = house.panels.map(({x,z,yaw,width,parts,port,slide}) => {
    const pivot = new T.Group(), panels = new T.Group();
    root.add(pivot);
    pivot.add(panels);
    // A sliding door: its moving half glides over the fixed half.
    if (slide) {
      addGeometry(panels,parts,brick,finishes);
      return {pivot,x:originX+x*m,z:originZ+z*m,width:width*m,slide};
    }
    const hinge = new T.Vector3(x,port ? 2.2 : 0,z);
    if (!port) {
      hinge.x -= Math.cos(yaw)*width/2;
      hinge.z += Math.sin(yaw)*width/2;
    }
    pivot.position.copy(hinge);
    pivot.rotation.y = yaw;
    panels.rotation.y = -yaw;
    panels.position.copy(hinge).negate().applyAxisAngle(new T.Vector3(0,1,0),-yaw);
    addGeometry(panels,parts,brick,finishes);
    return {pivot,x:originX+x*m,z:originZ+z*m,port,width:width*m,yaw,direction:0};
  });
  function updateDoors([x,z]) {
    for (const door of doors) {
      const d = Math.hypot(x-door.x,z-door.z)-door.width/2;
      const scale = Math.max(0,Math.min(1,(d-1.1)/1.5));
      if (door.slide) door.pivot.position.set(door.slide[0]*(1-scale),0,door.slide[1]*(1-scale));
      else if (door.port) door.pivot.scale.y = Math.max(.001,scale);
      else {
        // Choose the side as the rabbit approaches, and keep it through the doorway.
        if (scale === 1) door.direction = 0;
        else if (!door.direction) {
          const side = (x-door.x)*Math.sin(door.yaw)+(z-door.z)*Math.cos(door.yaw);
          door.direction = side < 0 ? -1 : 1;
        }
        door.pivot.rotation.y = door.yaw + door.direction*(1-scale)*Math.PI/2;
      }
    }
  }

  function toPlan([x,z]) {
    return [left+((x-originX)*cos+(z-originZ)*sin)/px,top+((z-originZ)*cos-(x-originX)*sin)/px];
  }
  function roomAt(point) {
    const [u,v] = toPlan(point);
    return data.rooms.findIndex(([a,b,c,d]) => u>=a && u<=c && v>=b && v<=d);
  }
  const inside = point => roomAt(point) !== -1;
  function paved(point) {
    const [u,v] = toPlan(point);
    return house.areas.some(area => {
      let hit = false;
      for (let i=0,j=area.length-1;i<area.length;j=i++) {
        const [a,b] = area[i], [c,d] = area[j];
        if ((b>v)!==(d>v) && u<(c-a)*(v-b)/(d-b)+a) hit = !hit;
      }
      return hit;
    });
  }
  return {setTheme,setTransport,roomCount:data.rooms.length,roomAt,inside,paved,roof,updateDoors};
}
