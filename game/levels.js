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
    {name:'Frikvarter', task:'Byen: Saml 5 gulerødder i skolegården og på legepladsen.', open:true,
      start:inTown(-6,127), goal:{point:inTown(-6,127),place:'flagstangen'},
      points:[inTown(-9,137),inTown(-34,133),inTown(-13,109),inTown(-21,98),inTown(25,124)]},
    {name:'Storkampen', task:'Byen: Hent 6 gulerødder på sportspladsen. Bær 3 til hallen ad gangen.',
      start:inTown(-123,47), goal:{point:inTown(-123,47),place:'hallen'},
      points:[inTown(-200,18),inTown(-196,50),inTown(-216,70),inTown(-140.3,62),inTown(-120,9),inTown(-110,28)], capacity:3},
  ],
  manga:[
    {name:'Tempelhaven', task:'Byen: Find 5 gulerødder i haven rundt om templet.', open:true,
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
    {name:'Kroens gryde', task:'Byen: Hent 6 gulerødder til suppen. Bær 3 til kroen ad gangen.', open:true,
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
    {name:'Rumarenaen', task:'Byen: Hop efter 5 svævende gulerødder på banerne ved rumarenaen.', open:true,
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
// Stars are saved by a level's number, so new ones go last. The home's own come from its home.js.
const levelSets = Object.fromEntries(Object.entries(townLevels).map(([style,levels]) =>
  [style,[...rabbitHome.levels[style],...levels,...(rabbitHome.lastLevels[style] || [])]]));
const exploration = {name:'På opdagelse', points:[], explore:true};
