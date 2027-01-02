import * as T from './three.module.min.js';

const version = new URL(import.meta.url).search;
const [{parts,wheel:cartwheel},{outline}] = await Promise.all([import('./transport.js'+version),import('./cel.js'+version)]);

// The electric cars for small children that a rabbit drives, by their names in movement.js.
// They are drawn in metres, with +X ahead, +Y up and +Z to the right, and are made to fit a rabbit by `size`.
// `tyre` is how high a wheel is, `track` how far to the side it stands, and the first of the `axles` steers.
// `driver` is the seat to the left: ahead, up and to the right. `shade` is the shadow under it, in the game's units.
const size = .6, shapes = {
  truck:{draw:truck, tyre:.305, axles:[.597,-.205,-.55], track:.335, driver:[.085,.425,-.142], shade:[.5,.96]},
  jeep:{draw:jeep, tyre:.35, axles:[.36,-.36], track:.29, driver:[-.1,.43,-.11], shade:[.46,.8]},
};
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
function roll(look, side, tyre, name) {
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
  // Closed rims with holes on the jeep, and spokes on the truck.
  if (name === 'jeep') {
    add(round,look.rim,0,0,face+side*.003,.2,.014,.2,0,flat);
    for (let i=0; i<6; i++) {
      const a = i*Math.PI/3;
      add(round,look.hollow,.066*Math.cos(a),.066*Math.sin(a),face+side*.009,.036,.008,.036,0,flat);
    }
    add(round,look.stripe,0,0,face+side*.012,.06,.02,.06,0,flat);
    finish();
    return group;
  }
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

// What the cars share. `kit` draws panels with `loft` and `slab`, parts with `add`, and what glows by itself with `shine`.
const both = draw => { draw(-1); draw(1); };
const ring = (x, [low,wideLow], [high,wideHigh]) => [[x,low,-wideLow],[x,low,wideLow],[x,high,wideHigh],[x,high,-wideHigh]];

// A steering wheel in front of the driver, which turns with the front wheels.
function steering({model}, look, x, y, z) {
  const column = new T.Group(), wheel = new T.Group(), turning = parts(wheel);
  // Drawn flat with its top at +Y, and turned to face the driver.
  for (let i=0; i<20; i++) {
    const a = i*Math.PI/10, grip = i%10<2 || i%10===9;
    turning.add(box,grip ? look.spring : look.hollow,.062*Math.cos(a),.062*Math.sin(a),0,.015,.021,.015,a);
  }
  turning.add(box,look.hollow,0,0,0,.12,.018,.01);
  turning.add(box,look.hollow,0,-.03,0,.018,.06,.01);
  turning.add(round,look.stripe,0,0,0,.034,.016,.034,0,Math.PI/2);
  turning.finish();
  column.position.set(x,y,z);
  column.rotation.set(0,-Math.PI/2,0);
  column.add(wheel);
  wheel.rotation.order = 'XYZ';
  wheel.rotation.x = -.67;
  model.add(column);
  return wheel;
}

// What stands by the windscreen on the right in some looks: an air pipe, a pennant or an aerial.
function mast({add,loft,shine}, look, x, z) {
  const {dark} = look;
  if (look.mast === 'pipe') {
    add(round,dark,x,.57,z,.026,.12,.026);
    add(round,dark,x,.66,z,.05,.12,.05);
    add(round,dark,x,.745,z,.026,.07,.026);
    add(round,dark,x-.018,.785,z,.026,.05,.026,.9);
    for (let i=0; i<6; i++) add(oval,look.hollow,x+.022*Math.cos(i*1.05),.63+.03*(i%3),z+.022*Math.sin(i*1.05),.012,.016,.012);
  } else if (look.mast) {
    add(round,look.pole,x,.68,z,.018,.36,.018);
    if (look.mast === 'pennant') {
      loft(look.flag,[[x,.85,z-.004],[x,.85,z+.004],[x,.75,z+.004],[x,.75,z-.004]],[[x-.2,.803,z-.003],[x-.2,.803,z+.003],[x-.2,.797,z+.003],[x-.2,.797,z-.003]]);
      add(oval,look.stripe,x,.865,z,.034,.034,.034);
    } else shine.add(oval,look.lamp,x,.87,z,.05,.05,.05);
  }
}

// A farm truck, with two wheels in front and four behind, two seats and a bed.
function truck(kit, look) {
  const {loft,slab,add,shine} = kit, {paint,dark,seat,stripe,spring,lamp,fog,metal} = look;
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
  add(round,dark,.36,.53,-.142,.026,.16,.026,.9);
  mast(kit,look,.43,.325);
  if (look.glow) {
    shine.add(box,lamp,.724,.322,0,.01,.018,.25);
    both(side => shine.add(box,lamp,-.43,.4,.302*side,.5,.012,.02));
  }
  return steering(kit,look,.3,.578,-.142);
}

// A jeep: short, upright and open, on four big wheels, with flat wings, a windscreen that stands up, a bar to hold on
// to behind the seats and a spare wheel at the back.
function jeep(kit, look) {
  const {loft,slab,add,shine,model} = kit, {paint,dark,seat,stripe,lamp,fog,metal,hollow} = look, flat = Math.PI/2;
  // The bonnet, and the upright front with its slots between two round lamps.
  loft(paint,ring(.52,[.27,.17],[.485,.165]),ring(.18,[.27,.215],[.53,.21]));
  slab(paint,[[.55,.25],[.55,.49],[.535,.505],[.515,.505],[.515,.25]],-.19,.19);
  for (let i=-2; i<=2; i++) add(box,hollow,.55,.375,i*.037,.008,.15,.018);
  add(box,stripe,.36,.512,0,.3,.012,.05,-.13);
  both(side => {
    add(round,dark,.553,.415,.137*side,.088,.014,.088,flat);
    add(round,lamp,.56,.415,.137*side,.068,.018,.068,flat);
    add(round,fog,.553,.315,.145*side,.036,.014,.036,flat);
    add(box,dark,.42,.49,.192*side,.05,.02,.02);
  });
  // Frame, floor and bumpers.
  slab(dark,[[.53,.15],[.53,.27],[-.54,.27],[-.54,.15]],-.13,.13);
  slab(dark,[[.18,.2],[.18,.24],[-.54,.24],[-.54,.2]],-.225,.225);
  add(box,metal,.585,.215,0,.05,.065,.6);
  add(box,metal,-.585,.215,0,.04,.055,.56);
  both(side => {
    const z = side;
    add(oval,stripe,.615,.215,.17*z,.03,.05,.03);
    add(round,0xd8262c,-.578,.33,.2*z,.05,.016,.05,flat);
    // Flat wings that slope down to a step, where the side is open.
    slab(paint,[[.575,.35],[.545,.405],[.19,.405],[.18,.375],[.55,.375]],.16*z,.35*z);
    slab(paint,[[.19,.405],[.18,.375],[.07,.19],[.1,.19]],.2*z,.35*z);
    slab(dark,[[.1,.185],[.1,.21],[-.16,.21],[-.16,.185]],.2*z,.345*z);
    slab(paint,[[-.16,.375],[-.16,.405],[-.56,.405],[-.575,.375]],.2*z,.35*z);
    // The side: by the dashboard, low at the door and up again at the back.
    slab(paint,[[.2,.22],[.2,.53],[.11,.53],[.07,.34],[.07,.22]],.2*z,.235*z);
    slab(paint,[[.07,.22],[.07,.34],[-.14,.34],[-.14,.22]],.2*z,.235*z);
    slab(paint,[[-.14,.22],[-.14,.34],[-.2,.5],[-.56,.5],[-.56,.22]],.2*z,.235*z);
    add(box,dark,-.38,.505,.218*z,.36,.014,.04);
    slab(stripe,[[-.25,.435],[-.235,.465],[-.52,.465],[-.52,.435]],.234*z,.239*z);
    // Mirrors.
    add(round,metal,.13,.58,.235*z,.014,.07,.014,0,.5*z);
    add(box,metal,.13,.625,.262*z,.02,.055,.06);
  });
  slab(paint,[[-.53,.22],[-.53,.5],[-.56,.5],[-.56,.22]],-.235,.235);
  add(box,dark,-.545,.505,0,.035,.014,.45);
  // Dashboard, and the frame of the windscreen around a clear pane.
  loft(dark,ring(.19,[.4,.2],[.525,.2]),ring(.14,[.42,.2],[.535,.2]));
  const low = [.165,.53], high = [.105,.79], back = low[0]-high[0], up = high[1]-low[1];
  const tilt = Math.atan2(back,up), long = Math.hypot(back,up), middle = [low[0]-back/2,low[1]+up/2];
  both(side => add(box,paint,...middle,.205*side,.03,long,.03,tilt));
  for (const end of [low,high]) add(box,paint,...end,0,.032,.034,.44,tilt);
  const pane = new T.Mesh(box,new T.MeshBasicMaterial({color:look.glass,transparent:true,opacity:.28,depthWrite:false}));
  pane.position.set(...middle,0);
  pane.rotation.z = tilt;
  pane.scale.set(.006,long,.38);
  model.add(pane);
  // Two seats, and the bar behind them.
  both(side => {
    const z = .112*side;
    add(box,seat,-.11,.4,z,.2,.05,.175);
    add(oval,seat,-.015,.4,z,.06,.055,.175);
    add(box,dark,-.12,.31,z,.17,.14,.15);
    add(box,seat,-.215,.5,z,.045,.2,.17,.12);
    add(oval,seat,-.228,.6,z,.055,.09,.15,.12);
    add(round,metal,-.3,.66,.2*side,.034,.34,.034);
    add(oval,metal,-.3,.83,.2*side,.036,.036,.036);
    add(round,metal,-.42,.665,.2*side,.028,.41,.028,-.63);
  });
  add(round,metal,-.3,.83,0,.034,.4,.034,0,flat);
  add(round,metal,-.3,.66,0,.024,.4,.024,0,flat);
  // The spare wheel, with its face to the back.
  const spare = roll(look,1,.3,'jeep'), rack = new T.Group();
  rack.add(spare);
  rack.rotation.y = -flat;
  rack.position.set(-.605,.425,0);
  model.add(rack);
  mast(kit,look,-.52,.2);
  if (look.glow) {
    shine.add(box,lamp,high[0]+.01,high[1]+.03,0,.02,.022,.34);
    both(side => shine.add(box,lamp,-.02,.28,.238*side,.16,.012,.006));
  }
  add(round,dark,.14,.53,-.11,.024,.1,.024,.9);
  return steering(kit,look,.1,.58,-.11);
}

// A whole car by its name and its look in styles.js. `pose` puts it on the ground, from the state and stance in
// movement.js, and `driver` is the seat from the outside: to the left, up and ahead, in the game's units.
export function buildCar(name, look) {
  const group = new T.Group(), model = new T.Group(), lit = new T.Group();
  const {draw,tyre,axles,track,driver:[ahead,up,right],shade:[wide,long]} = shapes[name];
  group.name = name;
  group.rotation.order = 'YXZ';
  // The rabbits face +Z, and so does the car from the outside.
  model.rotation.y = -Math.PI/2;
  model.scale.setScalar(size);
  group.add(model);
  const {loft,slab,finish} = panels(model,look.inked), {add,finish:finishParts} = parts(model), shine = parts(lit);
  const wheel = draw({model,loft,slab,add,shine},look);
  shine.finish(T.MeshBasicMaterial);
  for (const part of lit.children) part.castShadow = part.receiveShadow = false;
  model.add(lit);
  for (const at of axles) add(round,look.dark,at,tyre/2,0,.035,2*track-.11,.035,0,Math.PI/2);
  finish();
  finishParts();

  const front = [], wheels = [];
  for (const at of axles) both(side => {
    const hub = new T.Group(), spin = roll(look,side,tyre,name);
    hub.position.set(at,tyre/2,track*side);
    hub.add(spin);
    model.add(hub);
    wheels.push(spin);
    if (at === axles[0]) front.push(hub);
  });
  const shade = new T.Mesh(new T.CircleGeometry(.5,32),
    new T.MeshBasicMaterial({color:0x43260a,transparent:true,opacity:.23,depthWrite:false}));
  shade.rotation.x = -Math.PI/2;
  shade.position.y = .03;
  shade.scale.set(wide,long,1);
  group.add(shade);
  if (look.inked) outline(model,true);

  return {
    group,
    driver:[-right*size,up*size,ahead*size],
    pose({at:[u,v],facing,steer,rolled}, {height,pitch,lean}) {
      group.position.set(u,height+.045,v);
      group.rotation.set(-pitch,facing,lean);
      for (const hub of front) hub.rotation.y = -.5*steer;
      for (const spin of wheels) spin.rotation.z = -rolled/(tyre/2*size);
      wheel.rotation.z = -1.6*steer;
    },
  };
}
