// What the world editor draws over the world, or over a photo of it, to help someone who writes notes: what the town's
// data says is there, the names of the big buildings, what stops the rabbit, and the levels.
import * as T from './three.module.min.js';

const version = new URL(import.meta.url).search;
const [{x,z},{buildings}] = await Promise.all([import('./grounds.js'+version),import('./landmarks.js'+version)]);

const cm = .0136;
const danish = {church:'Kirken',school:'Skolen',hall:'Hallen',kindergarten:'Børnehaven',care:'Plejehjemmet',
  village:'Forsamlingshuset',shop:'Købmanden'};

// The outlines of each kind in one of the files with houses, trees and roads, as closed or open lines of points.
const outlines = {
  houses:{color:'#ff3d7f',of:({houses},on,datum) => houses.flatMap(({roof:{p},edge}) =>
    // By their roofs, as that is what is seen from above.
    edge.map(ring => ({closed:true,points:ring.map(i => [x(p[3*i]),(p[3*i+2]+datum)*cm,z(p[3*i+1])])})))},
  hedges:{color:'#b6ff3c',of:({hedges},on) => hedges.filter(line => line.length>1).map(line => {
    const side = turn => line.map(([a,b,,wide],i) => {
      const [c,d] = line[Math.max(0,i-1)], [e,f] = line[Math.min(line.length-1,i+1)], long = Math.hypot(e-c,f-d) || 1;
      return on(x(a+turn*(d-f)/long*wide/2),z(b+turn*(e-c)/long*wide/2));
    });
    return {closed:true,points:[...side(1),...side(-1).reverse()]};
  })},
  trees:{color:'#25e0a5',of:({trees},on) => trees.map(([a,b,high,wide]) => ({closed:true,
    points:Array.from({length:12},(_,i) => {
      const u = x(a)+wide*cm/2*Math.cos(i*Math.PI/6), v = z(b)+wide*cm/2*Math.sin(i*Math.PI/6);
      return on(u,v,high*cm*.65);
    })}))},
  roads:{color:'#ffa726',of:({roads},on) => roads.flatMap(({triangles}) => edges(triangles)
    .map(points => ({points:points.map(([a,b]) => on(x(a),z(b)))})))},
  lamps:{color:'#fff176',of:({lamps},on) => lamps.map(([a,b]) => ({points:[on(x(a),z(b)),on(x(a),z(b),6.15)],tip:true}))},
};

// The outer sides of a list of triangles. Those along the edge of a piece only part it from the next one.
export function edges(list) {
  const [east,north] = rabbitHome.place, sides = new Map();
  for (let i=0; i+5<list.length; i+=6) for (let k=0; k<6; k+=2) {
    const from = [list[i+k],list[i+k+1]], to = [list[i+(k+2)%6],list[i+(k+3)%6]];
    const name = from+'' < to+'' ? from+'/'+to : to+'/'+from;
    sides.set(name,sides.has(name) ? null : [from,to]);
  }
  const between = (a, b, moved) => Math.abs(a-b)<1 && Math.abs((a+moved)/4800-Math.round((a+moved)/4800))<.0005;
  return [...sides.values()].filter(side => side && !between(side[0][0],side[1][0],east) && !between(side[0][1],side[1][1],north));
}

export const switches = [
  ['map','Bykortet i stedet for verden'],
  ['notes','Noter','#d42a3c'],
  ['names','Navne på bygninger','#fffae9'],
  ['houses','Huse',outlines.houses.color],
  ['hedges','Hække',outlines.hedges.color],
  ['trees','Træer',outlines.trees.color],
  ['roads','Veje og stier',outlines.roads.color],
  ['lamps','Gadelygter',outlines.lamps.color],
  ['solid','Det, der stopper kaninen','#ff2a2a'],
  ['levels','Baner: gulerødder, start og mål','#ff700d'],
];

// `sheet` is a canvas over the world and `on` has the names of the switches that are on. `survey` gives the walkable grid
// of a piece of the town and `home` that of the neighbourhood. Houses count their heights from `datum`.
export function createOverlays({sheet, camera, scene, heightAt, town, survey, home, datum, on}) {
  const paint = sheet.getContext('2d'), known = new WeakMap(), grids = new Map(), spot = new T.Vector3();
  const ground = (u,v,up = 0) => [u,heightAt(u,v)+up,v];

  function linesOf(data, kind) {
    if (!known.has(data)) known.set(data,{});
    return known.get(data)[kind] ??= outlines[kind].of(data,ground,datum);
  }

  // A sheet over the ground with a colour where the rabbit cannot walk.
  function lay({west,north,width,depth,columns,rows}, stops) {
    const picture = document.createElement('canvas'), steps = 24, vertices = [], uv = [], indices = [];
    picture.width = columns;
    picture.height = rows;
    const context = picture.getContext('2d'), pixels = context.createImageData(columns,rows);
    for (let i=0; i<columns*rows; i++) if (stops(i%columns,Math.floor(i/columns))) pixels.data.set([255,42,42,255],i*4);
    context.putImageData(pixels,0,0);
    for (let j=0; j<=steps; j++) for (let i=0; i<=steps; i++) {
      vertices.push(...ground(west+width*i/steps,north+depth*j/steps,.1));
      uv.push(i/steps,1-j/steps);
      const k = j*(steps+1)+i;
      if (i<steps && j<steps) indices.push(k,k+steps+1,k+1,k+1,k+steps+1,k+steps+2);
    }
    const geometry = new T.BufferGeometry(), map = new T.CanvasTexture(picture);
    geometry.setAttribute('position',new T.Float32BufferAttribute(vertices,3));
    geometry.setAttribute('uv',new T.Float32BufferAttribute(uv,2));
    geometry.setIndex(indices);
    map.colorSpace = T.SRGBColorSpace;
    const mesh = new T.Mesh(geometry,new T.MeshBasicMaterial({map,transparent:true,opacity:.45,depthTest:false,depthWrite:false,
      side:T.DoubleSide,fog:false}));
    mesh.name = 'solid';
    mesh.renderOrder = 5;
    mesh.layers.enable(1);
    mesh.raycast = () => {};
    scene.add(mesh);
    return mesh;
  }
  function drop(name) {
    const {mesh} = grids.get(name);
    grids.delete(name);
    scene.remove(mesh);
    mesh.geometry.dispose();
    mesh.material.map.dispose();
    mesh.material.dispose();
  }
  // One piece at a time, so no frame waits long. Without the switch they are let go of.
  function showSolid() {
    for (const [name,{part}] of grids) if (!on.has('solid') || part && town.parts.get(name) !== part) drop(name);
    if (!on.has('solid')) return;
    if (!grids.has('home')) return void grids.set('home',{mesh:lay(home,home.stops)});
    const atHome = (u,v) => u>=home.west && u<=home.west+home.width && v>=home.north && v<=home.north+home.depth;
    for (const part of town.parts.values()) {
      if (grids.has(part.name) || !part.solids) continue;
      const grid = survey(part);
      if (!grid) continue;
      // A cell is counted from its middle.
      const {cells,walkable} = grid, {west,north} = part.box, at = (from, i) => from+i/resolution, half = .5/resolution;
      return void grids.set(part.name,{part,mesh:lay(
        {west:west-half,north:north-half,width:cells/resolution,depth:cells/resolution,columns:cells,rows:cells},
        (i,j) => !walkable[j*cells+i] && !atHome(at(west,i),at(north,j)))});
    }
  }

  // Where a point is on the screen, or null behind the camera.
  function seen([u,y,v], w, h) {
    spot.set(u,y,v).project(camera);
    return Math.abs(spot.z)>1 ? null : [(spot.x+1)/2*w,(1-spot.y)/2*h];
  }
  function tag(text, [a,b], color, size = 13) {
    paint.font = `700 ${size}px Nunito, sans-serif`;
    paint.lineWidth = 4;
    paint.lineJoin = 'round';
    paint.strokeStyle = '#1b2f2a';
    paint.fillStyle = color;
    paint.strokeText(text,a,b);
    paint.fillText(text,a,b);
  }

  return {
    // `levels` are those of the style. `start` is where a level begins that does not say.
    draw(w, h, data, levels, start) {
      showSolid();
      const ratio = Math.min(2,window.devicePixelRatio);
      if (sheet.width !== Math.round(w*ratio) || sheet.height !== Math.round(h*ratio)) {
        sheet.width = Math.round(w*ratio);
        sheet.height = Math.round(h*ratio);
      }
      paint.setTransform(ratio,0,0,ratio,0,0);
      paint.clearRect(0,0,w,h);
      paint.textAlign = 'center';
      paint.textBaseline = 'middle';
      for (const [kind,{color}] of Object.entries(outlines)) {
        if (!on.has(kind)) continue;
        const lines = new Path2D(), tips = new Path2D();
        for (const file of data) for (const {points,closed,tip} of linesOf(file,kind)) {
          const found = points.map(point => seen(point,w,h));
          // A line that goes behind the camera would come out on the wrong side.
          if (found.includes(null)) continue;
          if (found.every(([a]) => a<0) || found.every(([a]) => a>w) || found.every(([,b]) => b<0) || found.every(([,b]) => b>h)) continue;
          found.forEach(([a,b],i) => i ? lines.lineTo(a,b) : lines.moveTo(a,b));
          if (closed) lines.closePath();
          if (tip) {
            tips.moveTo(found[1][0]+4,found[1][1]);
            tips.arc(...found[1],4,0,2*Math.PI);
          }
        }
        // A dark rim, or the light ones are lost over a light roof.
        paint.lineWidth = 3.5;
        paint.strokeStyle = '#1b2f2a99';
        paint.stroke(lines);
        paint.lineWidth = 1.75;
        paint.strokeStyle = paint.fillStyle = color;
        paint.stroke(lines);
        paint.fill(tips);
      }
      const labels = [];
      if (on.has('levels')) levels.forEach(({name,points,start:from,goal,delivery},i) => {
        const at = ([u,v,up = 0]) => seen(ground(u,v,up),w,h);
        for (const point of points) labels.push([at(point),`🥕${i+1}`,'#ffb27a']);
        labels.push([at(from || start),`▶ ${i+1} ${name}`,'#9df5b0',from || start]);
        for (const stop of [goal,delivery]) if (stop) labels.push([at(stop.point),`🏁 ${i+1}`,'#ffffff',stop.point]);
      });
      if (on.has('names')) for (const {name,at:[at]} of buildings) {
        const [u,v] = inTown(...at);
        labels.push([seen(ground(u,v,11),w,h),danish[name],'#fffae9',null,16]);
      }
      // What begins or ends at the same place is written below one another.
      const taken = new Map();
      for (const [at,text,color,place,size] of labels) {
        if (!at || at[0]<-90 || at[0]>w+90 || at[1]<-20 || at[1]>h+20) continue;
        const key = place && place.slice(0,2).map(value => value.toFixed(1)).join(), row = key ? taken.get(key) || 0 : 0;
        if (key) taken.set(key,row+1);
        tag(text,[at[0],at[1]+row*16],color,size);
      }
    },
  };
}
