import * as T from './three.module.min.js';

const version = new URL(import.meta.url).search;
const [{x,z,townX,townZ},{randomizer}] = await Promise.all([import('./grounds.js'+version),import('./shared.js'+version)]);

// Everything here is in metres east and north of the middle of the town, read off the aerial photo, and turned in degrees
// from east towards north. A thing's front is on the right-hand side of the way it is turned.
const metre = 1.36, tile = 48;

const looks = {
  regular:{wood:0xa87546,metal:0xe6e9eb,accent:0xe2402c,second:0x2f7fe0,third:0xffc83d,fourth:0x4fae4a,stone:0xa9a9a4,
    leaf:0x5fa23c,bloom:0xff6f91,board:'#f7f3ea',ink:'#24453b',
    gravel:0xd8cfbc,clay:0xb5583c,turf:0x8fae5a,hard:0x85878a,sand:0xe6d3a6,tiles:0xc3c0b8,line:0xffffff,plot:0x5fa23c},
  manga:{wood:0x8a5236,metal:0xd42a3c,accent:0xd42a3c,second:0x2458c8,third:0xffc83d,fourth:0x4fb86a,stone:0xa9adb5,
    leaf:0x5fb84c,bloom:0xff9fc6,board:'#d42a3c',ink:'#fff7e0',
    gravel:0xe9dfc8,clay:0xd9694a,turf:0x8fce5a,hard:0x85878a,sand:0xf6e3ae,tiles:0xd6d3cc,line:0xffffff,plot:0x5fb84c},
  medieval:{wood:0x783c21,metal:0x5b4a3c,accent:0xa8322a,second:0x2f4a86,third:0xd9a43a,fourth:0x5f7a35,stone:0x8f8677,
    leaf:0x6b7a35,bloom:0xd9a43a,board:'#6b3b20',ink:'#ffdf98',
    gravel:0xc2a77c,clay:0xa0673c,turf:0x95a04a,hard:0x8c7c69,sand:0xd9bd84,tiles:0xb09c80,line:0xf2e2b8,plot:0x6b5a30},
  moon:{wood:0xc9cce6,metal:0xf4f3ff,accent:0xff8a2b,second:0x5ef0ff,third:0xff6fd8,fourth:0xffd873,stone:0x8d93c4,
    leaf:0x35cfd0,bloom:0xff6fd8,board:'#262b5c',ink:'#5ef0ff',
    gravel:0xb9b4dc,clay:0x7a5cc0,turf:0x4f6bd0,hard:0x5a628f,sand:0xe4dcff,tiles:0x9aa0d0,line:0x5ef0ff},
};

// How high and how thick the churchyard's walls are.
const fieldstone = [.82,1.1];

// ---------- the buildings ----------

// Middles of `count` equal bays along a wall, in centimetres.
const bays = (length,wide) => {
  const count = Math.floor(length/wide);
  return Array.from({length:count},(_,i) => [length*(i+.5)/count,i]);
};
const glass = 0x5c7f96, frame = 0xf4f1ea, bar = 0xfff9ea, sill = 0xb9b3a8, door = 0x5d6468;

function pane({box},s,y,w,h,color = frame) {
  box(color,s,y,w+.26,h+.26,.14);
  box(glass,s,y,w,h,.18);
  box(bar,s,y,.08,h,.22);
  box(bar,s,y+h*.12,w,.08,.22);
}

function arch({box,round},s,y,w,h,color,rim) {
  box(rim,s,y,w+.3,h+.15,.14);
  round(rim,s,y+h/2,w+.3,w+.3,.14);
  box(color,s,y,w,h,.18);
  round(color,s,y+h/2,w,w,.18);
}

// How each kind of building's walls are filled: `high(s)` is the wall's height, in game units, `s` centimetres along it.
const facades = {
  church(put,length,high,entrance) {
    if (entrance) arch(put,length/2,1.5,1.7,3,0x6a4128,sill);
    for (const [s] of bays(length,430)) {
      const h = high(s);
      if (h<2.4 || entrance && Math.abs(s-length/2)<200) continue;
      const tall = Math.min(3.2,h*.4);
      arch(put,s,Math.min(h*.52,4.4),.85,tall,glass,sill);
      put.box(sill,s,Math.min(h*.52,4.4),.07,tall,.22);
      if (h>10) arch(put,s,h*.84,1,1.3,0x3b3f45,sill);
    }
  },
  school(put,length,high) {
    put.box(0x9c5a3c,length/2,.35,length*.0136,.7,.1);
    for (const [s,i] of bays(length,290)) {
      const h = high(s), floors = h>6 ? 2 : 1;
      for (let n=0; n<floors; n++) {
        const y = (n+.56)*Math.min(h,8)/floors;
        if (!n && i%6 === 2) {
          put.box(frame,s,1.55,2.1,3.1,.14);
          put.box(0x2f6f8f,s,1.5,1.85,3,.18);
          put.box(glass,s,2.1,1.2,1.2,.22);
        } else pane(put,s,y,1.9,Math.min(1.9,h/floors*.5));
      }
    }
  },
  hall(put,length,high) {
    const h = high(length/2);
    if (length>500) {
      put.box(glass,length/2,h*.74,length*.0136*.92,Math.min(1.1,h*.2),.16);
      put.box(0x2f7fe0,length/2,h*.52,length*.0136,.35,.14);
    }
    for (const [s,i] of bays(length,480)) {
      if (length>500) put.box(bar,s,h*.74,.14,Math.min(1.1,h*.2),.24);
      if (i%4 !== 1) continue;
      put.box(frame,s,1.5,2.9,3,.14);
      for (const side of [-1,1]) put.box(glass,s+side*50,1.45,1.2,2.7,.2);
    }
  },
  kindergarten(put,length,high) {
    const colors = [0xe2402c,0xffc83d,0x2f7fe0,0x4fae4a];
    for (const [s,i] of bays(length,250)) {
      if (high(s)<2.6) continue;
      if (i%5 === 2) {
        put.box(colors[(i+1)%4],s,1.4,2,2.8,.16);
        put.round(glass,s,2,1,1,.22);
      } else pane(put,s,1.75,1.9,1.6,colors[i%4]);
    }
  },
  care(put,length,high) {
    for (const [s,i] of bays(length,300)) {
      if (high(s)<2.6) continue;
      if (i%6 === 3) {
        put.box(frame,s,1.45,1.9,2.9,.14);
        put.box(0x3f6b58,s,1.4,1.65,2.8,.18);
        continue;
      }
      pane(put,s,1.95,1.8,1.6);
      put.box(0x7a4b2e,s,.98,1.9,.28,.5);
      for (const side of [-1,0,1]) put.box([0xff6f91,0xffc83d,0xe2402c][side+1],s+side*44,1.22,.42,.26,.4);
    }
  },
  village(put,length,high) {
    for (const [s,i] of bays(length,310)) {
      const h = high(s);
      if (h<2.6) continue;
      if (i%5 === 1) arch(put,s,1.35,1.7,2.6,0x2f5d50,frame);
      else arch(put,s,2,1.2,Math.min(1.9,h*.4),glass,frame);
    }
  },
  shop(put,length,high) {
    if (length<1500) return;
    const h = high(length/2), tall = Math.min(2.6,h*.62);
    put.box(0xc0392b,length/2,h-.45,length*.0136,.8,.2);
    for (const [s,i] of bays(length,330)) {
      put.box(frame,s,tall/2+.25,4,tall+.2,.14);
      put.box(glass,s,tall/2+.25,3.75,tall,.18);
      if (i === 2) put.box(door,s,tall/2+.1,.12,tall,.26);
      else put.box(0xffc83d,s,.75,2.6,.55,.24);
    }
  },
};

// Which measured buildings they are, by a point inside each. The tints go over the other styles' own tiles.
export const buildings = [
  {name:'church',at:[[-32,-82.5],[-82,-82]],wall:0xfbf8f0,roof:0x9fb0bd,role:'stone',entrance:[-28.5,-91.5],
    tints:{manga:{roof:0x86e8a6},medieval:{roof:0x9f98a4},moon:{wall:0xe6d2ff,roof:0xffa6e6}}},
  {name:'school',at:[[-19,154],[-19,163],[-49,141],[8,147],[-53,81]],wall:0xe3bd78,roof:0xd2694a,
    tints:{manga:{roof:0xffa08c},medieval:{wall:0xffe2b8,roof:0xffc090},moon:{wall:0xffe6b8}}},
  {name:'hall',at:[[-102,81]],wall:0xb9654a,roof:0x6d7680,
    tints:{manga:{wall:0xffd9d0,roof:0x8a8fb0},medieval:{wall:0xd8c8b8,roof:0xb0a090},moon:{wall:0xbfe8ff}}},
  {name:'kindergarten',at:[[81,312],[68,306],[98,320],[57,300],[71,334]],wall:0xf6d77a,roof:0x7d8e9c,
    tints:{manga:{wall:0xfff0a8,roof:0xffa8d0},medieval:{wall:0xffe08a},moon:{wall:0xfff0a0,roof:0xffd0f4}}},
  {name:'care',at:[[0,-193],[-22,-196],[1,-210],[1,-235],[-41,-204],[-37,-229]],wall:0xc98460,roof:0xa9563f,
    tints:{manga:{wall:0xffe0d8},medieval:{wall:0xf0d8c8},moon:{wall:0xd0ffe8}}},
  {name:'village',at:[[3,28]],wall:0xf3dfa6,roof:0x68727e,
    tints:{manga:{roof:0xd0a0ff},medieval:{wall:0xffeac0},moon:{wall:0xffd8c0}}},
  {name:'shop',at:[[38,-9]],wall:0xe8e2d6,roof:0x657380,
    tints:{manga:{roof:0xff9a8a},medieval:{roof:0xd0c090},moon:{roof:0xb0ffe8}}},
];

const inside = (ring,[e,n]) => ring.reduce((odd,[a,b],i) => {
  const [c,d] = ring[(i+1)%ring.length];
  return (b>n) !== (d>n) && e<(c-a)*(n-b)/(d-b)+a ? !odd : odd;
},false);

// Gives a piece's landmark buildings the look world.js draws them with.
export function recognise(houses) {
  for (const h of houses) {
    const ring = h.walls.map(([a,b]) => [a/100,b/100]);
    const found = buildings.find(({at}) => at.some(point => inside(ring,point)));
    if (!found) continue;
    const {name,entrance} = found;
    // Compared here, as the walls it is drawn with have moved to the home's coordinates.
    const doorway = entrance && h.walls.findIndex(([a,b,c,d]) => Math.hypot((a+c)/200-entrance[0],(b+d)/200-entrance[1])<2.5);
    h.look = {...found,facade(put,index,length,high) {
      const front = index === doorway;
      facades[name](put,length,high,front);
    }};
  }
}

// ---------- the things around them ----------

const rainbow = c => [c.accent,c.third,c.second,c.fourth];

// Each draws in metres around its own spot, `z` forwards, with the colours of the style.
const models = {
  sign({plank,post,glow,board},c,style,labels,wide) {
    const label = labels[style] || labels.regular;
    for (const side of [-1,1]) post(style === 'medieval' ? c.wood : c.metal,side*(wide/2-.12),1.1,0,.12,2.2,.12);
    if (style === 'medieval') plank(c.wood,0,2.3,0,wide+.5,.14,.2);
    if (style === 'manga') for (const roll of [-1,1]) plank(0x34549c,0,2.36,roll*.16,wide+.5,.07,.4,0,0,roll*.45);
    if (style === 'moon') for (const y of [1.38,2.18]) glow(c.second,0,y,0,wide+.06,.05,.16);
    plank(style === 'regular' ? c.accent : c.wood,0,1.78,0,wide+.12,.82,.08);
    board(label,0,1.78,0,wide,.7,.14);
  },
  gate({plank,post,tip,round,glow},c,style,wide) {
    const reach = wide/2;
    if (style === 'manga') {
      for (const side of [-1,1]) {
        post(c.accent,side*reach,1.8,0,.3,3.6,.3);
        post(0x2b2430,side*reach,.2,0,.4,.4,.4);
      }
      plank(c.accent,0,2.85,0,wide+.5,.22,.2);
      plank(c.accent,0,3.55,0,wide+1.3,.25,.3);
      plank(0x2b2430,0,3.75,0,wide+1.6,.16,.42);
      return;
    }
    if (style === 'medieval') {
      for (const side of [-1,1]) for (const depth of [-.6,.6]) plank(c.wood,side*reach,1.25,depth,.2,2.5,.2);
      plank(c.wood,0,2.5,0,wide+.5,.18,1.5);
      for (const side of [-1,1]) plank(0xa84b2b,0,2.95,side*.48,wide+1,.1,1.25,0,0,side*.68);
      return;
    }
    if (style === 'moon') {
      for (const side of [-1,1]) {
        post(c.metal,side*reach,1.5,0,.35,3,.35);
        glow(c.second,side*reach,1.6,.19,.08,2.2,.06);
        round(c.accent,side*reach,3.1,0,.5,.5,.5);
      }
      plank(c.metal,0,3.1,0,wide,.2,.24);
      glow(c.third,0,2.96,0,wide,.06,.1);
      return;
    }
    for (const side of [-1,1]) {
      plank(0xf7f4ec,side*reach,.95,0,.5,1.9,.5);
      plank(0x6f767c,side*reach,1.94,0,.62,.1,.62);
      tip(0x6f767c,side*reach,2.16,0,.7,.36,.7,Math.PI/6);
      // Iron gates, standing open.
      for (let i=0; i<6; i++) post(0x2c3136,side*(reach-.3),.7,-.35-i*.22,.04,1.3,.04);
      for (const y of [.2,1.2]) plank(0x2c3136,side*(reach-.3),y,-.9,.05,.05,1.3);
    }
  },
  grave({plank,post,round,tip,glow},c,style,n) {
    if (style === 'moon') {
      post(c.stone,0,.06,0,.75,.12,.75);
      glow(n%3 ? c.second : c.third,0,.45,0,.2,.7,.2,n);
      tip(c.metal,0,.95,0,.3,.35,.3,n);
      return;
    }
    if (style === 'medieval') {
      const color = n%3 ? c.stone : c.wood;
      plank(color,0,.5,0,.15,1,.13);
      plank(color,0,.68,0,.58,.15,.12);
      return;
    }
    if (style === 'manga') {
      plank(c.stone,0,.12,0,.8,.24,.5);
      plank(c.stone,0,.34,0,.56,.2,.38);
      plank(0x8f949e,0,.78,0,.3,.7,.26);
      round(c.bloom,.28,.34,.3,.24,.24,.24);
      if (n%5 === 0) glow(0xffdf98,-.32,.4,.32,.16,.2,.16);
      return;
    }
    const gray = [c.stone,0x8b8f92,0xc4beb2,0x9d8f86][n%4];
    plank(gray,0,.36,0,.62,.62,.16);
    if (n%3) post(gray,0,.67,0,.62,.16,.4,0,0,Math.PI/2);
    if (n%2) round([c.bloom,c.third,0xffffff][n%3],.05,.13,.55,.3,.26,.3);
    round(0x3f7f46,-.3,.12,.95,.3,.3,.3);
  },
  // A stretch of a wall of fieldstones, two courses high.
  wall({plank},c,style,wide,n) {
    const random = randomizer(n+1), [,thick] = fieldstone;
    const shade = () => new T.Color(style === 'regular' && random()<.4 ? 0xb0a294 : c.stone).offsetHSL(0,0,(random()-.5)*.16);
    // What is seen between the stones. It goes into the ground, which may slope.
    plank(new T.Color(c.stone).multiplyScalar(.55),0,.16,0,wide,1.08,thick-.16);
    for (const y of [.2,.6]) for (const side of [-1,1]) {
      const cuts = [0,(1+(random()-.5)*.5)/3,(2+(random()-.5)*.5)/3,1];
      for (let i=0; i<3; i++) {
        const long = (cuts[i+1]-cuts[i])*wide;
        plank(shade(),(cuts[i]+cuts[i+1]-1)*wide/2,y+random()*.04,side*(thick/4-random()*.03),long-.05,.37,thick/2-.05,
          (random()-.5)*.12,(random()-.5)*.1,(random()-.5)*.1);
      }
    }
  },
  // Lights along the way to the church, for the styles without street lamps.
  light({plank,post,round,tip,glow},c,style) {
    if (style === 'regular') return;
    if (style === 'manga') {
      post(c.stone,0,.1,0,.6,.2,.6);
      post(c.stone,0,.5,0,.24,.7,.24);
      glow(0xffe9ae,0,1,0,.3,.28,.3);
      tip(c.stone,0,1.3,0,.85,.36,.85);
    } else if (style === 'medieval') {
      post(c.wood,0,.8,0,.11,1.6,.11);
      post(c.metal,0,1.62,0,.26,.18,.26);
      glow(0xffb43c,0,1.82,0,.17,.26,.17,.6);
    } else {
      post(c.metal,0,.6,0,.14,1.2,.14);
      round(c.metal,0,1.2,0,.34,.2,.34);
      glow(c.second,0,1.34,0,.2,.12,.2);
    }
  },
  bench({plank},c,style) {
    const wood = style === 'moon' ? c.accent : c.wood;
    for (const depth of [-.13,.06,.25]) plank(wood,0,.45,depth-.05,1.7,.05,.15);
    for (const y of [.68,.86]) plank(wood,0,y,-.27,1.7,.13,.05);
    for (const side of [-1,1]) plank(style === 'regular' ? 0x3a4045 : c.metal,side*.7,.42,-.05,.08,.84,.4);
  },
  flagpole({plank,post,round,glow},c,style) {
    post(style === 'medieval' ? c.wood : 0xffffff,0,3.5,0,.12,7,.12);
    round(c.third,0,7.05,0,.24,.24,.24);
    if (style === 'manga') {
      [c.accent,c.second,0x2b2430].forEach((color,i) => {
        post(color,.95,6.4-i*.62,0,.42,1.7,.42,0,Math.PI/2);
        round(0xffffff,.2,6.4-i*.62,0,.46,.46,.46);
      });
    } else if (style === 'medieval') {
      for (let i=0; i<3; i++) plank(i%2 ? c.third : c.accent,.7-i*.1,6.4-i*.36,0,1.4-i*.24,.36,.04);
    } else if (style === 'moon') {
      plank(c.second,.85,6.3,0,1.6,1.05,.05);
      glow(c.third,.85,6.3,0,.42,.42,.09,0,Math.PI/4);
    } else {
      plank(0xd0142c,.85,6.3,0,1.6,1.15,.04);
      plank(0xffffff,.62,6.3,0,.17,1.15,.06);
      plank(0xffffff,.85,6.3,0,1.6,.17,.06);
    }
  },
  goal({plank,post,glow},c,style,wide,high) {
    const piece = style === 'moon' ? glow : plank, color = style === 'regular' ? 0xffffff : style === 'moon' ? c.second : c.accent;
    for (const side of [-1,1]) {
      piece(color,side*wide/2,high/2,0,.12,high,.12);
      plank(0xd8dcdf,side*wide/2,high/2,-.75,.05,Math.hypot(high,1.5),.05,0,0,Math.atan2(1.5,high));
    }
    piece(color,0,high,0,wide+.12,.12,.12);
    plank(0xd8dcdf,0,.05,-1.5,wide,.06,.06);
    const lean = Math.atan2(1.5,high), long = Math.hypot(high,1.5);
    for (let s=-wide/2+.6; s<wide/2-.3; s+=.6) plank(0xe9ecee,s,high/2,-.75,.025,long,.025,0,0,lean);
    for (let t=.2; t<1; t+=.2) plank(0xe9ecee,0,high*t,-1.5*(1-t),wide,.025,.025);
    if (style === 'manga') plank(0x2b2430,0,high+.2,0,wide+1,.14,.3);
    if (style === 'medieval') for (const side of [-1,1]) post(c.third,side*wide/2,high+.35,0,.05,.6,.05);
  },
  hoop({plank,post,glow},c,style) {
    post(c.metal,0,1.6,-.5,.14,3.2,.14);
    plank(style === 'regular' ? 0xffffff : c.second,0,3.3,-.25,1.5,1,.06);
    plank(c.accent,0,3.15,-.2,.55,.4,.05);
    for (let i=0; i<8; i++) {
      const a = i*Math.PI/4;
      (style === 'moon' ? glow : plank)(c.accent,Math.cos(a)*.23,3,Math.sin(a)*.23+.08,.2,.04,.05,Math.PI/2-a);
    }
  },
  net({plank,post},c,style,wide) {
    for (const side of [-1,1]) post(c.metal,side*wide/2,.55,0,.1,1.1,.1);
    plank(0xffffff,0,.98,0,wide,.08,.05);
    for (let y=.2; y<.9; y+=.17) plank(0x59646b,0,y,0,wide,.02,.02);
    for (let s=-wide/2+.4; s<wide/2; s+=.4) plank(0x59646b,s,.5,0,.02,.9,.02);
  },
  // A volleyball net, high enough to walk under.
  volley({plank,post},c,style,wide) {
    for (const side of [-1,1]) post(style === 'medieval' ? c.wood : c.metal,side*wide/2,1.25,0,.12,2.5,.12);
    plank(0xffffff,0,2.4,0,wide,.09,.05);
    plank(0xffffff,0,1.45,0,wide,.05,.04);
    for (let y=1.6; y<2.3; y+=.17) plank(0x59646b,0,y,0,wide,.02,.02);
    for (let s=-wide/2+.4; s<wide/2; s+=.4) plank(0x59646b,s,1.92,0,.02,.95,.02);
  },
  // The low boards around a court for ball games.
  boards({plank,glow},c,style,wide) {
    const posts = Math.max(1,Math.round(wide/2));
    for (let i=0; i<=posts; i++) plank(c.metal,(i/posts-.5)*wide,.55,0,.1,1.1,.12);
    for (const y of [.28,.72]) plank(c.wood,0,y,0,wide,.38,.06);
    (style === 'moon' ? glow : plank)(c.second,0,1.06,0,wide,.1,.12);
  },
  // Timber around a pit of sand, level with the ground.
  frame({plank},c,style,wide,deep) {
    for (const side of [-1,1]) {
      plank(c.wood,side*wide/2,.03,0,.16,.14,deep+.16);
      plank(c.wood,0,.03,side*deep/2,wide+.16,.14,.16);
    }
  },
  // A board on edge around gravel or sand.
  edging({plank},c,style,wide) {
    plank(c.wood,0,.02,0,wide+.1,.28,.12);
  },
  // Four balls thrown at a small one.
  boules({round},c,style) {
    round(c.accent,0,.03,0,.08,.08,.08);
    for (const [s,t] of [[.35,.1],[-.2,.3],[.1,-.4],[-.7,-.15]])
      round(style === 'medieval' ? c.wood : style === 'moon' ? c.second : 0x9aa3aa,s,.06,t,.16,.16,.16);
  },
  fireplace({plank,post,round,tip,glow},c,style) {
    post(0x4a4541,0,.02,0,1.7,.06,1.7);
    for (let i=0; i<11; i++) {
      const a = i*Math.PI/5.5;
      round(i%2 ? c.stone : 0x8b8f92,Math.cos(a)*.95,.12,Math.sin(a)*.95,.52,.36,.44,-a);
    }
    if (style === 'moon') {
      for (const [s,t,high] of [[0,0,.9],[.28,.16,.5],[-.24,.2,.6],[.02,-.3,.45]]) glow(c.second,s,high/2,t,.18,high,.18,s*9);
      return;
    }
    for (let i=0; i<3; i++) post(0x5b3b26,0,.16+i*.07,0,.15,1.25,.15,i*Math.PI/3,Math.PI/2);
    for (const [s,t,high] of [[0,0,.8],[.2,.12,.5],[-.18,.14,.55],[.03,-.22,.45]]) tip(s ? 0xff8a2b : 0xffc83d,s,.25+high/2,t,.34,high,.34,s*9);
    if (style !== 'medieval') return;
    // A pot over the fire.
    for (const side of [-1,1]) post(c.wood,side*.8,.75,0,.09,1.5,.09);
    post(c.wood,0,1.45,0,.08,1.8,.08,0,Math.PI/2);
    round(c.metal,0,1.05,0,.5,.42,.5);
  },
  screen({plank,glow},c,style,wide) {
    const posts = Math.max(1,Math.round(wide/2));
    for (let i=0; i<=posts; i++) plank(style === 'regular' ? 0x2f4d63 : c.metal,(i/posts-.5)*wide,1.5,0,.08,3,.08);
    for (const y of [.06,1.5,3]) (style === 'moon' && y>1 ? glow : plank)(style === 'regular' ? 0x2f4d63 : c.second,0,y,0,wide,.07,.05);
  },
  swings({plank,post},c) {
    for (const side of [-1,1]) for (const lean of [-1,1])
      post(c.accent,side*1.7,1.15,lean*.42,.1,2.45,.1,0,0,-lean*.36);
    post(c.accent,0,2.28,0,.1,3.5,.1,0,Math.PI/2);
    for (const [side,push] of [[-.75,.3],[.75,-.18]]) {
      const high = 1.75, low = 2.28-Math.cos(push)*high;
      for (const s of [-.2,.2]) plank(0x596066,side+s,(2.28+low)/2,Math.sin(push)*high/2,.025,high,.025,0,0,-push);
      plank(c.third,side,low,Math.sin(push)*high,.48,.05,.2);
    }
  },
  climber({plank,post,tip,round,glow},c,style) {
    for (const a of [-.7,.7]) for (const b of [-.7,.7]) post(c.wood,a,1.3,b,.12,2.6,.12);
    plank(c.wood,0,1.3,0,1.6,.1,1.6);
    for (const side of [-1,1]) plank(rainbow(c)[side+1],side*.74,1.7,0,.06,.62,1.4);
    plank(c.second,0,1.7,-.74,1.4,.62,.06);
    // The slide in front.
    plank(c.third,0,.68,1.7,.62,.07,2.3,0,0,.58);
    for (const side of [-1,1]) plank(c.accent,side*.33,.8,1.7,.06,.22,2.3,0,0,.58);
    for (let y=.3; y<1.3; y+=.3) plank(c.metal,0,y,-.95,.6,.05,.05);
    if (style === 'manga') for (const [y,wide] of [[2.75,2.5],[3.2,1.7]]) tip(0x34549c,0,y,0,wide,.55,wide,Math.PI/6);
    else if (style === 'medieval') {
      plank(c.wood,0,2.65,0,1.8,.12,1.8);
      for (const a of [-.75,0,.75]) for (const b of [-.75,.75]) {
        plank(c.stone,a,2.88,b,.34,.36,.2);
        plank(c.stone,b,2.88,a,.2,.36,.34);
      }
    } else if (style === 'moon') {
      post(c.metal,0,2.75,0,1.7,.4,1.7);
      tip(c.accent,0,3.7,0,1.7,1.6,1.7);
      glow(c.second,0,2.75,.86,.4,.22,.05);
      round(c.third,0,4.55,0,.22,.22,.22);
    } else tip(c.accent,0,3,0,2.3,.9,2.3,Math.PI/6);
  },
  seesaw({plank,round},c) {
    round(c.second,0,.2,0,.6,.5,.4);
    plank(c.third,0,.5,0,2.8,.08,.26,0,.17);
    for (const side of [-1,1]) plank(c.accent,side*1.05,.68+side*.18,0,.05,.28,.34);
  },
  sandbox({plank,round,tip},c) {
    plank(c.sand,0,0,0,2.9,.06,2.9);
    for (const side of [-1,1]) {
      plank(c.wood,side*1.5,.14,0,.18,.28,3.18);
      plank(c.wood,0,.14,side*1.5,3.18,.28,.18);
    }
    tip(c.sand,.5,.24,.3,.8,.45,.8);
    round(c.accent,-.6,.16,-.3,.3,.3,.3);
    round(c.second,-.3,.14,.6,.24,.24,.24);
  },
  playhouse({plank,tip,round,glow},c,style) {
    if (style === 'moon') {
      round(c.metal,0,.5,0,2.4,2.7,2.2);
      glow(c.fourth,0,.7,1.02,.6,.6,.12);
      round(c.accent,0,1.85,0,.3,.3,.3);
      return;
    }
    plank(style === 'medieval' ? 0xd8b27c : c.third,0,.75,0,1.8,1.5,1.5);
    for (const side of [-1,1]) plank(style === 'manga' ? 0x34549c : c.accent,0,1.78,side*.42,2.1,.08,1.15,0,0,side*.62);
    plank(c.wood,-.35,.5,.76,.5,1,.05);
    plank(0x5c7f96,.42,.9,.76,.5,.45,.05);
  },
  pickets({post,tip,plank},c,style,wide) {
    const count = Math.round(wide/.25), colors = rainbow(c);
    for (let i=0; i<count; i++) {
      const s = ((i+.5)/count-.5)*wide, color = colors[i%4];
      post(color,s,.45,0,.13,.9,.13);
      tip(style === 'medieval' ? color : 0xf6e0b8,s,1,0,.13,.2,.13);
    }
    plank(c.wood,0,.5,-.09,wide,.08,.05);
  },
  bikes({plank,post,round,glow},c,style) {
    if (style !== 'moon') plank(c.metal,0,.28,.1,3,.05,.05);
    for (let i=0; i<5; i++) {
      const s = (i-2)*.6, color = [...rainbow(c),c.metal][i];
      if (style === 'moon') {
        round(color,s,.42,0,.36,.26,1.3);
        glow(c.second,s,.24,0,.22,.05,.9);
        plank(c.metal,s,.75,.4,.4,.05,.05);
        continue;
      }
      for (const end of [-.5,.5]) {
        post(style === 'medieval' ? c.wood : 0x2c3136,s,.33,end,.62,.05,.62,0,Math.PI/2);
        post(0xc9ced2,s,.33,end,.14,.07,.14,0,Math.PI/2);
      }
      plank(color,s,.62,.05,.05,.05,.8);
      plank(color,s,.48,-.2,.05,.05,.7,0,0,.5);
      plank(0x2c3136,s,.82,-.28,.12,.05,.24);
      plank(color,s,.68,.42,.05,.6,.05);
      plank(0x2c3136,s,.97,.42,.42,.05,.05);
    }
  },
  // Air under a striped skin, flat on top and round at the edges.
  pillow({plank},c,style,wide,deep) {
    const count = 7, rows = 12, colors = [c.second,c.accent,c.third,c.fourth,c.third,c.accent,c.second];
    const up = (s,t) => .8*Math.max(0,1-s**8-t**6)**.4;
    // Closer together towards the edges, where it is steep.
    const at = k => Math.sin((k/rows-.5)*Math.PI);
    for (let i=0; i<count; i++) for (let k=0; k<rows; k++) {
      const s = (i+.5)/count*2-1, from = at(k), to = at(k+1), low = up(s,from), high = up(s,to), long = (to-from)*deep/2;
      if (!low && !high) continue;
      plank(colors[i],s*wide/2,(low+high)/2-.06,(from+to)*deep/4,wide/count,.12,Math.hypot(long,high-low)*1.06,0,0,-Math.atan2(high-low,long));
    }
    // Its two sides, in slices under the skin.
    for (const side of [-1,1]) for (let k=0; k<rows; k++) for (let n=0; n<4; n++) {
      const [from,to] = [at(k),at(k+1)], [low,high] = [from,to].map(t => up(1-1/count,t));
      const tall = low+(high-low)*(high>low ? n : n+1)/4;
      if (tall) plank(colors[0],side*(wide/2-.1),tall/2-.04,(from+(to-from)*(n+.5)/4)*deep/2,.2,tall,(to-from)*deep/8);
    }
  },
  flowers({plank,round},c) {
    plank(c.wood,0,.1,0,2.2,.2,1.1);
    for (let i=0; i<10; i++) round([c.bloom,c.third,c.accent,0xffffff][i%4],(i%5-2)*.42,.32,(i>4 ? 1 : -1)*.24,.32,.3,.32);
  },
  well({plank,post,round,tip,glow},c,style) {
    post(c.stone,0,.35,0,1.8,.7,1.8);
    (style === 'moon' ? glow : post)(style === 'moon' ? c.second : 0x4f9fc4,0,.7,0,style === 'moon' ? 1 : 1.45,.06,style === 'moon' ? 1 : 1.45);
    if (style === 'medieval') {
      for (const side of [-1,1]) plank(c.wood,side*.8,1.3,0,.12,1.9,.12);
      for (const side of [-1,1]) plank(0xa84b2b,0,2.4,side*.38,2.1,.07,.95,0,0,side*.65);
    } else {
      post(c.stone,0,.95,0,.3,.6,.3);
      post(c.stone,0,1.25,0,.85,.12,.85);
      if (style === 'manga') tip(c.stone,0,1.6,0,.9,.4,.9);
      else round(c.second,0,1.42,0,.4,.36,.4);
    }
  },
  stall({plank,round,post},c) {
    for (const side of [-1,1]) for (const depth of [-.55,.55]) post(c.wood,side*1.3,1.05,depth,.08,2.1+depth*-.4,.08);
    for (let i=0; i<6; i++) plank(i%2 ? 0xffffff : c.accent,(i-2.5)*.48,2.12,0,.48,.05,1.5,0,0,.2);
    for (const side of [-1,1]) {
      plank(c.wood,side*.66,.55,0,1.2,.3,.85);
      plank(c.wood,side*.66,.2,0,1,.4,.6);
      for (let i=0; i<8; i++)
        round(side<0 ? [c.accent,c.fourth][i>>2] : [c.third,0xff8a2b][i>>2],side*.66+(i%4-1.5)*.27,.76,(i>3 ? .2 : -.2),.24,.24,.24);
    }
  },
  trolleys({plank,post,glow},c,style) {
    for (let i=0; i<4; i++) {
      const s = i*.38-.6;
      plank(style === 'medieval' ? c.wood : 0xb8c0c6,s,.62,0,.7,.36,.5);
      plank(style === 'medieval' ? 0x4a2a18 : 0x7f8a92,s,.72,0,.6,.26,.4);
      plank(c.accent,s-.42,.95,0,.06,.06,.5);
      if (style === 'moon') glow(c.second,s,.2,0,.5,.05,.3);
      else for (const side of [-1,1]) post(0x2c3136,s+.2,.12,side*.2,.22,.05,.22,0,0,Math.PI/2);
    }
  },
  awning({plank},c,style,wide) {
    const count = Math.round(wide/.5);
    for (let i=0; i<count; i++)
      plank(i%2 ? 0xffffff : c.accent,((i+.5)/count-.5)*wide,2.35,.65,wide/count,.05,1.35,0,0,.32);
  },
  bunting({plank,post,glow},c,style,wide) {
    for (const side of [-1,1]) post(c.wood,side*wide/2,1.6,0,.09,3.2,.09);
    const count = Math.round(wide/.55), sag = t => 3.05-.7*(1-(2*t-1)**2);
    for (let i=0; i<count; i++) {
      const t = (i+.5)/count, color = rainbow(c)[i%4];
      (style === 'moon' ? glow : plank)(color,(t-.5)*wide,sag(t)-.17,0,.26,.26,.03,0,Math.PI/4);
      plank(c.wood,(t-.5)*wide,sag(t),0,wide/count*1.04,.025,.025,0,Math.atan2(sag(t+.01)-sag(t-.01),.02*wide));
    }
  },
};

// What of each the rabbit cannot walk through, in metres around its spot: `bars` are [from, to, depth, thickness, height]
// along its front and `poles` are [side, depth, radius, height].
const bulk = {
  wall:wide => ({bars:[[-wide/2,wide/2,0,fieldstone[1],fieldstone[0]]]}),
  sign:(labels,wide) => ({poles:[-1,1].map(side => [side*(wide/2-.12),0,.08,2.2])}),
  gate:wide => ({poles:[-1,1].map(side => [side*wide/2,0,.28,2])}),
  grave:() => ({bars:[[-.3,.3,0,.16,.68]]}),
  light:() => ({poles:[[0,0,.2,1.4]]}),
  bench:() => ({bars:[[-.8,.8,0,.4,.48]]}),
  flagpole:() => ({poles:[[0,0,.08,7]]}),
  goal:wide => ({poles:[-1,1].map(side => [side*wide/2,0,.08,2.2]),bars:[[-wide/2,wide/2,-1.5,.1,.3]]}),
  hoop:() => ({poles:[[0,-.5,.1,3.2]]}),
  net:wide => ({bars:[[-wide/2,wide/2,0,.05,1]]}),
  volley:wide => ({poles:[-1,1].map(side => [side*wide/2,0,.08,2.5])}),
  boards:wide => ({bars:[[-wide/2,wide/2,0,.12,1.1]]}),
  frame:() => ({}),
  edging:() => ({}),
  boules:() => ({}),
  fireplace:() => ({poles:[[0,0,1.05,.8]]}),
  screen:wide => ({bars:[[-wide/2,wide/2,0,.08,3]]}),
  swings:() => ({poles:[-1,1].flatMap(side => [-1,1].map(lean => [side*1.7,lean*.78,.07,1]))}),
  climber:() => ({poles:[-.7,.7].flatMap(a => [-.7,.7].map(b => [a,b,.08,1.3])),bars:[[-.05,.05,2.1,.5,.45]]}),
  seesaw:() => ({bars:[[-1.3,1.3,0,.2,.55]]}),
  sandbox:() => ({bars:[[-1.5,1.5,-1.5,.18,.28],[-1.5,1.5,1.5,.18,.28],[-1.5,-1.4,0,3,.28],[1.4,1.5,0,3,.28]]}),
  playhouse:() => ({bars:[[-.25,.25,0,1.5,1.7]]}),
  pickets:wide => ({bars:[[-wide/2,wide/2,0,.14,1]]}),
  bikes:() => ({bars:[[-1.1,1.1,0,1.2,.8]]}),
  pillow:(wide,deep) => ({bars:Array.from({length:Math.ceil(deep)},(_,i) => [-wide/2+.7,wide/2-.7,i+.5-Math.ceil(deep)/2,1,.75])}),
  flowers:() => ({bars:[[-.6,.6,0,1,.3]]}),
  well:() => ({poles:[[0,0,.92,1.4]]}),
  stall:() => ({bars:[[-.85,.85,0,.85,.75]]}),
  trolleys:() => ({bars:[[-.7,.7,0,.5,.8]]}),
  bunting:wide => ({poles:[-1,1].map(side => [side*wide/2,0,.07,3])}),
  awning:() => ({}),
};

// ---------- where everything stands ----------

const things = [], flats = [], pitches = [];
const put = (kind,e,n,turn=0,...sizes) => things.push({kind,at:[e,n],turn:turn*Math.PI/180,sizes});
// `points` go round a convex shape. Lines lie on top of what they mark.
const lay = (ground,points,layer=1) => flats.push({ground,points,layer});
// The same for any outline that does not cross itself, cut into triangles a corner at a time.
function area(ground, outline) {
  const turn = ([a,b],[c,d],[e,n]) => (c-a)*(n-b)-(d-b)*(e-a);
  const left = outline.reduce((sum,[a,b],i) => sum+a*outline[(i+1)%outline.length][1]-b*outline[(i+1)%outline.length][0],0)>0
    ? outline.slice() : outline.slice().reverse();
  while (left.length>2) {
    const i = left.findIndex((b,i) => {
      const a = left.at(i-1), c = left[(i+1)%left.length];
      return turn(a,b,c)>=0 && !left.some(p => p !== a && p !== b && p !== c && turn(a,b,p)>=0 && turn(b,c,p)>=0 && turn(c,a,p)>=0);
    });
    if (i<0) throw new Error('an outline that crosses itself');
    lay(ground,[left.at(i-1),left[i],left[(i+1)%left.length]]);
    left.splice(i,1);
  }
}
const turned = ([e,n],degrees) => {
  const c = Math.cos(degrees*Math.PI/180), s = Math.sin(degrees*Math.PI/180);
  return (a,b) => [e+a*c-b*s,n+a*s+b*c];
};
function stroke(a,b,wide=.14) {
  const long = Math.hypot(b[0]-a[0],b[1]-a[1]), e = (a[1]-b[1])/long*wide/2, n = (b[0]-a[0])/long*wide/2;
  lay('line',[[a[0]+e,a[1]+n],[a[0]-e,a[1]-n],[b[0]-e,b[1]-n],[b[0]+e,b[1]+n]],2);
}
const outlined = (at,[a,b],[c,d]) =>
  [[a,b],[c,b],[c,d],[a,d]].forEach(([p,q],i,all) => stroke(at(p,q),at(...all[(i+1)%4])));

// Boards all the way round, short enough to follow the ground.
function edged(outline) {
  outline.forEach(([a,b],i) => {
    const [c,d] = outline[(i+1)%outline.length], long = Math.hypot(c-a,d-b), count = Math.ceil(long/1.3);
    for (let k=0; k<count; k++) {
      const t = (k+.5)/count;
      put('edging',a+(c-a)*t,b+(d-b)*t,Math.atan2(d-b,c-a)*180/Math.PI,long/count);
    }
  });
}

function football(middle,turn,long,wide) {
  const at = turned(middle,turn), l = long/2, w = wide/2;
  pitches.push([at(-l-2,-w-2),at(l+2,-w-2),at(l+2,w+2),at(-l-2,w+2)]);
  outlined(at,[-l,-w],[l,w]);
  stroke(at(0,-w),at(0,w));
  for (let i=0; i<24; i++) {
    const [a,b] = [i,i+1].map(k => k*Math.PI/12);
    stroke(at(Math.cos(a)*9.15,Math.sin(a)*9.15),at(Math.cos(b)*9.15,Math.sin(b)*9.15));
  }
  for (const side of [-1,1]) {
    outlined(at,[side*l,-20.15],[side*(l-16.5),20.15]);
    outlined(at,[side*l,-9.15],[side*(l-5.5),9.15]);
    put('goal',...at(side*l,0),turn-side*90,7.32,2.44);
  }
}

// Stone walls along the middle of each line, in stretches short enough to follow the ground.
function walled(...lines) {
  let n = 0;
  for (const line of lines) line.slice(1).forEach(([c,d],k) => {
    const [a,b] = line[k], long = Math.hypot(c-a,d-b), count = Math.ceil(long/1.6), turn = Math.atan2(d-b,c-a)*180/Math.PI;
    for (let i=0; i<count; i++) put('wall',a+(c-a)*(i+.5)/count,b+(d-b)*(i+.5)/count,turn,long/count,n++);
  });
}

function buildChurchyard() {
  // Each stands in an opening of the wall, with its front to the outside.
  put('gate',-74.6,-121.6,0,4.3);
  put('gate',-68.1,-31.5,175,2.1);
  put('gate',-52.2,-126,8,2.7);
  put('gate',6.1,-83.7,92,2.6);
  walled(
    [[-69.4,-31.1],[-137.3,-28],[-144.2,-113.2],[-108.4,-115.2],[-94,-117.6],[-77,-121.6]],
    [[-72.2,-121.6],[-53.8,-126.2]],
    [[-50.6,-125.7],[-33,-123.2]],
    [[-31.1,-123.1],[2.2,-117.3],[5.7,-114.4],[7.5,-111.2],[7.6,-102.2],[6,-85.2]],
    [[6.2,-82.2],[-1.7,-37.2],[-66.8,-31.8]]);
  put('sign',-48.4,-122.4,8,{regular:'KIRKE',manga:'TEMPEL',medieval:'KIRKE',moon:'STJERNEKIRKE'},2.6);
  for (let n=-116; n<-34; n+=9) for (const side of [-1,1]) {
    if (n>-91 && n<-73 && side<0) continue;
    put('light',-76.6+(n+116)*.098+side*2.6,n,90);
  }
  for (const [e,n,turn] of [[-39,-96.6,-10],[-54.5,-79,90],[-61,-54,0],[-30,-55,180]]) put('bench',e,n,turn);
  lay('gravel',[[-73.5,-120],[-54,-123],[-5,-116],[1,-112],[2.2,-74],[-70.5,-74]]);
  lay('gravel',[[-70.5,-74],[-50,-74],[-50,-56],[-68.5,-56]]);
  lay('gravel',[[-22,-74],[2.2,-74],[-1,-37.5],[-22,-36]]);
  lay('gravel',[[-44,-56],[-22,-56],[-22,-36],[-44,-35]]);
  lay('gravel',[[-118,-109],[-78.6,-110],[-77.6,-74],[-118,-74]]);
  lay('gravel',[[-101,-74],[-77.6,-74],[-74.6,-39],[-82,-39],[-101,-54]]);
  const random = randomizer(1177);
  const plots = [
    [[-71,-118],[-54,-120.5],[-6,-114],[-1.5,-110],[0,-94],[-71,-92]],
    [[-69,-80],[-53,-80],[-53,-58],[-67,-58]],
    [[-19.9,-73],[-1,-73],[-3.5,-40],[-19.9,-39]],
    [[-42,-54],[-24,-54],[-24,-39],[-42,-38]],
    [[-116,-107],[-82,-108],[-82,-89],[-116,-89]],
    [[-99,-72],[-81.5,-72],[-79,-41],[-83,-41],[-99,-56]],
  ];
  for (let e=-116; e<1; e+=3.2) for (let n=-120; n<-38; n+=2.3) {
    const pick = random(), side = random()*.2;
    if (pick<.16 || !plots.some(plot => inside(plot,[e,n]))) continue;
    put('grave',e+side,n,90,Math.floor(pick*1000));
  }
}

function buildSchool() {
  const label = {regular:'SKOLE',manga:'NINJASKOLE',medieval:'KLOSTERSKOLE',moon:'RUMSKOLE'};
  put('sign',7,129,-4,label,3.4);
  put('sign',-48,175,180,label,3.4);
  lay('hard',[[-42,115.5],[-26,115.5],[-26,149],[-40,149]]);
  lay('hard',[[-26,123.5],[2,123.5],[2,146],[-26,147]]);
  lay('hard',[[2,121.5],[31,120.65],[31,126],[2,130.5]]);
  // Out to the road.
  lay('hard',[[30.5,120.7],[50.4,118.6],[51.8,124.1],[30.9,126]]);
  lay('hard',[[-88,106],[-62,107],[-58.5,178],[-84,178]]);
  lay('hard',[[16,131],[27,131],[28,170],[15,170]]);
  // Under the covered way from the southern building to the main one, and along that.
  area('hard',[[-57.6,97],[-53.3,96.6],[-52.4,111.8],[-41.6,111.1],[-39.1,143.1],[-38.1,143],[-37.3,148],[-42.9,148.8],
    [-45.4,115.5],[-56.2,116.1]]);
  area('sand',[[-9.4,85.4],[-7.9,123.5],[-15.3,123.5],[-21.8,119.9],[-22.9,119.8],[-23.1,116],[-22.9,110.8],[-26.8,110.6],
    [-29.7,88.1]]);
  put('hoop',-38.9,133,90);
  put('hoop',-27.8,133,-90);
  outlined((a,b) => [a,b],[-39,126],[-28,140]);
  stroke([-39,133],[-28,133]);
  // Hopscotch.
  for (const [e,n] of [[0,0],[0,1],[-.5,2],[.5,2],[0,3],[-.5,4],[.5,4],[0,5]])
    outlined((a,b) => [-9+e+a,133+n+b],[-.5,-.5],[.5,.5]);
  put('swings',-18,94,90);
  put('swings',-23.5,101,90);
  put('climber',-16.5,108,180);
  put('sandbox',-16.5,117.5,10);
  put('seesaw',-14,101,20);
  put('climber',-13.5,90,-60);
  put('playhouse',-26,92.5,40);
  put('seesaw',-26.5,105,70);
  put('flagpole',-12,128);
  for (const [e,n,turn] of [[-35,117,180],[-30,117,180],[-5,141,180],[-21,126,0]]) put('bench',e,n,turn);
  for (const n of [149,156,163]) put('bikes',22,n,0);
  put('sign',-17,55.8,0,{regular:'SFO',manga:'NINJAKLUB',medieval:'LEGESTUE',moon:'KRATERKLUB'},2.4);
  put('pillow',-63,51.5,-4,12,8);
  put('swings',-23,46,0);
}

// Asphalt with boards around both ends, and a goal under a basket in each.
function buildArena() {
  const corners = [[-139.6,80.6],[-125,79.4],[-121.4,109.1],[-137.4,110.1]], court = turned([-130.9,94.8],-5);
  area('hard',corners);
  const board = ([a,b],[c,d]) => put('boards',(a+c)/2,(b+d)/2,Math.atan2(d-b,c-a)*180/Math.PI,Math.hypot(c-a,d-b));
  corners.forEach((from,i) => {
    const to = corners[(i+1)%4], long = Math.hypot(to[0]-from[0],to[1]-from[1]);
    const along = far => [0,1].map(k => from[k]+(to[k]-from[k])*far/long);
    if (i%2 === 0) return board(from,to);
    board(from,along(7));
    board(along(long-7),to);
  });
  outlined(court,[-6.6,-12.6],[6.6,12.6]);
  stroke(court(-6.6,0),court(6.6,0));
  for (const side of [-1,1]) {
    put('goal',...court(0,side*12.6),side*90-95,3,2);
    put('hoop',...court(0,side*13.2),side*90-95);
  }
}

function buildSports() {
  const label = {regular:'HALLEN',manga:'DOJO',medieval:'RIDDERSAL',moon:'RUMARENA'};
  put('sign',-125,54,-90,label,3);
  put('sign',-94,112.5,180,label,3);
  football([-224,18],-4.5,108,68);
  football([-218,90],-4.5,105,66);
  const tennis = turned([-102.7,-5],-4);
  lay('clay',[tennis(-8.6,-17.6),tennis(8.6,-17.6),tennis(8.6,17.6),tennis(-8.6,17.6)]);
  outlined(tennis,[-5.49,-11.89],[5.49,11.89]);
  for (const side of [-1,1]) {
    stroke(tennis(side*4.12,-11.89),tennis(side*4.12,11.89));
    stroke(tennis(-4.12,side*6.4),tennis(4.12,side*6.4));
  }
  stroke(tennis(0,-6.4),tennis(0,6.4));
  put('net',-102.7,-5,-4,12.8);
  const padel = turned([-120.8,-4.2],-3.5);
  lay('turf',[padel(-9.6,-4.9),padel(9.6,-4.9),padel(9.6,4.9),padel(-9.6,4.9)]);
  for (const side of [-1,1]) {
    stroke(padel(side*6.95,-4.9),padel(side*6.95,4.9));
    put('screen',...padel(side*9.8,0),86.5,10);
    for (const end of [-1,1]) put('screen',...padel(side*7.6,end*5),-3.5,4);
  }
  stroke(padel(-6.95,0),padel(6.95,0));
  put('net',-120.8,-4.2,86.5,9.6);
  const court = turned([-120.3,8.8],-3.5);
  lay('hard',[court(-8.6,-6.4),court(8.6,-6.4),court(8.6,6.4),court(-8.6,6.4)]);
  outlined(court,[-8.2,-6],[8.2,6]);
  stroke(court(0,-6),court(0,6));
  for (const side of [-1,1]) put('hoop',...court(side*7.6,0),-3.5-side*90);
  buildArena();
  const beach = [[-129,55.4],[-128.2,76],[-151.4,77.3],[-152.9,57.5]], volley = turned([-140.4,66.6],-4);
  area('sand',beach);
  for (const side of [-1,1]) {
    outlined(volley,[side*5.85-4,-8],[side*5.85+4,8]);
    put('volley',...volley(side*5.85,0),-4,8.6);
  }
  // Long jump.
  area('sand',[[-137.1,42.9],[-133.3,42.5],[-134.1,32.8],[-137.9,33]]);
  put('frame',-135.6,37.8,-4.5,3.8,9.8);
  // The path of stone flour from the road, past the padel court.
  area('gravel',[[-138.1,-25.6],[-131.7,-22.3],[-130.9,-8.9],[-130.35,1.6],[-129.3,2.7],[-128.3,17.1],[-128.2,25],[-128,28.8],
    [-126.8,45.4],[-128.5,45.6],[-130,22.2],[-130.6,8.6],[-132.6,-8],[-133.4,-21]]);
  // Along the hall, from its entrance to the road.
  area('tiles',[[-126,49.4],[-122.5,49.1],[-120.6,77.2],[-119.9,90.7],[-117.8,90.4],[-115.4,113.7],[-120.6,113.7],
    [-124.5,79.8],[-125.9,54.1]]);
  lay('sand',[[-125.5,27],[-116.5,27],[-116,36],[-125,36]]);
  put('climber',-121,32.5,0);
  put('swings',-111.5,31,80);
  put('sandbox',-110,24,0);
  for (const n of [2,18,34,74,90,106]) put('bench',-166.5,n,-94);
  put('flagpole',-126.5,49.5);
  put('bikes',-103,111.5,180);
}

function buildKindergarten() {
  put('sign',50.8,317.5,-62,{regular:'BØRNEHAVE',manga:'PANDAHAVE',medieval:'TROLDEHAVE',moon:'MINIASTRONAUTER'},3.2);
  lay('gravel',[[45.5,320.5],[53,311],[65.5,316],[61,329.5]]);
  lay('sand',[[65,318.5],[68,317],[93,326],[97.5,328],[94,337],[80,339],[66.5,333]]);
  lay('sand',[[68,298],[73,286],[82,290.5],[86,305],[74,301]]);
  lay('sand',[[90,348],[94,339],[106,342],[102,348]]);
  put('swings',76,293,60);
  put('climber',81.5,297,200);
  put('sandbox',84,331,20);
  put('seesaw',78,328,20);
  put('playhouse',90,331.5,200);
  put('climber',97,343.5,0);
  put('swings',103,331,20);
  put('bunting',79,336.5,14,9);
  put('bunting',59,325,28,8);
  put('bikes',61,322,-70);
  for (const [a,b] of [[[63.5,289],[69,284.5]],[[71,284.5],[92,291.5]]]) {
    const long = Math.hypot(b[0]-a[0],b[1]-a[1]), count = Math.round(long/2), turn = Math.atan2(b[1]-a[1],b[0]-a[0])*180/Math.PI;
    for (let i=0; i<count; i++) {
      const t = (i+.5)/count;
      put('pickets',a[0]+(b[0]-a[0])*t,a[1]+(b[1]-a[1])*t,turn,long/count);
    }
  }
}

function buildCareHome() {
  put('sign',17.5,-192,8,{regular:'PLEJEHJEM',manga:'TEHUS',medieval:'URTEHAVE',moon:'HVILESTATION'},3.2);
  put('well',-20,-216);
  for (const [e,n,turn] of [[-20,-212.6,0],[-16.6,-216,-90],[-28,-202.5,0],[-12,-202.5,0],[-32,-222,90]]) put('bench',e,n,turn);
  for (const [e,n,turn] of [[-23.5,-213,45],[-16.5,-219.5,45],[-33,-206,98],[-7,-210,98],[-7.5,-220,98],[-20,-222.5,0]])
    put('flowers',e,n,turn);
}

function buildCentre() {
  put('sign',-8,21.5,-14,{regular:'FORSAMLINGSHUS',manga:'FESTHUS',medieval:'KRO',moon:'SAMLINGSKUPPEL'},3.8);
  lay('hard',[[-28,4],[6,2.5],[10,12],[-4,16.3],[-27,22]]);
  // Between the hedges, from the square up towards the school.
  area('gravel',[[-8.8,43.3],[-13.1,22.9],[-16.3,22.9],[-16.2,24.2],[-25.5,26],[-25.2,33.5],[-16,33],[-15.6,35.9],[-13.5,36.1],
    [-11.9,42.7],[-9.4,59],[-8.4,69.3],[-6.2,68.7],[-3.9,68.2]]);
  put('flagpole',-11.5,23.5);
  put('bunting',-18,24.4,-8,8);
  for (const e of [-14.5,-5.6]) put('flowers',e,19.6+(-5.6-e)*.2,-12);
  put('sign',12,-17.6,-62,{regular:'KØBMAND',manga:'RISBUTIK',medieval:'MARKED',moon:'RUMPROVIANT'},3);
  lay('hard',[[9,-14],[9.5,-23],[36,-25],[39,-17.5],[16.2,-11.8]]);
  // Along the shop's front, from its corner by the street.
  const front = turned([16.5,-11.5],-14.2);
  for (let i=0; i<5; i++) put('awning',...front(5+i*3,0),-14.2,3);
  put('stall',...front(9.5,-2.2),-14.2);
  put('stall',...front(13.5,-2.2),-14.2);
  put('trolleys',...front(3.2,-1.4),-14.2);
  put('bikes',...front(20,-1.4),-14.2);
}

function buildSoltoften() {
  // Under the carports, whose roofs are in the town's files.
  lay('hard',[[-26.8,-289.6],[-26.2,-292.8],[-20.3,-291.3],[-20.9,-288.8],[-21,-288.4]]);
  lay('hard',[[-24.1,-300.3],[-23.1,-303.4],[-17.4,-302.1],[-18,-299]]);
  lay('hard',[[-22.6,-307.5],[-20.8,-313.7],[-14.7,-312],[-15.6,-307.3],[-17.4,-305.8]]);
  // The green.
  const sandpit = [[3.9,-422.5],[3.3,-427.5],[12.4,-428.2],[12.7,-423.6]];
  lay('sand',sandpit);
  edged(sandpit);
  put('climber',5.8,-425.1,86);
  const petanque = [[4.5,-400.7],[-.8,-413.6],[1.8,-414.9],[6.7,-401.9]];
  lay('gravel',petanque);
  edged(petanque);
  put('boules',1.6,-411.6,68);
  lay('gravel',[[2.5,-418.2],[2.1,-419.3],[.1,-419.2],[-.2,-417.7],[1.2,-416.5],[2,-416.5]]);
  put('fireplace',1.2,-418);
  put('bench',9.9,-419,-7);
}

for (const build of [buildChurchyard,buildSchool,buildSports,buildKindergarten,buildCareHome,buildCentre,buildSoltoften]) build();

const key = ([e,n]) => Math.floor(e/tile)+'_'+Math.floor(n/tile);
const filed = new Map();
for (const thing of things) {
  const name = key(thing.at);
  if (!filed.has(name)) filed.set(name,[]);
  filed.get(name).push(thing);
}

export {things,flats};

export const onPitch = point => pitches.some(ring => inside(ring,point));

// Whether a point of the world is on the jumping pillow.
export const springy = ([u,v]) => things.some(({kind,at:[e,n],turn,sizes:[wide,deep]}) => {
  if (kind !== 'pillow') return false;
  const a = (u-townX(e*100))/metre, b = (townZ(n*100)-v)/metre, c = Math.cos(turn), s = Math.sin(turn);
  return Math.abs(a*c+b*s)<wide/2 && Math.abs(b*c-a*s)<deep/2;
});

// Takes away what the survey mistook for trees and hedges: goals, and the fences and nets of the courts.
export function clearCourts(data) {
  const courts = flats.filter(({ground}) => ['clay','turf','hard','sand'].includes(ground));
  const onCourt = point => onPitch(point) || courts.some(({points}) => inside(points,point));
  data.trees = data.trees.filter(([a,b]) => !onPitch([a/100,b/100]));
  data.hedges = data.hedges.filter(line => {
    const [a,b] = line[line.length>>1];
    return !onCourt([a/100,b/100]);
  });
}

// The things on one piece of the town. Graves give way to the paths and trees the survey found.
export function thingsOn({i,j}, {roads,trees}) {
  const around = [[0,0],[1.4,0],[.7,.6],[.7,-.6]];
  const paths = roads.map(({triangles}) => triangles);
  const onPath = ([e,n]) => paths.some(list => {
    for (let k=0; k<list.length; k+=6) {
      const ring = [[list[k],list[k+1]],[list[k+2],list[k+3]],[list[k+4],list[k+5]]];
      if (around.some(([a,b]) => inside(ring,[(e+a)*100,(n+b)*100]))) return true;
    }
    return false;
  });
  return (filed.get(i+'_'+j) || []).filter(({kind,at:[e,n]}) => kind !== 'grave' ||
    !onPath([e,n]) && !trees.some(([a,b]) => Math.hypot(a/100-e-.5,b/100-n)<1.1));
}

// The same things as obstacles, for the grid the rabbit walks on.
export function obstaclesOf(list) {
  const bars = [], poles = [];
  for (const {kind,at:[e,n],turn,sizes} of list) {
    const c = Math.cos(turn), s = Math.sin(turn);
    const place = (a,b) => [townX((e+a*c+b*s)*100),townZ((n+a*s-b*c)*100)];
    const {bars:long = [],poles:round = []} = bulk[kind](...sizes);
    for (const [from,to,depth,thick,high] of long)
      bars.push({points:[place(from,depth),place(to,depth)],width:thick*metre,low:true,ledge:true,top:high*metre});
    for (const [a,b,r,high] of round) poles.push([...place(a,b),r*metre,high*metre]);
  }
  return {bars,poles};
}

// The part of a convex shape on one side of a line: above `limit` on an axis for 1, below it for -1.
export function clip(points, axis, limit, side) {
  const kept = [];
  points.forEach((a,i) => {
    const b = points[(i+1)%points.length], p = (a[axis]-limit)*side, q = (b[axis]-limit)*side;
    if (p>=0) kept.push(a);
    if (p*q<0) kept.push([0,1].map(k => a[k]+(b[k]-a[k])*p/(p-q)));
  });
  return kept;
}

// The bed in front of a gravestone.
function plot({at:[e,n],turn}) {
  const c = Math.cos(turn), s = Math.sin(turn);
  return {ground:'plot',layer:2,points:[[-.48,.1],[.48,.1],[.48,1.45],[-.48,1.45]].map(([a,b]) => [e+a*c+b*s,n+a*s-b*c])};
}

// Courts, yards, painted lines and graves' beds on one piece, as buildPaving takes them and in the home's coordinates.
export function pavingOn({i,j,things:list}, style) {
  const [east,north] = rabbitHome.place, layers = new Map(), plots = style === 'moon' ? [] : list.filter(({kind}) => kind === 'grave').map(plot);
  for (const {ground,points,layer} of [...flats,...plots]) {
    let shape = points;
    for (const [axis,from] of [[0,i*tile],[1,j*tile]]) shape = clip(clip(shape,axis,from,1),axis,from+tile,-1);
    if (shape.length<3) continue;
    if (!layers.has(ground)) layers.set(ground,{layer,corners:[]});
    const {corners} = layers.get(ground);
    for (let k=2; k<shape.length; k++)
      for (const [e,n] of [shape[0],shape[k-1],shape[k]]) corners.push([e*100-east,n*100-north]);
  }
  // Tiles of half a metre, in line with the hall.
  const slabs = {from:[-east,-north],turn:-.075,size:50,half:true};
  // Yards of asphalt become cobbles in the styles that repaint the streets.
  return [...layers].map(([ground,{layer,corners}]) =>
    [looks[style][ground],corners,ground === 'tiles' ? slabs : undefined,{layer,fixed:ground !== 'hard'}]);
}

// ---------- drawing ----------

const box = new T.BoxGeometry(), ball = new T.SphereGeometry(.5,8,6);
const cylinder = new T.CylinderGeometry(.5,.5,1,14), cone = new T.ConeGeometry(.5,1,6);
export const shapes = [box,ball,cylinder,cone];
const shine = new T.MeshBasicMaterial();

const boards = new Map();
function lettering(text, style, wide, high) {
  const name = style+text;
  if (!boards.has(name)) {
    const canvas = document.createElement('canvas'), g = canvas.getContext('2d'), {board,ink} = looks[style];
    canvas.width = 512;
    canvas.height = Math.round(512*high/wide);
    const {width:w,height:h} = canvas;
    g.fillStyle = board;
    g.fillRect(0,0,w,h);
    g.strokeStyle = g.fillStyle = ink;
    g.lineWidth = 6;
    g.strokeRect(9,9,w-18,h-18);
    g.font = `700 ${h*.62}px ${style === 'medieval' ? 'Georgia, serif' : 'Fredoka, "Trebuchet MS", sans-serif'}`;
    g.textAlign = 'center';
    g.textBaseline = 'middle';
    g.fillText(text,w/2,h*.54,w-56);
    const map = new T.CanvasTexture(canvas);
    map.colorSpace = T.SRGBColorSpace;
    boards.set(name,style === 'moon' ? new T.MeshBasicMaterial({map}) : new T.MeshLambertMaterial({map}));
  }
  return boards.get(name);
}

// What stands on the ridge of the church tower, `y` up.
function crownTower({plank,round,post,tip,glow}, c, style) {
  if (style === 'manga') {
    post(c.third,0,1,0,.12,2.2,.12);
    for (let i=0; i<5; i++) post(c.third,0,.5+i*.3,0,.75-i*.11,.08,.75-i*.11);
    round(c.accent,0,2.2,0,.34,.34,.34);
  } else if (style === 'moon') {
    post(c.metal,0,.9,0,.12,1.8,.12);
    for (const turn of [0,Math.PI/4]) glow(c.fourth,0,2.1,0,.62,.62,.16,0,turn);
    post(c.accent,0,.7,0,1,.08,1,0,.5);
  } else {
    const color = style === 'regular' ? 0xf2c14e : 0x3a3230;
    plank(color,0,.9,0,.12,1.9,.12);
    plank(color,0,1.3,0,.95,.12,.12);
    if (style === 'medieval') return;
    round(color,.1,2.02,0,.6,.26,.1);
    tip(color,-.24,2.24,0,.24,.42,.1,0,.5);
    round(color,.38,2.22,0,.2,.2,.1);
  }
}

export function drawLandmarks(parent, {list,houses,roofs}, groundAt, style, batch) {
  const items = new Map(shapes.map(shape => [shape,[]])), shining = [], c = looks[style];
  const group = new T.Group();
  group.name = 'landmarks';
  parent.add(group);
  function kit(u,y,v,turn) {
    const cos = Math.cos(turn), sin = Math.sin(turn);
    const spot = (a,b,d) => [u+(a*cos+d*sin)*metre,y+b*metre,v+(d*cos-a*sin)*metre];
    const piece = into => (color,a,b,d,w,h,l,yaw=0,tilt=0,roll=0) =>
      into.push([color,spot(a,b,d),[w*metre,h*metre,l*metre],turn+yaw,tilt,roll]);
    return {
      plank:piece(items.get(box)),round:piece(items.get(ball)),post:piece(items.get(cylinder)),tip:piece(items.get(cone)),
      glow:piece(shining),
      board(text,a,b,d,w,h,l) {
        const mesh = new T.Mesh(box,lettering(text,style,w,h));
        mesh.position.set(...spot(a,b,d));
        mesh.scale.set(w*metre,h*metre,l*metre);
        mesh.rotation.y = turn;
        group.add(mesh);
      },
    };
  }
  for (const {kind,at:[e,n],turn,sizes} of list) {
    const u = townX(e*100), v = townZ(n*100);
    models[kind](kit(u,groundAt(u,v),v,turn),c,style,...sizes);
  }
  for (const {look,roof} of houses) {
    if (!look?.entrance) continue;
    const points = [];
    for (let i=0; i<roof.p.length; i+=3) points.push(roof.p.slice(i,i+3));
    const top = Math.max(...points.map(p => p[2])), ridge = points.filter(p => p[2]>top-12);
    // The chapel has no tower.
    if (top-Math.min(...points.map(p => p[2]))<700) continue;
    const middle = k => ridge.reduce((sum,p) => sum+p[k],0)/ridge.length;
    const u = x(middle(0)), v = z(middle(1)), under = roofs([u,v]);
    if (under) crownTower(kit(u,under.top-.1,v,0),c,style);
  }
  for (const [shape,list] of items) batch(group,shape,list);
  if (shining.length) {
    const lights = new T.Group();
    batch(lights,box,shining);
    for (const mesh of lights.children) {
      mesh.material.dispose();
      mesh.material = shine;
      mesh.castShadow = mesh.receiveShadow = false;
    }
    group.add(lights);
  }
  return group;
}
