import * as T from './three.module.min.js';

const version = new URL(import.meta.url).search;
const [{parts,wheel:cartwheel},{outline}] = await Promise.all([import('./transport.js'+version),import('./cel.js'+version)]);

// A farm truck for small children, with two wheels in front and four behind, two seats and a bed.
// It is drawn in metres, with +X ahead, +Y up and +Z to the right, and is made to fit a rabbit by `size`.
const size = .6, tyre = .305, axles = [.597,-.205,-.55];
const box = new T.BoxGeometry(), oval = new T.SphereGeometry(.5,12,8), round = new T.CylinderGeometry(.5,.5,1,20);

// Panels between two outlines with as many corners each, in one mesh. Every panel bulges outwards.
function panels(group, inked) {
  const positions = [], colors = [], swollen = [], tint = new T.Color();
  function loft(color, from, to) {
    tint.setHex(color);
    const middle = [0,1,2].map(k => [...from,...to].reduce((sum,p) => sum+p[k],0)/(from.length+to.length));
    const out = p => p.map((value,k) => value-middle[k]);
    function face(a, b, c) {
      const [[p,q,r],[s,t,u],[x,y,z]] = [b.map((v,k) => v-a[k]),c.map((v,k) => v-a[k]),out(a)];
      const outwards = (q*u-r*t)*x+(r*s-p*u)*y+(p*t-q*s)*z>=0;
      for (const point of outwards ? [a,b,c] : [a,c,b]) {
        positions.push(...point);
        colors.push(tint.r,tint.g,tint.b);
        const way = out(point), far = Math.hypot(...way) || 1;
        swollen.push(...point.map((value,k) => value+.011*way[k]/far));
      }
    }
    for (const ring of [from,to]) for (let i=2; i<ring.length; i++) face(ring[0],ring[i-1],ring[i]);
    from.forEach((a,i) => {
      const j = (i+1)%from.length;
      face(a,from[j],to[j]);
      face(a,to[j],to[i]);
    });
  }
  // A flat shape of [x,y] corners, from one z to another.
  const slab = (color, shape, z1, z2) => loft(color,shape.map(([x,y]) => [x,y,z1]),shape.map(([x,y]) => [x,y,z2]));
  function finish() {
    const geometry = list => {
      const geo = new T.BufferGeometry();
      geo.setAttribute('position',new T.Float32BufferAttribute(list,3));
      return geo;
    };
    const body = geometry(positions);
    body.setAttribute('color',new T.Float32BufferAttribute(colors,3));
    body.computeVertexNormals();
    const mesh = new T.Mesh(body,new T.MeshLambertMaterial({vertexColors:true}));
    mesh.castShadow = mesh.receiveShadow = true;
    group.add(mesh);
    if (inked) group.add(new T.Mesh(geometry(swollen),new T.MeshBasicMaterial({color:0x1d1a2e,side:1})));
  }
  return {loft,slab,finish};
}

// A wheel around its own middle, with its outer face towards `side`.
function roll(look, side) {
  const group = new T.Group();
  const {add,finish} = parts(group);
  if (look.wheels === 'wood') {
    cartwheel(add,0,side*.0001,.56);
    finish();
    // The cart's wheel stands on the ground.
    for (const part of group.children) part.position.y = -.56;
    const spin = new T.Group();
    spin.add(group);
    group.scale.set(tyre/1.2,tyre/1.2,tyre*1.8);
    return spin;
  }
  const flat = Math.PI/2, face = side*.05;
  add(round,look.tyre,0,0,0,tyre*.95,.1,tyre*.95,0,flat);
  for (let i=0; i<16; i++) {
    const a = i*Math.PI/8, r = tyre/2-.008;
    for (const z of [-.027,.027]) add(box,look.tyre,r*Math.cos(a+z*3),r*Math.sin(a+z*3),z,.022,.028,.046,a);
  }
  add(round,look.hollow,0,0,face,.215,.006,.215,0,flat);
  for (let i=0; i<10; i++) {
    const a = (Math.floor(i/2)*2+(i%2 ? .42 : -.42))*Math.PI/5;
    add(box,look.rim,.056*Math.cos(a),.056*Math.sin(a),face+side*.004,.1,.014,.014,a);
  }
  for (let i=0; i<20; i++) {
    const a = i*Math.PI/10;
    add(box,look.rim,.105*Math.cos(a),.105*Math.sin(a),face+side*.004,.012,.036,.014,a);
  }
  add(round,look.rim,0,0,face+side*.006,.045,.02,.045,0,flat);
  finish();
  return group;
}

// The whole car by its look in styles.js. `pose` puts it on the ground, from the state and stance in movement.js.
export function buildCar(look) {
  const group = new T.Group(), model = new T.Group();
  group.name = 'car';
  group.rotation.order = 'YXZ';
  // The rabbits face +Z, and so does the car from the outside.
  model.rotation.y = -Math.PI/2;
  model.scale.setScalar(size);
  group.add(model);
  const {paint,dark,seat,stripe,spring,lamp,fog,metal} = look;
  const {loft,slab,finish} = panels(model,look.inked), {add,finish:finishParts} = parts(model);
  const both = draw => { draw(-1); draw(1); };
  const ring = (x, [low,wideLow], [high,wideHigh]) => [[x,low,-wideLow],[x,low,wideLow],[x,high,wideHigh],[x,high,-wideHigh]];

  // The nose: bonnet, grille and skid plate, with lamps at the corners.
  loft(paint,ring(.71,[.425,.25],[.475,.2]),ring(.45,[.46,.33],[.57,.27]));
  loft(dark,ring(.75,[.345,.2],[.425,.2]),ring(.58,[.32,.31],[.47,.31]));
  loft(dark,ring(.7,[.15,.08],[.33,.15]),ring(.5,[.15,.1],[.33,.2]));
  slab(look.hollow,[[.62,.525],[.5,.565],[.5,.575],[.62,.535]],-.11,.11);
  for (let i=0; i<4; i++) add(box,look.hollow,.737,.36+i*.019,0,.03,.008,.34);
  add(box,lamp,.712,.322,0,.02,.016,.24);
  both(side => {
    const z = side;
    loft(lamp,[[.7,.435,.2*z],[.7,.465,.19*z],[.655,.5,.215*z],[.655,.46,.235*z]],[[.655,.43,.335*z],[.655,.455,.325*z],[.6,.495,.32*z],[.6,.455,.335*z]]);
    loft(fog,[[.745,.365,.17*z],[.745,.39,.17*z],[.72,.39,.17*z],[.72,.365,.17*z]],[[.695,.365,.3*z],[.695,.39,.3*z],[.67,.39,.3*z],[.67,.365,.3*z]]);
    loft(dark,[[.74,.335,.19*z],[.74,.43,.19*z],[.62,.45,.19*z],[.62,.335,.19*z]],[[.66,.345,.37*z],[.66,.41,.37*z],[.56,.43,.36*z],[.56,.345,.36*z]]);
    // Wings over the front wheels, down to the step.
    slab(paint,[[.66,.44],[.48,.545],[.36,.535],[.4,.46],[.5,.455]],.27*z,.365*z);
    slab(stripe,[[.5,.455],[.4,.46],[.345,.35],[.365,.35],[.42,.437],[.5,.437]],.3*z,.37*z);
    slab(dark,[[.5,.45],[.38,.47],[.3,.17],[.37,.17],[.42,.33]],.24*z,.36*z);
    slab(stripe,[[.37,.155],[.34,.185],[.02,.185],[.02,.155]],.29*z,.305*z);
    // Springs, and the lights along the bed.
    for (let i=0; i<7; i++) add(round,spring,.565,.19+i*.03,.235*z,.062,.017,.062,0,.16);
    for (const x of [-.16,-.68]) add(round,0xd8262c,x,.345,.275*z,.032,.03,.032,0,Math.PI/2);
  });
  // Dashboard, windscreen, floor and the boxes under the seats and the bed.
  loft(dark,ring(.47,[.3,.29],[.56,.29]),ring(.35,[.4,.29],[.545,.29]));
  loft(dark,[[.53,.545,-.31],[.53,.545,.31],[.495,.535,.31],[.495,.535,-.31]],[[.385,.715,-.25],[.385,.715,.25],[.355,.71,.25],[.355,.71,-.25]]);
  loft(look.glass,[[.522,.573,-.26],[.522,.573,.26],[.512,.573,.26],[.512,.573,-.26]],[[.412,.7,-.215],[.412,.7,.215],[.402,.7,.215],[.402,.7,-.215]]);
  slab(dark,[[.4,.15],[.4,.18],[-.1,.18],[-.1,.15]],-.295,.295);
  slab(dark,[[.08,.18],[.1,.385],[-.12,.385],[-.12,.18]],-.27,.27);
  slab(dark,[[-.1,.2],[-.1,.38],[-.7,.38],[-.68,.2]],-.2,.2);
  // The bed: a tray that widens upwards in two bands, with a dark rim.
  const band = (y, x1, x2, z) => [[x1,y,-z],[x1,y,z],[x2,y,z],[x2,y,-z]];
  const [foot,waist,rim] = [band(.375,-.13,-.7,.275),band(.43,-.115,-.735,.318),band(.535,-.1,-.755,.335)];
  const inner = band(.535,-.125,-.73,.31), deep = band(.395,-.14,-.69,.28);
  loft(paint,foot,waist);
  for (let i=0; i<4; i++) {
    const j = (i+1)%4;
    loft(paint,[waist[i],waist[j],deep[j],deep[i]],[rim[i],rim[j],inner[j],inner[i]]);
  }
  both(side => {
    add(box,dark,-.43,.538,.322*side,.61,.01,.016);
    slab(paint,[[-.1,.53],[-.1,.575],[-.15,.575],[-.19,.53]],.3*side,.335*side);
    // Stripes, but no name.
    loft(stripe,[[-.3,.452,.3233*side],[-.56,.452,.3233*side],[-.6,.48,.328*side],[-.34,.48,.328*side]],
      [[-.3,.452,.3253*side],[-.56,.452,.3253*side],[-.6,.48,.33*side],[-.34,.48,.33*side]]);
    for (const [x,w] of [[-.4,.11],[-.64,.012],[-.665,.012],[-.69,.012]]) add(box,x<-.5 ? stripe : dark,x,.466,.327*side,w,.02,.008);
  });
  add(box,dark,-.744,.538,0,.016,.01,.64);
  add(box,stripe,-.748,.462,0,.01,.034,.44);
  for (let i=-4; i<=4; i++) if (i) add(box,dark,-.753,.462,Math.sign(i)*(.13+.02*Math.abs(i)),.004,.034,.008);

  // Two seats, with a bar at the side of each and a guard of wire behind them.
  both(side => {
    const z = .142*side;
    add(box,seat,.06,.405,z,.22,.045,.235);
    add(oval,seat,.165,.405,z,.07,.05,.235);
    add(box,seat,-.055,.51,z,.045,.2,.225,.1);
    add(oval,seat,-.068,.6,z,.055,.11,.19,.1);
    add(round,dark,.1,.45,.305*side,.022,.14,.022,-.35);
    add(round,dark,.03,.515,.305*side,.022,.12,.022,Math.PI/2);
    add(round,dark,-.03,.44,.305*side,.022,.16,.022);
    add(round,dark,-.1,.54,.29*side,.03,.26,.03);
    add(round,dark,-.1,.685,.235*side,.03,.13,.03,0,Math.PI/2);
    add(oval,dark,-.1,.675,.288*side,.036,.05,.036);
  });
  add(round,dark,-.1,.665,0,.028,.36,.028,0,Math.PI/2);
  for (let i=-5; i<=5; i++) both(lean => {
    const z = i*.046;
    add(box,metal,-.1,.585,z,.005,.15,.005,0,lean*.5);
  });
  // A steering wheel on its column, which turns with the front wheels.
  const column = new T.Group(), wheel = new T.Group(), turning = parts(wheel);
  add(round,dark,.36,.53,-.142,.026,.16,.026,.9);
  // Drawn flat with its top at +Y, and turned to face the driver.
  for (let i=0; i<20; i++) {
    const a = i*Math.PI/10, grip = i%10<2 || i%10===9;
    turning.add(box,grip ? spring : look.hollow,.062*Math.cos(a),.062*Math.sin(a),0,.015,.021,.015,a);
  }
  turning.add(box,look.hollow,0,0,0,.12,.018,.01);
  turning.add(box,look.hollow,0,-.03,0,.018,.06,.01);
  turning.add(round,stripe,0,0,0,.034,.016,.034,0,Math.PI/2);
  turning.finish();
  column.position.set(.3,.578,-.142);
  column.rotation.set(0,-Math.PI/2,0);
  column.add(wheel);
  wheel.rotation.order = 'XYZ';
  wheel.rotation.x = -.67;
  model.add(column);

  // What stands by the windscreen on the right: an air pipe, a pennant or an aerial.
  const lit = new T.Group(), shine = parts(lit), x = .43, z = .325;
  if (look.mast === 'pipe') {
    add(round,dark,x,.57,z,.026,.12,.026);
    add(round,dark,x,.66,z,.05,.12,.05);
    add(round,dark,x,.745,z,.026,.07,.026);
    add(round,dark,x-.018,.785,z,.026,.05,.026,.9);
    for (let i=0; i<6; i++) add(oval,look.hollow,x+.022*Math.cos(i*1.05),.63+.03*(i%3),z+.022*Math.sin(i*1.05),.012,.016,.012);
  } else {
    add(round,look.pole,x,.68,z,.018,.36,.018);
    if (look.mast === 'pennant') {
      loft(look.flag,[[x,.85,z-.004],[x,.85,z+.004],[x,.75,z+.004],[x,.75,z-.004]],[[x-.2,.803,z-.003],[x-.2,.803,z+.003],[x-.2,.797,z+.003],[x-.2,.797,z-.003]]);
      add(oval,stripe,x,.865,z,.034,.034,.034);
    } else shine.add(oval,lamp,x,.87,z,.05,.05,.05);
  }
  if (look.glow) {
    shine.add(box,lamp,.724,.322,0,.01,.018,.25);
    both(side => shine.add(box,lamp,-.43,.4,.302*side,.5,.012,.02));
  }
  shine.finish(T.MeshBasicMaterial);
  for (const part of lit.children) part.castShadow = part.receiveShadow = false;
  model.add(lit);
  for (const at of axles) add(round,dark,at,tyre/2,0,.035,.56,.035,0,Math.PI/2);
  finish();
  finishParts();

  const front = [], wheels = [];
  for (const at of axles) both(side => {
    const hub = new T.Group(), spin = roll(look,side);
    hub.position.set(at,tyre/2,.335*side);
    hub.add(spin);
    model.add(hub);
    wheels.push(spin);
    if (at === axles[0]) front.push(hub);
  });
  const shade = new T.Mesh(new T.CircleGeometry(.5,32),
    new T.MeshBasicMaterial({color:0x43260a,transparent:true,opacity:.23,depthWrite:false}));
  shade.rotation.x = -Math.PI/2;
  shade.position.y = .03;
  shade.scale.set(.5,.96,1);
  group.add(shade);
  if (look.inked) outline(model,true);

  return {
    group,
    pose({at:[u,v],facing,steer,rolled}, {height,pitch,lean}) {
      group.position.set(u,height+.045,v);
      group.rotation.set(-pitch,facing,lean);
      for (const hub of front) hub.rotation.y = -.5*steer;
      for (const spin of wheels) spin.rotation.z = -rolled/(tyre/2*size);
      wheel.rotation.z = -1.6*steer;
    },
  };
}
// The driver's seat from the outside of the car: to the left, up and ahead, in the game's units.
export const driver = [.142*size,.425*size,.085*size];

// Every vehicle by its `name` in movement.js. One that only a newer version of the game knows, driven by another player,
// is drawn as the first.
const vehicles = {truck:{build:style => buildCar(style.car),driver}};
export const vehicleOf = name => Object.hasOwn(vehicles,name) ? vehicles[name] : vehicles.truck;
