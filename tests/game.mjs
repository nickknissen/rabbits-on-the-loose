// The rabbit game's world and movement rules without a browser.
// levels.js, movement.js and wardrobe.js are plain scripts, so importing this makes their names global, to read and to set.
import {readFile} from 'node:fs/promises';
import {setImmediate} from 'node:timers/promises';
import vm from 'node:vm';

export const root = new URL('../game/',import.meta.url);
const json = async url => JSON.parse(await readFile(url,'utf8'));
export const load = name => json(new URL(name,root));

globalThis.window = globalThis;
globalThis.fetch = async url => ({ok:true,json:() => json(url)});
for (const url of [new URL('home/home.js',root),new URL('levels.js',root),new URL('movement.js',root),
  new URL('wardrobe.js',root)])
  vm.runInThisContext(await readFile(url,'utf8'),{filename:url.pathname});

const {loadWorld,styles} = await import(new URL('world.js',root));
export const files = await loadWorld();
export const neighborhood = files.data;
buildGrid(files);

export function useStyle(id) {
  adoptStyle(styles.find(style => style.id === id));
  stand(home.slice());
}

export function stand(point, height = 0) {
  position = point;
  elevation = height;
  velocity = 0;
  leaping = false;
}

// Waits until the town has loaded where a point is, or with `around` also everywhere near it.
export async function arrive(point, around = false) {
  const waiting = () => !cell(point) || around && [...town.parts.values()].some(part => !part.data);
  pages.follow(point);
  for (const end=performance.now()+20000; waiting() && performance.now()<end; pages.follow(point)) await setImmediate();
  if (waiting()) throw new Error(`no town at ${point}`);
  // Each call adds one piece to the grid.
  if (around) for (let i=0; i<12; i++) pages.follow(point);
}

// From metres east and north of the middle of the town, as in landmarks.js.
export const inMetres = ([east,north]) => inTown(east,north);
// From centimetres east and north of the house, as in the home's files.
export const spot = ([east,north]) => [75+east*.0136,68.2-north*.0136];
export const centre = i => [west+(i%columns)/resolution,north+Math.floor(i/columns)/resolution];
export const inTheAir = () => velocity || elevation>floorAt(position);

// Marks every grid cell the rabbit can walk to from the cage without jumping.
export function flood() {
  const seen = new Uint8Array(floors.length), queue = [cell(home)];
  seen[queue[0]] = 1;
  for (const i of queue) for (const step of [1,-1,columns,-columns]) {
    const next = i+step;
    if (seen[next] || !(floors[next]<=floors[i]+.04)) continue;
    seen[next] = 1;
    queue.push(next);
  }
  return seen;
}

// The carrots and deliveries of the home's levels that are out of reach. Carrots on the ground have to be
// within walking distance, and one hop from there has to reach the others.
export function stuckLevels(style) {
  const seen = flood(), onFoot = p => walkable[cell(p)] && seen[cell(p)];
  function around([u,v], reach, check) {
    for (let far=1; far<=reach; far++) for (let k=0; k<16; k++) {
      const from = [u+far*Math.cos(k*Math.PI/8),v+far*Math.sin(k*Math.PI/8)];
      if (onFoot(from) && check(from)) return true;
    }
    return false;
  }
  const hop = ([u,v,up]) => from => {
    stand(from);
    takeOff();
    for (let n=0; n<300 && inTheAir(); n++) {
      const far = Math.hypot(u-position[0],v-position[1]);
      moveRabbit(u-position[0],v-position[1],Math.min(far,5.5/60),1/60);
      if (far<1.25 && Math.abs(terrainAt(...position)+elevation-terrainAt(u,v)-up)<1.25) return true;
    }
    return false;
  };
  // Without 3D the raised ones are picked from the ground up to 5 units away.
  const reachable = point => point[2] ? around(point,8,hop(point)) && around(point,4,() => true) : onFoot(point);
  return levelSets[style].filter(stage => !stage.start).flatMap(({name,points,delivery}) => [
    ...points.filter(point => !reachable(point)).map(point => `${name}: ${point}`),
    ...delivery && !onFoot(delivery.point) ? [`${name}: ${delivery.place}`] : [],
  ]);
}

// Every stretch of a line, by its ends, its middle, its length and the direction across it from either side.
export function stretches(line) {
  return line.slice(1).flatMap((end,i) => {
    const a = spot(line[i]), b = spot(end), length = Math.hypot(b[0]-a[0],b[1]-a[1]);
    return [-1,1].map(side => ({length,end,middle:[(a[0]+b[0])/2,(a[1]+b[1])/2],
      across:[-(b[1]-a[1])/length*side,(b[0]-a[0])/length*side]}));
  });
}
// How far past the middle of a stretch the rabbit is.
export const beyond = ({middle,across}) => (position[0]-middle[0])*across[0]+(position[1]-middle[1])*across[1];
export const before = ({middle,across}, back) => [middle[0]-across[0]*back,middle[1]-across[1]*back];
