import * as T from './three.module.min.js';

const version = new URL(import.meta.url).search;
const [
  {airspace,alongHedges,drifting,flagpole,glowing,kit,landingRoof,pathside,ridgeOf,skyCanvas,skyDome,standIns},
  {noise,repeating},
] = await Promise.all([import('./shared.js'+version),import('./grounds.js'+version)]);

const white=0xf4f3ff, hull=0xc9cce6, steel=0x7f86ad, navy=0x262b5c, orange=0xff8a2b, cyan=0x5ef0ff;
const magenta=0xff6fd8, amber=0xffd873, violet=0x9a7bff, glass=0x8fd6ff, carrot=0xff7a1c, leaf=0x46c46a;

// Leaves, trunks, flowers and grass, as crystals growing out of the dust.
export const crystals = new Map([
  [0x478e48,0x16a8b8],[0x62a53b,0x35cfd0],[0x81b83e,0xff7fd6],[0x92be42,0xffb9ec],
  [0x5fa23c,0xff9ae0],[0x6fb044,0xffb3ec],[0x7fbd4b,0xd98cff],[0xd8352c,amber],[0xe9b23a,cyan],
  [0x865434,0x9da1c8],[0x7d5a3c,0x9da1c8],[0x629f37,0x9b95c9],
  [0xfff1e8,0xc9fbff],[0xffd132,cyan],[0xff887e,magenta],[0xfef5ff,0xd9c8ff],
]);
export const spires = color => {
  const {h,s,l} = color.getHSL({});
  return color.setHSL(.62+(h-.35)*2.2,Math.min(.75,s*1.9),Math.min(.72,l*1.75)).getHex();
};
// Window frames, doors and glazing on the neighbors' houses.
export const airlocks = new Map([
  [0xf4f1ea,steel],[0xfff9ea,steel],[0xb9b3a8,orange],[0x5d6468,0x4a5288],[0x5c7f96,amber],[0x9b8d7d,hull],
]);

function smooth(u, v) {
  const i = Math.floor(u), j = Math.floor(v), a = u-i, b = v-j;
  const s = a*a*(3-2*a), t = b*b*(3-2*b);
  return (noise(i,j)*(1-s)+noise(i+1,j)*s)*(1-t)+(noise(i,j+1)*(1-s)+noise(i+1,j+1)*s)*t;
}

// Moon dust full of craters, in a square that repeats without seams.
function regolith(random) {
  const canvas = document.createElement('canvas'), n = canvas.width = canvas.height = 1024;
  const g = canvas.getContext('2d');
  g.fillStyle = '#d3d1e6';
  g.fillRect(0,0,n,n);
  const around = (x,y,r,draw) => {
    for (const u of [x-n,x,x+n]) for (const v of [y-n,y,y+n])
      if (u>-r && u<n+r && v>-r && v<n+r) draw(u,v);
  };
  for (let i=0; i<2600; i++) {
    const r = 1+random()*2.6;
    g.fillStyle = i%2 ? '#b9b6d455' : '#f3f1ff66';
    around(random()*n,random()*n,r,(u,v) => {
      g.beginPath();
      g.arc(u,v,r,0,2*Math.PI);
      g.fill();
    });
  }
  for (let i=0; i<46; i++) {
    const r = i<4 ? 62+random()*34 : 7+random()**2*34;
    around(random()*n,random()*n,r*1.4,(u,v) => {
      const disc = (dx,dy,size,color) => {
        g.fillStyle = color;
        g.beginPath();
        g.arc(u+dx*r,v+dy*r,size*r,0,2*Math.PI);
        g.fill();
      };
      // The light comes from the upper left, as from the sun in the game.
      disc(.02,.03,1.16,'#c3c0dc');
      disc(-.05,-.05,1.1,'#ebe9fb');
      disc(0,0,.94,'#9d99c2');
      disc(.09,.09,.84,'#bab6d6');
      disc(.15,.15,.62,'#c8c5e0');
    });
  }
  return repeating(canvas);
}

let dustMap;
// The same measured slopes under a coat of dust. Returns the switch between dust and lawn.
export function dustOver(ground, random) {
  const lawn = {geometry:ground.geometry,material:ground.material}, {position,normal} = lawn.geometry.attributes;
  const geometry = new T.BufferGeometry(), uv = [], colors = [], tint = new T.Color();
  const pale = new T.Color(0xffffff), dim = new T.Color(0xa9a2d6);
  for (let i=0; i<position.count; i++) {
    const u = position.getX(i), v = position.getZ(i);
    uv.push(u/30,-v/30);
    tint.copy(pale).lerp(dim,.75*smooth(u/23+90,v/23+90)*smooth(u/9+40,v/9+70)+.12).toArray(colors,i*3);
  }
  geometry.setAttribute('position',position);
  geometry.setAttribute('normal',normal);
  geometry.setAttribute('uv',new T.Float32BufferAttribute(uv,2));
  geometry.setAttribute('color',new T.Float32BufferAttribute(colors,3));
  geometry.setIndex(lawn.geometry.index);
  dustMap ??= regolith(random);
  const dust = {geometry,material:new T.MeshLambertMaterial({map:dustMap,vertexColors:true,side:T.DoubleSide})};
  return on => Object.assign(ground,on ? dust : lawn);
}

// Hedges turn into ridges of moon rock.
export function rockOver(hedges) {
  const rock = [0x7d78a8,0x918cbd,0xa5a0cf,0xb9b5de].map(color => new T.Color(color));
  const swaps = hedges.map((hedge,n) => {
    const day = hedge.geometry.attributes.color, colors = [];
    for (let i=0; i<day.count; i+=3) {
      const {r,g,b} = rock[Math.floor(noise(i,n)*4)];
      colors.push(r,g,b,r,g,b,r,g,b);
    }
    return {hedge,day,night:new T.Float32BufferAttribute(colors,3)};
  });
  return on => { for (const {hedge,day,night} of swaps) hedge.geometry.setAttribute('color',on ? night : day); };
}

function ringOver(random) {
  const canvas = document.createElement('canvas'), n = canvas.width = canvas.height = 512, c = n/2, r = 206;
  const g = canvas.getContext('2d');
  const halo = g.createRadialGradient(c,c,r*.9,c,c,c);
  halo.addColorStop(0,'#8fd6ffcc');
  halo.addColorStop(1,'#8fd6ff00');
  g.fillStyle = halo;
  g.fillRect(0,0,n,n);
  g.beginPath();
  g.arc(c,c,r,0,2*Math.PI);
  g.clip();
  g.fillStyle = '#2f86ec';
  g.fillRect(0,0,n,n);
  const blob = (x,y,size,color,flat = 1) => {
    g.fillStyle = color;
    for (let i=0; i<11; i++) {
      const a = random()*6.3, d = size*.6*random(), s = size*(.35+.3*random());
      g.beginPath();
      g.ellipse(x+Math.cos(a)*d,y+Math.sin(a)*d*flat,s,s*flat,0,0,2*Math.PI);
      g.fill();
    }
  };
  for (const [x,y,size] of [[165,165,66],[205,325,60],[345,190,72],[385,330,44],[290,95,34]]) {
    blob(x,y,size*1.12,'#7fd8e8');
    blob(x,y,size,'#4fc56c');
    blob(x+8,y+6,size*.45,'#e3cf7c');
  }
  blob(256,52,58,'#ffffff',.35);
  blob(256,462,66,'#ffffff',.3);
  for (const [x,y,size] of [[120,250,46],[300,265,58],[230,140,40],[390,250,42],[290,395,48]]) blob(x,y,size,'#ffffffdd',.28);
  const night = g.createRadialGradient(c-70,c-70,r*.55,c-40,c-40,r*1.35);
  night.addColorStop(0,'#1a1a5200');
  night.addColorStop(1,'#1a1a52d8');
  g.fillStyle = night;
  g.fillRect(0,0,n,n);
  const map = new T.CanvasTexture(canvas);
  map.colorSpace = T.SRGBColorSpace;
  return new T.Mesh(new T.CircleGeometry(27,48),new T.MeshBasicMaterial({map,transparent:true,fog:false,depthWrite:false,side:T.DoubleSide}));
}

// Stars and nebulas on a dome that follows the camera, with the Earth low in the direction of `towards`.
function buildSky(towards, random) {
  const {canvas,g,w,h,level} = skyCanvas([[0,'#0c0b2e'],[.5,'#1d1857'],[.82,'#43328f'],[1,'#6f5fc0']]);
  // A circle in the sky is wider on the canvas the closer it is to the top.
  const wide = y => 1/Math.max(.12,Math.cos(Math.PI/2*(1-y/level)));
  const spot = (x,y,r,fill) => {
    for (const u of [x-w,x,x+w]) {
      g.save();
      g.translate(u,y);
      g.scale(wide(y),1);
      g.fillStyle = fill;
      g.beginPath();
      g.arc(0,0,r,0,2*Math.PI);
      g.fill();
      g.restore();
    }
  };
  for (let i=0; i<130; i++) {
    const t = random(), x = t*w, y = level*(.5+.27*Math.sin(t*2*Math.PI+1))+(random()-.5)*150, r = 50+random()*110;
    const glow = g.createRadialGradient(0,0,0,0,0,r), tint = ['#ff6fd8','#5ab8ff','#a06bff'][i%3];
    glow.addColorStop(0,tint+'26');
    glow.addColorStop(1,tint+'00');
    spot(x,y,r,glow);
  }
  for (let i=0; i<1500; i++) {
    const y = level*(1-random()**1.25)*.985, bright = random();
    spot(random()*w,y,bright>.96 ? 2.7 : .7+bright*1.1,['#ffffff','#cfe4ff','#ffe9c4'][i%3]);
  }
  for (let i=0; i<44; i++) {
    const x = random()*w, y = level*(.35+.58*random()), r = 7+random()*8;
    g.fillStyle = '#ffffff';
    g.beginPath();
    for (let k=0; k<8; k++) {
      const a = k*Math.PI/4, d = k%2 ? r*.17 : r;
      g.lineTo(x+Math.sin(a)*d,y+Math.cos(a)*d);
    }
    g.fill();
  }
  // Far mountains, paler towards the horizon.
  for (const [color,high,seed] of [['#5a4ba8',74,3],['#6c5cb9',46,8]]) {
    g.fillStyle = color;
    g.beginPath();
    g.moveTo(0,h);
    const steps = 128;
    for (let i=0; i<=steps; i++) g.lineTo(i/steps*w,level+6-high*(.15+.85*noise(i%steps,seed)*smooth((i%steps)/9,seed)*1.5));
    g.lineTo(w,h);
    g.fill();
  }
  const sky = skyDome(canvas,'moon-sky');
  const earth = ringOver(random), turn = Math.atan2(towards[0],towards[1])+.3;
  earth.name = 'earth';
  earth.position.set(Math.sin(turn)*132,33,Math.cos(turn)*132);
  earth.lookAt(0,0,0);
  earth.renderOrder = -1;
  sky.add(earth);
  return sky;
}

function rocket({plank,post,round,tip}, x, y, z, size, trim) {
  const s = size;
  post(white,x,y+s*1.35,z,s*.92,s*1.9,s*.92);
  post(trim,x,y+s*.62,z,s*.95,s*.16,s*.95);
  post(trim,x,y+s*2.2,z,s*.95,s*.14,s*.95);
  round(white,x,y+s*2.3,z,s*.92,s*1.1,s*.92);
  tip(trim,x,y+s*2.98,z,s*.5,s*.62,s*.5);
  post(steel,x,y+s*.28,z,s*.56,s*.32,s*.56);
  for (let i=0; i<4; i++) {
    const a = i*Math.PI/2+Math.PI/4, c = Math.cos(a), d = Math.sin(a);
    plank(trim,x+c*s*.56,y+s*.52,z-d*s*.56,s*.5,s*.62,s*.09,a);
    plank(trim,x+c*s*.76,y+s*.2,z-d*s*.76,s*.18,s*.4,s*.09,a);
  }
  for (const side of [-1,1]) {
    round(steel,x,y+s*1.62,z+side*s*.42,s*.48,s*.48,s*.16);
    round(glass,x,y+s*1.62,z+side*s*.46,s*.36,s*.36,s*.14);
  }
}

// The nose of a rocket on each play tower, over the measured deck.
function rocketTower(k, {deck,half,ridge}) {
  const {plank,post,round,tip} = k;
  for (const a of [-1,1]) for (const b of [-1,1]) {
    post(white,a*half,deck+1,b*half,.17,2,.17);
    round(cyan,a*half,deck+.05,b*half,.24,.24,.24);
  }
  for (const s of [-1,1]) {
    plank(orange,0,deck+.7,s*half,half*2,.12,.1);
    round(steel,0,deck+.4,s*half,.5,.5,.12);
    round(glass,0,deck+.4,s*(half+.03),.38,.38,.12);
    plank(orange,s*(half+.42),ridge-.3,0,.7,.14,.12,0,-s*.7);
    plank(orange,0,ridge-.3,s*(half+.42),.12,.14,.7,0,0,s*.7);
  }
  const wide = half*2+.62;
  post(steel,0,ridge-.42,0,wide+.14,.16,wide+.14);
  post(white,0,ridge-.1,0,wide,.56,wide);
  post(orange,0,ridge+.24,0,wide+.05,.15,wide+.05);
  round(white,0,ridge+.3,0,wide*.98,2.5,wide*.98);
  round(orange,0,ridge+1.32,0,wide*.4,.72,wide*.4);
  post(steel,0,ridge+2,0,.07,.8,.07);
  round(cyan,0,ridge+2.42,0,.2,.2,.2);
  tip(orange,0,ridge+1.72,0,.3,.4,.3);
}

// Lamps are drawn together, so they are placed among all the objects rather than on their own.
function lampAt(lights, [u,y,v], angle, [w,h,d]=[1,1,1]) {
  const c = Math.cos(angle), s = Math.sin(angle);
  return (a,up,b,size,color) => lights.push([color,[u+a*w*c+b*d*s,y+up*h,v-a*w*s+b*d*c],[size*w,size*h,size*d]]);
}

// A lit frame around a gate or a goal.
function airlock({plank,post,round,lamp}, half, high) {
  for (const s of [-1,1]) {
    post(white,s*half,high/2,0,.34,high,.34);
    post(navy,s*half,.16,0,.5,.32,.5);
    for (let i=0; i<3; i++) post(i%2 ? steel : orange,s*half,high*(.3+i*.2),0,.37,.12,.37);
    round(white,s*half,high,0,.5,.5,.5);
  }
  const n = 12;
  for (let i=0; i<n; i++) {
    const a = Math.PI*(i+.5)/n, x = -Math.cos(a)*half, y = high+Math.sin(a)*.8;
    const tilt = Math.atan2(Math.cos(a)*.8,Math.sin(a)*half);
    plank(i%2 ? orange : white,x,y,0,half*Math.PI/n*1.15,.24,.34,0,tilt);
  }
  round(navy,0,high+.86,0,.66,.66,.4);
  for (const s of [-1,1]) for (const b of [-1,1]) lamp(s*half,high*.82,b*.19,.16,cyan);
  for (const b of [-1,1]) lamp(0,high+.86,b*.22,.34,leaf);
}

function goal(k) {
  const {plank} = k;
  airlock(k,2.35,2.6);
  for (const s of [-1,1]) for (const y of [.5,1.2,1.9]) plank(steel,s*2.35,y,-.7,.08,.08,1.4);
  for (let i=0; i<9; i++) plank(i%2 ? hull : steel,(i-4)*.56,1.05,-1.38,.1,2.1,.08);
  for (const y of [.5,1.2,1.9]) plank(orange,0,y,-1.34,4.6,.08,.08);
}

// Six wheels and a round nose.
function rover(k, trim=orange) {
  const {plank,post,round,lamp} = k;
  plank(navy,0,.82,0,7.2,.34,2.3);
  plank(white,0,2.02,0,6.9,2.1,2.86);
  for (const s of [-1,1]) {
    round(s>0 ? 0x4a86e8 : white,s*3.4,2.16,0,.8,1.5,2.6);
    plank(trim,s*3.5,1.2,0,.24,.36,2.8);
    plank(trim,0,1.36,s*1.45,6.9,.26,.06);
    plank(steel,0,2.98,s*1.45,6.9,.16,.07);
    for (const u of [-2.4,-.8,.8]) {
      round(steel,u,2.2,s*1.43,1.05,1.05,.16);
      round(amber,u,2.2,s*1.47,.8,.8,.16);
    }
    for (const u of [-2.55,0,2.55]) {
      post(0x3a3f6e,u,.56,s*1.36,1.12,.42,1.12,0,0,Math.PI/2);
      post(hull,u,.56,s*1.59,.6,.06,.6,0,0,Math.PI/2);
      for (let i=0; i<8; i++) {
        const a = i*Math.PI/4;
        plank(steel,u+Math.cos(a)*.55,.56+Math.sin(a)*.55,s*1.36,.13,.2,.44,0,a);
      }
    }
  }
  plank(navy,2.3,2,1.45,1.1,1.8,.07);
  plank(hull,2.3,2,1.49,.92,1.62,.06);
  plank(white,0,3.19,0,7.4,.16,3.04);
  landingRoof(k,steel,trim);
  post(steel,-3.2,3.95,1.1,.08,1.3,.08);
  for (const s of [-1,1]) lamp(3.95,1.45,s*.95,.34,amber);
  lamp(-3.2,4.65,1.1,.24,magenta);
}

// An open two-seater under a solar roof.
function buggy(k, trim) {
  const {plank,post,round,lamp} = k;
  plank(navy,0,.22,0,4.1,.12,1.2);
  plank(hull,0,.29,0,4.1,.02,1.16);
  for (const s of [-1,1]) {
    plank(trim,0,.36,s*.6,1.5,.16,.08);
    for (const u of [-1.4,1.4]) {
      post(0x3a3f6e,u,.42,s*.76,.84,.26,.84,0,0,Math.PI/2);
      post(hull,u,.42,s*.9,.46,.04,.46,0,0,Math.PI/2);
      post(trim,u,.42,s*.92,.16,.04,.16,0,0,Math.PI/2);
      for (let i=0; i<8; i++) {
        const a = i*Math.PI/4;
        plank(steel,u+Math.cos(a)*.41,.42+Math.sin(a)*.41,s*.76,.09,.14,.28,0,a);
      }
      // Mudguards over the wheels.
      for (const t of [-1,0,1]) plank(white,u+t*.36,.98-.1*Math.abs(t),s*.76,.4,.05,.34,0,-t*.5);
    }
    plank(white,-.5,.58,s*.31,.5,.12,.44);
    plank(white,-.76,.9,s*.31,.1,.62,.44,0,.16);
    plank(trim,-.7,1.04,s*.31,.06,.14,.46,0,.16);
    for (const u of [-1.98,-.98,1.98]) post(steel,u,.86,s*.55,.06,1.16,.06);
    plank(trim,0,1.43,s*.88,4.4,.1,.06);
    lamp(2.12,.62,s*.36,.2,amber);
    lamp(-2.1,.5,s*.44,.13,magenta);
  }
  // The solar roof has the height of the car's, where the rabbit lands.
  plank(white,0,1.43,0,4.4,.08,1.72);
  for (let i=0; i<6; i++) for (const s of [-1,1]) plank((i+s)%4 ? 0x2c4bb0 : 0x3a63d6,(i-2.5)*.71,1.47,s*.41,.66,.04,.76);
  // The nose with a control panel and a joystick.
  round(white,1.62,.5,0,1.1,.74,1.1);
  plank(navy,1.02,.78,0,.1,.3,.9,0,.4);
  plank(cyan,.97,.8,0,.05,.18,.7,0,.4);
  post(steel,.62,.5,0,.05,.42,.05);
  round(trim,.62,.74,0,.13,.13,.13);
  // A crate of carrots behind the seats.
  plank(steel,-1.55,.52,0,.9,.44,1);
  for (let i=0; i<6; i++) {
    const u = -1.8+(i%3)*.25, v = i<3 ? -.22 : .22;
    round(carrot,u,.78,v,.2,.34,.2);
    round(leaf,u,.98,v,.14,.2,.14);
  }
  post(steel,-2.1,1.85,.78,.04,.76,.04);
  lamp(-2.1,2.26,.78,.12,cyan);
}

// A cargo shuttle on landing legs. The deck and the raised stern follow house.boatSurfaces, where the rabbit lands.
function shuttle(k, trim) {
  const {plank,post,round,lamp} = k;
  plank(white,-1.05,1.21,0,4.5,.62,2.2);
  post(white,1.2,1.21,0,4.6,.62,2.3);
  round(hull,-.1,.95,0,6.5,.9,1.9);
  plank(steel,-1.05,1.53,0,4.44,.04,2.14);
  post(steel,1.2,1.53,0,4.5,.04,2.24);
  post(trim,1.2,1.34,0,4.64,.12,2.34);
  // The raised stern, sloping gently aft.
  plank(hull,-1.3,1.72,0,2.8,.3,1.76,0,.054);
  plank(navy,-1.3,1.9,0,2.8,.05,1.8,0,.054);
  plank(hull,-2.85,1.68,0,.42,.05,1.8,0,Math.PI/4);
  plank(hull,.35,1.76,0,.67,.05,1.8,0,-.733);
  for (let i=0; i<4; i++) plank(i%2 ? 0x2c4bb0 : 0x3a63d6,-2.3+i*.66,1.875+i*.036,0,.58,.05,1.5,0,.054);
  for (const s of [-1,1]) {
    plank(trim,-1.05,1.34,s*1.1,4.5,.12,.06);
    for (const u of [-2.4,-1.4,-.4]) {
      round(steel,u,1.12,s*1.08,.36,.36,.12);
      round(amber,u,1.12,s*1.11,.26,.26,.12);
    }
    // Swept fins with a light at the tip.
    plank(trim,-2.9,2.1,s*1.05,.9,1,.08,0,-.4);
    lamp(-3.1,2.62,s*1.05,.18,magenta);
    // Two engines at the stern.
    post(steel,-3.4,1.1,s*.55,.7,.44,.7,0,Math.PI/2);
    post(navy,-3.6,1.1,s*.55,.86,.16,.86,0,Math.PI/2);
    lamp(-3.68,1.1,s*.55,.5,cyan);
    for (const u of [-2.2,1.6]) {
      post(steel,u,.5,s*.86,.1,.95,.1,0,0,-s*.3);
      post(navy,u,.06,s*1,.5,.12,.5);
    }
    round(glass,2.72,1.2,s*.62,.8,.34,.5,-s*.5);
  }
  post(steel,3.85,1.2,0,.06,.8,.06,0,Math.PI/2);
  lamp(4.25,1.2,0,.18,amber);
}

// Stand-ins for the parked cars, campers and boat, in the metres of the house.
const vehicles = {
  car:{name:'moon-buggy',draw:buggy},
  // The big rover, scaled so that its roof is where the rabbit lands.
  camper:{name:'moon-rover',draw:rover,size:[1/1.36,2.55/3.35,1/1.36]},
  boat:{name:'moon-shuttle',draw:shuttle},
};
const parkVehicles = batch => (parent,parked) => {
  const convoy = new T.Group(), lights = [], trims = [orange,0x3f8cff,violet,leaf,orange];
  convoy.name = 'moon-convoy';
  parent.add(convoy);
  parked.forEach(({kind,at,turn},i) => {
    const {name,draw,size=[1,1,1]} = vehicles[kind], k = kit(convoy,name,batch), angle = turn*Math.PI/180;
    k.group.position.set(...at);
    k.group.rotation.y = angle;
    k.group.scale.set(...size);
    k.lamp = lampAt(lights,at,angle,size);
    draw(k,trims[i]);
    k.finish();
  });
  glowing(convoy,'vehicle-lights',batch,new T.SphereGeometry(.5,10,8),lights);
  return convoy;
};

// A workshop with a rocket waiting on the roof.
function hangar(k, w, d) {
  const {plank,post,round,lamp} = k, front = d/2;
  plank(white,0,1.68,0,w+.05,3.34,d+.05);
  for (const s of [-1,1]) {
    for (let i=0; i<=6; i++) {
      plank(steel,(i/6-.5)*w,1.68,s*(d/2+.04),.12,3.34,.1);
      plank(steel,s*(w/2+.04),1.68,(i/6-.5)*d,.1,3.34,.12);
    }
    plank(orange,s*(w/2+.06),2.7,0,.06,.3,d);
    for (const v of [-2.6,0,2.6]) {
      round(steel,s*(w/2+.05),1.7,v,.16,1.3,1.3);
      round(amber,s*(w/2+.09),1.7,v,.16,1,1);
    }
  }
  plank(navy,0,1.42,front+.12,w*.7,2.84,.14);
  for (let i=0; i<7; i++) plank(i%2 ? orange : amber,(i/6-.5)*w*.64,.2,front+.2,w*.1,.34,.06,0,.35);
  for (let i=1; i<6; i++) plank(steel,0,.3+i*.46,front+.2,w*.68,.06,.06);
  plank(white,0,3.62,front+.2,w*.62,.9,.2);
  // A carrot rocket on the sign.
  plank(carrot,.1,3.62,front+.33,1.5,.34,.06);
  round(carrot,.85,3.62,front+.33,.6,.34,.08);
  for (const t of [-1,0,1]) round(leaf,-.86,3.62+t*.13,front+.34,.42,.13,.08,0,-t*.4);
  plank(hull,0,3.45,0,w+.5,.22,d+.5);
  post(navy,0,3.62,-.6,4.4,.16,4.4);
  post(orange,0,3.66,-.6,3.6,.14,3.6);
  post(navy,0,3.7,-.6,3.1,.14,3.1);
  rocket(k,0,3.7,-.6,2.5,orange);
  for (const s of [-1,1]) for (const y of [.7,1.7,2.7]) lamp(s*w*.4,y,front+.2,.22,y>2 ? magenta : cyan);
}

function canopyPosts({post,lamp}, w, d) {
  for (const s of [-1,1]) for (const v of [-d/2+.24,0,d/2-.24]) {
    post(white,s*(w/2-.24),1.72,v,.34,3.44,.34);
    post(orange,s*(w/2-.24),.4,v,.4,.2,.4);
    lamp(s*(w/2-.24),3,v+.22,.2,cyan);
  }
}

// An arched canopy with solar cells.
function canopy({plank}, w, d) {
  const n = 9, high = 1.5;
  for (let i=0; i<n; i++) {
    const a = Math.PI*(i+.5)/n, x = -Math.cos(a)*(w/2+.1), y = 3.42+Math.sin(a)*high;
    const tilt = Math.atan2(Math.cos(a)*high,Math.sin(a)*w/2), long = Math.hypot(Math.sin(a)*w/2,Math.cos(a)*high)*Math.PI/n*1.1;
    plank(white,x,y,0,long,.14,d+.3,0,tilt);
    for (let j=0; j<4; j++) plank(j%2 ? 0x2c4bb0 : 0x3a63d6,x,y+.1,(j-1.5)*d/4,long*.86,.06,d/4*.9,0,tilt);
  }
}

function bioDome({plank,post,round,lamp}) {
  post(orange,-2.6,3.2,-.6,4.6,.26,4.3);
  round(0xb8f5d2,-2.6,3.2,-.6,4.4,4.2,4.1);
  for (let i=0; i<4; i++) for (let j=0; j<12; j++) {
    const turn = i*Math.PI/4, up = Math.PI*(j+.5)/12, out = -2.2*Math.cos(up);
    plank(white,-2.6+out*Math.cos(turn),3.2+2.1*Math.sin(up),-.6-.94*out*Math.sin(turn),.6,.1,.1,turn,
      Math.atan2(2.1*Math.cos(up),2.2*Math.sin(up)));
  }
  for (let i=0; i<8; i++) lamp(-2.6+2.3*Math.cos(i*Math.PI/4),3.24,-.6+2.15*Math.sin(i*Math.PI/4),.2,i%2 ? leaf : amber);
}

// Space food in tubes and drinks with a lid.
function rationTable({plank,post,round}) {
  plank(navy,0,1.04,0,2.68,.016,.46);
  for (const s of [-1,1]) {
    plank(cyan,0,1.05,s*.18,2.67,.008,.03);
    post(white,s*.8,1.14,0,.16,.2,.16);
    post(orange,s*.8,1.25,0,.17,.05,.17);
    post(carrot,s*.4,1.1,.05,.11,.42,.11,.4,Math.PI/2);
    round(leaf,s*.4+.2,1.1,-.03,.13,.13,.13);
    post(steel,s*1.1,1.08,0,.34,.05,.34);
  }
}

function lampPost({post,lamp}) {
  post(navy,0,.15,0,.6,.3,.6);
  post(hull,0,2.2,0,.16,4.2,.16);
  post(orange,0,1.1,0,.2,.16,.2);
  post(steel,0,4.35,0,.8,.12,.8);
  lamp(0,4.72,0,.72,cyan);
}

function dish({plank,post,round}, x, y, z, size) {
  post(steel,x,y+size*.45,z,size*.14,size*.9,size*.14);
  round(white,x,y+size,z,size*1.2,size*1.2,size*.32,.6,0,-.7);
  round(hull,x+size*.05,y+size*1.06,z+size*.08,size,size,size*.3,.6,0,-.7);
  plank(orange,x+size*.22,y+size*1.32,z+size*.32,size*.07,size*.07,size*.7,.6,0,-.7);
}

// Domes, dishes and beacons along the ridge of each neighbor's roof.
function rooftops(k, roofs) {
  roofs.map(ridgeOf).forEach((ridge,n) => {
    if (!ridge) return;
    const {at,y,angle,long} = ridge, [mx,mz] = at(.5), [u,v] = at(.14), [p,q] = at(.86);
    k.plank(hull,mx,y+.05,mz,long,.2,.5,angle);
    if (n%3===0) {
      const wide = Math.min(3.4,long*.42);
      k.post(orange,mx,y+.1,mz,wide*1.06,.3,wide*1.06);
      k.round(glass,mx,y+.2,mz,wide,wide*.95,wide);
    } else if (n%3===1) dish(k,mx,y,mz,1.5);
    else rocket(k,mx,y,mz,.72,[orange,violet,0x3f8cff][n%9/3|0]);
    k.post(steel,u,y+.6,v,.07,1.2,.07);
    k.lamp(u,y+1.25,v,.22,n%2 ? magenta : cyan);
    k.lamp(p,y+.3,q,.2,amber);
  });
}

function flag({plank,post,round}) {
  post(hull,0,2.1,0,.09,4.2,.09);
  round(orange,0,4.26,0,.2,.2,.2);
  // Held out by a rod along the top: there is no wind here.
  post(hull,1.05,4.02,0,.06,2.1,.06,0,Math.PI/2);
  for (let i=0; i<7; i++) plank(i%2 ? 0x3f8cff : 0x3a7ff0,.19+i*.29,3.36,.06*Math.sin(i*1.4),.3,1.28,.05);
  for (const s of [-1,1]) {
    round(white,1.05,3.22,s*.09,.62,.56,.08);
    for (const t of [-1,1]) round(white,1.05+t*.15,3.62,s*.09,.17,.52,.08,0,-t*.18);
    for (const t of [-1,1]) round(navy,1.05+t*.12,3.26,s*.13,.08,.1,.05);
    round(magenta,1.05,3.14,s*.13,.1,.07,.05);
  }
}

function saucer(root, batch) {
  const k = kit(root,'saucer',batch);
  k.round(hull,0,0,0,4.2,.8,4.2);
  k.round(violet,0,-.1,0,3.1,.86,3.1);
  k.post(orange,0,0,0,4.25,.1,4.25);
  k.round(glass,0,.36,0,1.8,1.6,1.8);
  k.round(leaf,0,.5,0,.7,.9,.7);
  for (const s of [-1,1]) {
    k.round(0xffffff,s*.15,.74,.3,.22,.24,.12);
    k.round(navy,s*.15,.74,.36,.1,.13,.08);
  }
  k.finish();
  return k.group;
}

// Dust that hangs in the light around the rabbit.
const floatingDust = random => drifting(new T.DodecahedronGeometry(.5),new T.MeshBasicMaterial(),
  {name:'moon-dust',count:90,high:7,colors:[0xffffff,cyan,0xffc4f2],random},
  (pose,[a,b,c,turn],t) => {
    pose.position.set(a+.4*Math.sin(t*.3+turn),b+t*.09,c+.4*Math.cos(t*.23+turn));
    pose.scale.setScalar(.022+.016*Math.sin(t*1.7+turn));
  });

const look = {
  tower:{name:'rocket-tower',draw:rocketTower},
  gate:{name:'airlock',draw:(k,half) => airlock(k,half+.26,2.4)},
  archery:{name:'airlock',draw:goal},
  stable:{name:'solar-canopy',draw:canopyPosts,cover:{name:'solar-roof',draw:canopy}},
  smithy:{name:'rocket-hangar',draw:hangar},
  henhouse:{name:'bio-dome',draw:bioDome},
  caravan:{name:'moon-rover',draw:rover},
  table:{name:'ration-table',draw:rationTable},
};

export function buildMoon(scene, world) {
  const {data,groundAt,batch,lamps,roofs,facing,random} = world, lights = [];
  const {root,place} = standIns(scene,'moon-base',world,look,(k,u,y,v,angle) => { k.lamp = lampAt(lights,[u,y,v],angle); });
  const put = (name,draw,u,y,v,angle) => {
    const k = place(name,u,y,v,angle);
    draw(k);
    k.finish();
  };
  const [fu,fv] = flagpole;
  put('rabbit-flag',flag,fu,groundAt(fu,fv),fv,.5);
  for (const [u,v] of lamps) put('lamp-post',lampPost,u,groundAt(u,v),v);
  put('rooftop',k => rooftops(k,roofs),0,0,0);

  // Points of crystal along the rock ridges near the garden, and beside the paths where lanterns stand in other styles.
  const points = [], sprout = (u,y,v,size,color) => {
    for (let i=0; i<3; i++) {
      const a = i*2.2+u, lean = i ? .5 : .08, high = size*(i ? .75 : 1.25);
      points.push([color,[u+Math.cos(a)*size*(i ? .28 : 0),y+high*.42,v+Math.sin(a)*size*(i ? .28 : 0)],
        [size*.36,high,size*.36],-a,-lean]);
    }
  };
  alongHedges(data.hedges,random,.42,({n,high,at}) => {
    const [u,v] = at(1);
    sprout(u,groundAt(u,v)+high*(.1+.6*random()),v,.26+random()*.24,[cyan,magenta,violet][n%3]);
  });
  pathside(data.placed).forEach(([u,v],i) => sprout(u,groundAt(u,v)-.05,v,[.9,.7,.8,.9][i%4],i === 2 ? cyan : magenta));
  glowing(root,'crystal-points',batch,new T.ConeGeometry(.5,1,5),points);
  glowing(root,'base-lights',batch,new T.SphereGeometry(.5,10,8),lights);

  const sky = buildSky(facing,random), dust = floatingDust(random), ufo = saucer(scene,batch);
  const ring = Array.from({length:8},(_,i) => [i%2 ? amber : cyan,[1.75*Math.cos(i*Math.PI/4),-.16,1.75*Math.sin(i*Math.PI/4)],[.3,.24,.3]]);
  const blinking = glowing(ufo,'saucer-lights',batch,new T.SphereGeometry(.5,8,6),ring);
  const air = airspace(scene,root,groundAt,sky,dust,ufo);
  return {
    root,
    transport:parkVehicles(batch),
    show:air.show,
    animate(now,camera,position,indoors) {
      air.animate(now,camera,position,indoors);
      const t = now*.00012;
      const [u,v] = rabbitHome.saucer;
      ufo.position.set(u+34*Math.cos(t),15+1.6*Math.sin(now*.0007),v+30*Math.sin(t*1.3));
      ufo.rotation.set(.09*Math.sin(now*.0011),now*.0006,.09*Math.cos(now*.0009));
      blinking.visible = now%900<620;
    },
  };
}
