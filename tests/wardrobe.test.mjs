import assert from 'node:assert/strict';
import {test} from 'node:test';
import './game.mjs';

const copy = closet => JSON.parse(JSON.stringify(closet));

test('every finished level pays its carrots',() => {
  assert.equal(carrotsFor({points:[[1,1],[2,2],[3,3]]}),3);
  assert.equal(carrotsFor({points:[],hides:[[1,1],[2,2]]}),3);
  // A race is won with more than half of its carrots.
  assert.equal(carrotsFor(levelSets.regular.at(-1)),5);
  for (const stage of Object.values(levelSets).flat()) assert.ok(carrotsFor(stage)>0,stage.name);
});

test('levels finished before there was a purse count too',() => {
  assert.equal(carrotsSoFar({regular:{},moon:{}}),0);
  const [first,second] = levelSets.regular, [moon] = levelSets.moon;
  assert.equal(carrotsSoFar({regular:{0:{stars:1},1:{stars:1}},moon:{0:{stars:1}}}),
    carrotsFor(first)+carrotsFor(second)+carrotsFor(moon));
  assert.equal(openWardrobe(null,17).carrots,17);
  // Only once: a purse that has been emptied stays empty.
  assert.equal(openWardrobe({carrots:0,owned:[],worn:{}},17).carrots,0);
});

test('a wearable is bought once and only with enough carrots',() => {
  const {key,price} = wearables[0], closet = openWardrobe(null,price-1);
  assert.equal(buyWearable(closet,key),false);
  assert.deepEqual([closet.carrots,closet.owned],[price-1,[]]);
  closet.carrots = price+2;
  assert.equal(buyWearable(closet,key),true);
  assert.deepEqual([closet.carrots,closet.owned],[2,[key]]);
  closet.carrots = 100;
  assert.equal(buyWearable(closet,key),false);
  assert.equal(buyWearable(closet,'nothing'),false);
  assert.equal(closet.carrots,100);
});

test('each rabbit wears one hat and one scarf at most',() => {
  const closet = openWardrobe(null,1000);
  assert.equal(toggleWearable(closet,'Snefnug','party'),false);
  for (const {key} of wearables) buyWearable(closet,key);
  for (const key of ['party','red','top']) toggleWearable(closet,'Snefnug',key);
  toggleWearable(closet,'Stormy','party');
  assert.deepEqual(closet.worn,{Snefnug:{scarf:'red',hat:'top'},Stormy:{hat:'party'}});
  toggleWearable(closet,'Snefnug','top');
  assert.deepEqual(closet.worn.Snefnug,{scarf:'red'});
});

test('a saved wardrobe comes back, without what is odd in it',() => {
  const closet = openWardrobe(null,60);
  for (const key of ['party','red']) {
    buyWearable(closet,key);
    toggleWearable(closet,'Stormy',key);
  }
  assert.deepEqual(copy(openWardrobe(copy(closet))),copy(closet));
  const odd = openWardrobe({carrots:-4,owned:['party','sock'],worn:{Snefnug:{hat:'top',scarf:'party'},Stormy:{hat:'party'}}},5);
  assert.deepEqual(copy(odd),{carrots:5,owned:['party'],worn:{Snefnug:{},Stormy:{hat:'party'}}});
  for (const save of [undefined,7,[],{owned:'party'}])
    assert.deepEqual(copy(openWardrobe(save)),{carrots:0,owned:[],worn:{Snefnug:{},Stormy:{}}});
});

test('the first levels pay for something, and the prices differ',() => {
  const [first,second] = levelSets.regular;
  assert.ok(Math.min(...wearables.map(item => item.price))<=carrotsFor(first)+carrotsFor(second));
  assert.equal(new Set(wearables.map(item => item.key)).size,wearables.length);
  for (const kind of ['hat','scarf']) assert.ok(wearables.filter(item => item.kind === kind).length>=3);
});
