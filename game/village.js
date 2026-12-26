const {standIns} = await import('./shared.js'+new URL(import.meta.url).search);

const oak=0x98562d, wood=0x5c301d, iron=0x383238, straw=0xd6a345, gold=0xffc448;
const red=0x9e1d32, cream=0xffe6ac, slate=0x70635a;

function tower({plank,round,post},{deck,half,ridge,large}) {
  for (const s of [-1,1]) {
    const face = s*half;
    plank(wood,0,deck+.11,face,half*2+.23,.23,.16);
    for (let i=-2; i<=2; i++) {
      plank(i%2 ? oak : wood,i*half*.46,deck+.61,face,.19,1.18,.15);
      for (const up of [.16,.94]) round(iron,i*half*.46,deck+up,face+s*.092,.065,.065,.045);
    }
    // A pointed heraldic shield on either side of the lookout.
    for (let j=0; j<7; j++) {
      const w = Math.min(.51,.095+j*.117);
      plank(gold,0,deck+.24+j*.092,face+s*.104,w,.096,.065);
      plank(red,0,deck+.24+j*.092,face+s*.13,Math.max(.04,w-.07),.085,.042);
    }
    round(cream,0,deck+.48,face+s*.16,.23,.19,.04);
    for (const k of [-1,1]) round(cream,k*.058,deck+.636,face+s*.16,.065,.22,.04,0,-k*.17);
  }
  post(wood,0,ridge+.54,0,.086,1.55,.086);
  round(gold,0,ridge+1.35,0,.17,.17,.17);
  for (let i=0; i<10; i++) {
    const h = i<6 ? .69 : .69-(i-5)*.136;
    plank(red,.073+i*.139,ridge+.87,.08*Math.sin(i*.72),.15,h,.055);
    plank(gold,.073+i*.139,ridge+.87+h/2,.08*Math.sin(i*.72),.15,.036,.057);
  }
  for (const s of [-1,1]) {
    round(gold,.45,ridge+.83,.072+s*.055,.28,.24,.055);
    for (const k of [-1,1]) round(gold,.45+k*.073,ridge+1.026,.072+s*.055,.073,.245,.051,0,-k*.2);
    // Shingled eaves and crenellated parapets.
    for (let j=-2; j<=2; j++) {
      const along=j*half*.43;
      plank(oak,along,deck+1.16,s*half,.207,.285,.186);
      plank(wood,along,deck+1.296,s*half,.224,.042,.204);
    }
    const slope = large ? .6 : Math.atan2(.75,.69);
    for (let j=0; j<5; j++) {
      const offset = (j+.5)*(large ? .296 : .277);
      plank(j%2 ? 0x922334 : 0xb43d2d,0,ridge+.045-offset*Math.sin(slope),
        s*offset*Math.cos(slope),large ? 2.34 : 2.29,.073,.32,0,0,s*slope);
    }
  }
  if (!large) {
    // Hemp ropes follow the measured ladder rails, keeping its rungs clear.
    for (const s of [-.68,-.082]) {
      plank(straw,-.96,.85,s,.082,1.8,.082,0,-.273);
      for (let j=1; j<=4; j++) round(wood,-1.2+.096*j,.34*j,s,.121,.121,.121);
    }
    // A brass-bound chest stands against the back of the dig site.
    plank(oak,0,.29,1.29,.66,.29,.29);
    round(wood,0,.434,1.29,.712,.204,.31);
    for (const dx of [-.24,.24]) plank(gold,dx,.325,1.29,.042,.39,.31);
    plank(gold,0,.389,1.452,.092,.11,.027);
    // The sandbox remains diggable. Keep the finds in the middle uncovered.
    for (const s of [-1,1]) for (const k of [-1,1]) {
      plank(wood,s*.687,.22,1.7+k*.69,.113,.52,.113);
      plank(iron,s*.687,.401,1.7+k*.69,.128,.07,.128);
    }
    plank(wood,0,.32,2.38,1.36,.055,.055);
    for (let j=0; j<3; j++) {
      const u = -.43+.35*j;
      post(0xb65a36,u,.24,2.21,.2,.29,.2);
      post(cream,u,.31,2.21,.213,.042,.213);
      post(wood,u,.394,2.21,.123,.039,.123);
    }
    plank(oak,.58,.55,2.22,.047,.89,.047,0,-.24);
    plank(iron,.485,.22,2.22,.19,.21,.066,0,-.24);
  }
}

function herbs({plank,round,post},radius) {
  for (let i=0; i<12; i++) {
    const a=i*Math.PI/6, u=radius*Math.cos(a), v=radius*Math.sin(a);
    post(0xa34b2b,u,.28,v,.54,.56,.54);
    post(0xd87e47,u,.53,v,.62,.11,.62);
    post(0x48291f,u,.59,v,.53,.04,.53);
    for (let j=0; j<6; j++) {
      const t=j*Math.PI/3, dx=.19*Math.cos(t), dz=.19*Math.sin(t);
      const h=.8+.23*Math.sin(i*17+j)*.5;
      round([0x477230,0x829e40,0x47804c][j%3],u+dx,h,v+dz,.26,.56,.25,0,-dx*2);
      if (j%2) round(i%2 ? 0x9c6cc9 : 0xffc854,u+dx,h+.29,v+dz,.14,.21,.14);
    }
  }
  for (const s of [-1,1]) {
    plank(wood,s*.68,.66,0,.08,1.31,.08);
    for (let j=0; j<4; j++) round(0x568534,s*.68,.5+j*.23,0,.34,.28,.38);
  }
  plank(oak,0,1.29,0,1.62,.092,.1);
}

function archery(k) {
  const {plank,post,round} = k;
  for (const s of [-1,1]) {
    plank(wood,s*2.35,1.27,-1.38,.21,2.8,.21);
    plank(oak,s*2.35,.2,-.69,.16,.28,1.52);
    plank(red,s*2.35,2.35,-1.38,.236,.34,.23);
  }
  plank(oak,0,2.56,-1.38,4.96,.2,.26);
  for (let i=0; i<6; i++) plank(i%2 ? straw : 0xb7823b,0,.21+i*.39,-1.38,4.56,.375,.34);
  for (const x of [-1.12,1.12]) {
    [wood,cream,iron,0x34758c,red,gold].forEach((color,j) => {
      const d = 1.82-j*.294;
      post(color,x,1.38,-1.14+j*.046+(j ? .066 : 0),d,j ? .05 : .19,d,0,0,Math.PI/2);
    });
    plank(wood,x+.13,1.44,-.58,.037,.037,.69);
    round(red,x+.13,1.44,-.29,.063,.14,.23);
  }
}

function workshop(k,w,d,open) {
  const {plank,post,round,tip} = k;
  for (const s of [-1,1]) {
    for (const v of [-d/2+.24,0,d/2-.24]) {
      plank(wood,s*(w/2-.24),1.68,v,.31,3.8,.31);
      plank(slate,s*(w/2-.24),.32,v,.5,.77,.5);
    }
    plank(oak,s*(w/2-.24),3.24,0,.38,.37,d);
    for (const t of [-1,1]) plank(wood,s*(w/2-.85),2.88,t*(d/2-.24),.2,1.73,.18,0,-s*.78);
  }
  if (open) {
    // Mangers and hay bales along the sides leave the central aisle open.
    for (const s of [-1,1]) {
      for (const h of [.48,1.04,1.61]) plank(oak,s*(w/2-.2),h,0,.19,.19,d);
      for (const v of [-2,1.6]) {
        plank(wood,s*(w/2-.6),.7,v,.85,.58,1.94);
        round(straw,s*(w/2-.6),1.03,v,.88,.57,1.96);
        for (const t of [-1,1]) plank(iron,s*(w/2-.6),.71,v+t*.75,.89,.61,.09);
      }
    }
    for (let j=0; j<11; j++) {
      const a = -.42+j*.398;
      round(gold,.55*Math.cos(a),3.22-.55*Math.sin(a),d/2+.06,.21,.23,.12);
    }
  } else {
    plank(0xc3966a,0,1.61,0,w,3.38,d);
    for (let j=0; j<10; j++)
      plank(j%2 ? 0x844022 : 0x733a22,0,3.38+j*.167,0,w*(1-j/10),.178,d-.1);
    const front = d/2;
    for (let i=-4; i<=4; i++) plank(wood,i*w/9,1.63,front,.18,3.4,.22);
    plank(iron,0,1.37,front+.15,3.55,2.74,.19);
    for (const s of [-1,1]) {
      plank(oak,2.41*s,1.32,front+.24,1.3,2.66,.14);
      for (const y of [.51,2.13]) plank(iron,2.41*s,y,front+.33,1.33,.16,.067);
    }
    for (let j=0; j<4; j++) plank(slate,-.88,.16+j*.29,front+.27,1.37,.28,.61);
    for (let j=0; j<7; j++) {
      const h=.51+.29*Math.sin(j*4);
      tip(j%2 ? gold : 0xff5818,-1.38+j*.167,1.11+h/2,front+.36,.28,h,.34);
    }
    plank(wood,.82,.39,front+.29,.66,.79,.64);
    for (const [h,width] of [[.84,.85],[1,.54],[1.2,1.27]]) plank(iron,.82,h,front+.32,width,.2,.59);
    plank(slate,-w*.31,4.28,0,1.04,4.48,1.13);
    plank(iron,-w*.31,6.54,0,1.28,.27,1.38);
    // Hammer and anvil sign above the forge.
    plank(wood,0,3.28,front+.34,2.4,.91,.16);
    plank(gold,.05,3.11,front+.445,.78,.09,.06);
    plank(gold,.05,3.23,front+.445,.38,.21,.06);
    plank(gold,.05,3.37,front+.445,1.02,.12,.06);
    for (const s of [-1,1]) for (let i=0; i<5; i++)
      plank(i%2 ? wood : oak,s*(w/2+.035),.36+i*.65,0,.12,.17,d);
  }
}

function roof({plank},w,d,thatch) {
  const tilt = Math.atan2(1.7,w/2), length = Math.hypot(w/2,1.7);
  for (const s of [-1,1]) {
    plank(wood,s*w/4,4.2,0,length+.68,.21,d+.7,0,-s*tilt);
    for (let j=0; j<9; j++) {
      const t=(j+.5)/9;
      plank(thatch ? [0xd6a345,0xc88935][j%2] : [0x9b3b27,0xb44e31][j%2],
        s*w*.54*t,5.25-1.83*t,0,length/8+.14,.21,d+.8,0,-s*tilt);
    }
    plank(wood,0,3.39,s*d/2,w+.52,.35,.29);
    plank(wood,0,4.2,s*d/2,.19,1.7,.2);
  }
}

function henhouse({plank}) {
  for (const s of [-1,1]) for (let j=0; j<26; j++) {
    const length = 2.6+.26*Math.sin(j*11);
    plank([straw,0xd49734,0xe8b854][j%3],-5.06+j*.196,3.887,-.6+1.18*s,
      .19,.135,length,0,0,s*.47);
  }
  for (const s of [-1,1]) for (let j=0; j<6; j++) {
    const t=(j+.5)/6;
    plank(j%2 ? straw : 0xba8133,-2.6,4.42-1.19*t,-.6+2.36*t*s,
      5.08,.24,.58,0,0,s*.47);
  }
}

function table({plank,round,post}) {
  plank(red,0,1.04,0,2.68,.016,.41);
  for (const s of [-1,1]) {
    plank(gold,0,1.052,s*.17,2.67,.008,.024);
    plank(iron,s*1.19,.98,0,.085,.12,1.08);
    round(0xd58c38,s*.84,1.12,0,.41,.186,.21);
    post(0xb06437,s*.48,1.18,.03,.175,.28,.175);
    post(cream,s*.48,1.32,.03,.181,.036,.181);
  }
}

const look = {
  tower:{name:'watchtower',draw:tower},
  archery:{name:'archery',draw:archery},
  stable:{name:'stable',draw:(k,w,d) => workshop(k,w,d,true),
    cover:{name:'straw-roof',draw:(k,w,d) => roof(k,w,d,true)}},
  smithy:{name:'smithy',draw:(k,w,d) => workshop(k,w,d,false),
    cover:{name:'tile-roof',draw:(k,w,d) => roof(k,w,d,false)}},
  henhouse:{name:'henhouse',draw:henhouse},
  table:{name:'tavern-table',draw:table},
};

export function buildVillage(scene,world) {
  const {data,groundAt} = world, {root,place} = standIns(scene,'medieval-village',world,look);
  const plots = [rabbitHome.herbs];
  for (const h of data.houses.filter(h => h.glass)) plots.push([
    75+h.walls.reduce((sum,w) => sum+w[0],0)*.0136/h.walls.length,
    68.2-h.walls.reduce((sum,w) => sum+w[1],0)*.0136/h.walls.length,1.05]);
  for (const [x,z,radius] of plots) {
    const k = place('herb-garden',x,groundAt(x,z),z);
    herbs(k,radius);
    k.finish();
  }
  return root;
}
