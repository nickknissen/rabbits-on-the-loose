import * as T from './three.module.min.js';

const {glowing,randomizer,texture} = await import('./shared.js'+new URL(import.meta.url).search);

// Oak cabinets, upholstery in crimson.
export const finishes = new Map([
  [0xf6f4f0,0xe6c398],[0xf1efe9,0x985830],[0xece9e2,0xa56432],
  [0xeeedea,0x8e5028],[0x9b8579,0x91512a],[0x7b8a7e,0x7c4527],
  [0x42594f,0x882338],[0x4a6258,0xaa3645],[0x4a4544,0x702637],
  [0x1d1e20,0x453222],[0x1c1c1e,0x704022],[0xb5b3ae,0xad722f],
]);

// The play towers and the swing outside.
export const playground = new Map([
  [0x1d1f21,0x714124],[0xa98a66,0x77411e],[0x7d4033,0xa26730],
  [0x5f8cc0,0x922334],[0x4fae78,0xbb7641],[0x2f8a4f,0xe5bd73],
  [0xd9c49c,0x965b30],[0xc8322b,0x74411e],[0x59605c,0x922334],
  [0xa9b0b5,0xb67239],[0x7f868b,0x77411e],[0x4f6b52,0xa26730],
]);

function paving(stone) {
  return texture(g => {
    const random = randomizer(41,48271);
    const w = stone ? 128 : 256, h = stone ? 512/6 : 32;
    g.fillStyle = stone ? '#544538' : '#432417';
    g.fillRect(0,0,512,512);
    for (let row=0; row<512/h-.01; row++) {
      for (let col=0; col<512/w; col++) {
        const x = col*w-row%2*w/2, y = row*h;
        const light = 39+random()*15;
        for (const left of x<0 ? [x,x+512] : [x]) {
          g.fillStyle = stone ? `hsl(32 15% ${light+10}%)` : `hsl(27 49% ${light}%)`;
          g.beginPath();
          g.roundRect(left+1,y+1,w-2,h-2,stone ? 6 : 1);
          g.fill();
          g.fillStyle = '#ffdfab66';
          g.fillRect(left+5,y+2,w-10,2);
          for (let i=0;i<60;i++) {
            g.fillStyle = i%2 ? '#3d20141f' : '#ffebc51c';
            const len = random()*(stone ? 8 : 94);
            g.fillRect(left+3+random()*(w-len-6),y+3+random()*(h-7),len,1.5);
          }
        }
      }
    }
  });
}

function tapestry(crest) {
  return texture(g => {
    g.fillStyle = '#982039';
    g.fillRect(0,0,512,512);
    g.strokeStyle = '#ffce67';
    for (const margin of [9,42,50]) {
      g.lineWidth = margin===42 ? 7 : 3;
      g.strokeRect(margin,margin,512-2*margin,512-2*margin);
    }
    function diamond(x,y,r,color) {
      g.save(); g.translate(x,y); g.rotate(Math.PI/4);
      g.fillStyle = color; g.fillRect(-r,-r,r*2,r*2); g.restore();
    }
    for (let side=0;side<4;side++) {
      for (let x=32;x<512;x+=32) diamond(x,25,7,'#ffd56d');
      g.translate(512,0); g.rotate(Math.PI/2);
    }
    for (const x of [92,420]) for (const y of [92,420]) diamond(x,y,16,'#ffd56d');
    diamond(256,256,141,'#ffd56d');
    diamond(256,256,133,'#16494c');
    if (crest) {
      const oval = (x,y,w,h,angle,color) => {
        g.fillStyle=color; g.beginPath(); g.ellipse(x,y,w,h,angle,0,Math.PI*2); g.fill();
      };
      for (const dir of [-1,1]) {
        oval(256+dir*37,210,21,78,dir*.25,'#ffecbb');
        oval(256+dir*39,205,10,57,dir*.25,'#d58052');
      }
      oval(256,294,85,66,0,'#ffecbb');
      for (const x of [220,292]) oval(x,288,8,11,0,'#381e16');
      diamond(256,316,9,'#902435');
    } else {
      for (let r=110;r>0;r-=22) diamond(256,256,r,r%44 ? '#ffce67' : '#982039');
    }
    g.fillStyle='#ffefc411';
    for (let y=0;y<512;y+=4) g.fillRect(0,y,512,2);
  });
}

export function buildHall({group:hall,X,Z,panel,floors,walls,gallery,rugs},box,cylinder,batch) {
  hall.name = 'medieval-hall';
  const rug = tapestry(false), crest = tapestry(true);
  floors([paving(false),.4],[paving(true),.4]);
  for (const [u,v,w,h] of rugs) {
    panel(rug,X(u),.04,Z(v),w,h,0,true);
  }

  const beams = [], fittings = [], flames = [];
  const oak = 0x633418, iron = 0x322323, brass = 0xe59a38;
  walls(({length,at,yaw,picture}) => {
    for (const y of [.14,.86,2.15]) beams.push([oak,at(0,y),[length,.12,.15],yaw]);
    const spans = picture ? 1 : Math.ceil(length/2.1);
    for (let i=0;i<=spans;i++) {
      const offset = (length-.14)*(i/spans-.5);
      beams.push([oak,at(offset,1.12,.02),[.135,2.24,.13],yaw]);
      for (const y of [.27,2]) beams.push([iron,at(offset,y,.025),[.145,.052,.145],yaw]);
      if (length<1.3 || i!==0 && i!==spans) continue;
      beams.push([iron,at(offset,1.4,.15),[.07,.06,.24],yaw]);
      fittings.push([brass,at(offset,1.45,.24),[.19,.06,.19]]);
      fittings.push([0xffdb91,at(offset,1.57,.24),[.08,.2,.08]]);
      flames.push([0xffcc45,at(offset,1.74,.24),[.055,.16,.055]]);
    }
    if (picture) {
      panel(crest,...at(0,1.49,.12),.76,1.08,yaw);
      beams.push([brass,at(0,2.05,.12),[.91,.042,.042],yaw]);
    }
  });
  for (const [x,z] of gallery([crest,.99,1.53],[crest,.99,1.53],[rug,1.14,.67]))
    beams.push([brass,[x,2.65,z],[1.07,.05,.05]]);
  batch(hall,box,beams);
  batch(hall,cylinder,fittings);
  glowing(hall,'candle-flames',batch,new T.ConeGeometry(1,1,6),flames);
}
