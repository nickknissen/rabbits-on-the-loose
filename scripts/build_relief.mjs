// Writes game/town/relief.json: the heights of the whole town in a coarse grid, for the world editor, which shows more
// of the town than it loads. Run it again when the terrain in game/town changes: node scripts/build_relief.mjs
import {readdir,readFile,writeFile} from 'node:fs/promises';

const town = new URL('../game/town/',import.meta.url);
// Centimetres, as in the pieces. Each has `every` steps of its own grid to one here.
const size = 4800, step = 1200, every = step/200, across = size/step;
const pieces = (await readdir(town)).flatMap(name => {
  const [,i,j] = name.match(/^(-?\d+)_(-?\d+)\.json$/) || [];
  return i === undefined ? [] : [{name,i:Number(i),j:Number(j)}];
});
const [left,right,low,high] = [Math.min(...pieces.map(({i}) => i)),Math.max(...pieces.map(({i}) => i))+1,
  Math.min(...pieces.map(({j}) => j)),Math.max(...pieces.map(({j}) => j))+1];
const nx = (right-left)*across+1, ny = (high-low)*across+1, z = new Int16Array(nx*ny);
for (const {name,i,j} of pieces) {
  const {terrain} = JSON.parse(await readFile(new URL(name,town),'utf8'));
  const heights = new Int16Array(Uint8Array.from(Buffer.from(terrain.z,'base64')).buffer);
  for (let a=0; a<=across; a++) for (let b=0; b<=across; b++)
    z[((high-j-1)*across+b)*nx+(i-left)*across+a] = heights[b*every*terrain.nx+a*every];
}
await writeFile(new URL('relief.json',town),JSON.stringify({west:left*size,north:high*size,step,nx,ny,
  z:Buffer.from(z.buffer).toString('base64')})+'\n');
