const {glowing,texture} = await import('./shared.js'+new URL(import.meta.url).search);

// Cabinets in white and pale blue, upholstery in orange and navy.
export const furnishings = new Map([
  [0xf6f4f0,0xf4f3ff],[0xf1efe9,0xdfe2f7],[0xece9e2,0xe8eaff],
  [0xeeedea,0xb9c0e6],[0x9b8579,0x8c95c4],[0x7b8a7e,0x6d77ad],
  [0x42594f,0x3b4aa0],[0x4a6258,0x5c79e6],[0x4a4544,0xff8a2b],
  [0x1d1e20,0x262b5c],[0x1c1c1e,0x343b78],[0xb5b3ae,0x5ef0ff],
]);

// The play towers and the swing, under the rocket noses.
export const playground = new Map([
  [0x1d1f21,0x343b78],[0xa98a66,0xe8eaff],[0x7d4033,0xff8a2b],
  [0x5f8cc0,0x343b78],[0x4fae78,0x5ef0ff],[0x2f8a4f,0x9af6ff],
  [0xd9c49c,0xc9cce6],[0xc8322b,0xff8a2b],[0x59605c,0x343b78],
  [0xa9b0b5,0x5ef0ff],[0x7f868b,0xff8a2b],[0x4f6b52,0x9a7bff],
]);

function deck(g) {
  g.fillStyle = '#aab0d6';
  g.fillRect(0,0,512,512);
  for (let i=0; i<2; i++) for (let j=0; j<2; j++) {
    const x = i*256, y = j*256;
    g.fillStyle = (i+j)%2 ? '#c4c9e8' : '#b7bde0';
    g.beginPath();
    g.roundRect(x+7,y+7,242,242,26);
    g.fill();
    g.strokeStyle = '#8189b8';
    g.lineWidth = 5;
    g.stroke();
    g.fillStyle = '#8189b8';
    for (const a of [32,224]) for (const b of [32,224]) {
      g.beginPath();
      g.arc(x+a,y+b,7,0,7);
      g.fill();
    }
  }
  g.fillStyle = '#5ef0ff';
  g.fillRect(0,252,512,8);
}

// Soft tiles in the bedrooms and living rooms.
function mat(g) {
  g.fillStyle = '#3c478f';
  g.fillRect(0,0,512,512);
  for (let i=0; i<4; i++) for (let j=0; j<4; j++) {
    g.fillStyle = (i*3+j*5)%4 ? '#4a58ab' : '#5667c4';
    g.beginPath();
    g.roundRect(i*128+5,j*128+5,118,118,34);
    g.fill();
  }
  g.fillStyle = '#ffd873';
  for (const [x,y] of [[64,64],[320,192],[192,448],[448,320]]) {
    g.beginPath();
    for (let k=0; k<10; k++) {
      const a = k*Math.PI/5, r = k%2 ? 11 : 25;
      g.lineTo(x+Math.sin(a)*r,y-Math.cos(a)*r);
    }
    g.fill();
  }
}

function disc(g, x, y, r, fill, line) {
  g.beginPath();
  g.arc(x,y,r,0,2*Math.PI);
  g.fillStyle = fill;
  g.fill();
  if (!line) return;
  g.strokeStyle = line;
  g.lineWidth = 8;
  g.stroke();
}

function starry(g) {
  g.fillStyle = '#17164a';
  g.fillRect(0,0,512,512);
  for (let i=0; i<70; i++) disc(g,(i*197)%512,(i*131+i*i*7)%512,1.5+i%3,'#ffffff');
}

// A porthole with a view, in a padded wall panel. `world` paints what is outside.
function porthole(world) {
  return g => {
    g.fillStyle = '#e4e7fb';
    g.fillRect(0,0,512,512);
    g.strokeStyle = '#a9b0d8';
    g.lineWidth = 10;
    g.strokeRect(5,5,502,502);
    g.fillStyle = '#ff8a2b';
    g.fillRect(0,440,512,22);
    g.save();
    g.beginPath();
    g.arc(256,226,158,0,2*Math.PI);
    g.clip();
    starry(g);
    world(g);
    g.restore();
    g.strokeStyle = '#7f86ad';
    g.lineWidth = 34;
    g.beginPath();
    g.arc(256,226,170,0,2*Math.PI);
    g.stroke();
    for (let i=0; i<8; i++) disc(g,256+170*Math.cos(i*Math.PI/4),226+170*Math.sin(i*Math.PI/4),8,'#dfe2f7');
  };
}

const views = [
  g => {
    disc(g,300,250,92,'#2f86ec');
    for (const [x,y,r] of [[270,215,32],[330,285,36],[345,205,20]]) disc(g,x,y,r,'#4fc56c');
    g.fillStyle = '#ffffff';
    g.fillRect(240,240,70,12);
    g.fillRect(290,175,62,10);
  },
  g => {
    disc(g,256,226,68,'#ffb45e');
    g.strokeStyle = '#ffe2a8';
    g.lineWidth = 16;
    g.beginPath();
    g.ellipse(256,226,132,30,-.3,0,2*Math.PI);
    g.stroke();
  },
  g => {
    disc(g,190,170,30,'#ff6fd8');
    disc(g,330,280,52,'#9a7bff');
    disc(g,315,265,13,'#7a5be0');
  },
];

// Screens on the shorter walls. The texture's height is the screen's height.
function monitor(paint) {
  return g => {
    g.fillStyle = '#7f86ad';
    g.fillRect(0,0,512,512);
    g.fillStyle = '#262b5c';
    g.fillRect(18,18,476,476);
    g.save();
    g.beginPath();
    g.roundRect(34,34,444,444,30);
    g.clip();
    paint(g);
    g.restore();
  };
}

function astronaut(g) {
  starry(g);
  const oval = (x,y,w,h,fill,turn = 0) => {
    g.beginPath();
    g.ellipse(x,y,w,h,turn,0,2*Math.PI);
    g.fillStyle = fill;
    g.fill();
  };
  oval(256,410,104,110,'#f4f3ff');
  oval(256,400,46,34,'#ff8a2b');
  oval(256,220,140,140,'#8fd6ff55');
  for (const s of [-1,1]) oval(256+s*84,235,27,78,'#b9b9c6',-s*.2);
  oval(256,225,84,74,'#ffffff');
  for (const s of [-1,1]) {
    oval(256+s*33,215,13,17,'#291e27');
    oval(256+s*33-4,208,5,6,'#ffffff');
    oval(256+s*54,245,13,8,'#ffb3c7');
  }
  oval(256,240,9,6,'#f48a92');
  g.strokeStyle = '#ffffff';
  g.lineWidth = 9;
  g.beginPath();
  g.arc(256,220,140,0,2*Math.PI);
  g.stroke();
}

function radar(g) {
  g.fillStyle = '#0d2f4a';
  g.fillRect(0,0,512,512);
  g.strokeStyle = '#5ef0ff';
  g.lineWidth = 5;
  for (const r of [60,120,180]) {
    g.beginPath();
    g.arc(256,256,r,0,2*Math.PI);
    g.stroke();
  }
  g.fillStyle = '#5ef0ff55';
  g.beginPath();
  g.moveTo(256,256);
  g.arc(256,256,180,-1.2,-.4);
  g.fill();
  // What the radar has found: carrots.
  for (const [x,y] of [[330,150],[170,300],[300,370]]) {
    g.fillStyle = '#ff7a1c';
    g.beginPath();
    g.moveTo(x-16,y-14);
    g.lineTo(x+16,y-14);
    g.lineTo(x,y+34);
    g.fill();
    g.fillStyle = '#46c46a';
    g.fillRect(x-8,y-32,16,18);
  }
}

function launch(g) {
  starry(g);
  disc(g,256,560,200,'#c8c5e0');
  g.fillStyle = '#ffd873';
  g.beginPath();
  g.moveTo(222,330);
  g.lineTo(290,330);
  g.lineTo(256,440);
  g.fill();
  g.fillStyle = '#ff8a2b';
  for (const s of [-1,1]) {
    g.beginPath();
    g.moveTo(256+s*44,250);
    g.lineTo(256+s*92,340);
    g.lineTo(256+s*40,320);
    g.fill();
  }
  g.fillStyle = '#f4f3ff';
  g.beginPath();
  g.ellipse(256,220,56,130,0,0,2*Math.PI);
  g.fill();
  disc(g,256,190,26,'#5ab8ff','#7f86ad');
}

export function buildStation({group:station,panel,floors,walls,gallery},box,cylinder,batch) {
  station.name = 'moon-station';
  const portholes = views.map(view => texture(porthole(view)));
  const screens = [astronaut,radar,launch].map(paint => texture(monitor(paint)));
  floors([texture(mat),.5],[texture(deck),.62]);

  const trim = [], strips = [];
  const steel = 0x7f86ad, orange = 0xff8a2b, cyan = 0x8ff6ff;
  let hung = 0;
  walls(({length,at,yaw,picture}) => {
    trim.push([steel,at(0,.07),[length,.14,.08],yaw],[orange,at(0,.17),[length,.05,.07],yaw]);
    strips.push([cyan,at(0,2.16,.02),[length,.05,.06],yaw]);
    for (const s of [-1,1]) trim.push([steel,at(s*(length-.1)/2,1.1,.01),[.1,2.2,.08],yaw]);
    if (picture)
      panel(screens[hung++%3],...at(0,1.42,.07),1.02,1.02,yaw);
    else if (length>=3.6) {
      const count = Math.floor((length-.4)/1.7);
      for (let i=0; i<count; i++) panel(portholes[(i+hung)%3],...at((i-(count-1)/2)*1.7,1.16,.055),1.6,1.6,yaw);
    }
  });
  gallery([screens[0],1.02,1.02],[screens[1],1.02,1.02],[screens[2],.67,.67]);
  batch(station,box,trim);
  glowing(station,'light-strips',batch,box,strips);
}
