import assert from 'node:assert/strict';
import {test} from 'node:test';
import {arrive,centre,stand,useStyle} from './game.mjs';

const far = (a, b) => Math.hypot(a[0]-b[0],a[1]-b[1]);
const ahead = {pull:1,turn:0}, by = (east, south) => [75+1.36*east,68.2+1.36*south];
// Parks a car and puts the rabbit at the wheel.
function at([x,z], facing = 0) {
  car = newCar([x,z,facing]);
  climbIn();
}
function go(asked, seconds, top = drive.timed) {
  const bumps = [];
  for (let i=0; i<seconds*60; i++) {
    const event = driveCar(asked,top,1/60);
    assert.ok(carFits(car),`stuck in something at ${car.at}`);
    if (event) bumps.push(event);
  }
  return bumps;
}
const wayOf = angle => Math.atan2(Math.sin(angle),Math.cos(angle));

test('a level at home has the car, and one in town has none',() => {
  for (const levels of Object.values(levelSets)) for (const stage of levels)
    assert.equal(!!carOf(stage),!stage.start,stage.name);
  assert.ok(carOf(exploration));
  assert.equal(carOf({car:null}),null);
  assert.deepEqual(carOf({start:home,car:[1,2,3]}),[1,2,3]);
});

test('the car stands free in every style, and out of the way of every level',() => {
  for (const style of ['regular','manga','medieval','moon']) {
    useStyle(style);
    car = newCar(rabbitHome.car);
    assert.ok(carFits(car),style);
    assert.ok(!canBoard());
    const spots = [home,sandbox(),...Object.values(rabbitHome.buried),
      ...levelSets[style].filter(stage => !stage.start).flatMap(({points,delivery}) => [...points,...delivery ? [delivery.point] : []])];
    for (const spot of spots) assert.ok(far(spot,car.at)>1.5,`${style}: ${spot}`);
  }
});
const sandbox = () => rabbitHome.sandbox;

test('a rabbit gets in from beside the car, and out on free ground',() => {
  useStyle('regular');
  car = newCar(rabbitHome.car);
  for (const [i,j] of [[0,-1],[0,1],[1,0],[-1,0]]) {
    stand(byCar(i*.8,j*.6));
    assert.ok(canBoard());
    climbIn();
    assert.deepEqual(position,car.at);
    climbOut();
    assert.ok(!car.riding && !inCar(position) && walkable[cell(position)] && far(position,car.at)<1);
  }
  stand(byCar(0,2));
  assert.ok(!canBoard());
  stand(byCar(0,.5),.8);
  assert.ok(!canBoard(),'from the air');
});

test('the rabbit walks around a parked car and hops over it',() => {
  for (const style of ['regular','moon']) {
    useStyle(style);
    car = newCar([...by(-16,0),0]);
    stand(byCar(0,-1.5));
    for (let i=0; i<60; i++) {
      moveRabbit(car.at[0]-position[0],car.at[1]-position[1],.05,1/60);
      assert.ok(!inCar(position));
    }
    assert.ok(far(position,car.at)<.6);
    stand(byCar(0,-1.5));
    const [dx,dz] = [0,1].map(k => byCar(0,1)[k]-car.at[k]);
    takeOff();
    do moveRabbit(dx,dz,5.5/60,1/60); while (velocity || elevation);
    assert.ok(fromCar(position)[1]>drive.wide/2,style);
    // A hop straight down on it slides off.
    stand(car.at.slice(),1);
    velocity = -1;
    for (let i=0; i<300 && velocity; i++) moveRabbit(0,0,0,1/60);
    assert.ok(!inCar(position));
  }
});

test('the car drives, turns and backs',() => {
  useStyle('regular');
  at(by(-16,0));
  go(ahead,1);
  const [x,z] = by(-16,0);
  assert.ok(Math.abs(car.at[0]-x)<1e-6 && car.at[1]>z+2);
  assert.ok(Math.abs(car.rolled-(car.at[1]-z))<1e-6);
  const {facing} = car;
  go({pull:1,turn:1},.4);
  // To the right of south is west.
  assert.ok(wayOf(car.facing-facing)<-.2 && car.steer>.9);
  go({pull:0,turn:0},3);
  assert.equal(car.speed,0);
  const back = car.at;
  go({pull:-1,turn:0},.5);
  assert.ok(car.speed<0 && car.speed>=-drive.back && far(back,car.at)>.2);
  // Standing still it does not turn.
  go({pull:0,turn:0},2);
  const still = car.facing;
  go({pull:0,turn:1},.5);
  assert.equal(car.facing,still);
});

test('where a clock runs the car never beats the rabbit on foot',() => {
  useStyle('regular');
  const run = paceOf('Snefnug',{indoors:false});
  assert.ok(drive.timed<=run && drive.indoors<=paceOf('Snefnug',{indoors:true}));
  at(by(-16,-6));
  let gone = 0;
  for (let i=0; i<120; i++) {
    const from = car.at;
    driveCar(ahead,drive.timed,1/60);
    gone += far(from,car.at);
    assert.ok(far(from,car.at)<=run/60+1e-9);
  }
  assert.ok(gone>drive.timed*1.5 && gone<run*2);
});

test('walls, hedges and the cage stop the car',() => {
  for (const style of ['regular','medieval','moon']) {
    useStyle(style);
    let bumps = 0;
    // Straight out from the garden and from the road, in every direction, and far enough to meet something.
    for (const from of [by(-16,0),by(13,-6),by(11,16.5)]) for (let k=0; k<24; k++) {
      at(from,k*Math.PI/12);
      if (!carFits(car)) continue;
      bumps += go(ahead,6,drive.free).length;
    }
    assert.ok(bumps>10,style);
    // At the cage.
    at(by(-14,0),Math.PI/2);
    go(ahead,3);
    assert.ok(car.at[0]<by(-10.2,0)[0]);
  }
});

test('along a wall the car finds its own way, and it gets out of a corner',() => {
  useStyle('regular');
  // At a slant into the long side of the cage.
  for (const aside of [.45,.5,.55,.6,.7]) {
    at(by(-13,-1),Math.PI/2-aside);
    assert.ok(go(ahead,2.5).length<2);
    assert.ok(car.at[1]>by(0,3)[1],`${aside}`);
  }
  // Nose against the cage and the wall of the house, one thumb to either side is enough to get away.
  for (const [from,facing] of [[by(-12,0),Math.PI/2],[by(-12,0),1.3],[by(-9,-4),Math.PI/2],[by(-9,4),1.8]]) for (const turn of [-1,1]) {
    at(from,facing);
    go(ahead,2);
    const before = car.at;
    let away = 0;
    for (let i=0; i<12; i++) {
      go({pull:1,turn},.25);
      away = Math.max(away,far(before,car.at));
    }
    assert.ok(away>1,`${from} ${facing} ${turn}`);
  }
});

test('every carrot on the ground at home can be reached in the car',() => {
  useStyle('regular');
  const fits = i => { const at = centre(i); return [0,1,2,3].some(k => carFits({at,facing:k*Math.PI/4})); };
  const from = cell(rabbitHome.car), seen = new Uint8Array(homeCells), queue = [from];
  seen[from] = 1;
  for (const i of queue) for (const step of [1,-1,columns,-columns])
    if (!seen[i+step] && fits(i+step)) { seen[i+step] = 1; queue.push(i+step); }
  for (const levels of Object.values(levelSets)) for (const {name,start,points} of levels) if (!start)
    for (const point of points) assert.ok(seen[cell(point)] || point[2],`${name}: ${point}`);
});

test('the car drives in town',async () => {
  useStyle('regular');
  const start = inTown(-10,-45);
  await arrive(start);
  const k = Array.from({length:16},(_,i) => i*Math.PI/8).find(facing => {
    if (!carFits({at:start,facing})) return false;
    at(start,facing);
    go(ahead,2,drive.free);
    return far(start,car.at)>8;
  });
  assert.ok(k !== undefined);
  assert.ok(Number.isFinite(carStance().height));
});

test('the car climbs the medieval hill and tilts on the way',() => {
  useStyle('medieval');
  const [x,z] = rabbitHome.hill;
  at([x-7,z+1.5],Math.PI/2);
  let steepest = 0;
  for (let i=0; i<150 && car.at[0]<x; i++) {
    driveCar(ahead,drive.timed,1/60);
    steepest = Math.max(steepest,carStance().pitch);
  }
  assert.ok(steepest>.2 && elevation>.8,`${steepest} ${elevation}`);
  const level = carStance();
  assert.ok(Math.abs(level.height-terrainAt(...car.at)-elevation)<.3);
});

test('what the stick, the keys and the map ask of the car',() => {
  car = newCar([0,0,0]);
  const stick = (x, y) => driverWants(x,y,{stick:true}), map = (x, y) => driverWants(x,y,{map:true});
  assert.deepEqual(driverWants(0,-1,{}),{pull:1,turn:0});
  assert.deepEqual([driverWants(0,1,{}).pull,driverWants(-1,0,{}).turn],[-1,-1]);
  assert.equal(driverWants(1,0,{}).pull,-0);
  assert.deepEqual(stick(0,0),{pull:0,turn:0});
  // One thumb: to the side drives on, and only back is back.
  assert.deepEqual([stick(1,0).pull,stick(0,-.5).pull,stick(.1,1).pull],[1,.5,-1]);
  // South on the map is straight on for a car that faces south, and east is to its left.
  assert.ok(Math.abs(map(0,1).turn)<1e-9 && map(0,1).pull === 1);
  assert.equal(map(1,0).turn,-1);
  assert.ok(map(0,-1).pull<1);
});

test('the others are told of the car once it has left its place',() => {
  useStyle('regular');
  car = null;
  assert.equal(carToShare({}),null);
  const [x,z,facing] = rabbitHome.car;
  at([x,z],facing);
  assert.deepEqual(carToShare({}),{name:'truck',at:[x,z],facing,steer:0,riding:true});
  climbOut();
  assert.equal(carToShare({}),null);
  car.at = [x-2,z];
  assert.deepEqual([carToShare({}).at,carToShare({}).riding],[[x-2,z],false]);
  // It arrives as it was sent, and stands on the ground where it is, wherever the player's own car is.
  const heard = carHeard(JSON.parse(JSON.stringify(carToShare({})))), stance = carStance();
  assert.deepEqual(heard,carToShare({}));
  car.at = [x,z];
  assert.deepEqual(carStance(heard),stance);
});

test('what another version of the game says of a car is checked',() => {
  const good = {name:'rocket',at:[1,2],facing:3};
  assert.deepEqual(carHeard(good),{...good,steer:0,riding:false});
  assert.deepEqual(carHeard({...good,name:{toString:1},steer:9,riding:'no'}),{...good,name:'',steer:1,riding:false});
  for (const odd of [undefined,null,true,'car',{},{...good,at:[1]},{...good,at:[1,null]},{...good,at:7},{...good,facing:'x'}])
    assert.equal(carHeard(odd),null);
});
