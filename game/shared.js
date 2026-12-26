import * as T from './three.module.min.js';

// Every module asks for this one with the page's version, so they all share one copy.
const {x,z,repeating} = await import('./grounds.js'+new URL(import.meta.url).search);

const box = new T.BoxGeometry(), ball = new T.SphereGeometry(.5,10,7);
const cylinder = new T.CylinderGeometry(.5,.5,1,18), point = new T.ConeGeometry(.5,1,6);

const {towers,garden} = rabbitHome;
export const {flagpole} = rabbitHome;
// Spots beside the garden paths. The first two are next to the engraved stone.
export const pathside = ({stone:[u,v]}) => [[u-2.3,v+.8],[u+1.2,v+2],...rabbitHome.pathside];

export function randomizer(seed, factor=16807) {
  return () => (seed = seed*factor%2147483647)/2147483647;
}

// A material painted on a square that repeats.
export function texture(draw) {
  const canvas = document.createElement('canvas');
  canvas.width = canvas.height = 512;
  draw(canvas.getContext('2d'));
  return new T.MeshLambertMaterial({map:repeating(canvas),side:T.DoubleSide});
}

// Instances whose color is in the palette get a second set of colors to swap to.
// The palette is a map, or a function from a color to its hex value.
export function repaint(root, palette) {
  const swaps = [], color = new T.Color();
  root.traverse(mesh => {
    if (!mesh.isInstancedMesh || !mesh.instanceColor || mesh.name === 'ink') return;
    const day = mesh.instanceColor, painted = day.clone();
    let changed = false;
    for (let i=0; i<mesh.count; i++) {
      color.fromArray(day.array,i*3);
      const tint = palette instanceof Map ? palette.get(color.getHex()) : palette(color);
      if (tint === undefined) continue;
      color.setHex(tint).toArray(painted.array,i*3);
      changed = true;
    }
    if (changed) swaps.push({mesh,day,painted});
  });
  return on => { for (const {mesh,day,painted} of swaps) mesh.instanceColor = on ? painted : day; };
}

// Keep landmarks in the local coordinates of the objects they replace.
export function kit(parent,name,batch) {
  const group = new T.Group(), parts = new Map();
  group.name = name;
  parent.add(group);
  const piece = shape => (color,x,y,z,w,h,d,yaw=0,tilt=0,roll=0) => {
    if (!parts.has(shape)) parts.set(shape,[]);
    parts.get(shape).push([color,[x,y,z],[w,h,d],yaw,tilt,roll]);
  };
  function finish() {
    for (const [shape,items] of parts) batch(group,shape,items);
  }
  return {group,plank:piece(box),round:piece(ball),post:piece(cylinder),tip:piece(point),finish};
}

// Unlit instances: lamps, flames and crystals that shine in the shade too.
export function glowing(parent, name, batch, shape, items) {
  const group = new T.Group(), light = new T.MeshBasicMaterial();
  group.name = name;
  parent.add(group);
  batch(group,shape,items);
  for (const mesh of group.children) {
    mesh.material.dispose();
    mesh.material = light;
    mesh.castShadow = mesh.receiveShadow = false;
  }
  return group;
}

// Puts a style's own models where the modern ones stand. `look` has {name,draw} for
// `tower` and `table`, for `gate` and `caravan` if the style replaces them, and for each
// site by its name. A site's `cover` is a roof that fades when the rabbit is under it.
// `place` starts a kit in the world, for anything else.
export function standIns(scene, name, {data,groundAt,sites,batch,caravan}, look, extend=()=>{}) {
  const root = new T.Group();
  root.name = name;
  scene.add(root);
  function place(name,u,y,v,angle=0) {
    const k = kit(root,name,batch);
    k.group.position.set(u,y,v);
    k.group.rotation.y = angle;
    extend(k,u,y,v,angle);
    return k;
  }
  function put({name,draw},at,angle,...measures) {
    const k = place(name,...at,angle);
    draw(k,...measures);
    k.finish();
    return k;
  }
  for (const {at,angle,...tower} of towers) put(look.tower,at,angle,tower);
  if (look.gate) for (const {at:[u,v],angle,width} of data.placed.gates)
    put(look.gate,[u,groundAt(u,v),v],angle,width/2);
  for (const site of sites) {
    const {model,w,d} = site, part = look[site.name];
    const {group} = put(part,model.position.toArray(),model.rotation.y,w,d);
    if (!part.cover) continue;
    const cover = kit(group,part.cover.name,batch);
    part.cover.draw(cover,w,d);
    cover.finish();
    site.covers = [...(site.covers || []),cover.group];
  }
  if (look.caravan) put(look.caravan,caravan.position.toArray(),caravan.rotation.y);
  for (const [u,v,angle] of data.placed.tables) put(look.table,[u,groundAt(u,v),v],angle);
  return {root,place};
}

// The flat top and hatch of whatever replaces the caravan, at the height where the rabbit lands.
export function landingRoof({plank}, top, hatch) {
  plank(top,0,3.29,0,7.19,.12,2.93);
  plank(hatch,.55,3.42,0,1.48,.21,.97);
}

// The highest line of a neighbor's roof. `at` runs from one end at 0 to the other at 1.
export function ridgeOf({points,base,level}) {
  const top = Math.max(...points.map(p => p[2])), crest = points.filter(p => p[2]>top-15);
  let a, b, best = 100;
  for (const p of crest) for (const q of crest) {
    const far = Math.hypot(p[0]-q[0],p[1]-q[1]);
    if (far>best) [best,a,b] = [far,p,q];
  }
  if (!a) return null;
  const at = t => [x(a[0]+(b[0]-a[0])*t),z(a[1]+(b[1]-a[1])*t)], [p,q] = [at(0),at(1)];
  return {at,y:level+(top-base)*.0136,angle:Math.atan2(p[1]-q[1],q[0]-p[0]),long:best*.0136};
}

// Random spots on the hedges near the garden, `density` to a unit. `at(1)` is on the side of the hedge, `at(0)` in its middle.
export function alongHedges(hedges, random, density, visit) {
  for (const line of hedges) line.slice(1).forEach(([c,d,high,wide],i) => {
    const [a,b] = line[i], long = Math.hypot(c-a,d-b)*.0136;
    if (Math.hypot(x(a)-garden[0],z(b)-garden[1])>70) return;
    for (let n=0; n<long*density; n++) {
      const t = random(), side = (random()<.5 ? -1 : 1)*wide*.0068*.0136/(long || 1);
      visit({n,high:high*.0136,at:out => [x(a+(c-a)*t)+(d-b)*side*out,z(b+(d-b)*t)+(c-a)*side*out]});
    }
  });
}

// The picture for a sky dome, filled with a gradient down to the horizon at `level`. It reaches 8 degrees further.
const skyReach = Math.PI/2+8*Math.PI/180;
export function skyCanvas(stops) {
  const canvas = document.createElement('canvas'), w = canvas.width = 4096, h = canvas.height = 1024;
  const g = canvas.getContext('2d'), level = h*(Math.PI/2)/skyReach, air = g.createLinearGradient(0,0,0,level);
  for (const [at,color] of stops) air.addColorStop(at,color);
  g.fillStyle = air;
  g.fillRect(0,0,w,h);
  g.fillStyle = stops.at(-1)[1];
  g.fillRect(0,level-1,w,h);
  return {canvas,g,w,h,level};
}

export function skyDome(canvas, name) {
  const map = new T.CanvasTexture(canvas);
  map.colorSpace = T.SRGBColorSpace;
  const sky = new T.Mesh(new T.SphereGeometry(150,48,20,0,2*Math.PI,0,skyReach),
    new T.MeshBasicMaterial({map,side:1,fog:false,depthWrite:false}));
  sky.name = name;
  sky.renderOrder = -2;
  sky.frustumCulled = false;
  return sky;
}

// Specks in the air around the rabbit. `move` poses one of them, and those that leave the space come in on the other side.
export function drifting(geometry, material, {name,count,high,lift=0,colors,random}, move) {
  const span = 15, mesh = new T.InstancedMesh(geometry,material,count), pose = new T.Object3D();
  mesh.name = name;
  mesh.frustumCulled = false;
  const specks = Array.from({length:count},(_,i) => {
    mesh.setColorAt(i,new T.Color(colors[i%colors.length]));
    return [random()*span,random()*high,random()*span,random()*6.3];
  });
  const wrap = (value,middle,size) => middle+((value-middle)%size+size*1.5)%size-size/2;
  function drift(now,[u,y,v]) {
    specks.forEach((speck,i) => {
      move(pose,speck,now/1000);
      const {x:a,y:b,z:c} = pose.position;
      pose.position.set(wrap(a,u,span),wrap(b,y+lift+high/2,high),wrap(c,v,span));
      pose.updateMatrix();
      mesh.setMatrixAt(i,pose.matrix);
    });
    mesh.instanceMatrix.needsUpdate = true;
  }
  return {mesh,drift};
}

// The sky, the specks and anything else in the air of a style, on top of what stands on the ground in `root`.
export function airspace(scene, root, groundAt, sky, specks, ...others) {
  const parts = [sky,specks.mesh,...others];
  scene.add(...parts);
  for (const part of parts) part.visible = false;
  return {
    show(on) {
      root.visible = on;
      // Drawn from the first frame on, so the 2D map from above stays clear of them.
      if (!on) for (const part of parts) part.visible = false;
    },
    animate(now,camera,position,indoors) {
      for (const part of parts) part.visible = true;
      sky.position.copy(camera.position);
      specks.mesh.visible = !indoors;
      if (!indoors) specks.drift(now,[position[0],groundAt(...position),position[1]]);
    },
  };
}
