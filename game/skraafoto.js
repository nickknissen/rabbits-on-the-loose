// Danish oblique aerial photos (skråfoto) under the world editor, from the API of Dataforsyningen, which asks for a key.
// A photo comes with where its camera was, so the world is drawn through that camera and lies exactly over the photo.
// https://github.com/Klimadatastyrelsen/skraafoto_stac_public

const api = 'https://api.dataforsyningen.dk/rest/skraafoto_api/v2';
export const directions = {north:'Nord',east:'Øst',south:'Syd',west:'Vest',nadir:'Lodret'};

// Degrees east and north from metres in UTM 32, by Krüger's series.
export function toDegrees([east,north]) {
  const f = 1/298.257222101, n = f/(2-f), radius = .9996*6378137/(1+n)*(1+n*n/4+n**4/64);
  const xi = north/radius, eta = (east-500000)/radius;
  let a = xi, b = eta;
  [n/2-2*n*n/3+37*n**3/96,n*n/48+n**3/15,17*n**3/480].forEach((beta,i) => {
    const k = 2*(i+1);
    a -= beta*Math.sin(k*xi)*Math.cosh(k*eta);
    b -= beta*Math.cos(k*xi)*Math.sinh(k*eta);
  });
  const chi = Math.asin(Math.sin(a)/Math.cosh(b));
  const latitude = [2*n-2*n*n/3-2*n**3,7*n*n/3-8*n**3/5,56*n**3/15]
    .reduce((sum,delta,i) => sum+delta*Math.sin(2*(i+1)*chi),chi);
  return [9+Math.atan2(Math.sinh(b),Math.cos(a))*180/Math.PI,latitude*180/Math.PI];
}

// What is used of an item from the API. `turn` has the camera's right, up and back as rows, by east, north and up.
export function readItem({properties:p,assets}) {
  const inner = p['pers:interior_orientation'], [pixel] = inner.pixel_spacing, turn = p['pers:rotation_matrix'];
  return {direction:p.direction,year:p.datetime.slice(0,4),href:assets.data.href,gsd:p.gsd,at:p['pers:perspective_center'],
    turn:[turn.slice(0,3),turn.slice(3,6),turn.slice(6,9)],
    size:inner.sensor_array_dimensions,focal:inner.focal_length/pixel,
    shift:inner.principal_point_offset.map(offset => offset/pixel)};
}
// The pixel of a photo, from its top left corner, that shows a point in metres east, north and up.
export function pixelOf({at,turn,size,focal,shift}, point) {
  const [right,up,back] = turn.map(row => row.reduce((sum,value,i) => sum+value*(point[i]-at[i]),0));
  return [size[0]/2-focal*right/back+shift[0],size[1]/2+focal*up/back-shift[1]];
}
// The photo in a direction with the point nearest to its middle, of those that show it at least `margin` pixels inside.
export function choosePhoto(photos, direction, point, margin = 0) {
  let best = null, least = Infinity;
  for (const photo of photos) {
    if (photo.direction !== direction) continue;
    const pixel = pixelOf(photo,point);
    if (pixel.some((value,i) => value<margin || value>photo.size[i]-margin)) continue;
    const off = Math.hypot(pixel[0]-photo.size[0]/2,pixel[1]-photo.size[1]/2);
    if (off<least) [best,least] = [photo,off];
  }
  return best;
}

// The tiles of a photo's TIFF, for each size it comes in, from the beginning of the file.
export function readTiff(buffer) {
  const data = new DataView(buffer);
  if (data.getUint32(0) !== 0x49492a00) throw new Error('not a TIFF this can read');
  const levels = [];
  for (let at = data.getUint32(4,true); at; at = data.getUint32(at+2+12*data.getUint16(at,true),true)) {
    const tags = new Map();
    for (let i=0; i<data.getUint16(at,true); i++) {
      const entry = at+2+12*i, bytes = {1:1,3:2,4:4,7:1}[data.getUint16(entry+2,true)], count = data.getUint32(entry+4,true);
      if (!bytes) continue;
      const from = bytes*count>4 ? data.getUint32(entry+8,true) : entry+8;
      tags.set(data.getUint16(entry,true),() => Array.from({length:count},(_,k) => bytes === 1 ? data.getUint8(from+k)
        : bytes === 2 ? data.getUint16(from+2*k,true) : data.getUint32(from+4*k,true)));
    }
    const [width,height,compression,side,offsets,lengths,tables] = [256,257,259,322,324,325,347].map(tag => tags.get(tag)?.());
    if (compression?.[0] !== 7 || !tables) throw new Error('not a TIFF of JPEGs');
    levels.push({width:width[0],height:height[0],side:side[0],across:Math.ceil(width[0]/side[0]),offsets,lengths,
      tables:Uint8Array.from(tables)});
  }
  return levels;
}

const bytes = async (href, from, length, signal) => {
  // The photos themselves need no key, so it is not sent there.
  const answer = await fetch(href,{headers:{Range:`bytes=${from}-${from+length-1}`},signal});
  if (answer.status !== 206) throw new Error('photo '+answer.status);
  return answer.arrayBuffer();
};

export async function findPhotos(key, point) {
  const ask = async (path, options) => {
    const answer = await fetch(api+path,{...options,headers:{token:key,...options?.headers}});
    if (!answer.ok) throw Object.assign(new Error('skråfoto '+answer.status),{refused:[401,403].includes(answer.status)});
    return answer.json();
  };
  const years = (await ask('/collections')).collections.map(({id}) => id).filter(id => /^skraafotos\d+$/.test(id)).sort().reverse();
  // Not every year has every place.
  for (const year of years) {
    const {features} = await ask('/search',{method:'POST',headers:{'Content-Type':'application/json'},
      body:JSON.stringify({collections:[year],limit:100,intersects:{type:'Point',coordinates:toDegrees(point)}})});
    if (features.length) return features.map(readItem);
  }
  return [];
}

// Shows photos in `frame`, which covers the canvas. `middle` is the middle of the town in metres east and north in
// UTM 32, and the height the town's heights count from. `say` is told what is on its way or wrong, and '' when all is well.
export function openSkraafoto({camera,frame,key,middle,say}) {
  const sheet = document.createElement('div'), tiles = new Map();
  frame.replaceChildren(sheet);
  let photos = [], photo = null, levels = null, direction = null, searched = null, busy = false, job = null, seen = null;
  const inWorld = metres => {
    const [e,n,up] = metres.map((value,i) => (value-middle[i])*100-rabbitHome.place[i]*(i === 2 ? -1 : 1));
    return [75+e*.0136,up*.0136,68.2-n*.0136];
  };
  function clear() {
    job?.abort();
    for (const image of tiles.values()) URL.revokeObjectURL(image.src);
    tiles.clear();
    sheet.replaceChildren();
    levels = photo = null;
  }
  async function show(next) {
    clear();
    photo = next;
    job = new AbortController();
    const {signal} = job;
    say('Henter skråfoto …');
    try {
      const read = readTiff(await bytes(next.href,0,131072,signal));
      if (signal.aborted) return;
      levels = read;
      say('');
    } catch (error) {
      if (!signal.aborted) say('Billedet kunne ikke hentes.');
    }
  }
  async function search(point) {
    if (busy || searched && Math.hypot(point[0]-searched[0],point[1]-searched[1])<50) return;
    busy = true;
    searched = point;
    say('Leder efter skråfotos …');
    try {
      photos = await findPhotos(key,point);
      say(choosePhoto(photos,direction,point) ? '' : 'Der er ingen skråfotos her fra den side.');
    } catch (error) {
      say(error.refused ? 'Nøglen blev afvist af Dataforsyningen.' : 'Dataforsyningen svarer ikke.');
    }
    busy = false;
  }
  async function load(level, column, row, name, {signal}) {
    const {side,across,offsets,lengths,tables,width} = levels[level], i = row*across+column, image = document.createElement('img');
    tiles.set(name,image);
    image.alt = '';
    const size = side*levels[0].width/width;
    image.style.cssText = `left:${column*size}px;top:${row*size}px;width:${size+1}px;height:${size+1}px;z-index:${-level}`;
    try {
      // A tile leaves out what is the same for all: the tables go in after its first marker.
      const tile = new Uint8Array(await bytes(photo.href,offsets[i],lengths[i],signal));
      if (signal.aborted || tiles.get(name) !== image) return;
      image.src = URL.createObjectURL(new Blob([tables.subarray(0,-2),tile.subarray(2)],{type:'image/jpeg'}));
      sheet.append(image);
    } catch (error) {
      // Asked for again while it is in sight.
      if (!signal.aborted) setTimeout(() => { if (tiles.get(name) === image) tiles.delete(name); },4000);
    }
  }
  // Places the camera where a photo of `spot`, in metres from the middle of the town, was taken, and lays the photo
  // under it with that place in the middle. False while there is no photo to look through.
  function look(spot, metresPerPixel, w, h) {
    if (!direction) return false;
    const here = spot.map((value,i) => value+middle[i]);
    const inside = photo && pixelOf(photo,here).every((value,i) => value>600 && value<photo.size[i]-600);
    if (!inside || photo.direction !== direction) {
      const next = choosePhoto(photos,direction,here,600) || choosePhoto(photos,direction,here);
      if (next && next !== photo) show(next);
      else if (!next) search(here);
    }
    if (!photo) return false;
    const {size,focal,shift,at,turn} = photo, [column,row] = pixelOf(photo,here);
    // Pixels of the photo to one on the screen.
    const scale = metresPerPixel/photo.gsd, left = column-w*scale/2, top = row-h*scale/2;
    const [u,y,v] = inWorld(at), [ground,high,depth] = inWorld(here), [,up,back] = turn, far = Math.hypot(u-ground,y-high,v-depth);
    camera.position.set(u,y,v);
    camera.up.set(up[0],up[2],-up[1]);
    camera.lookAt(u-back[0],y-back[2],v+back[1]);
    Object.assign(camera,{fov:Math.atan(size[1]/2/focal)*360/Math.PI,aspect:size[0]/size[1],
      near:Math.max(1,far*.3),far:far*3});
    camera.setViewOffset(size[0],size[1],left-shift[0],top+shift[1],w*scale,h*scale);
    seen = {scale,left,top,w,h};
    return true;
  }
  // Moves the photo to where `look` last placed the camera, and asks for what is in sight of it.
  function draw() {
    if (!photo || !seen) return;
    const {scale,left,top,w,h} = seen;
    sheet.style.transform = `scale(${1/scale}) translate(${-left}px,${-top}px)`;
    if (!levels) return;
    const level = Math.max(0,Math.min(levels.length-1,Math.floor(Math.log2(scale/devicePixelRatio)+.3)));
    const wanted = new Set();
    // The next smaller size lies under it until it is here.
    for (const l of new Set([Math.min(levels.length-1,level+2),level])) {
      const {side,across,width,height} = levels[l], step = side*levels[0].width/width;
      for (let i=Math.max(0,Math.floor(left/step)); i<across && i*step<left+w*scale; i++)
        for (let j=Math.max(0,Math.floor(top/step)); j*side<height && j*step<top+h*scale; j++) {
          const name = l+'/'+i+'/'+j;
          wanted.add(name);
          if (!tiles.has(name)) load(l,i,j,name,job);
        }
    }
    for (const [name,image] of tiles) if (!wanted.has(name)) {
      URL.revokeObjectURL(image.src);
      image.remove();
      tiles.delete(name);
    }
  }
  return {
    look,
    draw,
    // One of `directions`, or null for the world alone.
    choose(next) {
      direction = next;
      searched = null;
      frame.hidden = !next;
      if (next) return;
      clear();
      say('');
    },
    // Which way is up in the photos, as the camera's yaw.
    get yaw() {
      const up = photo?.turn[1];
      return up ? Math.atan2(-up[0],up[1]) : {east:-Math.PI/2,south:Math.PI,west:Math.PI/2}[direction] || 0;
    },
    get showing() { return photo && direction ? {direction:photo.direction,year:photo.year} : null; },
  };
}
