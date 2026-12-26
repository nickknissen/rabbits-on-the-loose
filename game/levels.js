// The levels of Kaniner på fri fod. A plain script: index.html uses its names directly.

// A place in town, in metres east and north of its middle as in landmarks.js.
const inTown = (east, north, ...up) => {
  const [homeEast,homeNorth] = rabbitHome.place;
  return [75+.0136*(100*east-homeEast),68.2-.0136*(100*north-homeNorth),...up];
};
// The levels in town of each style, by its id in styles.js. A third number is how high over the ground the carrot is.
// A level begins and ends at the cage unless it has a `start` and a `goal`. An `open` one waits for no other.
const townLevels = {
  regular:[
    {name:'Frikvarter', task:'Byen: Saml 5 gulerødder i skolegården og på legepladsen.',
      start:inTown(-6,127), goal:{point:inTown(-6,127),place:'flagstangen'},
      points:[inTown(-9,137),inTown(-34,133),inTown(-13,109),inTown(-21,98),inTown(25,124)]},
    {name:'Storkampen', task:'Byen: Hent 6 gulerødder på sportspladsen. Bær 3 til hallen ad gangen.',
      start:inTown(-123,47), goal:{point:inTown(-123,47),place:'hallen'},
      points:[inTown(-200,18),inTown(-196,50),inTown(-216,70),inTown(-140.3,62),inTown(-120,9),inTown(-110,28)], capacity:3},
  ],
  manga:[
    {name:'Tempelhaven', task:'Byen: Find 5 gulerødder i haven rundt om templet.',
      start:inTown(-46.5,-113), goal:{point:inTown(-46.5,-113),place:'tempelporten'},
      points:[inTown(-34,-97),inTown(-60.5,-100),inTown(-20,-65),inTown(-57,-65),inTown(-75.5,-82)]},
    {name:'Ninjaprøven', task:'Byen: Følg 7 gulerødder hele vejen rundt om ninjaskolen.',
      start:inTown(-6,127), goal:{point:inTown(-6,127),place:'ninjaskolen'},
      points:[inTown(-34,133),inTown(-20,100),inTown(25,124),inTown(22,168),inTown(-20,183),inTown(-64,160),inTown(-72,130)], trail:true},
    {name:'Pandaernes frokost', task:'Byen: Find 5 gulerødder i pandahaven, og aflever dem ved legehuset.',
      start:inTown(52,314), goal:{point:inTown(52,314),place:'pandahavens skilt'},
      points:[inTown(72,325),inTown(80,334),inTown(78,297),inTown(98,339),inTown(100,332)], delivery:{point:inTown(88,328),place:'legehuset'}},
  ],
  medieval:[
    {name:'Kroens gryde', task:'Byen: Hent 6 gulerødder til suppen. Bær 3 til kroen ad gangen.',
      start:inTown(-5,14), goal:{point:inTown(-5,14),place:'kroen'},
      points:[inTown(10,-20),inTown(28,-21),inTown(-22,9),inTown(-38,-10),inTown(-59.7,.8),inTown(4,-50)], capacity:3},
    {name:'Ridderturneringen', task:'Byen: Find 5 gulerødder på turneringspladsen.',
      start:inTown(-123,47), goal:{point:inTown(-123,47),place:'riddersalen'},
      points:[inTown(-150,51),inTown(-224,18),inTown(-200,-15),inTown(-218,90),inTown(-141,90)]},
    {name:'Pilgrimsvejen', task:'Byen: Følg 7 gulerødder fra klosterskolen til kirken.',
      start:inTown(-6,127), goal:{point:inTown(-33,-96),place:'kirken'},
      points:[inTown(31,123),inTown(36,70),inTown(16,10),inTown(3,-35),inTown(9,-75),inTown(-1,-85),inTown(-18,-91)], trail:true},
  ],
  moon:[
    {name:'Rumarenaen', task:'Byen: Hop efter 5 svævende gulerødder på banerne ved rumarenaen.',
      start:inTown(-123,47), goal:{point:inTown(-123,47),place:'rumarenaen'},
      points:[inTown(-140.3,62,3),inTown(-175,40,4),inTown(-200,18,4),inTown(-120,9,3.5),inTown(-110,28,3)]},
    {name:'Stjernestøv', task:'Byen: Følg 6 svævende gulerødder rundt om stjernekirken.',
      start:inTown(-46.5,-113), goal:{point:inTown(-46.5,-113),place:'stjernekirkens port'},
      points:[inTown(-34,-97,3),inTown(-10,-85,3.5),inTown(-20,-65,4),inTown(-57,-65,3),inTown(-75.5,-82,4),inTown(-60.5,-100,3)], trail:true},
    {name:'Den lange rumrejse', task:'Byen: Følg 8 svævende gulerødder fra miniastronauterne til rumskolen.',
      start:inTown(52,314), goal:{point:inTown(-6,127),place:'rumskolen'},
      points:[inTown(54,295,3),inTown(66,255,4),inTown(63,220,3),inTown(61,185,4),inTown(58,150,3),inTown(48,115,4),
        inTown(30,123,3),inTown(10,126,4)], trail:true},
  ],
};
// Levels in town with `chasers`: where an animal dozes until a rabbit comes near, as in movement.js.
// styles.js says what animal each style has.
const chaseLevels = {
  regular:[
    {name:'Kirkens kat', task:'Byen: Find 5 gulerødder ved kirken. Pas på katten!',
      start:inTown(-46.5,-113), goal:{point:inTown(-46.5,-113),place:'kirkens låge'},
      points:[inTown(-34,-97),inTown(-60.5,-100),inTown(-20,-65),inTown(-57,-65),inTown(-75.5,-82)],
      chasers:[inTown(-55,-67)]},
  ],
  manga:[
    {name:'Rævenes mark', task:'Byen: Find 5 gulerødder på marken ved dojoen. Pas på rævene!',
      start:inTown(-123,47), goal:{point:inTown(-123,47),place:'dojoen'},
      points:[inTown(-150,51),inTown(-224,18),inTown(-200,-15),inTown(-218,90),inTown(-141,90)],
      chasers:[inTown(-221,21),inTown(-203,-12)]},
  ],
  medieval:[
    {name:'Vagthunden', task:'Byen: Find 5 gulerødder i klosterskolens gård. Pas på vagthunden!',
      start:inTown(-6,127), goal:{point:inTown(-6,127),place:'klosterskolen'},
      points:[inTown(-9,137),inTown(-34,133),inTown(-13,109),inTown(-21,98),inTown(25,124)],
      chasers:[inTown(-16,106)]},
  ],
  moon:[
    {name:'Robotten på vagt', task:'Byen: Snup 5 svævende gulerødder hos miniastronauterne. Pas på vagtrobotten!',
      start:inTown(52,314), goal:{point:inTown(52,314),place:'miniastronauternes skilt'},
      points:[inTown(72,325,3),inTown(80,334,4),inTown(78,297,3),inTown(98,339,3),inTown(100,332,4)],
      chasers:[inTown(79,330)]},
  ],
};
// Levels in town of other kinds, each with the places it has been tried on:
// `buried` ones, where every carrot lies under a mound and is dug up,
// `night` ones, in the dark with carrots that glow,
// and ones with `hides` and no carrots, where the other rabbit sits at one of those places, a new one each time.
const grounds = {
  school:{start:inTown(-6,127), points:[inTown(-9,137),inTown(-34,133),inTown(-13,109),inTown(-21,98),inTown(25,124)]},
  around:{start:inTown(-6,127),
    points:[inTown(-34,133),inTown(-20,100),inTown(25,124),inTown(22,168),inTown(-20,183),inTown(-64,160),inTown(-72,130)]},
  hall:{start:inTown(-123,47),
    points:[inTown(-200,18),inTown(-196,50),inTown(-216,70),inTown(-140.3,62),inTown(-120,9),inTown(-110,28)]},
  field:{start:inTown(-123,47), points:[inTown(-150,51),inTown(-224,18),inTown(-200,-15),inTown(-218,90),inTown(-141,90)]},
  church:{start:inTown(-46.5,-113),
    points:[inTown(-34,-97),inTown(-60.5,-100),inTown(-20,-65),inTown(-57,-65),inTown(-75.5,-82)]},
  nursery:{start:inTown(52,314), points:[inTown(72,325),inTown(80,334),inTown(78,297),inTown(98,339),inTown(100,332)]},
  centre:{start:inTown(-5,14),
    points:[inTown(10,-20),inTown(28,-21),inTown(-22,9),inTown(-38,-10),inTown(-59.7,.8),inTown(4,-50)]},
};
const digLevel = (name, task, {start,points}, place) => ({name, task, start, goal:{point:start,place}, points, buried:true});
const darkLevel = (name, task, {start,points}, place) => ({name, task, start, goal:{point:start,place}, points, night:true});
const seekLevel = (name, task, {start,points}) => ({name, task, start, points:[], hides:points});
const kindLevels = {
  regular:[
    digLevel('Skattejagt i børnehaven','Byen: Grav 5 gulerødder op i børnehaven.',grounds.nursery,'børnehavens skilt'),
    darkLevel('Nattevandring','Byen: Find 6 lysende gulerødder i mørket.',grounds.centre,'forsamlingshuset'),
    seekLevel('Gemmeleg','Byen: Den anden kanin har gemt sig ved skolen. Find den!',grounds.around),
  ],
  manga:[
    digLevel('Skatten ved festhuset','Byen: Grav 6 gulerødder op omkring festhuset.',grounds.centre,'festhuset'),
    darkLevel('Lanternenat','Byen: Find 5 lysende gulerødder ved templet i mørket.',grounds.church,'tempelporten'),
    seekLevel('Ninjaens skjul','Byen: Den anden kanin har gemt sig ved dojoen. Find den!',grounds.field),
  ],
  medieval:[
    digLevel('Troldenes skat','Byen: Grav 5 gulerødder op i troldehaven.',grounds.nursery,'troldehavens skilt'),
    darkLevel('Nattevagten','Byen: Find 5 lysende gulerødder ved kirken i mørket.',grounds.church,'kirkens låge'),
    seekLevel('Gemt for ridderne','Byen: Den anden kanin har gemt sig ved riddersalen. Find den!',grounds.hall),
  ],
  moon:[
    digLevel('Månestøv','Byen: Grav 5 gulerødder op af månestøvet ved rumskolen.',grounds.school,'rumskolen'),
    darkLevel('Månens bagside','Byen: Find 6 lysende gulerødder i mørket.',grounds.centre,'samlingskuplen'),
    seekLevel('Rumgemmeleg','Byen: Den anden kanin har gemt sig ved stjernekirken. Find den!',grounds.church),
  ],
};
// A `race` for the carrots in the school yard against the other rabbit, by the rules in movement.js. The carrots are the
// same every time and an odd number, so somebody wins. The one on the climbing frame takes a hop, which the other
// rabbit never makes. `rival` is where that one begins, in sight as the player looks towards the first carrot.
const yard = [inTown(-16.5,108,2.2),inTown(-27,117),inTown(-5,112),inTown(-16,130),inTown(5,130),inTown(-33,132),
  inTown(-22,102),inTown(24,125),inTown(14,115)];
const raceLevel = (name, task) => ({name, task, open:true, start:inTown(-6,127), rival:inTown(-10,121), points:yard, race:true});
const raceLevels = {
  regular:[raceLevel('Gulerodsræset','Byen: Kap med den anden kanin i skolegården. Tag flest gulerødder!')],
  manga:[raceLevel('Ninjaduellen','Byen: Duel ved ninjaskolen! Vær hurtigere end den anden kanin.')],
  medieval:[raceLevel('Ridderdysten','Byen: Dyst i klosterskolens gård. Vind flest gulerødder!')],
  moon:[raceLevel('Rumkapløbet','Byen: Kapløb ved rumskolen. Snup flest gulerødder!')],
};
// What there is to find in town, beside the finds of index.html at home. One with a `place` is found by coming
// within `reach` of it, in the game's units. One with a `point` lies under a mound there and is dug up.
// A style of styles.js can give any of them another icon, label and message.
const townFinds = [
  {key:'school', icon:'🏫', label:'skolens flagstang', place:inTown(-12,128), message:'Kaninen går i skole! 🏫'},
  {key:'church', icon:'⛪', label:'kirken', place:inTown(-34,-97), message:'Stille! Kaninen er ved kirken. ⛪'},
  {key:'pitch', icon:'🥅', label:'midten af fodboldbanen', place:inTown(-224,18), message:'Kaninen giver bolden op! 🥅'},
  {key:'tennis', icon:'🎾', label:'tennisbanen', place:inTown(-102.7,-5), reach:5, message:'Fordel kanin! 🎾'},
  {key:'pillow', icon:'🎈', label:'hoppepuden', place:inTown(-63,51.5), reach:7, message:'Kaninen har fundet hoppepuden! 🎈'},
  {key:'playhouse', icon:'🏠', label:'børnehavens legehus', place:inTown(88,328), message:'Kaninen er på besøg i børnehaven! 🏠'},
  {key:'well', icon:'⛲', label:'brønden ved plejehjemmet', place:inTown(-20,-216), reach:4, message:'Kaninen kigger ned i brønden! ⛲'},
  {key:'centre', icon:'🚩', label:'forsamlingshuset', place:inTown(-11.5,23.5), message:'Kaninen er midt i byen! 🚩'},
  {key:'shop', icon:'🛒', label:'købmanden', place:inTown(28,-21), message:'Kaninen er ude at handle! 🛒'},
  {key:'chalk', icon:'🖍️', label:'et stykke farvekridt', point:inTown(-19,99)},
  {key:'medal', icon:'🥇', label:'en tabt medalje', point:inTown(-198,-13)},
  {key:'bell', icon:'🔔', label:'en lille klokke', point:inTown(-55,-63)},
  {key:'teddy', icon:'🧸', label:'en glemt bamse', point:inTown(76,299)},
  {key:'glasses', icon:'👓', label:'et par briller', point:inTown(-12,-205)},
];
// Stars are saved by a level's number, so new ones go last. The home's own come from its home.js.
const levelSets = Object.fromEntries(Object.entries(townLevels).map(([style,levels]) =>
  [style,[...rabbitHome.levels[style],...levels,...(rabbitHome.lastLevels[style] || []),...chaseLevels[style],
    ...kindLevels[style],...raceLevels[style]]]));
const exploration = {name:'På opdagelse', points:[], explore:true};

// The shortest way through a level, in straight lines from stop to stop. `cage` is where a level without a
// `start` or a `goal` begins and ends.
function routeLength({start,points,goal,delivery,trail,capacity}, cage) {
  const from = start || cage, to = goal?.point || cage;
  const far = (a,b) => Math.hypot(a[0]-b[0],a[1]-b[1]);
  let least = Infinity;
  // Tries the carrots in every order, and leaves an order as soon as it is longer than the best one.
  (function visit(at, left, length) {
    if (length>=least) return;
    if (!left.length)
      return void (least = Math.min(least,length+(delivery ? far(at,delivery.point)+far(delivery.point,to) : far(at,to))));
    // More than eight carrots would be too many orders, so those are taken as they come.
    for (const point of trail || points.length>8 ? left.slice(0,1) : left) {
      const rest = left.filter(other => other !== point);
      // A full basket is emptied at the goal before the next carrot.
      const full = capacity && rest.length && (points.length-rest.length)%capacity === 0;
      visit(full ? to : point,rest,length+far(at,point)+(full ? far(point,to) : 0));
    }
  })(from,points,0);
  return least;
}
// The slowest times that give three stars and two, in whole seconds. Any time gives one.
// A level can name its own as `par:[three,two]`.
function parTimes(stage, cage) {
  if (stage.par) return stage.par;
  if (stage.hides) {
    // Straight to the hiding place furthest away, with as long again to look for it.
    const far = Math.max(...stage.hides.map(point => Math.hypot(point[0]-stage.start[0],point[1]-stage.start[1])))/5.5;
    return [Math.ceil(far*2+2),Math.ceil(far*3.5+4)];
  }
  // At the rabbit's pace outdoors, with a second for the hop to each carrot in the air,
  // three to get around each chaser, and two to dig up each carrot that is buried.
  const least = routeLength(stage,cage)/5.5 + stage.points.filter(point => point[2]).length + 3*(stage.chasers?.length || 0)
    + (stage.buried ? 2*stage.points.length : 0);
  return [Math.ceil(least*1.5+2),Math.ceil(least*2.2+4)];
}
const starsFor = (stage, cage, time) => 3-parTimes(stage,cage).filter(par => time>par).length;
