import * as T from './three.module.min.js';

// Refinish the exported cabinetry, upholstery and plaster without touching
// the matrices used to calculate jump surfaces.
export function refinish(colors, pieces, indoors, positions, palette) {
  const finished = colors.clone(), color = new T.Color();
  pieces.forEach((piece,i) => {
    const tint = palette.get(positions ? piece : piece[0]);
    if (!tint) return;
    const x = positions ? positions[i*3] : piece[13];
    const z = positions ? positions[i*3+2] : piece[15];
    if (indoors(x,z)) color.setHex(tint).toArray(finished.array,i*3);
  });
  return finished;
}

// What every style fits the rooms with, in plan-aligned metres. Trim made with it stays
// against solid walls, clear of the openings and the paths of the hinged panels.
export function roomKit(root,data,unit,bearing) {
  const {rooms:{cosy,cluttered,...places},plan:{pixel:[left,top]}} = rabbitHome;
  const group = new T.Group();
  group.rotation.y = -bearing;
  root.add(group);
  const X = u => (u-left)*unit, Z = v => (v-top)*unit;

  // A flat textured panel on a wall or a floor.
  function panel(material,x,y,z,w,h,yaw=0,floor=false,repeat=0) {
    const geo = new T.BufferGeometry();
    geo.setAttribute('position',new T.Float32BufferAttribute([
      -w/2,-h/2,0, w/2,-h/2,0, w/2,h/2,0, -w/2,h/2,0,
    ],3));
    geo.setIndex([0,1,2,0,2,3]);
    const a = repeat*w || 1, b = repeat*h || 1;
    geo.setAttribute('uv',new T.Float32BufferAttribute([0,0,a,0,a,b,0,b],2));
    geo.computeVertexNormals();
    const mesh = new T.Mesh(geo,material);
    mesh.position.set(x,y,z);
    mesh.rotation.set(floor ? -Math.PI/2 : 0,yaw,0,'YXZ');
    mesh.receiveShadow = true;
    group.add(mesh);
  }

  // Each floor is [material, repeats per metre].
  function floors(soft,hard) {
    data.rooms.forEach(([a,b,c,d],i) => {
      const [material,repeat] = cosy.includes(i) ? soft : hard;
      panel(material,X((a+c)/2),.023,Z((b+d)/2),(c-a)*unit,(d-b)*unit,0,true,repeat);
    });
  }

  // Visits each side of a solid wall that faces a room. `at` places a point along it, and
  // `picture` tells whether there is room for one in the middle.
  function walls(visit) {
    for (const [vertical,fixed,a,b,kind,outer] of data.walls) {
      if (kind!=='wall' || b-a<6) continue;
      const length = (b-a)*unit, mid = (a+b)/2;
      const picture = length>1.55 && length<3.6 && !cluttered.includes(fixed);
      for (const side of [-1,1]) {
        const sample = fixed+side*9;
        const [u,v] = vertical ? [sample,mid] : [mid,sample];
        if (!data.rooms.some(([l,t,r,b])=>u>=l && u<=r && v>=t && v<=b)) continue;
        const depth = outer ? .17 : .094;
        const at = (offset,y,out=0) => {
          const along = (mid-(vertical ? top : left))*unit+offset;
          const across = (fixed-(vertical ? left : top))*unit+side*(depth+out);
          return vertical ? [across,y,along] : [along,y,across];
        };
        const yaw = vertical ? side*Math.PI/2 : side>0 ? 0 : Math.PI;
        visit({length,at,yaw,picture});
      }
    }
  }

  // Two pictures in the gallery, and one on the angled screen above the low chest.
  // Each is [material, width, height]. Returns where the two in the gallery hang.
  function gallery(first,second,low) {
    const spots = places.gallery.map(([u,v]) => [X(u),Z(v)]), {at:[u,v],yaw} = places.screen;
    [first,second].forEach(([material,w,h],i) => panel(material,spots[i][0],1.87,spots[i][1],w,h));
    panel(low[0],X(u),1.295,Z(v),low[1],low[2],yaw);
    return spots;
  }

  const {rugs,cushions} = places;
  return {group,X,Z,panel,floors,walls,gallery,rugs,cushions};
}
