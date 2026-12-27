import assert from 'node:assert/strict';
import test from 'node:test';
import {root,inMetres} from './game.mjs';

const {townSpot,viewQuery,readView,issueFor} = await import(new URL('notes.js',root));
const {toDegrees,pixelOf,choosePhoto,readTiff} = await import(new URL('skraafoto.js',root));

const site = {repository:'https://github.com/someone/game',site:'https://example.org/game/'};
const view = {at:[10,20,3],yaw:1,pitch:.1,zoom:1.5,style:'moon'};
const note = more => ({text:'A bench here',what:'ground',at:[10,20,0],view,...more});
const read = href => Object.fromEntries(new URL(href).searchParams);
const near = (a, b, by) => a.forEach((value,i) => assert.ok(Math.abs(value-b[i])<by,`${a} is not ${b}`));

test('a place in town comes back from the game\'s units', () => near(townSpot(inMetres([-33,-82.5])),[-33,-82.5],1e-6));

test('a link leads back to its view', () => {
  assert.deepEqual(readView(viewQuery(view,[11,21,0])),{style:'moon',mark:[11,21,0],
    view:{at:[10,20,3],yaw:1,pitch:.1,zoom:1.5}});
  assert.deepEqual(readView('?editor&at=1,x,2'),{style:null,mark:null,view:null});
});

test('an issue says what is where, in which file, and links to it', () => {
  const {title,body,labels} = read(issueFor([note()],site).href);
  assert.equal(title,'World: A bench here');
  assert.equal(labels,'ready-for-agent');
  for (const part of ['A bench here','`inTown(10, 20)`','`game/town/0_0.json`, near [1000, 2000]',
    'https://example.org/game/?editor&style=moon&at=10,20,3']) assert.ok(body.includes(part),part);
});

test('a note at home points to the script that writes the home', () => {
  const [east,north] = rabbitHome.place, at = [east/100-10,north/100+5,0];
  const {body} = read(issueFor([note({at})],site).href);
  assert.ok(body.includes('`by(-10, -5)` in `game/home/home.js`') && body.includes('scripts/build_home.py'),body);
});

test('a line or an area has all its points', () => {
  const {body} = read(issueFor([note({more:[[12,20,0],[12,25,0]]})],site).href);
  assert.ok(body.includes('`inTown(12, 20)`, `inTown(12, 25)`'),body);
});

test('what does not fit in one address waits for the next issue', () => {
  const long = Array.from({length:4},() => note({text:'æ'.repeat(1000),more:Array(19).fill([-123.4,-123.4,0])}));
  const {href,count} = issueFor(long,site);
  assert.equal(count,1);
  assert.ok(href.length<8192,String(href.length));
  assert.equal(issueFor([note(),note(),note()],site).count,3);
});

test('UTM 32 becomes degrees', () => {
  near(toDegrees([500000,6200000]),[9,55.9453750028629],1e-7);
  near(toDegrees([720000,6175000]),[12.498584762501926,55.67087954909986],1e-7);
});

// Looks north and down at 45 degrees from 1000 metres up.
const s = Math.SQRT1_2;
const photo = {direction:'north',at:[0,-1000,1000],turn:[[1,0,0],[0,s,s],[0,-s,s]],size:[1000,800],focal:1000,shift:[10,20]};
test('a photo shows a point where its camera saw it', () => {
  near(pixelOf(photo,[0,0,0]),[510,380],1e-9);
  const [east,,] = pixelOf(photo,[50,0,0]), [,north] = pixelOf(photo,[0,50,0]), [,high] = pixelOf(photo,[0,0,50]);
  assert.ok(east>510 && north<380 && high<380);
});
test('the photo with the point nearest to its middle is chosen', () => {
  const other = {...photo,at:[200,-1000,1000]}, away = {...photo,at:[9000,0,1000]};
  assert.equal(choosePhoto([other,away,photo],'north',[0,0,0]),photo);
  assert.equal(choosePhoto([photo],'south',[0,0,0]),null);
  assert.equal(choosePhoto([away],'north',[0,0,0]),null);
});

test('the tiles are found in a TIFF', () => {
  const data = new DataView(new ArrayBuffer(200)), entries = [[256,3,1,1024],[257,3,1,512],[259,3,1,7],[322,3,1,512],
    [324,4,2,120],[325,4,2,128],[347,7,4,0x04030201]];
  data.setUint32(0,0x49492a00);
  data.setUint32(4,8,true);
  data.setUint16(8,entries.length,true);
  entries.forEach(([tag,type,count,value],i) => {
    data.setUint16(10+12*i,tag,true);
    data.setUint16(12+12*i,type,true);
    data.setUint32(14+12*i,count,true);
    data.setUint32(18+12*i,value,true);
  });
  [5000,6000,70,80].forEach((value,i) => data.setUint32(120+4*i,value,true));
  assert.deepEqual(readTiff(data.buffer),[{width:1024,height:512,side:512,across:2,offsets:[5000,6000],lengths:[70,80],
    tables:Uint8Array.of(1,2,3,4)}]);
  assert.throws(() => readTiff(new ArrayBuffer(8)));
});
