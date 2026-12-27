import assert from 'node:assert/strict';
import {spawnSync} from 'node:child_process';
import test from 'node:test';
import {fileURLToPath} from 'node:url';
import {root} from './game.mjs';

const {issueFor} = await import(new URL('notes.js',root));
const script = fileURLToPath(new URL('../scripts/take_pictures.py',import.meta.url));
// The views the script would take pictures of. It needs no browser for that.
function list(text, ...given) {
  const {status,stdout,stderr} = spawnSync('python3',[script,'--list',...given],{input:text,encoding:'utf8'});
  return {status,stderr,views:stdout.split('\n').filter(Boolean)};
}
const view = {at:[10,-20.5],yaw:0,tilt:1.57,far:60,style:'moon'}, square = 'moon_10,-20.5_0,1.57,60 ?editor&style=moon&at=10,-20.5&look=0,1.57,60';
const note = {text:'A bench here',what:'ground',at:[10,20,0],view};
const issue = notes => new URL(issueFor(notes,{repository:'https://github.com/someone/game',site:'https://example.org/game/'}).href)
  .searchParams.get('body');

test('an issue gives each view in it once', () => {
  const text = issue([note,{...note,at:[11,20,0]},{...note,view:{...view,style:'manga'}}]);
  const expected = [square,square.replaceAll('moon','manga')];
  assert.deepEqual(list(text,'-').views,expected);
  assert.deepEqual(list(text.replaceAll('&','&amp;'),'-').views,expected);
});

test('views come from addresses too, and in another style', () => {
  const old = 'http://localhost:8000/?editor&at=1,2,3';
  assert.deepEqual(list('',old).views,['regular_1,2,3 ?editor&style=regular&at=1,2,3']);
  assert.deepEqual(list(issue([note]),'-',old,'--style','medieval').views,
    [square.replaceAll('moon','medieval'),'medieval_1,2,3 ?editor&style=medieval&at=1,2,3']);
});

test('what is not a view is an error', () => {
  for (const wrong of ['https://example.org/?editor','?editor&at=1,x','?editor&at=1,2&look=1','?editor&at=1,2&style=../x']) {
    const {status,stderr} = list('',wrong);
    assert.equal(status,1,wrong);
    assert.ok(stderr.includes(wrong),stderr);
  }
});
