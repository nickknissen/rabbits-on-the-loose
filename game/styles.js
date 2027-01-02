import * as T from './three.module.min.js';

// Each player sees everyone else in their own style.
export const styles = [
  {
    id:'regular', label:'Haven', filter:'none',
    sky:0xace1fc, fog:0xbee8ff, sunlight:0xffebcc, ambient:0xfffaff, bounce:0xffe6cc,
    // The chaser of levels.js: its name in a message, its mark on the map and its look in world.js.
    chaser:{name:'Katten', icon:'🐈', fur:0xd9883a, patch:0xfff1dc, eye:0x3d7a35},
    // The colors of the cars a rabbit drives, and what stands by their windscreens. car.js builds them.
    cars:{
      truck:{paint:0x35c52c, dark:0x2b2e33, hollow:0x15171a, seat:0x33435a, glass:0x4d565f, tyre:0x26282b, rim:0x4a5a6c, stripe:0xe4e8ea,
        spring:0xd8262c, lamp:0xd6ecff, fog:0xffc98a, metal:0x1f2225, mast:'pipe'},
      jeep:{paint:0xffc21f, dark:0x2b2e33, hollow:0x15171a, seat:0xd8432c, glass:0xcfefff, tyre:0x26282b, rim:0xf1efe6, stripe:0xd8432c,
        spring:0xd8432c, lamp:0xfffbe6, fog:0xff9a3c, metal:0x2b2e33},
    },
  },
  {
    id:'manga', label:'Manga', filter:'none',
    sky:0xcdeeff, fog:0xcdeeff, sunlight:0xffffff, ambient:0xffffff, bounce:0xb9c4ee,
    // `wear` fits what a rabbit wears from wardrobe.js to the costume: how much wider a scarf is and higher a hat sits.
    decorate:festivalDress, wear:{girth:1.1, lift:0, inked:true},
    chaser:{name:'Ræven', icon:'🦊', fur:0xe8642a, patch:0xfff6eb, tail:'bushy'},
    cars:{
      truck:{paint:0xe2402c, dark:0x39345a, hollow:0x1d1a2e, seat:0x2f7fe0, glass:0xbfeaff, tyre:0x3a3650, rim:0xffc83d, stripe:0xffffff,
        spring:0xffc83d, lamp:0xffffff, fog:0xffd873, metal:0x1d1a2e, mast:'pipe', inked:true},
      jeep:{paint:0x23b8d6, dark:0x39345a, hollow:0x1d1a2e, seat:0xff6fa5, glass:0xe2f7ff, tyre:0x3a3650, rim:0xffffff, stripe:0xffffff,
        spring:0xff6fa5, lamp:0xfff6c8, fog:0xffc83d, metal:0x39345a, inked:true},
    },
    map:'map-manga.webp',
    finds:{
      ball:{icon:'🎐',label:'et bortkommet vindspil'},
      hedge:{icon:'🌸',label:'toppen af en blomstrende hæk',message:'Kanin blandt blomsterne! 🌸'},
      slide:{icon:'🏯',label:'pagodens rutsjebane',message:'Op i pagoden! 🏯'},
      car:{icon:'🤖',label:'en legetøjsrobot'},
      caravan:{icon:'🏮',label:'festvognens tag',message:'Kanin på festvognen! 🏮'},
      // In town, by the names on its signs in landmarks.js.
      school:{icon:'🥷',label:'ninjaskolens flagstang',message:'Kaninen træner med ninjaerne! 🥷'},
      church:{icon:'⛩️',label:'templet',message:'Stille! Kaninen er ved templet. ⛩️'},
      playhouse:{icon:'🐼',label:'pandahavens legehus',message:'Kaninen leger med pandaerne! 🐼'},
      well:{icon:'🍵',label:'brønden ved tehuset',message:'Kaninen henter vand til teen! 🍵'},
      centre:{icon:'🎏',label:'festhuset',message:'Kaninen er med til festen! 🎏'},
      shop:{icon:'🍙',label:'risbutikken',message:'Kaninen køber risboller! 🍙'},
    },
    house:{wall:shojiWall,stone:templeWall,roof:kawara,trim:0x4a2c26},
  },
  {
    id:'medieval', label:'Middelalder', filter:'sepia(.38) contrast(1.08)',
    sky:0xffcd86, fog:0xffdda3, sunlight:0xffc270, ambient:0xffe4bc, bounce:0xb78a78,
    decorate:royalCrown,
    chaser:{name:'Vagthunden', icon:'🐕', fur:0x8a5a34, patch:0x5a3a24, ears:'floppy'},
    cars:{
      truck:{paint:0xb77336, dark:0x5f3820, hollow:0x31252a, seat:0x9d2933, glass:0x8a5a30, stripe:0xffc762,
        spring:0x31252a, lamp:0xffdf98, fog:0xffc762, metal:0x31252a, wheels:'wood', mast:'pennant', pole:0x754020, flag:0x9d2933},
      jeep:{paint:0x2f7a5c, dark:0x5f3820, hollow:0x31252a, seat:0xc98a3a, glass:0xf3dca6, tyre:0x754020, rim:0xb77336, stripe:0xffc762,
        spring:0x31252a, lamp:0xffdf98, fog:0xffc762, metal:0x754020, wheels:'wood', mast:'pennant', pole:0x754020, flag:0x2f7a5c},
    },
    horseDrawn:true,
    medievalStreets:true,
    map:'map-medieval.webp',
    finds:{
      ball:{icon:'🏹',label:'en bortkommen pil'},
      hedge:{icon:'🛡️',label:'toppen af landsbyens hegn',message:'På vagt over landsbyen! 🛡️'},
      slide:{icon:'🏰',label:'vagttårnets rutsjebane',message:'Op i vagttårnet! 🏰'},
      trampoline:{icon:'☁️',label:'superhoppet fra springhuden'},
      car:{icon:'🐴',label:'en legetøjshest'},
      caravan:{icon:'🐎',label:'hestevognens tag',message:'Kanin på hestevognen! 🐎'},
      school:{icon:'📜',label:'klosterskolens flagstang',message:'Kaninen går i klosterskole! 📜'},
      pitch:{icon:'🎠',label:'midten af turneringspladsen',message:'Kaninen rider til turnering! 🎠'},
      playhouse:{icon:'🧌',label:'troldehavens legehus',message:'Kaninen er på besøg hos troldene! 🧌'},
      well:{icon:'🌿',label:'brønden i urtehaven',message:'Kaninen kigger ned i brønden! 🌿'},
      centre:{icon:'🍲',label:'kroen',message:'Kaninen dufter til kroens gryde! 🍲'},
      shop:{icon:'🧺',label:'markedet',message:'Kaninen er på marked! 🧺'},
      medal:{icon:'⚔️',label:'et legetøjssværd'},
    },
    house:{wall:timberWall,stone:ashlar,roof:shingles,trim:0x412116},
  },
  {
    id:'moon', label:'Månebase', filter:'none',
    sky:0x6f5fc0, fog:0x6f5fc0, sunlight:0xffffff, ambient:0xe6e4ff, bounce:0x8d86d8,
    decorate:spaceSuit, wear:{girth:1.14, lift:.52},
    chaser:{name:'Vagtrobotten', icon:'🤖', fur:0xd8dcf4, patch:0x7f86c9, eye:0xff4a3a, robot:true},
    cars:{
      truck:{paint:0xf4f3ff, dark:0x4a5188, hollow:0x262b5c, seat:0xff8a2b, glass:0x8fdcff, tyre:0x7f86ad, rim:0xe9eafb, stripe:0xff8a2b,
        spring:0xff8a2b, lamp:0x5ef0ff, fog:0xffd873, metal:0x262b5c, mast:'aerial', pole:0x7f86ad, glow:true},
      jeep:{paint:0x8a6cf0, dark:0x3a3f78, hollow:0x262b5c, seat:0x5ef0ff, glass:0x8fdcff, tyre:0x7f86ad, rim:0xffffff, stripe:0xf4f3ff,
        spring:0x5ef0ff, lamp:0x5ef0ff, fog:0xff8a2b, metal:0xe9eafb, mast:'aerial', pole:0xe9eafb, glow:true},
    },
    // A hop rises 5.3 units and lasts 2.7 seconds. `leap` is the speed off the trampoline.
    gravity:6, leap:12,
    gait:{pace:.5,lift:.3},
    soil:0x8d88b4,
    map:'map-moon.webp',
    hint:'Tyngdekraften er lav på månen, så du hopper højt og lander blødt!',
    finds:{
      coin:{icon:'🪙',label:'en månemønt'},
      car:{icon:'🛸',label:'et legetøjsrumskib'},
      bone:{icon:'👽',label:'en rumvæsen-figur'},
      apple:{icon:'🥫',label:'en gemt dåse rummad'},
      shell:{icon:'☄️',label:'en stump af en komet'},
      acorn:{icon:'🔋',label:'et lager af batterier'},
      worm:{icon:'🪱',label:'en kæmpe månorm'},
      ball:{icon:'🛰️',label:'en bortkommen satellit'},
      hedge:{icon:'🌙',label:'toppen af en måneklippe',message:'Kanin på måneklippen! 🌙'},
      slide:{icon:'🚀',label:'rakettens rutsjebane',message:'Klar til affyring! 🚀'},
      trampoline:{icon:'🌟',label:'superhoppet fra affyringsrampen',message:'Superhop! Helt op til stjernerne! 🌟'},
      caravan:{icon:'🚙',label:'månebilens tag',message:'Kanin på månebilen! 🚙'},
      school:{icon:'📡',label:'rumskolens flagstang',message:'Kaninen går i rumskole! 📡'},
      church:{icon:'✨',label:'stjernekirken',message:'Stille! Kaninen er ved stjernekirken. ✨'},
      pitch:{icon:'🪐',label:'midten af rumarenaens bane',message:'Kaninen giver bolden op i rummet! 🪐'},
      playhouse:{icon:'👾',label:'miniastronauternes legehus',message:'Kaninen er på besøg hos miniastronauterne! 👾'},
      well:{label:'brønden ved hvilestationen'},
      centre:{icon:'🔭',label:'samlingskuplen',message:'Kaninen er midt i månebasen! 🔭'},
      shop:{icon:'🧃',label:'rumprovianten',message:'Kaninen henter rumproviant! 🧃'},
      medal:{icon:'🏅',label:'en tabt rummedalje'},
    },
    house:{wall:hullWall,glow:hullGlow,roof:solarRoof,trim:0xff8a2b},
  },
];

// The trimmed Three.js bundle omits the BackSide constant (1).
const ink = new T.MeshBasicMaterial({color:0x1d1a2e,side:1});
const bead = new T.SphereGeometry(.5,20,14), hoop = new T.CylinderGeometry(.5,.5,1,24,1,true);
const crate = new T.BoxGeometry();
const flat = new Map();
function paint(color) {
  if (!flat.has(color)) flat.set(color,new T.MeshLambertMaterial({color,side:T.DoubleSide}));
  return flat.get(color);
}

// Big shining eyes, a headband and a festival coat, all with inked contours.
function festivalDress(body) {
  const dress = new T.Group(), {dark} = body.userData;
  const add = (geometry,color,position,size,roll = 0) => {
    const part = new T.Mesh(geometry,paint(color));
    part.position.set(...position);
    part.scale.set(...size);
    part.rotation.z = roll;
    dress.add(part);
  };
  const coat = dark ? 0xd42a3c : 0x2458c8, band = dark ? 0xffffff : 0xe2402c;
  add(bead,coat,[0,1.04,-.12],[1.98,1.9,1.72]);
  add(bead,0x232a55,[0,.98,.36],[1.74,1.5,.98]);
  for (const side of [-1,1]) {
    add(bead,coat,[side*.5,.42,.52],[.72,.62,.72]);
    // Blossoms on one coat, wave crests on the other.
    for (const [x,y,z] of [[.93,1.12,-.32],[.72,1.68,-.3],[.9,.72,.05]]) {
      if (dark) for (let i=0; i<5; i++)
        add(bead,0xffffff,[side*x,y+.11*Math.cos(i*1.257),z+.11*Math.sin(i*1.257)],[.12,.15,.15]);
      else for (const [size,color,out] of [[.42,0xffffff,0],[.28,coat,.03],[.14,0xffffff,.06]])
        add(bead,color,[side*(x+out),y,z],[.14,size,size]);
    }
  }
  const contours = [...body.userData.parts,...dress.children];
  for (const part of contours) {
    const line = new T.Mesh(part.geometry,ink);
    line.position.copy(part.position);
    line.rotation.copy(part.rotation);
    line.scale.copy(part.scale).addScalar(.065);
    dress.add(line);
  }

  add(hoop,band,[0,2.07,.68],[1.68,.24,1.46]);
  add(bead,dark ? 0xe2402c : 0xffffff,[0,2.07,1.42],[.25,.25,.06]);
  add(bead,band,[-.72,2.12,.16],[.26,.26,.26]);
  for (const [y,roll] of [[2.34,-.7],[2,.35]]) add(bead,band,[-1.02,y,.06],[.62,.2,.12],roll);
  for (const side of [-1,1]) {
    add(bead,0x1d1a2e,[side*.46,1.72,1.4],[.56,.68,.3]);
    add(bead,dark ? 0xb8324e : 0x2f7fe0,[side*.46,1.7,1.435],[.43,.5,.26]);
    add(bead,0x1d1a2e,[side*.46,1.72,1.49],[.24,.3,.17]);
    add(bead,0xffffff,[side*.46-.08,1.86,1.53],[.2,.23,.1]);
    add(bead,0xffffff,[side*.46+.09,1.62,1.56],[.1,.11,.06]);
    add(bead,0xff8fa8,[side*.74,1.38,1.28],[.32,.16,.18]);
  }
  return dress;
}

const visor = new T.MeshLambertMaterial({color:0xbfeaff,transparent:true,opacity:.2,depthWrite:false});
const glint = new T.MeshBasicMaterial({color:0xffffff,transparent:true,opacity:.75,depthWrite:false});
// A white suit with stripes, a backpack and a round helmet with room for the ears.
function spaceSuit(body) {
  const suit = new T.Group(), {dark} = body.userData, stripe = dark ? 0xff5a2c : 0x2f7fe0, white = 0xf6f5ff;
  const add = (geometry,material,position,size,roll = 0,pitch = 0) => {
    const part = new T.Mesh(geometry,typeof material === 'number' ? paint(material) : material);
    part.position.set(...position);
    part.scale.set(...size);
    part.rotation.set(pitch,0,roll);
    suit.add(part);
  };
  add(bead,white,[0,1.02,-.32],[1.98,1.94,2.3]);
  add(bead,stripe,[0,1.02,-.55],[2.02,1.98,.5]);
  for (const side of [-1,1]) {
    add(bead,white,[side*.63,.68,-.6],[1.1,1.32,1.46]);
    add(bead,stripe,[side*.65,.72,-.6],[1.13,.34,1.5]);
    add(bead,stripe,[side*.65,.24,-.34],[.82,.54,1.5]);
    add(bead,white,[side*.47,.5,.5],[.68,.74,.74]);
    add(bead,stripe,[side*.47,.23,.72],[.64,.52,.98]);
  }
  add(crate,white,[0,1.68,-1.05],[1.02,.6,.8],0,-.42);
  for (const side of [-1,1]) add(bead,stripe,[side*.3,1.92,-1.16],[.36,.3,.7],0,-.42);
  add(bead,0x262b5c,[0,.86,.92],[.56,.42,.24]);
  for (const [x,color] of [[-.13,0x5ef0ff],[.02,0xffd873],[.16,0xff6fd8]]) add(bead,color,[x,.87,1.03],[.11,.11,.06]);
  add(bead,visor,[0,1.62,.78],[3.02,2.62,2.62]);
  add(bead,glint,[-.86,2.36,1.5],[.5,.2,.12],.7);
  add(bead,glint,[-1.16,1.96,1.52],[.13,.18,.08],.3);
  add(hoop,0x7f86ad,[0,3.02,.62],[.07,.46,.07]);
  add(bead,stripe,[0,3.3,.62],[.28,.28,.28]);
  for (const part of suit.children.slice(-2)) part.name = 'crest';
  return suit;
}

const gold = new T.MeshLambertMaterial({color:0xffbc28});
const band = new T.CylinderGeometry(.51,.46,.24,12);
const point = new T.ConeGeometry(.15,.38,4);
function royalCrown() {
  const crown = new T.Group();
  crown.position.set(0,2.4,.69);
  crown.add(new T.Mesh(band,gold));
  for (let i=0; i<8; i++) {
    const tip = new T.Mesh(point,gold);
    tip.position.set(.44*Math.cos(i*Math.PI/4),.28,.44*Math.sin(i*Math.PI/4));
    crown.add(tip);
  }
  for (const part of crown.children) part.name = 'crest';
  return crown;
}

const spire = new T.ConeGeometry(.5,1,20), tube = new T.CylinderGeometry(.5,.5,1,24);
// The hats by their keys in wardrobe.js, in the rabbit's own measures from the top of its head. `a` and `b` are colors.
const hats = {
  party(add,[a,b]) {
    add(spire,a,[0,.56,0],[.95,1.3,.95]);
    for (const [turn,y] of [[.3,.2],[2.4,.2],[4.5,.2],[1.3,.55],[3.4,.55],[5.5,.55],[2.4,.8]]) {
      const out = .475*(1.21-y)/1.3;
      add(bead,b,[out*Math.sin(turn),y,out*Math.cos(turn)],[.17,.17,.17]);
    }
    add(bead,b,[0,1.24,0],[.32,.32,.32]);
  },
  bobble(add,[a,b]) {
    add(bead,a,[0,.02,0],[1.42,1.2,1.34]);
    add(tube,b,[0,-.04,0],[1.52,.28,1.44]);
    add(bead,b,[0,.72,0],[.46,.46,.46]);
  },
  straw(add,[a,b]) {
    add(tube,a,[0,0,0],[2.3,.08,2.1]);
    add(bead,a,[0,.08,0],[1.22,1,1.16]);
    add(tube,b,[0,.13,0],[1.26,.18,1.2]);
  },
  top(add,[a,b]) {
    add(tube,a,[0,0,0],[1.75,.09,1.65]);
    add(tube,a,[0,.52,0],[1.1,1,1.04]);
    add(tube,b,[0,.16,0],[1.16,.2,1.1]);
  },
  wizard(add,[a,b]) {
    add(tube,a,[0,0,0],[2.05,.08,1.95]);
    add(spire,a,[0,.86,0],[1.2,1.7,1.14]);
    add(tube,b,[0,.12,0],[1.2,.17,1.14]);
    for (const [turn,y] of [[.5,.5],[2.6,.45],[4.6,.55],[1.6,.85],[3.6,.9],[5.7,.95]]) {
      const out = .6*(1.71-y)/1.7;
      add(bead,b,[out*Math.sin(turn),y,out*Math.cos(turn)],[.16,.16,.16]);
    }
  },
};
// Thick knots of yarn around the neck, and an end that hangs down the back where the player sees it.
function scarf(add,colors) {
  const knots = 18, color = i => colors[i%colors.length];
  for (let i=0; i<knots; i++) {
    const turn = i*2*Math.PI/knots;
    add(bead,color(Math.floor(i/(colors.length>1 ? 1.5 : 1))),[.95*Math.sin(turn),.95*Math.cos(turn),0],[.42,.42,.42]);
  }
}
function scarfEnd(add,colors) {
  [[.98,.02,-.55],[.94,-.2,-.25],[.83,-.42,-.45],[.65,-.62,-.75],[.41,-.78,-1.05]].forEach(([y,z,pitch],i) =>
    add(crate,colors[i%colors.length],[.42,y,z],[.46,.14,.3],pitch));
}

const cloths = new Map();
function cloth(color) {
  if (!cloths.has(color)) cloths.set(color,new T.MeshLambertMaterial({color}));
  return cloths.get(color);
}
// Puts on what is in `body.userData.wear`, from wardrobe.js, in place of what the rabbit wore before.
// A hat hangs on the mesh of the head and a scarf on that of the body, so each follows whatever moves it.
function fitWearables(body,style) {
  const {girth = 1, lift = 0, inked} = style.wear || {}, wear = body.userData.wear || [];
  for (const kind of ['hat','scarf']) {
    const holder = body.getObjectByName(kind === 'hat' ? 'skull' : 'torso');
    const previous = holder.getObjectByName(kind);
    if (previous) holder.remove(previous);
    const item = wear.find(item => item.kind === kind);
    if (kind === 'hat') body.getObjectByName('costume')?.traverse(part => { if (part.name === 'crest') part.visible = !item; });
    if (!item) continue;
    // The meshes of the rabbit are stretched spheres. This undoes the stretch, to work in its own measures.
    const group = new T.Group();
    group.name = kind;
    group.scale.set(1/holder.scale.x,1/holder.scale.y,1/holder.scale.z);
    holder.add(group);
    const adder = parent => (geometry,color,position,size,pitch = 0) => {
      const part = new T.Mesh(geometry,cloth(color));
      part.position.set(...position);
      part.scale.set(...size);
      part.rotation.x = pitch;
      parent.add(part);
      if (!inked) return;
      const line = new T.Mesh(geometry,ink);
      line.position.copy(part.position);
      line.rotation.copy(part.rotation);
      line.scale.copy(part.scale).addScalar(.065);
      parent.add(line);
    };
    const seat = new T.Group();
    group.add(seat);
    if (kind === 'hat') {
      seat.position.set(0,.8+lift,-.04);
      hats[item.key](adder(seat),item.colors);
    } else {
      seat.position.set(0,.23,.55);
      seat.rotation.x = -.48;
      seat.scale.setScalar(girth);
      scarf(adder(seat),item.colors);
      const end = new T.Group();
      end.scale.setScalar(girth);
      group.add(end);
      scarfEnd(adder(end),item.colors);
    }
  }
}

export function dressRabbit(body,style) {
  const previous = body.getObjectByName('costume');
  if (previous) body.remove(previous);
  if (style.decorate) {
    const costume = style.decorate(body);
    costume.name = 'costume';
    body.add(costume);
  }
  fitWearables(body,style);
}

// One repeating wall and roof tile per style, shared across the neighborhood.
function tile(renderer,paint) {
  const canvas = document.createElement('canvas');
  canvas.width = canvas.height = 512;
  paint(canvas.getContext('2d'));
  const map = new T.CanvasTexture(canvas);
  map.wrapS = map.wrapT = T.RepeatWrapping;
  map.colorSpace = T.SRGBColorSpace;
  map.anisotropy = Math.min(8,renderer.capabilities.getMaxAnisotropy());
  return map;
}

// A paper screen beside a plastered bay, in a dark timber frame.
function shojiWall(g) {
  g.fillStyle = '#fff1d2';
  g.fillRect(0,0,512,512);
  g.fillStyle = '#f3dcae';
  g.fillRect(256,0,256,64);
  g.fillStyle = '#fffbee';
  g.fillRect(0,0,256,512);
  g.fillStyle = '#a5694a';
  for (let i=1; i<4; i++) g.fillRect(i*64+11,0,7,512);
  for (let i=1; i<6; i++) g.fillRect(0,i*82+8,256,7);
  g.fillStyle = '#2b1d26';
  for (const x of [0,256]) g.fillRect(x,0,32,512);
  g.fillRect(0,0,512,20);
  g.fillRect(0,484,512,28);
  g.fillStyle = '#7c4a34';
  for (const x of [4,260]) g.fillRect(x,0,24,512);
  g.fillRect(0,4,512,12);
  g.fillRect(0,488,512,20);
}

function timberWall(g) {
  g.fillStyle = '#f6dfae';
  g.fillRect(0,0,512,512);
  g.strokeStyle = '#492518';
  g.lineWidth = 31;
  g.beginPath();
  g.moveTo(0,256);
  g.lineTo(256,0);
  g.lineTo(512,256);
  g.lineTo(256,512);
  g.closePath();
  g.stroke();
  g.fillStyle = '#371e17';
  for (const i of [0,256]) g.fillRect(i,0,34,512);
  for (const i of [0,454]) g.fillRect(0,i,512,36);
  g.fillStyle = '#75422a';
  for (const i of [0,256]) g.fillRect(i+4,0,4,512);
  for (const i of [0,454]) g.fillRect(0,i+4,512,5);
}

// White plaster between vermilion posts and beams.
function templeWall(g) {
  g.fillStyle = '#fffaf0';
  g.fillRect(0,0,512,512);
  g.fillStyle = '#d63c2c';
  g.fillRect(0,0,56,512);
  g.fillRect(0,0,512,44);
  g.fillRect(0,300,512,30);
  g.fillStyle = '#f0694f';
  g.fillRect(10,0,10,512);
  g.fillStyle = '#f2c14e';
  g.fillRect(8,296,40,38);
}

// Squared blocks of stone in courses.
function ashlar(g) {
  g.fillStyle = '#6f675b';
  g.fillRect(0,0,512,512);
  const gray = ['#a49b8b','#b3a999','#958c7d','#aba08c'];
  for (let row=0; row<6; row++) for (let i=-1; i<4; i++) {
    const x = i*128+(row&1)*64, y = row*512/6;
    g.fillStyle = gray[((i&3)*3+row*5)&3];
    g.fillRect(x+4,y+4,120,512/6-8);
    g.fillStyle = 'rgb(255 255 255 / 14%)';
    g.fillRect(x+4,y+4,120,7);
  }
}

function shingles(g) {
  g.fillStyle = '#492319';
  g.fillRect(0,0,512,512);
  const clay = ['#b65532','#c36a39','#974126','#d17b45'];
  for (let row=-1; row<8; row++) {
    for (let i=-1; i<8; i++) {
      const x = i*64+(row&1)*32, y = row*64;
      g.fillStyle = clay[(i*3+row*5+i*row)&3];
      g.beginPath();
      g.roundRect(x+2,y,60,78,[0,0,22,22]);
      g.fill();
      g.strokeStyle = '#532617';
      g.lineWidth = 4;
      g.stroke();
    }
  }
}

// A padded hull panel with a stripe, beside one with a lit porthole.
function hullWall(g) {
  g.fillStyle = '#e9eafb';
  g.fillRect(0,0,512,512);
  g.fillStyle = '#dadcf3';
  g.fillRect(256,0,256,512);
  g.fillStyle = '#ff8a2b';
  g.fillRect(0,398,512,30);
  g.strokeStyle = '#9aa0cb';
  g.lineWidth = 9;
  for (const x of [0,256]) g.strokeRect(x+4,4,248,504);
  g.fillStyle = '#8a91bf';
  for (const x of [28,228,284,484]) for (const y of [28,360,470]) {
    g.beginPath();
    g.arc(x,y,7,0,7);
    g.fill();
  }
  porthole(g,[[88,'#7f86ad'],[68,'#262b5c'],[62,'#ffd873'],[40,'#ffe9ae']]);
}

function porthole(g,rings) {
  for (const [r,color] of rings) {
    g.fillStyle = color;
    g.beginPath();
    g.arc(384,196,r,0,7);
    g.fill();
  }
}

// What shines by itself on a hull panel, on black.
function hullGlow(g) {
  g.fillStyle = '#000';
  g.fillRect(0,0,512,512);
  porthole(g,[[62,'#a8761c'],[40,'#b98a35']]);
}

// Solar cells in silver frames.
function solarRoof(g) {
  g.fillStyle = '#dfe2f7';
  g.fillRect(0,0,512,512);
  for (let i=0; i<4; i++) for (let j=0; j<4; j++) {
    const x = i*128, y = j*128;
    g.fillStyle = (i+j)%2 ? '#2f55c4' : '#2a48ab';
    g.fillRect(x+6,y+6,116,116);
    g.fillStyle = '#4d78ea';
    g.beginPath();
    g.moveTo(x+6,y+62);
    g.lineTo(x+62,y+6);
    g.lineTo(x+90,y+6);
    g.lineTo(x+6,y+90);
    g.fill();
    g.fillStyle = '#a9b8f0';
    for (const s of [43,82]) {
      g.fillRect(x+s,y+6,3,116);
      g.fillRect(x+6,y+s,116,3);
    }
  }
}

// Glazed tiles: a rounded cover over every joint, two flat tones and a glint.
function kawara(g) {
  g.fillStyle = '#34549c';
  g.fillRect(0,0,512,512);
  for (let i=0; i<8; i++) for (let j=0; j<8; j++) {
    const x = i*64, y = j*64;
    g.fillStyle = (i*3+j*5)%7 ? '#3c62b4' : '#4a78cc';
    g.fillRect(x+24,y,40,64);
    g.fillStyle = '#28437f';
    g.fillRect(x+24,y,7,64);
    g.fillStyle = '#5b87d8';
    g.fillRect(x+5,y,7,58);
    g.strokeStyle = '#1b2650';
    g.lineWidth = 5;
    g.beginPath();
    g.moveTo(x,y);
    g.lineTo(x,y+64);
    g.moveTo(x+24,y);
    g.lineTo(x+24,y+64);
    g.moveTo(x,y+54);
    g.quadraticCurveTo(x+12,y+68,x+24,y+54);
    g.quadraticCurveTo(x+44,y+44,x+64,y+54);
    g.stroke();
  }
}

// Keep the original materials intact for switching back and for the map exporter.
export function houseFinishes(renderer) {
  const parts = new Set();
  const cache = new Map();
  let finish, current;
  // `tints` are colors laid over a style's tiles, by style and role.
  function register(mesh,role,scale = 1,tints) {
    if (role === 'roof') {
      const positions = mesh.geometry.attributes.position;
      const uv = new Float32Array(positions.count*2);
      for (let i=0; i<positions.count; i++) {
        uv[i*2] = positions.getX(i)*scale/3.2;
        uv[i*2+1] = positions.getZ(i)*scale/3.2;
      }
      mesh.geometry.setAttribute('uv',new T.Float32BufferAttribute(uv,2));
    }
    const part = {mesh,role,tints,original:mesh.material};
    parts.add(part);
    dress(part);
  }
  function release(root) {
    const gone = new Set();
    root.traverse(mesh => gone.add(mesh));
    for (const part of parts) if (gone.has(part.mesh)) parts.delete(part);
  }
  function tinted(role,color) {
    if (!color) return finish[role];
    const name = role+color;
    if (!finish[name]) (finish[name] = finish[role].clone()).color.setHex(color);
    return finish[name];
  }
  function dress({mesh,role,tints,original}) {
    if (!finish) {
      mesh.material = original;
      return;
    }
    const material = tinted(finish[role] ? role : 'wall',tints?.[current]?.[role === 'roof' ? 'roof' : 'wall']);
    mesh.material = mesh.geometry.groups.length ? [original,material] : material;
  }
  function apply(style) {
    const design = style.house;
    if (design && !cache.has(design)) {
      const material = options => new T.MeshLambertMaterial({side:T.DoubleSide,...options});
      cache.set(design,{
        wall:material({map:tile(renderer,design.wall),
          ...design.glow && {emissive:0xffffff,emissiveMap:tile(renderer,design.glow)}}),
        roof:material({map:tile(renderer,design.roof)}),
        trim:material({color:design.trim}),
        ...design.stone && {stone:material({map:tile(renderer,design.stone)})},
      });
    }
    finish = cache.get(design);
    current = style.id;
    parts.forEach(dress);
  }
  return {register,release,apply};
}
