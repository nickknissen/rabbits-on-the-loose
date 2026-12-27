import assert from 'node:assert/strict';
import {spawnSync} from 'node:child_process';
import test from 'node:test';
import {fileURLToPath} from 'node:url';
import {root} from './game.mjs';

const {issueFor} = await import(new URL('notes.js',root));
const script = fileURLToPath(new URL('../scripts/plot_notes.py',import.meta.url));
// The notes the script would draw. It needs nothing but Python and node for that.
function list(text, ...given) {
  const {status,stdout,stderr} = spawnSync('python3',[script,'--list',...given],{input:text,encoding:'utf8'});
  return {status,stderr,notes:stdout.split('\n').filter(Boolean)};
}
const view = {at:[10,-20.5],yaw:0,tilt:1.57,far:60,style:'regular'};
const note = {text:'Stone wall',what:'ground',at:[10,-20.5,0],view};
const issue = notes => new URL(issueFor(notes,{repository:'https://github.com/someone/game',site:'https://example.org/game/'}).href)
  .searchParams.get('body');

test('an issue gives the places and outlines of its notes', () => {
  const text = issue([note,{...note,text:'A bench\n\nas at inTown(1, 2)',at:[-3,4,2.7],more:[[5,-6.5,0],[7,8,0]]}]);
  const expected = ['1 Stone wall: (10, -20.5)','2 A bench as at inTown(1, 2): (-3, 4), (5, -6.5), (7, 8)'];
  assert.deepEqual(list(text,'-').notes,expected);
  assert.deepEqual(list(text.replaceAll('\n','\r\n'),'-').notes,expected);
});

test('a note at home comes out at its place in town', () => {
  const [east,north] = rabbitHome.place, spots = [[10,5],[-12,5],[-12,-7.5]].map(([e,n]) => [east/100+e,north/100+n]);
  const text = issue([{...note,at:[...spots[0],0],more:spots.slice(1).map(spot => [...spot,0])}]);
  assert.ok(text.includes('`by(10, -5)`'),text);
  assert.deepEqual(list(text,'-').notes,[`1 Stone wall: ${spots.map(spot => `(${spot.join(', ')})`).join(', ')}`]);
});

test('places come without an issue too, a note on each line', () => {
  assert.deepEqual(list('','inTown(1, 2), inTown(3,-4.5)\nand inTown(5, 6)').notes,['1 -: (1, 2), (3, -4.5)','2 -: (5, 6)']);
  assert.deepEqual(list(issue([note]),'-','inTown(1, 2)').notes,['1 Stone wall: (10, -20.5)','2 -: (1, 2)']);
});

test('a text without a place is an error', () => {
  const {status,stderr} = list('### Note 1\n\nnearby(1, 2)','-');
  assert.equal(status,1);
  assert.ok(stderr.includes('No note in -'),stderr);
});
