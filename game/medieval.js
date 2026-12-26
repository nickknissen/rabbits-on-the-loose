import * as T from './three.module.min.js';

const {randomizer} = await import('./shared.js'+new URL(import.meta.url).search);

// Measure the level summit against the sloping terrain under each footfall.
export function gallowsHill(groundAt) {
  const [x,z] = rabbitHome.hill, radius = 5, summit = 3.2, top = groundAt(x,z)+1.16;
  function height([u,v]) {
    const r = Math.hypot(u-x,v-z);
    if (r >= radius) return 0;
    return (top-groundAt(u,v))*Math.min(1,(radius-r)/(radius-summit));
  }
  function blocked([u,v]) {
    return Math.abs(v-z)<.29 && (Math.abs(Math.abs(u-x)-1.48)<.31 ||
      Math.abs(Math.abs(u-x)-2.65)<.31);
  }
  return {x,z,radius,summit,top,height,blocked};
}

let cobblestones;
export function cobbles(renderer) {
  return cobblestones ??= paveStones(renderer);
}

function paveStones(renderer) {
  const canvas = document.createElement('canvas');
  canvas.width = canvas.height = 1024;
  const g = canvas.getContext('2d');
  const random = randomizer(164);
  g.fillStyle = '#51463e';
  g.fillRect(0,0,1024,1024);
  // A staggered bond, wrapping the stones cut by the left edge.
  for (let row=0; row<16; row++) {
    const n = 10+Math.floor(random()*4), w = 1024/n;
    let left = -(row%2)*w*.5;
    for (let i=0; i<n; i++) {
      const right = (i+1-(row%2)*.5)*w+(i===n-1 ? 0 : (random()-.5)*18);
      const y = row*64+2, r = 9+random()*11, tone = 48+random()*24;
      for (const x of [left,left+1024]) {
        const stone = (dy,h,light) => {
          g.fillStyle = 'hsl(32 12% '+light+'%)';
          g.beginPath();
          g.roundRect(x+2,y+dy,right-left-4,h,r);
          g.fill();
        };
        stone(0,61,tone-24);
        stone(0,55,tone+14);
        stone(5,50,tone);
      }
      left = right;
    }
  }
  for (let i=0; i<68000; i++) {
    g.fillStyle = random()<.5 ? '#31241724' : '#ffffee26';
    g.fillRect(random()*1024,random()*1024,random()*4,random()*3);
  }
  const map = new T.CanvasTexture(canvas);
  map.colorSpace = T.SRGBColorSpace;
  map.wrapS = map.wrapT = T.RepeatWrapping;
  map.anisotropy = Math.min(8,renderer.capabilities.getMaxAnisotropy());
  return map;
}

export function buildStreets(scene,renderer,streets,lamps,hill,groundAt,batch,gates) {
  const map = cobbles(renderer);
  const group = new T.Group();
  group.name = 'medieval-streets';
  scene.add(group);
  const blocks = [], posts = [], crests = [], fires = [];
  const brass = 0xe9a33d, iron = 0x352a2a, wood = 0x64351d;
  function beacon(x,z,y,h) {
    const post = (color,up,w,d) => posts.push([color,[x,y+up,z],[w,d,w]]);
    post(wood,h/2,.21,h);
    post(0x736251,.23,.49,.5);
    post(iron,.54,.32,.13);
    post(iron,h-.24,.29,.26);
    post(brass,h-.35,.31,.052);
    post(iron,h,.68,.18);
    post(brass,h+.085,.72,.05);
    for (let i=0; i<6; i++) {
      const a=i*Math.PI/3;
      blocks.push([iron,[x+.307*Math.cos(a),y+h+.21,z+.307*Math.sin(a)],[.05,.37,.05],-a]);
    }
    post(iron,h+.33,.68,.1);
    fires.push([x,y+h+.36,z]);
  }
  for (const [x,z] of lamps) beacon(x,z,groundAt(x,z),2.65);
  for (const {at:[x,z],angle,width} of gates) for (const side of [-1,1]) {
    const offset = side*(width/2+.18);
    const u=x+offset*Math.cos(angle), v=z-offset*Math.sin(angle), y=groundAt(u,v);
    for (let j=0; j<6; j++) blocks.push([j%2 ? 0x8c7c69 : 0xa19178,
      [u,y+.15+j*.32,v],[.61,.31,.61],angle]);
    blocks.push([0x605246,[u,y+1.97,v],[.73,.14,.73],angle]);
    beacon(u,v,y+2,.54);
  }
  {
    const {x,z,top:y,radius,summit} = hill;
    const mound = new T.Group();
    mound.name = 'gallows-hill';
    group.add(mound);
    const turf = [], stone = [0x948678,0xa59585,0xb4a28e,0x897d77];
    // Concentric rings follow the same grade as the rabbit. Sink the skirt
    // slightly into the paving so there is no gap on uneven ground.
    function point(r,a) {
      const u = x+r*Math.cos(a), v = z+r*Math.sin(a);
      return [u,groundAt(u,v)+hill.height([u,v])-(r===radius ? .035 : 0),v];
    }
    for (let i=0; i<48; i++) {
      const a = i*Math.PI/24, b = (i+1)*Math.PI/24;
      for (let j=0; j<4; j++) {
        const r = summit+(radius-summit)*j/4, outer = j===3 ? radius : r+(radius-summit)/4;
        const p = point(r,a), q = point(r,b), u = point(outer,a), v = point(outer,b);
        turf.push(...p,...q,...u,...q,...v,...u);
      }
    }
    const geometry = new T.BufferGeometry();
    geometry.setAttribute('position',new T.Float32BufferAttribute(turf,3));
    geometry.computeVertexNormals();
    const grass = new T.Mesh(geometry,new T.MeshLambertMaterial({color:0x879842,side:T.DoubleSide}));
    grass.receiveShadow = true;
    mound.add(grass);
    const dais = new T.Mesh(new T.CylinderGeometry(summit,summit,.18,48),
      new T.MeshLambertMaterial({color:0xa49380}));
    dais.position.set(x,y-.09,z);
    dais.receiveShadow = true;
    mound.add(dais);
    for (let i=0; i<32; i++) {
      const a = i*Math.PI/16;
      blocks.push([stone[i%4],[x+3.12*Math.cos(a),y-.088,z+3.12*Math.sin(a)],[.36,.196,.606],-a]);
    }

    // Iron-bound oak frame, braced on both sides.
    blocks.push([wood,[x,y+3.65,z],[3.96,.32,.38]]);
    for (const s of [-1,1]) {
      const u = x+s*1.48;
      blocks.push([wood,[u,y+1.94,z],[.32,3.88,.34]]);
      blocks.push([wood,[x+s*1.01,y+3.02,z],[.2,1.42,.26],0,s*Math.PI/4]);
      blocks.push([stone[3],[u,y+.19,z],[.54,.38,.54]]);
      for (const h of [.46,3.65]) {
        blocks.push([iron,[u,y+h,z],[.37,.19,.41]]);
        crests.push([brass,[u,y+h,z],[.105,.105,.46]]);
      }
      beacon(x+s*2.65,z,y,1.96);
      // Gold-trimmed red pennants hang outwards, clear of the walking surface.
      blocks.push([wood,[x+s*3.23,y+1.51,z],[1.38,.085,.085]]);
      blocks.push([0x9e182b,[x+s*3.37,y+.78,z],[.86,1.43,.045]]);
      for (const dx of [-.38,.38]) blocks.push([brass,[x+s*3.37+dx,y+.78,z],[.04,1.43,.06]]);
      const center = x+s*3.37;
      crests.push([brass,[center,y+.66,z],[.51,.44,.093]]);
      for (const side of [-1,1]) {
        crests.push([brass,[center+side*.124,y+1.008,z],[.13,.53,.089]]);
        crests.push([iron,[center+side*.093,y+.68,z],[.05,.065,.105]]);
      }
      for (let i=0; i<5; i++)
        blocks.push([0x9e182b,[center,y+.04-i*.06,z],[.86-.16*i,.064,.045]]);
    }
    const hemp = 0xc98d4f;
    posts.push([hemp,[x,y+3.08,z],[.075,1.04,.075]]);
    for (let i=0; i<5; i++)
      posts.push([hemp,[x,y+2.55+i*.052,z],[.148,.045,.148]]);
    for (let i=0; i<24; i++) {
      const a = i*Math.PI/12;
      const dx = .235*Math.cos(a), dy = -.355*Math.sin(a);
      blocks.push([hemp,[x+.235*Math.sin(a),y+2.23+.355*Math.cos(a),z],
        [Math.hypot(dx,dy)*.28,.064,.064],0,Math.atan2(dy,dx)]);
    }
  }
  batch(group,new T.BoxGeometry(),blocks);
  batch(group,new T.SphereGeometry(.5,12,8),crests);
  batch(group,new T.CylinderGeometry(.5,.5,1,10),posts);

  // Unlit flame layers and soft pools of light keep the cost independent of
  // the number of lights supported by a phone's WebGL driver.
  function instances(geometry,options,count) {
    const mesh = new T.InstancedMesh(geometry,new T.MeshBasicMaterial(options),count);
    mesh.frustumCulled = false;
    group.add(mesh);
    return mesh;
  }
  const tips = instances(new T.ConeGeometry(.5,1,7),{color:0xff6415},fires.length*3);
  const hearts = instances(new T.SphereGeometry(.5,8,6),{color:0xffe267},fires.length);
  const canvas = document.createElement('canvas');
  canvas.width = canvas.height = 128;
  const ctx = canvas.getContext('2d'), fade = ctx.createRadialGradient(64,64,0,64,64,64);
  fade.addColorStop(0,'#ffb128dd');
  fade.addColorStop(.4,'#ff82164d');
  fade.addColorStop(1,'#ff700000');
  ctx.fillStyle = fade;
  ctx.fillRect(0,0,128,128);
  const glow = {map:new T.CanvasTexture(canvas),transparent:true,depthWrite:false,side:T.DoubleSide};
  glow.map.colorSpace = T.SRGBColorSpace;
  const disc = new T.CircleGeometry(.5,24);
  const halos = instances(disc,glow,fires.length), pools = instances(disc,glow,fires.length);
  const pose = new T.Object3D();
  function place(mesh,i,x,y,z,w,h,d) {
    pose.position.set(x,y,z);
    pose.scale.set(w,h,d);
    pose.updateMatrix();
    mesh.setMatrixAt(i,pose.matrix);
  }
  fires.forEach(([x,,z],i) => {
    pose.rotation.set(-Math.PI/2,0,0);
    place(pools,i,x,groundAt(x,z)+.045,z,4.6,4.6,1);
  });
  function animate(now,camera) {
    fires.forEach(([x,y,z],i) => {
      const t = now*.009+i*13, pulse = .07*Math.sin(t)+.05*Math.sin(t*2.7);
      pose.rotation.set(0,0,0);
      place(hearts,i,x,y+.05,z,.52,.57+pulse,.52);
      for (let k=-1; k<=1; k++) {
        const h = (k ? .66 : .98)+.13*Math.sin(t+k*2)+pulse;
        pose.rotation.z = .19*Math.sin(t+k)+k*.22;
        place(tips,i*3+k+1,x+k*.136,y+h*.37,z+k*.12,.34,h,.36);
      }
      pose.quaternion.copy(camera.quaternion);
      place(halos,i,x,y+.19,z,2.4+pulse,2.4+pulse,1);
    });
    for (const mesh of [tips,hearts,halos]) mesh.instanceMatrix.needsUpdate = true;
  }
  const originals = streets.map(material => [material,material.map,material.color.clone()]);
  function show(enabled) {
    group.visible = enabled;
    for (const [material,original,color] of originals) {
      material.map = enabled ? map : original;
      if (enabled) material.color.set(0xffffff);
      else material.color.copy(color);
    }
  }
  return {animate,show};
}
