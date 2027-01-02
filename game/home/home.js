// A made-up home for Kaniner på fri fod, on a field outside the town. Nobody lives there.
// A plain script, before levels.js and movement.js. The files beside it are written by scripts/build_home.py.
{
  // In metres east and south of the middle of the house. A third number is how high over the ground a carrot is.
  const by = (east, south, ...up) => [75+1.36*east,68.2+1.36*south,...up];
  globalThis.rabbitHome = {
    // From world.js and index.html.
    folder:'home/',
    // The middle of the house in the files of ../town, in centimetres east, north and up from the middle of
    // the town. The first two are whole steps of the terrain grid, which is 200.
    place:[29600,-7200,-128],
    // Where the rabbit starts on the map before the house has loaded.
    start:by(-9.7,0),
    // The ground around the house in the game's units. The first map shows the same.
    area:{west:15.5,north:22.5,width:119,depth:91.5},
    // What neighborhood.json draws, in centimetres east and north of the house, where its terrain is used,
    drawn:{west:-4400,east:4400,north:3400,south:-3400},
    measured:{west:-4400,east:4400,north:3400,south:-3400},
    // and where the rabbit is too far from the edge of its grid to need the town's.
    deep:{west:45,east:105,north:50,south:87},

    // No other house in neighborhood.json has a corner this near the middle.
    house:{east:900,north:600},
    // Plan pixels, anchored at the north-west corner of the house.
    plan:{bearing:0,metresPerPixel:.02,corner:[-7,-4.5],pixel:[0,0]},
    // The cage is along the west wall, open towards the garden.
    run:{depth:1.86,length:2.98,height:.81,pixel:[-157,188.5],behind:.21,left:.76},
    rooms:{
      // The living room, the child's room and the bedroom, by their place in the list of rooms.
      cosy:[0,2,5],
      // Walls with too much in front of them for a picture.
      cluttered:[700],
      // Two pictures in the gallery, and one above the low chest.
      gallery:[[60,205.5],[115,205.5]],
      screen:{at:[200,206],yaw:0},
      rugs:[[135,325,2.6,1.9],[110,105,1.5,1.4],[560,130,1.2,1.6]],
      // Floor cushions around the low table.
      cushions:[[135,275,0xd42a3c],[135,375,0x34549c],[175,310,0x34549c],[175,340,0xd42a3c]],
    },

    // Engraved on the stone by the drive.
    stone:['Kaninbo','1'],
    hill:by(-8,-22),
    herbs:[...by(-6,17),1.5],
    flagpole:by(-6,-14),
    pathside:[by(-12,6),by(-16,8)],
    // The middle of the garden, where the hedges are decorated and the saucer flies.
    garden:by(-12,8),
    saucer:by(-14,8),
    // The measured deck of the play tower. Its slide stays in place under every style's roof.
    towers:[{at:[42.36,0,76.36],angle:0,large:false,deck:1.7,half:.72,ridge:4.1}],

    // Where the cars stand as a level at home begins, and which way they face: 0 is south, and it grows towards the east.
    cars:{truck:[...by(-12.6,-2.7),-2], jeep:[...by(-13.9,-1.4),-2]},

    sandbox:by(-19,11),
    // Where the finds of index.html that are dug up lie.
    buried:{
      coin:by(-19.3,10.7), car:by(-18.6,10.7), bone:by(-18.9,11.6), apple:by(11,21.5), shell:by(-39,-28),
      acorn:by(-35,12), key:by(40,-22), gem:by(16,-25), ball:by(-25,24), worm:by(39,8),
    },

    // The levels of each style before those in town, as in levels.js.
    levels:{
      regular:[
        {name:'I haven', task:'Saml 3 gulerødder og hop hjem.',
          points:[by(-15,3),by(-20,-4),by(-10,11)]},
        {name:'Rutsjebaneturen', task:'Find 3 gulerødder, aflever dem ved rutsjebanen og hop hjem.',
          points:[by(-30,-8),by(-33,8),by(-14,17)], delivery:{point:by(-29,6),place:'rutsjebanen'}},
        {name:'På sporet', task:'Følg 5 gulerødder én ad gangen og find hjem.',
          points:[by(-6,-9),by(11,-8),by(15,2),by(18,11),by(3,12)], trail:true},
        {name:'Den store høst', task:'Hent 6 gulerødder. Bær 3 hjem ad gangen.',
          points:[by(-3,18),by(11,16.5),by(28,14),by(36.5,7),by(11,-25),by(-30,-14)], capacity:3},
        {name:'Ud på vejen', task:'Følg 6 gulerødder ud til vejen og hele vejen rundt om huset.',
          points:[by(11,-20),by(11,-30),by(14,-9),by(38,-4),by(17,16),by(-3,29)], trail:true},
      ],
      manga:[
        {name:'Under lanternerne', task:'Saml 3 gulerødder ved festpladsen og hop hjem.',
          points:[by(-14,5),by(-17,14.5),by(-10,-6)]},
        {name:'Blomsterregn', task:'Find 5 gulerødder mellem de blomstrende træer og hop hjem.',
          points:[by(-30,-24),by(-34,-10),by(-12,-26),by(2,-24),by(-11,20)]},
        {name:'Gaver til pagoden', task:'Find 4 gulerødder, aflever dem ved pagoden og hop hjem.',
          points:[by(-33,2),by(-36,20),by(-28,-10),by(-22,17)], delivery:{point:by(-29,6),place:'pagoden'}},
        {name:'Festmåltidet', task:'Hent 6 gulerødder til festen. Bær 3 hjem ad gangen.',
          points:[by(6,16.5),by(11,14),by(28,14),by(27.8,2),by(13,-6),by(-4,-12)], capacity:3},
      ],
      medieval:[
        {name:'På borggården', task:'Saml 3 gulerødder og hop hjem.',
          points:[by(-14,5),by(-6,-9),by(11,-8)]},
        {name:'Udkig fra bakken', task:'Find 4 gulerødder, og kig efter øverst på bakken.',
          points:[by(-8,-20.6,1.2),by(-15,-22),by(-2,-17),by(-30,-14)]},
        {name:'Proviant til vagttårnet', task:'Find 4 gulerødder, aflever dem ved vagttårnet og hop hjem.',
          points:[by(-33,2),by(-36,20),by(-28,-10),by(-22,17)], delivery:{point:by(-29,6),place:'vagttårnet'}},
        {name:'Markedsdag', task:'Hent 6 gulerødder på markedet. Bær 3 hjem ad gangen.',
          points:[by(-3,18),by(11,16.5),by(28,14),by(27.8,2),by(13,-6),by(17,-11)], capacity:3},
      ],
      moon:[
        {name:'De første hop', task:'Hop op og snup 3 svævende gulerødder.',
          points:[by(-15,3,2.5),by(-20,-4,3),by(-10,11,3.5)]},
        {name:'Brændstof til raketten', task:'Find 4 svævende gulerødder, aflever dem ved raketten og hop hjem.',
          points:[by(-33,2,3),by(-36,20,4),by(-28,-10,3),by(-22,17,4)], delivery:{point:by(-29,6),place:'raketten'}},
        {name:'Satellitsporet', task:'Følg 5 svævende gulerødder én ad gangen og find hjem.',
          points:[by(-6,-9,4),by(11,-8,4),by(15,2,4),by(18,11,4),by(3,12,3)], trail:true},
        {name:'Månens mester', task:'Hent 6 gulerødder i luften. Bær 3 hjem ad gangen.',
          points:[by(-3,18,4),by(11,16.5,3),by(28,14,4),by(36.5,7,3),by(11,-25,4),by(-30,-14,4)], capacity:3},
      ],
    },
    lastLevels:{},
  };
}
