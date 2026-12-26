const {texture} = await import('./shared.js'+new URL(import.meta.url).search);

// Cabinets in light cypress, upholstery in indigo and crimson.
export const furnishings = new Map([
  [0xf6f4f0,0xfff0d2],[0xf1efe9,0xe9b877],[0xece9e2,0xf0c68c],
  [0xeeedea,0xdda45f],[0x9b8579,0xc98a52],[0x7b8a7e,0x8a5236],
  [0x42594f,0x2f4c96],[0x4a6258,0x4a6dbb],[0x4a4544,0xd42a3c],
  [0x1d1e20,0x3a2b33],[0x1c1c1e,0x5a3528],[0xb5b3ae,0xe2a94f],
]);

// The play towers and the swing, under the pagoda roofs.
export const playground = new Map([
  [0x1d1f21,0x3a2b33],[0xa98a66,0xd9452f],[0x7d4033,0xffc83d],
  [0x5f8cc0,0x34549c],[0x4fae78,0xff7ba9],[0x2f8a4f,0xffb6d3],
  [0xd9c49c,0xe9b877],[0xc8322b,0xe2402c],[0x59605c,0x34549c],
  [0xa9b0b5,0xff7ba9],[0x7f868b,0xe2402c],[0x4f6b52,0xffc83d],
]);

function mats(g) {
  // Two mats and two halves, laid so no four corners meet.
  const lay = (x,y,w,h) => {
    const upright = h>w;
    g.fillStyle = '#c9cf7d';
    g.fillRect(x,y,w,h);
    g.fillStyle = '#b4bd66';
    for (let i=4; i<(upright ? h : w); i+=8)
      if (upright) g.fillRect(x,y+i,w,2);
      else g.fillRect(x+i,y,2,h);
    g.fillStyle = '#2f5a48';
    if (upright) for (const s of [0,w-14]) g.fillRect(x+s,y,14,h);
    else for (const s of [0,h-14]) g.fillRect(x,y+s,w,14);
    g.strokeStyle = '#2b2a22';
    g.lineWidth = 3;
    g.strokeRect(x,y,w,h);
  };
  lay(0,0,341,171);
  lay(341,0,171,341);
  lay(171,341,341,171);
  lay(0,171,171,341);
  lay(171,171,170,170);
}

function planks(g) {
  const tones = ['#e0a765','#d99c58','#e8b475','#d39350'];
  for (let i=0; i<8; i++) {
    g.fillStyle = tones[i*3%4];
    g.fillRect(0,i*64,512,64);
    g.fillStyle = '#5a3528';
    g.fillRect(0,i*64,512,3);
    g.fillRect((i*197)%512,i*64,3,64);
    g.fillStyle = '#b87a40';
    for (let j=0; j<3; j++) g.fillRect((i*131+j*173)%430,i*64+16+j*15,82,2);
  }
}

function screen(g) {
  g.fillStyle = '#fff8e2';
  g.fillRect(0,0,512,512);
  g.fillStyle = '#f4e6c4';
  g.fillRect(0,250,512,170);
  g.fillStyle = '#b97f4a';
  g.fillRect(0,420,512,92);
  g.fillStyle = '#5a3528';
  for (const x of [0,244,268,488]) g.fillRect(x,0,24,512);
  for (const y of [0,404,488]) g.fillRect(0,y,512,24);
  for (const x of [82,163,348,429]) g.fillRect(x-4,0,8,412);
  for (const y of [101,202,303]) g.fillRect(0,y-4,512,8);
}

// Hanging scrolls. The texture's height is the scroll's height.
function scroll(paint) {
  return g => {
    g.fillStyle = '#2f4c96';
    g.fillRect(0,0,512,512);
    g.fillStyle = '#ffc83d';
    g.fillRect(40,58,432,396);
    g.fillStyle = '#fff7e4';
    g.fillRect(52,66,408,380);
    g.save();
    g.beginPath();
    g.rect(52,66,408,380);
    g.clip();
    paint(g);
    g.restore();
    g.fillStyle = '#3a2b33';
    g.fillRect(0,0,512,18);
    g.fillRect(0,494,512,18);
  };
}

function disc(g,x,y,r,fill,line = '#1d1a2e') {
  g.beginPath();
  g.arc(x,y,r,0,2*Math.PI);
  g.fillStyle = fill;
  g.fill();
  if (!line) return;
  g.strokeStyle = line;
  g.lineWidth = 6;
  g.stroke();
}

function waves(g) {
  disc(g,330,170,74,'#e2402c',null);
  for (let row=0; row<5; row++) for (let i=-1; i<6; i++) {
    const x = 60+i*96+row%2*48, y = 300+row*40;
    for (const [r,color] of [[58,'#2f7fe0'],[42,'#fff7e4'],[28,'#2f7fe0'],[13,'#fff7e4']]) disc(g,x,y,r,color,r===58 ? '#1d3f86' : null);
  }
}

function moonRabbit(g) {
  g.fillStyle = '#26366e';
  g.fillRect(0,0,512,512);
  disc(g,256,240,140,'#ffe58a',null);
  const oval = (x,y,w,h,turn,fill) => {
    g.beginPath();
    g.ellipse(x,y,w,h,turn,0,2*Math.PI);
    g.fillStyle = fill;
    g.fill();
    g.strokeStyle = '#1d1a2e';
    g.lineWidth = 6;
    g.stroke();
  };
  oval(256,330,82,70,0,'#ffffff');
  oval(256,250,70,58,0,'#ffffff');
  for (const s of [-1,1]) {
    oval(256+s*72,268,22,58,-s*.2,'#d9d6e4');
    disc(g,256+s*28,250,12,'#1d1a2e',null);
    disc(g,256+s*28-4,245,4,'#ffffff',null);
    disc(g,256+s*46,272,9,'#ff9fb8',null);
  }
  disc(g,256,266,6,'#ff7ba0',null);
}

function branch(g) {
  g.strokeStyle = '#5a3528';
  g.lineWidth = 16;
  g.beginPath();
  g.moveTo(60,430);
  g.quadraticCurveTo(170,250,440,130);
  g.moveTo(210,280);
  g.quadraticCurveTo(240,190,220,110);
  g.stroke();
  for (const [x,y,r] of [[120,350,25],[200,290,30],[222,140,28],[290,215,33],[360,170,27],[410,140,30],[250,220,22],[160,210,22],[330,300,20]]) {
    for (let i=0; i<5; i++) disc(g,x+r*.75*Math.cos(i*1.257),y+r*.75*Math.sin(i*1.257),r*.55,'#ff9fc4','#c9487a');
    disc(g,x,y,r*.35,'#ffe58a',null);
  }
}

export function buildTatami({group:home,X,Z,panel,floors,walls,gallery,cushions},box,cylinder,batch) {
  home.name = 'tatami-home';
  const shoji = texture(screen), scrolls = [waves,moonRabbit,branch].map(paint => texture(scroll(paint)));
  floors([texture(mats),.37],[texture(planks),.5]);

  const beams = [], globes = [];
  const cedar = 0x5a3528, brass = 0xffc83d;
  let hung = 0;
  walls(({length,at,yaw,picture}) => {
    for (const [y,h] of [[.07,.14],[2.12,.1]]) beams.push([cedar,at(0,y),[length,h,.09],yaw]);
    for (const s of [-1,1]) beams.push([cedar,at(s*(length-.1)/2,1.1,.01),[.1,2.2,.09],yaw]);
    if (picture) {
      panel(scrolls[hung++%3],...at(0,1.44,.075),.74,1.12,yaw);
      for (const y of [.87,2.01]) beams.push([brass,at(0,y,.07),[.84,.045,.045],yaw]);
    } else if (length>=3.6) {
      const count = Math.floor((length-.4)/1.7);
      for (let i=0; i<count; i++) panel(shoji,...at((i-(count-1)/2)*1.7,1.1,.055),1.62,1.9,yaw);
    }
    if (length<1.3) return;
    for (const s of [-1,1]) {
      const reach = s*(length-.36)/2;
      globes.push([0xffe9b0,at(reach,1.72,.12),[.17,.26,.17]]);
      for (const y of [1.58,1.86]) globes.push([0x3a2b33,at(reach,y,.12),[.12,.03,.12]]);
    }
  });
  for (const [x,z] of gallery([scrolls[0],.99,1.5],[scrolls[1],.99,1.5],[scrolls[2],1.14,.67]))
    beams.push([brass,[x,2.63,z],[1.07,.05,.05]]);
  for (const [u,v,color] of cushions)
    beams.push([color,[X(u),.05,Z(v)],[.56,.05,.56],.05]);
  batch(home,box,beams);
  batch(home,cylinder,globes);
}
