import * as T from './three.module.min.js';

// The neighbourhood's files are in centimetres east and north; a metre is 1.36 world units.
const m = 1.36;
export const x = east => 75 + east*.0136;
export const z = north => 68.2 - north*.0136;
// The town's files count from the middle of the town, and home.js tells where in it the home is.
export const townX = east => x(east-rabbitHome.place[0]);
export const townZ = north => z(north-rabbitHome.place[1]);

// Heights are centimetres relative to the house floor, on the same east/north grid as the map.
export function terrainSampler(terrain) {
  if (!terrain) return () => 0;
  return (u,v) => {
    const fx = ((u-75)/.0136-terrain.west)/terrain.step;
    const fy = (terrain.north-(68.2-v)/.0136)/terrain.step;
    const i = Math.max(0,Math.min(terrain.nx-2,Math.floor(fx)));
    const j = Math.max(0,Math.min(terrain.ny-2,Math.floor(fy)));
    const a = Math.max(0,Math.min(1,fx-i)), b = Math.max(0,Math.min(1,fy-j));
    const k = j*terrain.nx+i, z = terrain.z;
    // Match the triangles of the rendered mesh, including their shared diagonal.
    return .0136*(a+b<=1 ? z[k]*(1-a-b)+z[k+1]*a+z[k+terrain.nx]*b
      : z[k+1]*(1-b)+z[k+terrain.nx]*(1-a)+z[k+terrain.nx+1]*(a+b-1));
  };
}

// `skip` leaves out the squares whose middle it says yes to.
export function buildTerrain(scene, terrain, skip = () => false) {
  if (!terrain) return null;
  const vertices = [], colors = [], indices = [], lawn = new T.Color(0x93c951), color = new T.Color();
  for (let j=0; j<terrain.ny; j++) for (let i=0; i<terrain.nx; i++) {
    const k=j*terrain.nx+i;
    vertices.push(x(terrain.west+i*terrain.step),terrain.z[k]*.0136-.01,z(terrain.north-j*terrain.step));
    color.setHex(terrain.colors[k]).lerp(lawn,.58).toArray(colors,k*3);
    if (i+1<terrain.nx && j+1<terrain.ny
        && !skip(x(terrain.west+(i+.5)*terrain.step),z(terrain.north-(j+.5)*terrain.step)))
      indices.push(k,k+terrain.nx,k+1,k+1,k+terrain.nx,k+terrain.nx+1);
  }
  const geometry = new T.BufferGeometry();
  geometry.setAttribute('position',new T.Float32BufferAttribute(vertices,3));
  geometry.setAttribute('color',new T.Float32BufferAttribute(colors,3));
  geometry.setIndex(indices);
  geometry.computeVertexNormals();
  const mesh = new T.Mesh(geometry,new T.MeshLambertMaterial({vertexColors:true,side:T.DoubleSide}));
  mesh.receiveShadow = true;
  scene.add(mesh);
  return mesh;
}

const random = (i, k = 0) => {
  const v = Math.sin(i*127.1 + k*311.7)*43758.5453;
  return v - Math.floor(v);
};
export {random as noise};

let grit;
function grain() {
  const canvas = document.createElement('canvas'), n = canvas.width = canvas.height = 256;
  const context = canvas.getContext('2d'), pixels = context.createImageData(n,n);
  for (let i=0; i<n*n; i++) {
    const k = 232 + (random(i)-.5)*40;
    pixels.data.set([k,k,k,255],i*4);
  }
  context.putImageData(pixels,0,0);
  const map = new T.CanvasTexture(canvas);
  map.wrapS = map.wrapT = T.RepeatWrapping;
  map.colorSpace = T.SRGBColorSpace;
  return map;
}

export function repeating(canvas) {
  const map = new T.CanvasTexture(canvas);
  map.wrapS = map.wrapT = T.RepeatWrapping;
  map.colorSpace = T.SRGBColorSpace;
  map.anisotropy = 4;
  return map;
}

// Two rows of one tile each, the second moved half a tile in a half bond.
function tiling(half) {
  const canvas = document.createElement('canvas'), context = canvas.getContext('2d');
  canvas.width = 128;
  canvas.height = 256;
  context.fillStyle = '#fff';
  context.fillRect(0,0,128,256);
  context.fillStyle = '#8f8c86';
  context.fillRect(0,0,128,4);
  context.fillRect(0,128,128,4);
  context.fillRect(0,0,4,128);
  context.fillRect(half ? 64 : 0,128,4,128);
  return repeating(canvas);
}

// Fences with wooden posts. The netting is a picture with holes in it.
// With `stakes`, {name,colors,tip}, a row of poles stands in their place.
export function buildFences(scene, {fences = []}, groundAt = () => 0, stakes) {
  for (const {line,posts,height,gap,color} of fences) {
    if (stakes) {
      const poles = [];
      line.slice(1).forEach(([c,d],i) => {
        const [a,b] = line[i], n = Math.ceil(Math.hypot(c-a,d-b)*.0136/.238);
        for (let j=0; j<n; j++) {
          const t = (j+.5)/n;
          poles.push([x(a+t*(c-a)),z(b+t*(d-b)),height*.0136+random(i,j)*.19]);
        }
      });
      const pose = new T.Object3D();
      for (const tip of [false,true]) {
        const geometry = tip ? new T.ConeGeometry(.124,1,6) : new T.CylinderGeometry(.124,.132,1,6);
        const mesh = new T.InstancedMesh(geometry,new T.MeshLambertMaterial(),poles.length);
        mesh.name = stakes.name;
        poles.forEach(([u,v,h],i) => {
          pose.position.set(u,groundAt(u,v)+(tip ? h+.12 : h/2-.04),v);
          pose.scale.y = tip ? .26 : h+.08;
          pose.rotation.y = i*1.72;
          pose.updateMatrix();
          mesh.setMatrixAt(i,pose.matrix);
          mesh.setColorAt(i,new T.Color(tip ? stakes.tip : stakes.colors[i%3]));
        });
        mesh.castShadow = mesh.receiveShadow = true;
        scene.add(mesh);
      }
      continue;
    }
    const h = height*.0136, side = gap*.0136, canvas = document.createElement('canvas');
    canvas.width = canvas.height = 64;
    const context = canvas.getContext('2d');
    context.fillStyle = '#'+new T.Color(color).getHexString();
    context.fillRect(0,0,64,4);
    context.fillRect(0,0,4,64);
    const vertices = [], uv = [];
    line.slice(1).forEach(([c,d],i) => {
      const [a,b] = line[i], length = Math.hypot(c-a,d-b)*.0136/side;
      // Follow the ground between posts too, rather than spanning a slope in one flat panel.
      const steps = Math.max(1,Math.ceil(Math.hypot(c-a,d-b)*.0136/1.5));
      for (let j=0; j<steps; j++) {
        const t=j/steps, q=(j+1)/steps;
        const point = (fraction,up) => [a+(c-a)*fraction,b+(d-b)*fraction,up,length*fraction];
        for (const [east,north,up,along] of [point(t,0),point(q,0),point(q,h),point(t,0),point(q,h),point(t,h)]) {
          vertices.push(x(east),up+groundAt(x(east),z(north)),z(north));
          uv.push(along,up/side);
        }
      }
    });
    const net = shape(scene,vertices,null,new T.MeshLambertMaterial({map:repeating(canvas),
      side:T.DoubleSide,transparent:true,depthWrite:false}),false);
    net.name = 'garden-fence-net';
    net.geometry.setAttribute('uv',new T.Float32BufferAttribute(uv,2));
    const wood = new T.InstancedMesh(new T.BoxGeometry(.14,h+.08,.14).translate(0,(h+.08)/2,0),
      new T.MeshLambertMaterial({color:0xa5814f}),posts.length);
    const place = new T.Object3D();
    posts.forEach(([east,north],i) => {
      place.position.set(x(east),groundAt(x(east),z(north))-.02,z(north));
      place.updateMatrix();
      wood.setMatrixAt(i,place.matrix);
    });
    wood.name = 'garden-fence-posts';
    wood.castShadow = wood.receiveShadow = true;
    scene.add(wood);
  }
}

// `drum` stretches a skin over the frame: {name,rim,skin,ties}.
export function buildTrampolines(scene, {trampolines = [],terrain}, groundAt = () => 0, drum) {
  for (const [east,north,across,high] of trampolines) {
    const r = across*.0068, top = Math.max(2,high)*.0136;
    if (drum) {
      const pose = new T.Object3D();
      const ties = new T.InstancedMesh(new T.BoxGeometry(.85,.055,.063),
        new T.MeshLambertMaterial({color:drum.ties}),72);
      ties.name = drum.name;
      for (let i=0; i<72; i++) {
        const a=i*Math.PI/36, u=x(east)+r*.87*Math.cos(a), v=z(north)+r*.87*Math.sin(a);
        pose.position.set(u,groundAt(u,v)+top+.035,v);
        pose.rotation.y = -a+(i%2 ? .29 : -.29);
        pose.updateMatrix();
        ties.setMatrixAt(i,pose.matrix);
      }
      scene.add(ties);
    }
    [[r,drum?.rim ?? 0x3b82d6,top],[r*.82,drum?.skin ?? 0x2a2d33,top+.01]].forEach(([radius,color,h]) => {
      if (!high) {
        // The sunken trampoline follows the lawn across its full jump radius.
        const center = [x(east),z(north)], points = [];
        const rim = i => [center[0]+radius*Math.cos(i*Math.PI/20),center[1]+radius*Math.sin(i*Math.PI/20)];
        for (let i=0; i<40; i++) points.push(center,rim(i+1),rim(i));
        const vertices = fitToTerrain(points,terrain).flatMap(([u,v]) => [u,groundAt(u,v)+h,v]);
        shape(scene,vertices,null,new T.MeshLambertMaterial({color}),false);
        return;
      }
      const disc = new T.Mesh(new T.CylinderGeometry(radius,radius,h,40),new T.MeshLambertMaterial({color}));
      disc.position.set(x(east),groundAt(x(east),z(north))+h/2,z(north));
      disc.castShadow = disc.receiveShadow = true;
      scene.add(disc);
    });
  }
}

// Vertices are flat lists; colours are one per vertex.
function shape(parent, vertices, colors, material, shadow = true) {
  const geometry = new T.BufferGeometry();
  geometry.setAttribute('position',new T.Float32BufferAttribute(vertices,3));
  if (colors) geometry.setAttribute('color',new T.Float32BufferAttribute(colors.flatMap(c => [c.r,c.g,c.b]),3));
  geometry.computeVertexNormals();
  const mesh = new T.Mesh(geometry,material);
  mesh.castShadow = shadow;
  mesh.receiveShadow = true;
  parent.add(mesh);
  return mesh;
}

// Split a paving polygon at the grid lines and diagonals of the terrain.
// Within each resulting piece, ground height varies linearly.
function fitToTerrain(points, terrain) {
  if (!terrain) return points;
  const left = x(terrain.west), top = z(terrain.north), step = terrain.step*.0136;
  const axes = [
    ([u,v]) => (u-left)/step,
    ([u,v]) => (v-top)/step,
    ([u,v]) => (u-left+v-top)/step,
  ];
  const result = [];
  function cut(polygon, axis) {
    if (axis===axes.length) {
      for (let i=2; i<polygon.length; i++) result.push(polygon[0],polygon[i-1],polygon[i]);
      return;
    }
    const coords = polygon.map(axes[axis]);
    const lo = Math.min(...coords), hi = Math.max(...coords);
    const line = Math.floor((lo+hi)/2+.5);
    if (line<=lo+1e-8 || line>=hi-1e-8) return cut(polygon,axis+1);
    const lower = [], upper = [];
    for (let i=0; i<polygon.length; i++) {
      const j = (i+1)%polygon.length, a = polygon[i], b = polygon[j];
      const start = coords[i]-line, end = coords[j]-line;
      if (start<=0) lower.push(a);
      if (start>=0) upper.push(a);
      if (start*end<0) {
        const t = start/(start-end);
        const point = [a[0]+t*(b[0]-a[0]),a[1]+t*(b[1]-a[1])];
        lower.push(point);
        upper.push(point);
      }
    }
    cut(lower,axis);
    cut(upper,axis);
  }
  for (let i=0; i<points.length; i+=3) cut(points.slice(i,i+3),0);
  return result;
}

// Roads, driveways and terraces. Returns whether a spot lies on one of them.
export function buildPaving(scene, {roads,paving,drains,covers,terrain}, groundAt = () => 0, streets = []) {
  const map = grit ??= grain(), triangles = [];
  // Each layer is drawn over the one before it without fighting for the same depth.
  function lay(points, color, layer, tiles, fixed) {
    const vertices = [], uv = [];
    for (const [u,v] of fitToTerrain(points,terrain)) {
      vertices.push(u,groundAt(u,v)+.004+layer*.004,v);
      if (tiles) {
        const a = (u-x(tiles.from[0]))/.0136, b = (z(tiles.from[1])-v)/.0136;
        const c = Math.cos(tiles.turn), s = Math.sin(tiles.turn);
        uv.push((a*c+b*s)/tiles.size,(b*c-a*s)/tiles.size/2);
      } else uv.push(u/4,v/4);
    }
    const material = new T.MeshLambertMaterial({color,map:tiles ? tiling(tiles.half) : map,side:T.DoubleSide,
      polygonOffset:true,polygonOffsetFactor:-layer,polygonOffsetUnits:-layer*4});
    // Keep the playground sand and wooden decks even when roads change.
    if (!tiles && !fixed && !['#e3dccb','#7a4b38','#6f4a32'].includes(color)) streets.push(material);
    const mesh = shape(scene,vertices,null,material,false);
    mesh.geometry.setAttribute('uv',new T.Float32BufferAttribute(uv,2));
    for (let i=0; i<points.length; i+=3) triangles.push(points.slice(i,i+3));
  }
  for (const [color,points,tiles,{layer = tiles ? 2 : 1,fixed} = {}] of paving)
    lay(points.map(([a,b]) => [x(a),z(b)]),color,layer,tiles,fixed);
  const colors = {road:0x85878a,path:0x9a9890,gravel:0xc9b896};
  const stones = [];
  for (const {kind,triangles:list,kerbs} of roads) {
    if (!list.length) continue;
    const points = [];
    for (let i=0; i<list.length; i+=2) points.push([x(list[i]),z(list[i+1])]);
    lay(points,colors[kind],kind === 'road' ? 3 : 2);
    for (const line of kerbs) {
      for (let i=0; i+3<line.length; i+=2) {
        const a = [x(line[i]),z(line[i+1])], b = [x(line[i+2]),z(line[i+3])];
        const length = Math.hypot(b[0]-a[0],b[1]-a[1]);
        if (length) {
          const low = groundAt(...a), high = groundAt(...b);
          stones.push([(a[0]+b[0])/2,(a[1]+b[1])/2,Math.hypot(length,high-low),
            Math.atan2(a[1]-b[1],b[0]-a[0]),(low+high)/2,Math.atan2(high-low,length)]);
        }
      }
    }
  }
  const pieces = (geometry, color, items) => {
    if (!items.length) return;
    const mesh = new T.InstancedMesh(geometry,new T.MeshLambertMaterial({color}),items.length);
    const piece = new T.Object3D();
    items.forEach(([u,v,length,angle,y=groundAt(u,v),tilt=0],i) => {
      piece.position.set(u,y,v);
      piece.scale.set(length,1,1);
      piece.rotation.set(0,angle,tilt);
      piece.updateMatrix();
      mesh.setMatrixAt(i,piece.matrix);
    });
    mesh.receiveShadow = true;
    scene.add(mesh);
  };
  pieces(new T.BoxGeometry(1,.24,.2),0xc9c6bd,stones);
  pieces(new T.BoxGeometry(.57,.06,.57),0x3a3e41,drains.map(([a,b]) => [x(a),z(b),1,0]));
  pieces(new T.CylinderGeometry(.45,.45,.06,16),0x66696b,covers.map(([a,b]) => [x(a),z(b),1,0]));

  // Each triangle filed under every 8-unit square its bounds touch.
  const buckets = new Map(), key = (i,j) => i*100000+j;
  for (const triangle of triangles) {
    const us = triangle.map(p => Math.floor(p[0]/8)), vs = triangle.map(p => Math.floor(p[1]/8));
    for (let i=Math.min(...us); i<=Math.max(...us); i++) for (let j=Math.min(...vs); j<=Math.max(...vs); j++) {
      if (!buckets.has(key(i,j))) buckets.set(key(i,j),[]);
      buckets.get(key(i,j)).push(triangle);
    }
  }
  return ([u,v]) => (buckets.get(key(Math.floor(u/8),Math.floor(v/8))) || []).some(([a,b,c]) => {
    const side = (p,q) => (q[0]-p[0])*(v-p[1])-(q[1]-p[1])*(u-p[0]);
    const s = [side(a,b),side(b,c),side(c,a)];
    return s.every(n => n>=0) || s.every(n => n<=0);
  });
}

// Clipped hedges in pieces of about six metres, so only the section obscuring the rabbit fades.
export function buildHedges(scene, {hedges,hedge_blocks:blocks}, groundAt = () => 0, boundary) {
  const material = new T.MeshLambertMaterial({vertexColors:true,side:T.DoubleSide});
  const green = [0x4c8f3a,0x5a9e40,0x68ad46,0x78b94c].map(c => new T.Color(c));
  const meshes = [];
  // One colour a facet, like the leafy trees.
  function piece(rows, seed, run) {
    if (boundary) {
      const mesh = boundary(rows,run);
      scene.add(mesh);
      meshes.push(mesh);
      return;
    }
    const vertices = [], colors = [];
    const facet = (a,b,c,key) => {
      const color = green[Math.floor(random(key,seed)*4)];
      vertices.push(...a,...b,...c);
      colors.push(color,color,color);
    };
    for (let i=0; i+1<rows.length; i++) for (let j=0; j+1<rows[i].length; j++) {
      const a = rows[i][j], b = rows[i+1][j], c = rows[i+1][j+1], d = rows[i][j+1], key = i*40+j*2;
      if ((i+j)%2) {
        facet(a,b,c,key);
        facet(a,c,d,key+1);
      } else {
        facet(a,b,d,key);
        facet(b,c,d,key+1);
      }
    }
    for (const row of [rows[0],rows.at(-1)]) {
      const middle = [0,1,2].map(k => (row[2][k]+row.at(-3)[k])/2);
      for (let j=0; j<row.length; j++) facet(row[j],row[(j+1)%row.length],middle,900+j);
    }
    const hedge = shape(scene,vertices,colors,material);
    hedge.name = 'hedge';
    meshes.push(hedge);
  }
  const profile = [[-.49,0],[-.52,.33],[-.51,.66],[-.42,.94],[0,1.02],[.42,.94],[.51,.66],[.52,.33],[.49,0]];
  hedges.forEach((line,n) => {
    const run = line.map(([a,b,h,w]) => [x(a),z(b),h*.0136,w*.0136]);
    const rows = run.map(([u,v,h,w],i) => {
      const a = run[Math.max(0,i-1)], b = run[Math.min(run.length-1,i+1)], length = Math.hypot(b[0]-a[0],b[1]-a[1]) || 1;
      const across = [-(b[1]-a[1])/length,(b[0]-a[0])/length];
      return profile.map(([s,t],j) => {
        const r = .9+.2*random(n*91+i,j);
        const east = u+across[0]*s*w*r, south = v+across[1]*s*w*r;
        const y = t ? groundAt(u,v)+t*h*(t>.5 ? .9+.1*r : 1) : groundAt(east,south)-.08;
        return [east,y,south];
      });
    });
    let start = 0;
    for (let i=1; i<rows.length; i++) {
      const far = Math.hypot(run[i][0]-run[start][0],run[i][1]-run[start][1])>6*m;
      if (!far && i<rows.length-1) continue;
      piece(rows.slice(start,i+1),n*91+start,n);
      start = i;
    }
  });

  // A hedge drawn as an outline is cut across its longest side.
  blocks.forEach(({points,height},n) => {
    const outline = points.map(([a,b]) => [x(a),z(b)]), h = height*.0136;
    const longest = outline.map((p,i) => [p,outline[(i+1)%outline.length]])
      .reduce((a,b) => Math.hypot(a[1][0]-a[0][0],a[1][1]-a[0][1])>Math.hypot(b[1][0]-b[0][0],b[1][1]-b[0][1]) ? a : b);
    const length = Math.hypot(longest[1][0]-longest[0][0],longest[1][1]-longest[0][1]);
    const along = [(longest[1][0]-longest[0][0])/length,(longest[1][1]-longest[0][1])/length];
    const turned = outline.map(([u,v]) => [u*along[0]+v*along[1],v*along[0]-u*along[1]]);
    const ends = turned.map(p => p[0]), low = Math.min(...ends)+.05, high = Math.max(...ends)-.05;
    const count = Math.max(2,Math.round((high-low)/(1.2*m)));
    const rows = [];
    for (let i=0; i<=count; i++) {
      const s = low+(high-low)*i/count, hits = [];
      turned.forEach((p,k) => {
        const q = turned[(k+1)%turned.length];
        if ((p[0]>s) !== (q[0]>s)) hits.push(p[1]+(q[1]-p[1])*(s-p[0])/(q[0]-p[0]));
      });
      if (hits.length<2) continue;
      const a = Math.min(...hits), b = Math.max(...hits);
      rows.push(profile.map(([t,up],j) => {
        const r = .92+.12*random(n*57+i,j+40), c = (a+b)/2+(b-a)*t*.96*r;
        const u=s*along[0]-c*along[1], v=s*along[1]+c*along[0];
        return [u,groundAt(u,v)+(up ? up*h*(up>.5 ? .9+.1*r : 1) : -.08),v];
      }));
    }
    for (let i=0; i+1<rows.length; i+=5) piece(rows.slice(i,i+6),n*57+i+500,n);
  });
  return meshes;
}

// Spruces with drooping tiers. The returned function lifts away those between the camera and the rabbit.
export function buildSpruces(scene, trees, groundAt = () => 0) {
  const tiers = 7, vertices = [], colors = [];
  for (let i=0; i<tiers; i++) {
    const f = i/tiers, radius = .5*(1-f)**.85+.02, h = .3-f*.12, y = .1+f*.74, sides = 10;
    const rim = k => {
      const turn = k%sides/sides*2*Math.PI, r = radius*(.8+.35*random(k%sides,i+1));
      return [Math.cos(turn)*r,y-.035*random(k%sides,i+20),Math.sin(turn)*r];
    };
    for (let k=0; k<sides; k++) {
      vertices.push(0,y+h,0,...rim(k+1),...rim(k));
      colors.push(...[.62,1,.94].map(s => new T.Color(s,s,s)));
    }
  }
  const crown = shape(scene,vertices,colors,new T.MeshLambertMaterial({vertexColors:true,side:T.DoubleSide}));
  scene.remove(crown);
  const trunk = new T.CylinderGeometry(.012,.022,.9,6).translate(0,.45,0);
  const chunks = new Map();
  for (const tree of trees) {
    const key = Math.floor(x(tree[0])/24)*100+Math.floor(z(tree[1])/24);
    if (!chunks.has(key)) chunks.set(key,[]);
    chunks.get(key).push(tree);
  }
  const standing = [], piece = new T.Object3D(), gone = new T.Object3D().matrix.makeScale(0,0,0);
  for (const list of chunks.values()) {
    const crowns = new T.InstancedMesh(crown.geometry,crown.material,list.length);
    const trunks = new T.InstancedMesh(trunk,new T.MeshLambertMaterial({color:0x7a5236}),list.length);
    list.forEach(([a,b,h,c],i) => {
      const u = x(a), v = z(b), wide = c*.0136;
      piece.position.set(u,groundAt(u,v),v);
      piece.rotation.y = random(a,b)*6.28;
      piece.scale.set(wide,h*.0136,wide);
      piece.updateMatrix();
      crowns.setMatrixAt(i,piece.matrix);
      trunks.setMatrixAt(i,piece.matrix);
      crowns.setColorAt(i,new T.Color(0x3f7f46).offsetHSL((random(i,a)-.5)*.04,0,(random(i,b)-.5)*.07));
      standing.push({crowns,i,u,v,radius:wide*.56,matrix:piece.matrix.clone(),hidden:false});
    });
    crowns.name = 'spruce';
    // Measured before any crown is taken away, or the rest of them would be culled with it.
    crowns.computeBoundingSphere();
    crowns.castShadow = crowns.receiveShadow = trunks.castShadow = true;
    scene.add(crowns,trunks);
  }
  return (from, to) => {
    const du = to[0]-from[0], dv = to[1]-from[1], square = du*du+dv*dv || 1;
    for (const tree of standing) {
      const t = Math.max(0,Math.min(1,((tree.u-from[0])*du+(tree.v-from[1])*dv)/square));
      const hidden = Math.hypot(tree.u-from[0]-du*t,tree.v-from[1]-dv*t)<tree.radius;
      if (hidden === tree.hidden) continue;
      tree.hidden = hidden;
      tree.crowns.setMatrixAt(tree.i,hidden ? gone : tree.matrix);
      tree.crowns.instanceMatrix.needsUpdate = true;
    }
  };
}
