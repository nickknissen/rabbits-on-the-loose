import * as T from './three.module.min.js';

const {airspace,alongHedges,drifting,flagpole,kit,landingRoof,pathside,randomizer,ridgeOf,skyCanvas,skyDome,standIns} =
  await import('./shared.js'+new URL(import.meta.url).search);

const vermilion=0xe2402c, lacquer=0x2b2236, indigo=0x34549c, night=0x263a70, gold=0xffc83d;
const cream=0xfff2d6, cedar=0x8a5236, bamboo=0xc9b852, stone=0xa9adb5, paper=0xfff7e0, crimson=0xd42a3c;

const pinks = [0xff9fc4,0xffb6d3,0xffc9df,0xffdcea];
// The four greens of a leafy tree, in blossom.
export const blossom = new Map([0x478e48,0x62a53b,0x81b83e,0x92be42].map((leaf,i) => [leaf,pinks[i]]));
// Window frames, doors and carpentry on the neighbors' houses.
export const joinery = new Map([
  [0xf4f1ea,0x5a3528],[0xfff9ea,0x5a3528],[0xb9b3a8,0x7c4a34],[0x5d6468,0x7c4a34],[0x5c7f96,0xfff0c4],
  [0x9b8d7d,0x7c3a2c],
]);

// A painted dome that follows the camera. `towards` is the direction of the mountain, as [x,z].
function buildSky(towards) {
  const {canvas,g,w,level} = skyCanvas([[0,'#0f50c8'],[.55,'#2680ec'],[.85,'#7cc6fb'],[1,'#cdeeff']]);
  const random = randomizer(77);

  function cumulus(cx,base,wide,tall) {
    const puffs = [];
    // Heaped towers of puffs, each narrowing towards its top, on one broad base.
    const heaps = 3+Math.floor(random()*3);
    for (let k=0; k<heaps; k++) {
      const at = ((k+.5)/heaps-.5)*.8+.08*(random()-.5), high = tall*(1-1.5*Math.abs(at))*(.65+.35*random());
      for (let i=0; i<26; i++) {
        const up = i/26*high, spread = wide/heaps*.62*(1-.7*(up/high)**1.5);
        puffs.push([cx+at*wide+(random()*2-1)*spread,base-up,(.09+.07*random())*tall*(1.15-.5*up/high)]);
      }
    }
    for (let i=0; i<18; i++) puffs.push([cx+(i/17-.5)*wide*1.1,base,tall*.1*(1-Math.abs(i/17-.5))]);
    g.save();
    g.beginPath();
    g.rect(0,0,w,base+tall*.05);
    g.clip();
    function puff(x,y,r,color) {
      g.fillStyle = color;
      // Drawn twice near the seam, where the picture meets itself.
      for (const u of x<400 ? [x,x+w] : x>w-400 ? [x,x-w] : [x]) {
        g.beginPath();
        g.arc(u,y,r,0,2*Math.PI);
        g.fill();
      }
    }
    for (const [x,y,r] of puffs) puff(x,y,r+2,'#5d9ce2');
    // From the top down, so every puff overlaps the shaded foot of the one behind it.
    for (const [x,y,r] of puffs.sort((a,b) => a[1]-b[1])) {
      puff(x,y,r,'#a5cdf5');
      puff(x-r*.05,y-r*.07,r*.93,'#d3e8fc');
      puff(x-r*.1,y-r*.16,r*.82,'#ffffff');
    }
    const foot = g.createLinearGradient(0,base-tall*.4,0,base);
    foot.addColorStop(0,'#bfe0fb00');
    foot.addColorStop(1,'#bfe0fbcc');
    g.globalCompositeOperation = 'source-atop';
    for (const [x,y,r] of puffs) if (y>base-tall*.35) puff(x,y,r,foot);
    g.restore();
  }
  const u = (Math.atan2(towards[1],-towards[0])/(2*Math.PI)+1)%1*w;
  cumulus(u+290,level-40,620,330);
  cumulus(u-380,level-30,420,170);
  for (let i=0; i<6; i++) cumulus((u+850+i*490+random()*120)%w,level-24-random()*30,340+random()*260,130+(i%2)*130+random()*60);

  // The mountain, with a zigzag snow line.
  const peak = level-176, slope = t => t**1.35*430, foot = level+8;
  const side = (s,t) => [u+s*(26+slope(t)),peak+(foot-peak)*t];
  function ridge(from,to) {
    const points = [];
    for (let t=from; t<to; t+=.04) points.push(side(-1,t));
    points.push(side(-1,to),side(1,to));
    for (let t=to-.04; t>from; t-=.04) points.push(side(1,t));
    points.push(side(1,from));
    return points;
  }
  function fill(points,color) {
    g.fillStyle = color;
    g.beginPath();
    for (const p of points) g.lineTo(...p);
    g.closePath();
    g.fill();
  }
  fill(ridge(0,1),'#4a7fcb');
  g.strokeStyle = '#2c4f97';
  g.lineWidth = 3;
  for (const s of [-1,1]) {
    g.beginPath();
    for (let t=0; t<.9; t+=.04) g.lineTo(...side(s,t));
    g.stroke();
  }
  const haze = g.createLinearGradient(0,peak+60,0,foot);
  haze.addColorStop(0,'#cdeeff00');
  haze.addColorStop(1,'#cdeeffff');
  const snow = [side(-1,0),side(-1,.36)], left = side(-1,.36)[0], right = side(1,.36)[0];
  for (let i=1; i<16; i++) snow.push([left+(right-left)*i/16,peak+(foot-peak)*(i%2 ? .24+.09*random() : .4+.13*random())]);
  snow.push(side(1,.36),side(1,0));
  fill(snow,'#ffffff');
  fill([[u+4,peak],[u+26,peak],side(1,.36),[u+72,peak+58],[u+52,peak+76],[u+34,peak+40]],'#c3dcf6');
  fill(ridge(0,1),haze);

  return skyDome(canvas,'manga-sky');
}

function torii({plank,post,round}, half, high) {
  for (const s of [-1,1]) {
    post(vermilion,s*half,high/2,0,.27,high,.27);
    post(lacquer,s*half,.17,0,.36,.34,.36);
    plank(vermilion,s*half,high*.8,0,.13,.3,.4);
  }
  plank(vermilion,0,high*.8,0,half*2+.85,.2,.17);
  // The lintel curves up towards both ends.
  const n = 9, span = half*2+1.6;
  for (let i=0; i<n; i++) {
    const t = (i+.5)/n*2-1, lift = .2*Math.abs(t)**2.4, tilt = Math.sign(t)*.24*Math.abs(t)**1.4;
    plank(vermilion,t*span*.48,high+.03+lift,0,span*.96/n+.05,.19,.29,0,tilt);
    plank(lacquer,t*span/2,high+.19+lift,0,span/n+.06,.15,.43,0,tilt);
  }
  plank(lacquer,0,high*.9,.03,.36,high*.17,.2);
  plank(gold,0,high*.9,.13,.24,high*.13,.05);
  // A straw rope with folded paper streamers.
  for (let i=0; i<=12; i++) {
    const t = i/6-1;
    round(0xe6c56a,t*half*.93,high*.71-.17*(1-t*t),.02,half*.19,.12,.12);
  }
  for (const t of [-.5,0,.5]) for (let j=0; j<3; j++)
    plank(paper,t*half*1.6+(j%2 ? .05 : -.03),high*.71-.3-j*.12,.05,.12,.12,.025);
}

function lantern({round,post}, x, y, z, size=.3, color=vermilion) {
  round(color,x,y,z,size,size*1.18,size);
  for (const s of [-1,1]) post(lacquer,x,y+s*size*.57,z,size*.55,size*.14,size*.55);
  post(gold,x,y-size*.82,z,size*.12,size*.3,size*.12);
}

function stoneLantern({plank,post,round}, x, z) {
  post(stone,x,.1,z,.62,.2,.62);
  post(stone,x,.48,z,.24,.6,.24);
  post(stone,x,.83,z,.56,.14,.56);
  plank(0xffd96a,x,1.03,z,.31,.29,.31);
  for (const a of [-1,1]) for (const b of [-1,1]) plank(stone,x+a*.16,1.03,z+b*.16,.07,.3,.07);
  post(0x8f949e,x,1.24,z,.82,.13,.82);
  post(stone,x,1.36,z,.46,.12,.46);
  round(stone,x,1.5,z,.18,.22,.18);
}

// A hipped tile roof with upswept corners, over a rectangle w wide and d deep.
function tiledRoof({plank,round}, x, y, z, w, d, rise, tiles=indigo) {
  const rows = 6;
  for (let i=0; i<rows; i++) {
    const t = i/rows, u = w*(1-t)+.35, v = d*(1-t)+.35;
    plank(i%2 ? night : tiles,x,y+rise*t**.8+.07,z,u,rise/rows+.06,v);
  }
  for (const a of [-1,1]) for (const b of [-1,1])
    for (let j=0; j<3; j++) round(gold,x+a*(w/2+.14+j*.05),y+.1+j*.09,z+b*(d/2+.14+j*.05),.17-j*.03,.17,.17-j*.03);
}

function pagoda(k, {deck,half,ridge}) {
  const {plank,post,round} = k;
  for (const a of [-1,1]) for (const b of [-1,1]) {
    post(vermilion,a*half,deck+.95,b*half,.15,1.9,.15);
    lantern(k,a*(half+.34),ridge-.72,b*(half+.34),.25);
  }
  for (const s of [-1,1]) {
    plank(vermilion,0,deck+.68,s*half,half*2,.1,.1);
    for (let i=-2; i<=2; i++) plank(gold,i*half*.4,deck+.42,s*half,.06,.5,.06);
  }
  tiledRoof(k,0,ridge-.36,0,half*2+.75,half*2+.75,.66);
  plank(cream,0,ridge+.5,0,half*.95,.44,half*.95);
  for (const a of [-1,1]) for (const b of [-1,1]) plank(vermilion,a*half*.47,ridge+.5,b*half*.47,.1,.46,.1);
  tiledRoof(k,0,ridge+.72,0,half*1.25,half*1.25,.52);
  post(gold,0,ridge+1.6,0,.07,.95,.07);
  for (let i=0; i<4; i++) post(gold,0,ridge+1.36+i*.15,0,.3-i*.05,.05,.3-i*.05);
  round(gold,0,ridge+2.1,0,.15,.2,.15);
}

// Carp streamers on a tall pole. They swing in the wind around the pole.
function carpStreamers(parent, batch, x, y, z) {
  const mast = kit(parent,'carp-pole',batch);
  mast.group.position.set(x,y,z);
  mast.post(cedar,0,3.1,0,.1,6.2,.1);
  for (let i=0; i<6; i++) mast.plank(gold,.21*Math.cos(i*Math.PI/3),6.2+.21*Math.sin(i*Math.PI/3),0,.2,.045,.05,0,i*Math.PI/3);
  mast.round(vermilion,0,6.2,0,.18,.18,.18);
  mast.finish();
  return [[0x2d3350,0x5c6796,5.6,1.9],[crimson,0xff7f7a,4.85,1.6],[0x2f7fe0,0x86c4ff,4.2,1.3]].map(([dark,light,up,long],n) => {
    const fish = kit(parent,'carp-streamer',batch), {post,round,plank} = fish;
    fish.group.position.set(x,y+up,z);
    const thick = long*.24;
    for (let i=0; i<7; i++) {
      const t = i/6;
      post(i ? (i%2 ? light : dark) : paper,.16+t*long*.84,0,0,thick*(1-.42*t),long*.15,thick*(1-.42*t),0,Math.PI/2);
    }
    for (const s of [-1,1]) {
      round(0xffffff,.2,thick*.12,s*thick*.44,thick*.4,thick*.4,.07);
      round(0x14121c,.19,thick*.12,s*thick*.5,thick*.2,thick*.2,.06);
      plank(dark,.16+long*1.02,s*thick*.24,0,long*.24,thick*.3,.05,0,s*.5);
    }
    fish.finish();
    return {group:fish.group,phase:n*1.3};
  });
}

// Concrete poles with sagging wires: the skyline of every animated Japanese suburb.
function powerLines(root, batch, lamps, groundAt) {
  const posts = [], blocks = [], wires = [], strung = new Set(), top = 7.4;
  const group = new T.Group();
  group.name = 'power-lines';
  root.add(group);
  lamps.forEach(([x,z],i) => {
    const y = groundAt(x,z);
    posts.push([0xb9bcc2,[x,y+4,z],[.24,8,.24]],[0x8f98a6,[x+.33,y+6.1,z],[.42,.75,.42]]);
    for (const up of [top,6.75]) blocks.push([0x6d5a50,[x,y+up,z],[1.7,.12,.12]]);
    for (const s of [-1,0,1]) posts.push([cream,[x+s*.7,y+top+.15,z],[.1,.2,.1]]);
    blocks.push([0x7d8590,[x,y+4.7,z+.42],[.1,.1,.95]],[0xfff3b8,[x,y+4.62,z+.86],[.3,.14,.5]]);
    for (let j=0; j<4; j++) blocks.push([j%2 ? 0x23202c : 0xffd23e,[x,y+.55+j*.24,z],[.25,.24,.25]]);
    lamps.map((to,j) => [Math.hypot(to[0]-x,to[1]-z),j]).filter(([far,j]) => j!==i && far<48)
      .sort((a,b) => a[0]-b[0]).slice(0,2).forEach(([,j]) => {
        const key = Math.min(i,j)+'-'+Math.max(i,j);
        if (strung.has(key)) return;
        strung.add(key);
        const [u,v] = lamps[j], end = groundAt(u,v);
        for (const s of [-1,0,1]) {
          const at = t => new T.Vector3(x+(u-x)*t+s*.7,y+(end-y)*t+top+.2-4*t*(1-t)*(.75+.1*s),z+(v-z)*t);
          for (let n=0; n<8; n++) wires.push([at(n/8),at((n+1)/8)]);
        }
      });
  });
  batch(group,new T.CylinderGeometry(.5,.5,1,10),posts);
  batch(group,new T.BoxGeometry(),blocks);
  const cable = new T.InstancedMesh(new T.BoxGeometry(),new T.MeshBasicMaterial({color:0x1d1a2e}),wires.length);
  const piece = new T.Object3D();
  wires.forEach(([a,b],i) => {
    piece.position.copy(a).lerp(b,.5);
    piece.lookAt(b);
    piece.scale.set(.032,.032,a.distanceTo(b));
    piece.updateMatrix();
    cable.setMatrixAt(i,piece.matrix);
  });
  group.add(cable);
}

function gateway(k, w, d) {
  const {plank,post} = k;
  for (const s of [-1,1]) for (const v of [-d/2+.24,0,d/2-.24]) {
    post(vermilion,s*(w/2-.24),1.72,v,.34,3.44,.34);
    post(lacquer,s*(w/2-.24),.18,v,.44,.36,.44);
  }
  for (const s of [-1,1]) {
    plank(vermilion,0,3.05,s*(d/2-.24),w,.22,.2);
    for (let i=0; i<5; i++) lantern(k,(i-2)*w*.19,2.62,s*(d/2-.24),.34,i%2 ? paper : vermilion);
  }
}

function noodleShop(k, w, d) {
  const {plank,round,tip} = k, front = d/2;
  plank(cream,0,1.68,0,w+.05,3.32,d+.05);
  for (let i=0; i<=8; i++) for (const s of [-1,1]) plank(cedar,(i/8-.5)*w,1.68,s*(d/2+.05),.15,3.34,.12);
  for (let i=0; i<=8; i++) for (const s of [-1,1]) plank(cedar,s*(w/2+.05),1.68,(i/8-.5)*d,.12,3.34,.15);
  for (const y of [.12,1.1,3.2]) for (const s of [-1,1]) {
    plank(cedar,0,y,s*(d/2+.06),w,.15,.13);
    plank(cedar,s*(w/2+.06),y,0,.13,.15,d);
  }
  // Sliding paper doors behind the shop curtain.
  plank(paper,0,1.3,front+.13,w*.62,2.5,.1);
  for (let i=0; i<=8; i++) plank(cedar,(i/8-.5)*w*.62,1.3,front+.2,.05,2.5,.06);
  for (const y of [.5,1.1,1.7,2.3]) plank(cedar,0,y,front+.2,w*.62,.05,.06);
  for (let i=0; i<5; i++) {
    const u = (i-2)*w*.135;
    plank(crimson,u,2.42,front+.42,w*.128,.95,.05);
    round(paper,u,2.4,front+.45,.5,.5,.03);
  }
  plank(cedar,0,2.92,front+.42,w*.74,.08,.08);
  // The sign shows what is on the menu.
  plank(lacquer,0,3.72,front+.62,3.5,1.1,.16);
  plank(paper,0,3.72,front+.7,3.3,.92,.06);
  for (const s of [-1,0,1]) {
    tip(0xff7a1c,s*1.02,3.62,front+.76,.3,.66,.12,0,Math.PI);
    for (const t of [-1,0,1]) round(0x3da34a,s*1.02+t*.09,4.04,front+.76,.09,.28,.08,0,-t*.5);
  }
  for (const s of [-1,1]) for (const y of [2.2,2.75]) lantern(k,s*w*.41,y,front+.55,.42);
}

function festivalWagon(k) {
  const {plank,post,round} = k;
  plank(lacquer,0,.62,0,7.5,.26,2.6);
  plank(vermilion,0,1.14,0,7.4,.86,2.9);
  for (const s of [-1,1]) {
    for (const y of [.76,1.54]) plank(gold,0,y,s*1.46,7.5,.09,.09);
    for (const u of [-2.5,2.5]) {
      post(lacquer,u,.5,s*1.42,1,.2,1,0,0,Math.PI/2);
      post(gold,u,.5,s*1.54,.34,.08,.34,0,0,Math.PI/2);
      for (let i=0; i<4; i++) plank(gold,u,.5,s*1.53,.86,.06,.05,0,i*Math.PI/4);
    }
    for (let i=0; i<=6; i++) plank(lacquer,(i/6-.5)*7.2,2.3,s*1.38,.13,1.55,.13);
    for (let i=0; i<6; i++) {
      plank(i%2 ? paper : crimson,(i-2.5)*1.2,2.72,s*1.4,1.06,.62,.05);
      lantern(k,(i-2.5)*1.2,2.72,s*1.68,.34,i%2 ? vermilion : paper);
    }
    for (let i=0; i<7; i++) round(gold,(i-3)*1.05,1.15,s*1.47,.34,.34,.07);
    plank(crimson,s*3.6,2.3,0,.07,1.5,2.5);
    round(paper,s*3.65,2.3,0,.06,.95,.95);
  }
  plank(lacquer,0,3.17,0,7.45,.16,3.04);
  for (const s of [-1,1]) plank(gold,0,3.17,s*1.53,7.5,.08,.07);
  landingRoof(k,indigo,gold);
}

function shrineBack({plank}) {
  for (const s of [-1,1]) for (let j=0; j<4; j++) {
    plank(bamboo,s*2.35,.5,-.25-j*.36,.09,1,.09);
    plank(0xb09b3c,s*2.35,.35+j*.2,-.7,.06,.06,1.38);
  }
  for (let i=0; i<=16; i++) plank(i%2 ? bamboo : 0xdacb6c,(i/16-.5)*4.7,.62,-1.38,.13,1.24,.1);
  for (const y of [.32,.96]) plank(cedar,0,y,-1.31,4.8,.08,.07);
  // Wooden wish plaques.
  for (let i=0; i<7; i++) {
    plank(0xe8b876,(i-3)*.55,.72,-1.25,.36,.27,.04);
    plank(crimson,(i-3)*.55,.89,-1.24,.03,.12,.03);
  }
}

// Straight tile ridges with a raised ornament at either end of each neighbor's roof.
function ridges(root, batch, roofs) {
  const items = [];
  for (const ridge of roofs.map(ridgeOf)) {
    if (!ridge) continue;
    const {at,y,angle,long} = ridge, [mx,mz] = at(.5);
    items.push([night,[mx,y+.06,mz],[long,.26,.34],angle],[0x4a6dbb,[mx,y+.2,mz],[long,.09,.2],angle]);
    for (const [u,v] of [at(0),at(1)])
      items.push([night,[u,y+.2,v],[.24,.62,.5],angle],[gold,[u,y+.3,v],[.27,.2,.2],angle]);
  }
  batch(root,new T.BoxGeometry(),items);
}

const fallingPetals = () => drifting(new T.CircleGeometry(.5,5),new T.MeshBasicMaterial({side:T.DoubleSide}),
  {name:'falling-petals',count:110,high:6,lift:-.2,colors:pinks,random:randomizer(5)},
  (pose,[a,b,c,turn],t) => {
    pose.position.set(a+t*.55+.3*Math.sin(t+turn),b-t*.42,c+t*.25+.3*Math.cos(t*.8+turn));
    pose.rotation.set(t*1.3+turn,t+turn*2,turn);
    pose.scale.set(.085,.052,.06);
  });

// Small clusters of blossom around the crowns, and fallen petals in a ring below.
function dressCherries(root, batch, cherryTrees, groundAt) {
  const clusters = [], fallen = [], random = randomizer(29);
  for (const [u,y,v,size] of cherryTrees) {
    for (let i=0; i<9; i++) {
      const a = i*2.4+u, up = .42-i*.1, out = size*(.5+.12*random()), r = size*(.2+.13*random());
      clusters.push([pinks[(i*3+Math.floor(u))&3],[u+Math.cos(a)*out,y+size*(.12+up*.8),v+Math.sin(a)*out],[r,r*.9,r],a]);
    }
    if (Math.hypot(u-60,v-60)>80) continue;
    for (let i=0; i<26; i++) {
      const a = random()*6.3, out = size*.85*Math.sqrt(random()), p = u+Math.cos(a)*out, q = v+Math.sin(a)*out;
      fallen.push([pinks[i&3],[p,groundAt(p,q)+.025,q],[.12,.02,.08],a]);
    }
  }
  const group = new T.Group();
  group.name = 'cherry-blossom';
  root.add(group);
  batch(group,new T.DodecahedronGeometry(.5),clusters);
  batch(group,new T.CylinderGeometry(.5,.5,1,5),fallen);
}

function henTemple(k) {
  tiledRoof(k,-2.6,3.16,-.6,4.9,4.4,.95);
  k.plank(cream,-2.6,4.25,-.6,1.9,.6,1.7);
  for (const a of [-1,1]) for (const b of [-1,1]) k.plank(vermilion,-2.6+a*.95,4.25,-.6+b*.85,.14,.62,.14);
  tiledRoof(k,-2.6,4.5,-.6,2.6,2.4,.8);
  k.post(gold,-2.6,5.6,-.6,.08,.7,.08);
  for (const a of [-1,1]) lantern(k,-2.6+a*2.3,2.75,1.55,.34);
}

function teaTable({plank,round,post}) {
  plank(indigo,0,1.04,0,2.68,.016,.46);
  for (const s of [-1,1]) {
    plank(paper,0,1.05,s*.17,2.67,.008,.03);
    round(0x3f8f7a,s*.7,1.13,0,.3,.22,.3);
    post(paper,s*.32,1.1,.06,.13,.11,.13);
    round(pinks[1],s*.98,1.12,.02,.16,.15,.16);
    round(0x8ecf6b,s*1.13,1.12,.02,.16,.15,.16);
  }
}

const look = {
  tower:{name:'pagoda',draw:pagoda},
  gate:{name:'torii',draw:(k,half) => torii(k,half+.24,2.85)},
  archery:{name:'torii',draw(k) { torii(k,2.35,3.5); shrineBack(k); }},
  stable:{name:'pavilion',draw:gateway,cover:{name:'tile-roof',draw:(k,w,d) => tiledRoof(k,0,3.4,0,w,d,1.5)}},
  smithy:{name:'noodle-shop',draw(k,w,d) { noodleShop(k,w,d); tiledRoof(k,0,3.34,0,w+.3,d+.3,1.7); }},
  henhouse:{name:'hen-temple',draw:henTemple},
  caravan:{name:'festival-wagon',draw:festivalWagon},
  table:{name:'tea-table',draw:teaTable},
};

export function buildAnime(scene, world) {
  const {data,groundAt,batch,lamps,roofs,cherryTrees,facing} = world;
  const {root,place} = standIns(scene,'manga-village',world,look);
  for (const [u,v] of pathside(data.placed)) {
    const k = place('stone-lantern',u,groundAt(u,v),v);
    stoneLantern(k,0,0);
    k.finish();
  }
  const [fu,fv] = flagpole, streamers = carpStreamers(root,batch,fu,groundAt(fu,fv),fv);
  powerLines(root,batch,lamps,groundAt);
  ridges(root,batch,roofs);
  dressCherries(root,batch,cherryTrees,groundAt);

  // Azaleas along the tops of the hedges near the garden.
  const azaleas = [], random = randomizer(63);
  alongHedges(data.hedges,random,1.5,({n,high,at}) => {
    const [u,v] = at(.86+.2*random()), size = .17+random()*.15;
    azaleas.push([[0xff5fa2,0xff8fc0,0xffffff][n%3],
      [u,groundAt(u,v)+high*(.4+.5*random()),v],[size,size,size],random()*6]);
  });
  batch(root,new T.DodecahedronGeometry(.5),azaleas);

  const air = airspace(scene,root,groundAt,buildSky(facing),fallingPetals());
  return {
    root,
    show:air.show,
    animate(now,camera,position,indoors) {
      air.animate(now,camera,position,indoors);
      for (const {group,phase} of streamers) {
        group.rotation.y = -.5+.24*Math.sin(now*.0011+phase);
        group.rotation.z = -.12+.09*Math.sin(now*.0019+phase);
      }
    },
  };
}
