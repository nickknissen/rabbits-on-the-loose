// The whole town as the world editor shows it where no pieces stand: the 2D map laid over a coarse grid of the ground,
// which scripts/build_relief.mjs writes.
import * as T from './three.module.min.js';

const version = new URL(import.meta.url).search;
const {terrainSampler,townX,townZ} = await import('./grounds.js'+version);

const step = 1200, piece = 4800;

// `stands` tells whether a piece of the town is drawn, by its name.
export async function openRelief({town, stands, shrink}) {
  const answer = await fetch(new URL('town/relief.json'+version,import.meta.url));
  if (!answer.ok) throw new Error('relief '+answer.status);
  const {west,north,nx,ny,z} = await answer.json(), [east,up,high] = rabbitHome.place;
  const heights = new Int16Array(Uint8Array.from(window.atob(z),c => c.charCodeAt(0)).buffer);
  const coarse = terrainSampler({west:west-east,north:north-up,step,nx,ny,z:Array.from(heights,value => value+high)});
  const heightAt = (u,v) => town.known(u,v) ? town.groundAt(u,v) : coarse(u,v);

  const vertices = [], uv = [], cells = [], {drawn,map} = town;
  for (let j=0; j<ny; j++) for (let i=0; i<nx; i++) {
    const e = west+i*step, n = north-j*step, u = townX(e), v = townZ(n), k = j*nx+i;
    // Just under what stands on it.
    vertices.push(u,heightAt(u,v)-.1,v);
    uv.push((u-map.west)/map.width,1-(v-map.north)/map.depth);
    if (i+1 === nx || j+1 === ny) continue;
    cells.push({name:Math.floor(e/piece)+'_'+Math.floor((n-step)/piece),corners:[k,k+nx,k+1,k+1,k+nx,k+nx+1],
      home:u>=drawn.west && townX(e+step)<=drawn.east && v>=drawn.north && townZ(n-step)<=drawn.south});
  }
  const geometry = new T.BufferGeometry();
  geometry.setAttribute('position',new T.Float32BufferAttribute(vertices,3));
  geometry.setAttribute('uv',new T.Float32BufferAttribute(uv,2));
  const mesh = new T.Mesh(geometry,new T.MeshBasicMaterial({color:0x93b36a,side:T.DoubleSide,
    polygonOffset:true,polygonOffsetFactor:2,polygonOffsetUnits:8}));
  mesh.frustumCulled = false;
  // The second layer has the map alone.
  mesh.layers.enable(1);

  let shown, wanted;
  return {
    mesh,heightAt,
    // Leaves out what is under the pieces that stand, unless the map is shown alone.
    fit(alone) {
      const out = new Set(alone ? [] : [...town.parts.keys()].filter(stands)), now = alone ? 'alone' : [...out].join();
      if (now === shown) return;
      shown = now;
      geometry.setIndex(cells.flatMap(({name,corners,home}) => !alone && (home || out.has(name)) ? [] : corners));
    },
    setStyle(id) {
      const picture = new Image();
      wanted = picture;
      picture.onload = () => {
        if (wanted !== picture) return;
        let source = picture;
        const small = Math.min(1,shrink/Math.max(picture.naturalWidth,picture.naturalHeight));
        if (small<1) {
          source = document.createElement('canvas');
          source.width = Math.round(picture.naturalWidth*small);
          source.height = Math.round(picture.naturalHeight*small);
          source.getContext('2d').drawImage(picture,0,0,source.width,source.height);
        }
        const texture = new T.CanvasTexture(source), {material} = mesh;
        texture.colorSpace = T.SRGBColorSpace;
        texture.anisotropy = 4;
        material.map?.dispose();
        Object.assign(material,{map:texture,needsUpdate:true}).color.setHex(0xffffff);
      };
      picture.src = new URL('town/map-'+id+'.webp',import.meta.url).href;
    },
  };
}
