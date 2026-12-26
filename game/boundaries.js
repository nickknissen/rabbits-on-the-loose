import * as T from './three.module.min.js';

const {randomizer,texture} = await import('./shared.js'+new URL(import.meta.url).search);

// Each pattern repeats over three world units. The long wall runs share
// these materials, but each camera-sized section can still fade separately.
const pattern = paint => texture(g => paint(g,randomizer(97)));

function masonry(g,random) {
  g.fillStyle = '#473e34';
  g.fillRect(0,0,512,512);
  for (let j=0; j<8; j++) for (let i=0; i<4; i++) {
    const tone = 41+random()*25;
    for (const x of [128*i-64*(j%2),128*i-64*(j%2)+512]) {
      for (const [dy,h,shade] of [[1,62,-18],[1,56,13],[6,49,0]]) {
        g.fillStyle = 'hsl(35 12% '+(tone+shade)+'%)';
        g.beginPath();
        g.roundRect(x+2,j*64+dy,124,h,8);
        g.fill();
      }
    }
  }
  for (let k=0; k<8000; k++) {
    g.fillStyle = random()<.5 ? '#31241724' : '#ffffee26';
    g.fillRect(random()*512,random()*512,random()*5,random()*4);
  }
  for (let i=0; i<6; i++) {
    const x = 36+random()*440, y = Math.floor(random()*6)*64;
    for (let j=0; j<18; j++) {
      g.fillStyle = ['#49582b','#728631','#384e31'][j%3];
      g.beginPath();
      g.ellipse(x+Math.sin(j*.42)*11+(j%2)*14,y+j*6,7,12,j%2 ? -.65 : .65,0,Math.PI*2);
      g.fill();
    }
  }
}

function willow(g,random) {
  g.fillStyle = '#382316';
  g.fillRect(0,0,512,512);
  for (let j=0; j<32; j++) {
    const y = j*16;
    g.fillStyle = 'hsl(31 48% '+(34+random()*16)+'%)';
    g.fillRect(0,y,512,13);
    g.fillStyle = '#d6a960';
    g.fillRect(0,y,512,3);
    for (let i=j%2; i<8; i+=2) {
      g.fillStyle = '#57341b';
      g.fillRect(i*64+21,y-2,24,18);
      g.fillStyle = '#8b5933';
      g.fillRect(i*64+24,y-2,14,18);
    }
  }
}

function stakes(g,random) {
  g.fillStyle = '#311e17';
  g.fillRect(0,0,512,512);
  for (let i=0; i<12; i++) {
    const x=i*512/12;
    g.fillStyle = 'hsl(26 49% '+(25+random()*20)+'%)';
    g.fillRect(x,0,40,512);
    g.fillStyle = '#eec37b66';
    g.fillRect(x+3,0,5,512);
    for (let j=0; j<15; j++) {
      g.fillStyle = '#32170550';
      g.fillRect(x+random()*39,random()*512,2,random()*100);
    }
  }
  for (const y of [65,405]) {
    g.fillStyle = '#3a241c';
    g.fillRect(0,y,512,33);
    g.fillStyle = '#98633d';
    g.fillRect(0,y,512,26);
    g.fillStyle = '#32252a';
    for (let x=32; x<512; x+=64) g.fillRect(x,y+8,8,8);
  }
}

function thorns(g,random) {
  g.fillStyle = '#304127';
  g.fillRect(0,0,512,512);
  for (let j=0; j<1800; j++) {
    g.fillStyle = ['#58702e','#728838','#4b602a','#334327'][j%4];
    g.beginPath();
    g.ellipse(random()*512,random()*512,8,17,random()*Math.PI,0,Math.PI*2);
    g.fill();
  }
  for (let j=0; j<30; j++) {
    const x=random()*512, y=random()*512;
    g.strokeStyle = '#533524';
    g.lineWidth = 3;
    g.beginPath();
    g.moveTo(x,y); g.lineTo(x+26,y-28); g.lineTo(x+28,y-65);
    g.moveTo(x+26,y-28); g.lineTo(x+41,y-35);
    g.stroke();
    g.fillStyle = '#ce4531';
    g.beginPath(); g.arc(x+28,y-65,6,0,Math.PI*2); g.fill();
  }
}

export function villageBoundaries() {
  const materials = {wall:pattern(masonry),willow:pattern(willow),palisade:pattern(stakes),thorn:pattern(thorns)};
  return (rows,run) => {
    const [x,,z] = rows[0][4];
    const distance = Math.hypot(x-65,z-72);
    const kind = distance>105 ? 'thorn' : distance<25 && run%2 ? 'willow'
      : run%5===1 ? 'palisade' : 'wall';
    const positions = [], uv = [];
    function tri(a,b,c) {
      for (const p of [a,b,c]) {
        positions.push(p[0],p[1],p[2]);
        uv.push(p[3]/3,p[4]/3);
      }
    }
    const quad = (a,b,c,d) => { tri(a,b,c); tri(a,c,d); };
    let length = 0;
    const sections = rows.map((row,i) => {
      if (i) length+=Math.hypot(row[4][0]-rows[i-1][4][0],row[4][2]-rows[i-1][4][2]);
      const low = (row[0][1]+row[8][1])/2;
      if (kind==='thorn') return row.map((p,j) => [...p,length,p[1]-low+j*.07]);
      const top = row[4][1];
      const side = (p,y) => [p[0],y,p[2],length,y-low];
      return [side(row[0],row[0][1]),side(row[0],top),side(row[8],top),side(row[8],row[8][1])];
    });
    const across = (p,v) => [...p.slice(0,4),v];
    for (let i=1; i<sections.length; i++) {
      const a=sections[i-1], b=sections[i];
      for (let j=1; j<a.length; j++) {
        if (j===2 && kind!=='thorn')
          quad(across(a[1],0),across(b[1],0),across(b[2],1),across(a[2],1));
        else quad(a[j-1],b[j-1],b[j],a[j]);
      }
    }
    for (const row of [sections[0],sections.at(-1)]) {
      const end = row.map((p,i) => [...p.slice(0,3),i/(row.length-1),p[4]]);
      for (let i=2; i<end.length; i++) tri(end[0],end[i-1],end[i]);
    }
    // Crenellations run along one lip, leaving the measured landing clear.
    if (kind==='wall') {
      let i=1;
      function lip(t,inner,up) {
        while (i<sections.length-1 && sections[i][1][3]<t) i++;
        const a=sections[i-1], b=sections[i];
        const f=(t-a[1][3])/(b[1][3]-a[1][3] || 1);
        const point = row => row[1].slice(0,3).map((v,j) => v+inner*(row[2][j]-v));
        const p=point(a), q=point(b);
        return [p[0]+(q[0]-p[0])*f,p[1]+(q[1]-p[1])*f+up,p[2]+(q[2]-p[2])*f,t,up+inner];
      }
      for (let t=.1; t+.56<length; t+=1.24) {
        const face = u => [lip(u,0,-.06),lip(u,0,.3),lip(u,.28,.3),lip(u,.28,-.06)];
        const a=face(t), b=face(t+.56);
        for (let j=0; j<3; j++) quad(a[j],b[j],b[j+1],a[j+1]);
        for (const edge of [a,b]) quad(...edge.map((p,j) =>
          [...p.slice(0,3),j<2 ? 0 : .38,j===1 || j===2 ? .35 : 0]));
      }
    }
    const geo = new T.BufferGeometry();
    geo.setAttribute('position',new T.Float32BufferAttribute(positions,3));
    geo.setAttribute('uv',new T.Float32BufferAttribute(uv,2));
    geo.computeVertexNormals();
    const mesh = new T.Mesh(geo,materials[kind]);
    mesh.name = 'boundary-'+kind;
    mesh.castShadow = mesh.receiveShadow = true;
    return mesh;
  };
}
