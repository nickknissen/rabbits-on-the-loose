import * as T from './three.module.min.js';

// Local metres. +X points along the shafts towards the horse.
// Batch by shape within each vehicle so all the spokes and planks cost one draw.
const timber = 0x754020, oak = 0xb77336, iron = 0x31252a, brass = 0xffc762;
const box = new T.BoxGeometry(), oval = new T.SphereGeometry(.5,12,8);
const round = new T.CylinderGeometry(.5,.5,1,16), ear = new T.ConeGeometry(.5,1,6);

export function parts(group) {
  const batches = new Map(), pose = new T.Object3D();
  function add(shape,color,x,y,z,w,h,d,angle=0,roll=0) {
    if (!batches.has(shape)) batches.set(shape,[]);
    pose.position.set(x,y,z);
    pose.scale.set(w,h,d);
    pose.rotation.set(roll,0,angle);
    pose.updateMatrix();
    batches.get(shape).push([color,pose.matrix.clone()]);
  }
  function finish(Material = T.MeshLambertMaterial) {
    for (const [shape,pieces] of batches) {
      const mesh = new T.InstancedMesh(shape,new Material(),pieces.length);
      pieces.forEach(([color,matrix],i) => {
        mesh.setMatrixAt(i,matrix);
        mesh.setColorAt(i,new T.Color(color));
      });
      mesh.castShadow = mesh.receiveShadow = true;
      group.add(mesh);
    }
  }
  return {add,finish};
}

export function wheel(add,x,z,r) {
  const side = Math.sign(z);
  for (let i=0; i<24; i++) {
    const a = i*Math.PI/12, c = Math.cos(a), s = Math.sin(a);
    add(box,iron,x+r*c,r+r*s,z,.06,r*.28,.115,a);
    add(box,oak,x+(r-.055)*c,r+(r-.055)*s,z,.065,r*.27,.105,a);
    if (i%2===0) add(box,timber,x+r*.45*c,r+r*.45*s,z,r*.9,.043,.05,a);
  }
  add(round,timber,x,r,z,.24,.21,.24,0,Math.PI/2);
  add(round,brass,x,r,z+side*.11,.14,.04,.14,0,Math.PI/2);
}

function horse(add,coat) {
  const mane = 0x301c19, sock = 0xffedcd;
  // Hindquarters, barrel, chest, crest and poll.
  add(oval,coat,.28,1.15,0,.81,.86,.72);
  add(oval,coat,.86,1.16,0,1.54,.8,.71);
  add(oval,coat,1.36,1.17,0,.69,.83,.66);
  add(oval,coat,1.55,1.61,0,.56,1.12,.5,-.4);
  add(oval,mane,1.36,1.78,0,.26,.99,.34,-.51);
  add(oval,coat,1.84,2,0,.61,.46,.39,-.56);
  add(oval,coat,2.025,1.85,0,.63,.34,.33,-.74);
  add(oval,0x51352d,2.21,1.68,0,.32,.28,.34,-.64);
  add(oval,sock,2.09,1.99,0,.35,.066,.096,-.79);
  add(oval,mane,-.15,1.05,0,.22,.93,.24,-.28);
  add(oval,mane,-.29,.62,0,.24,.61,.26,-.1);
  add(oval,iron,1.24,1.2,0,.14,.886,.735,-.14);
  for (const side of [-1,1]) {
    add(ear,coat,1.72,2.28,.115*side,.135,.29,.135,.14,side*.22);
    add(oval,0x191214,1.94,2.033,.187*side,.081,.088,.041);
    add(oval,0xffffff,1.96,2.05,.208*side,.024,.024,.014);
    add(oval,iron,2.286,1.714,.13*side,.065,.044,.038);
    add(box,timber,1.854,1.94,.188*side,.046,.422,.027,-.17);
    add(box,timber,2.005,1.815,.171*side,.42,.04,.034,-.48);
    add(oval,brass,1.894,1.87,.206*side,.078,.078,.04);
    add(oval,brass,1.26,1.11,.36*side,.116,.116,.05);
    for (const hind of [false,true]) {
      const x = (hind ? .26 : 1.37)+side*.065, z = side*.205;
      add(oval,coat,x,.859,z,hind?.38:.255,.72,.24,hind?-.23:.1);
      add(oval,coat,x,.55,z,.15,.46,.146,hind?.37:-.08);
      const foot = x+(hind?-.08:.025);
      add(round,sock,foot,.263,z,.122,.29,.124);
      add(oval,iron,foot+.03,.079,z,.216,.16,.173);
    }
  }
}

// A short farm cart fits the original parking space, horse included.
function cart(add,coat) {
  horse(add,coat);
  add(box,timber,-1.23,.69,0,1.8,.14,1.38);
  add(box,iron,-1.18,.56,0,.1,.1,1.72);
  for (const side of [-1,1]) {
    add(box,oak,.44,.898,side*.43,1.71,.074,.072,.22);
    add(box,timber,1.23,1.09,side*.4,.11,.08,.23);
    wheel(add,-1.18,side*.813,.56);
    for (let i=0; i<3; i++) {
      add(box,oak,-1.23,.85+i*.16,side*.66,1.8,.146,.065);
      add(box,oak,-1.23+side*.86,.85+i*.16,0,.07,.146,1.32);
    }
    for (const u of [-2.04,-.42]) add(box,timber,u,.98,side*.71,.095,.73,.081);
  }
  for (const [x,z] of [[-1.71,-.25],[-1.52,.25],[-.81,0]]) {
    add(round,oak,x,1.17,z,.49,.8,.49);
    for (const y of [.91,1.4]) add(round,iron,x,y,z,.51,.065,.51);
  }
}

// A merchant's wagon with a flat walkable crown and curved canvas shoulders.
function wagon(add,cloth) {
  add(box,timber,0,.77,0,5.28,.18,1.94);
  for (const s of [-1,1]) {
    add(box,timber,1.62*s,.61,0,.15,.15,2.2);
    for (const side of [-1,1]) wheel(add,1.62*s,side*1.03,.61);
    for (let i=0; i<4; i++) {
      add(box,oak,0,.92+i*.15,s*.93,5.24,.14,.09);
      add(box,oak,s*2.56,.92+i*.15,0,.11,.14,1.84);
    }
    for (const x of [-2.54,-.84,.84,2.54]) add(box,timber,x,1.14,s*.98,.105,.76,.083);
    add(box,cloth,s*2.47,1.91,0,.08,.97,1.66);
    add(box,0x39211c,s*2.52,1.84,0,.04,.81,.82);
    add(oval,0x39211c,s*2.52,2.21,0,.045,.36,.82);
    add(box,brass,0,1.5,s*1.066,5.32,.068,.07);
  }
  for (let i=0; i<9; i++) {
    const x = (i-4)*.58, fabric = i%2 ? cloth : 0xffebbe;
    add(box,fabric,x,2.5,0,.582,.098,1.59);
    for (const s of [-1,1]) {
      add(box,fabric,x,2.32,s*.9,.582,.494,.099,0,-s*.59);
      add(box,fabric,x,1.804,s*1.027,.582,.695,.1);
    }
  }
}

// The keel rests on two timber cradles. The deck and raised stern follow
// the same profile as the landing triangles in house.boatSurfaces.
function longboat(group,add) {
  const vertices = [], colors = [], color = new T.Color();
  function face(tint,a,b,c,d) {
    color.setHex(tint);
    for (const p of d ? [a,b,c,a,c,d] : [a,b,c]) {
      vertices.push(...p);
      colors.push(color.r,color.g,color.b);
    }
  }
  const plan = [[-3.3,-1.1],[1.2,-1.15],[2.6,-.7],[3.5,0],[2.6,.7],[1.2,1.15],[-3.3,1.1]];
  function hull([x,z],t,lip=0) {
    const s = .15+.85*Math.sqrt(t);
    return [x*(.82+.18*s),.55+1.05*t+Math.max(0,x-1)*.08,z*(s+lip)];
  }
  for (let i=0; i<plan.length; i++) {
    const a=plan[i], b=plan[(i+1)%plan.length];
    for (let j=0; j<7; j++) {
      const t=j/7, u=(j+1)/7;
      face([0x472418,0x79391d,0x934626,0xae6030,0x814121,0x67301f,0x9e2521][j],
        hull(a,t,.035),hull(b,t,.035),hull(b,u),hull(a,u));
      if (j) face(timber,hull(a,t),hull(a,t,.035),hull(b,t,.035),hull(b,t));
    }
    const p=[a[0],1.55,a[1]], q=[b[0],1.55,b[1]];
    face(0xb8753b,p,q,[0,1.55,0]);
    face(brass,hull(a,1),hull(b,1),q,p);
  }
  const stern=[[-3,1.55],[-2.7,1.85],[.1,2],[.6,1.55]];
  for (let i=0; i<3; i++) {
    const [x,y]=stern[i], [u,v]=stern[i+1];
    for (let j=0; j<10; j++) {
      const z=-.9+.18*j;
      face(j%2 ? oak : 0x9b542b,[x,y,z],[u,v,z],[u,v,z+.18],[x,y,z+.18]);
    }
  }
  const red=0x9d1c2a, flax=0xffe6ad;
  for (const s of [-1,1]) {
    face(timber,...stern.map(([x,y]) => [x,y,.9*s]));
    for (let j=0; j<6; j++) {
      const x=-2.86+j*.78, z=s*(1.125+(x+3.3)*.011);
      for (const [diameter,tint,offset] of [[.72,iron,0],[.64,j%2 ? red : flax,.04],[.45,j%2 ? flax : red,.065],[.2,brass,.097]])
        add(round,tint,x,1.35,z+offset*s,diameter,.076,diameter,0,Math.PI/2);
    }
  }
  for (const x of [-1.97,1.38]) {
    add(box,timber,x,.29,0,.4,.58,2.52);
    for (const s of [-1,1]) add(box,oak,x,.71,s*.82,.33,1.42,.25,0,-s*.59);
  }
  // Square rig with a bowed sail, rigging and split pennant.
  add(round,timber,0,4.07,0,.19,4.39,.19);
  add(round,oak,0,5.73,0,.13,4.6,.13,Math.PI/2);
  const sail = (u,v) => [(u-.5)*(4.15-.49*v),5.68-2.67*v+.22*Math.sin(Math.PI*u)*v,
    .08+.61*Math.sin(Math.PI*v)+.04*Math.sin(10*Math.PI*u)];
  for (let i=0; i<18; i++) for (let j=0; j<10; j++) {
    const a=i/18, b=(i+1)/18, c=j/10, d=(j+1)/10;
    face(i%4<2 ? red : flax,sail(a,c),sail(b,c),sail(b,d),sail(a,d));
  }
  for (const s of [-1,1]) {
    add(round,0xb78549,2.53*s,3.83,0,.031,3.98,.031,s*.17);
    add(box,oak,s*3.1,2.02,0,.28,1.55,.27,-s*.45);
  }
  face(red,[0,6.18,0],[-1.28,6.14,0],[-.92,5.97,0]);
  face(red,[0,6.18,0],[-.92,5.97,0],[-1.28,5.8,0],[0,5.8,0]);
  // Carved dragon head and a curling tail.
  add(oval,oak,3.54,2.74,0,.88,.57,.45,.24);
  add(oval,brass,3.91,2.64,0,.59,.29,.43);
  add(oval,iron,4.02,2.69,0,.091,.077,.41);
  for (const s of [-1,1]) {
    add(ear,brass,3.28,3.08,.12*s,.18,.51,.18,.64);
    add(oval,iron,3.63,2.81,.215*s,.135,.134,.043);
    add(oval,brass,3.65,2.83,.237*s,.049,.05,.024);
  }
  for (let i=0; i<14; i++) {
    const a=i*.34;
    add(oval,i%3 ? oak : brass,-3.11-.32*Math.cos(a),2.65+.32*Math.sin(a),0,.22,.21,.23);
  }
  const geo = new T.BufferGeometry();
  geo.setAttribute('position',new T.Float32BufferAttribute(vertices,3));
  geo.setAttribute('color',new T.Float32BufferAttribute(colors,3));
  geo.computeVertexNormals();
  const hullAndSail = new T.Mesh(geo,new T.MeshLambertMaterial({vertexColors:true,side:T.DoubleSide}));
  hullAndSail.castShadow = hullAndSail.receiveShadow = true;
  group.add(hullAndSail);
}

export function buildTransport(parent,parked) {
  const convoy = new T.Group();
  convoy.name = 'horse-drawn';
  parent.add(convoy);
  const colors = [0x9b4424,0xe5bd87,0x9d2933,0x23726d,0x5e4284];
  for (const [i,{kind,at,turn}] of parked.entries()) {
    const group = new T.Group();
    group.name = kind === 'boat' ? 'longboat' : kind === 'camper' ? 'wagon' : 'horse-cart';
    group.position.set(...at);
    group.rotation.y = turn*Math.PI/180;
    convoy.add(group);
    const {add,finish} = parts(group);
    const color = colors[i%colors.length];
    if (kind === 'boat') longboat(group,add);
    else if (kind === 'camper') wagon(add,color);
    else cart(add,color);
    finish();
  }
  return convoy;
}
