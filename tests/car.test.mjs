import assert from 'node:assert/strict';
import {test} from 'node:test';
import {arrive,centre,stand,useStyle} from './game.mjs';

const far = (a, b) => Math.hypot(a[0]-b[0],a[1]-b[1]);
const ahead = {pull:1,turn:0}, by = (east, south) => [75+1.36*east,68.2+1.36*south];
const names = Object.keys(vehicles);
// Parks one car, by itself.
function park(name, place) {
  car = newCar(name,place);
  cars = [car];
}
// Parks one and puts the rabbit at the wheel.
function at([x,z], facing = 0, name = 'truck') {
  park(name,[x,z,facing]);
  climbIn(car);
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

test('a level at home has both cars, and one in town has none',() => {
  for (const levels of Object.values(levelSets)) for (const stage of levels)
    assert.deepEqual(Object.keys(carsOf(stage)),stage.start ? [] : ['truck','jeep'],stage.name);
  parkCars(exploration);
  assert.deepEqual(cars.map(({name}) => name),['truck','jeep']);
  assert.equal(car,cars[0]);
  parkCars({cars:null});
  assert.deepEqual([cars,car],[[],null]);
  parkCars({start:home,cars:{jeep:[1,2,3],nothing:[4,5,6]}});
  assert.deepEqual([cars.length,car.name,car.at,car.facing],[1,'jeep',[1,2],3]);
});

test('a home from before there was a jeep has the truck where it was, and one may have no car',() => {
  const {cars:own} = rabbitHome;
  delete rabbitHome.cars;
  parkCars(exploration);
  assert.equal(car,null);
  rabbitHome.car = [1,2,3];
  parkCars(exploration);
  assert.deepEqual(cars.map(({name,at}) => [name,at]),[['truck',[1,2]]]);
  delete rabbitHome.car;
  rabbitHome.cars = own;
});

test('the cars stand free in every style, and out of the way of every level',() => {
  for (const style of ['regular','manga','medieval','moon']) {
    useStyle(style);
    parkCars(exploration);
    assert.ok(!carInReach());
    const spots = [home,sandbox(),...Object.values(rabbitHome.buried),
      ...levelSets[style].filter(stage => !stage.start).flatMap(({points,delivery}) => [...points,...delivery ? [delivery.point] : []])];
    for (const it of cars) {
      assert.ok(carFits(it),`${style}: ${it.name}`);
      for (const spot of spots) assert.ok(far(spot,it.at)>1.5,`${style}: ${it.name} ${spot}`);
    }
  }
});
const sandbox = () => rabbitHome.sandbox;

test('a rabbit gets in from beside a car, and out on free ground',() => {
  useStyle('regular');
  for (const name of names) {
    park(name,rabbitHome.cars[name]);
    for (const [i,j] of [[0,-1],[0,1],[1,0],[-1,0]]) {
      stand(byCar(i*.8,j*.6));
      assert.equal(carInReach(),car);
      climbIn();
      assert.deepEqual(position,car.at);
      climbOut();
      assert.ok(!car.riding && !inCar(position) && walkable[cell(position)] && far(position,car.at)<1);
    }
    stand(byCar(0,2));
    assert.ok(!carInReach());
    stand(byCar(0,.5),.8);
    assert.ok(!carInReach(),'from the air');
  }
});

// Both cars next to each other on the lawn, a little apart, and facing south.
function pair(gap = 1.2) {
  useStyle('regular');
  const [x,z] = by(-16,0);
  cars = [newCar('truck',[x,z,0]),newCar('jeep',[x+gap,z,0])];
  car = cars[0];
  return cars;
}

test('a rabbit gets into the car it stands by, and the other stays',() => {
  for (const name of names) for (const side of [-1,1]) {
    pair();
    const it = cars.find(it => it.name === name), other = cars.find(it => it.name !== name);
    stand(byCar(0,side*(vehicles[it.name].wide/2+.15),it));
    assert.equal(carInReach(),it);
    climbIn();
    assert.ok(car === it && it.riding && !other.riding && !carInReach());
    const from = other.at.slice();
    go(ahead,1);
    assert.ok(far(it.at,other.at)>1.5);
    assert.deepEqual(other.at,from);
  }
});

test('the cars do not drive through each other, and get away again',() => {
  for (let k=0; k<24; k++) for (const name of names) {
    pair();
    const it = cars.find(it => it.name === name), other = cars.find(it => it.name !== name), angle = k*Math.PI/12;
    other.facing = k;
    Object.assign(it,{at:[other.at[0]-2.5*Math.sin(angle),other.at[1]-2.5*Math.cos(angle)],facing:angle+.1*(k%3-1)});
    if (!carFits(it)) continue;
    climbIn(it);
    for (let i=0; i<90; i++) {
      driveCar(ahead,drive.free,1/60);
      assert.ok(apart(it,other),`${name} ${k}`);
    }
    const before = it.at;
    let away = 0;
    for (let i=0; i<12; i++) {
      go({pull:1,turn:1},.25);
      away = Math.max(away,far(before,it.at));
    }
    assert.ok(away>1,`${name} ${k}`);
  }
  // Straight into its side: that stops it with a bump.
  const [truck,jeep] = pair();
  Object.assign(truck,{at:[jeep.at[0]-2,jeep.at[1]],facing:Math.PI/2});
  climbIn(truck);
  assert.ok(go(ahead,1).includes('bump'));
  assert.ok(far(truck.at,jeep.at)<.9);
});

test('a rabbit does not step out into the other car, and is stopped by both',() => {
  const [truck,jeep] = pair(.6);
  climbIn(truck);
  climbOut();
  assert.ok(!cars.some(it => inCar(position,it)));
  climbIn(jeep);
  climbOut();
  assert.ok(!cars.some(it => inCar(position,it)));
  for (const it of cars) {
    stand(byCar(1.5,0,it));
    for (let i=0; i<60; i++) moveRabbit(it.at[0]-position[0],it.at[1]-position[1],.05,1/60);
    assert.ok(!inCar(position,it) && far(position,it.at)<.7);
  }
});

test('a car in the way of another is moved to a free place near it',() => {
  const [truck,jeep] = pair(.1);
  assert.ok(!carFits(jeep));
  const {at} = truck;
  makeRoom(jeep);
  assert.ok(carFits(jeep) && far(jeep.at,at)<1.5);
  const before = jeep.at;
  makeRoom(jeep);
  assert.deepEqual(jeep.at,before);
});

test('the rabbit walks around a parked car and hops over it',() => {
  for (const style of ['regular','moon']) for (const name of names) {
    useStyle(style);
    park(name,[...by(-16,0),0]);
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
    assert.ok(fromCar(position)[1]>vehicles[name].wide/2,style);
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
  for (const name of names) {
    at(by(-16,-6),0,name);
    let gone = 0;
    for (let i=0; i<120; i++) {
      const from = car.at;
      driveCar(ahead,drive.timed,1/60);
      gone += far(from,car.at);
      assert.ok(far(from,car.at)<=run/60+1e-9);
    }
    assert.ok(gone>drive.timed*1.5 && gone<run*2);
  }
});

test('walls, hedges and the cage stop the car',() => {
  for (const style of ['regular','medieval','moon']) for (const name of names) {
    useStyle(style);
    let bumps = 0;
    // Straight out from the garden and from the road, in every direction, and far enough to meet something.
    for (const from of [by(-16,0),by(13,-6),by(11,16.5)]) for (let k=0; k<24; k++) {
      at(from,k*Math.PI/12,name);
      if (!carFits(car)) continue;
      bumps += go(ahead,6,drive.free).length;
    }
    assert.ok(bumps>10,style);
    // At the cage.
    at(by(-14,0),Math.PI/2,name);
    go(ahead,3);
    assert.ok(car.at[0]<by(-10.2,0)[0]);
  }
});

test('along a wall the car finds its own way, and it gets out of a corner',() => {
  useStyle('regular');
  for (const name of names) {
    // At a slant into the long side of the cage.
    for (const aside of [.45,.5,.55,.6,.7]) {
      at(by(-13,-1),Math.PI/2-aside,name);
      assert.ok(go(ahead,2.5).length<2);
      assert.ok(car.at[1]>by(0,3)[1],`${name} ${aside}`);
    }
    // Nose against the cage and the wall of the house, one thumb to either side is enough to get away.
    for (const [from,facing] of [[by(-12,0),Math.PI/2],[by(-12,0),1.3],[by(-9,-4),Math.PI/2],[by(-9,4),1.8]]) for (const turn of [-1,1]) {
      at(from,facing,name);
      go(ahead,2);
      const before = car.at;
      let away = 0;
      for (let i=0; i<12; i++) {
        go({pull:1,turn},.25);
        away = Math.max(away,far(before,car.at));
      }
      assert.ok(away>1,`${name} ${from} ${facing} ${turn}`);
    }
  }
});

test('every carrot on the ground at home can be reached in either car',() => {
  useStyle('regular');
  cars = [];
  for (const name of names) {
    const fits = i => { const at = centre(i); return [0,1,2,3].some(k => carFits({name,at,facing:k*Math.PI/4})); };
    const from = cell(rabbitHome.cars[name]), seen = new Uint8Array(homeCells), queue = [from];
    seen[from] = 1;
    for (const i of queue) for (const step of [1,-1,columns,-columns])
      if (!seen[i+step] && fits(i+step)) { seen[i+step] = 1; queue.push(i+step); }
    for (const levels of Object.values(levelSets)) for (const stage of levels) if (!stage.start)
      for (const point of stage.points) assert.ok(seen[cell(point)] || point[2],`${name}, ${stage.name}: ${point}`);
  }
});

test('the car drives in town',async () => {
  useStyle('regular');
  const start = inTown(-10,-45);
  await arrive(start);
  const k = Array.from({length:16},(_,i) => i*Math.PI/8).find(facing => {
    if (!carFits({name:'truck',at:start,facing})) return false;
    at(start,facing);
    go(ahead,2,drive.free);
    return far(start,car.at)>8;
  });
  assert.ok(k !== undefined);
  assert.ok(Number.isFinite(carStance().height));
});

for (const name of names) test(`the ${name} climbs the medieval hill and tilts on the way`,() => {
  useStyle('medieval');
  const [x,z] = rabbitHome.hill;
  at([x-7,z+1.5],Math.PI/2,name);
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
  park('truck',[0,0,0]);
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

test('the others are told of the cars that have left their places',() => {
  useStyle('regular');
  parkCars({cars:null});
  assert.equal(carToShare({cars:null}),null);
  parkCars({});
  assert.equal(carToShare({}),null);
  const [truck,jeep] = cars, [x,z,facing] = rabbitHome.cars.jeep;
  climbIn(jeep);
  assert.deepEqual(carToShare({}),{name:'jeep',at:[x,z],facing,steer:0,riding:true,parked:[]});
  climbOut();
  assert.equal(carToShare({}),null);
  // Left somewhere, it is still told of while the other is driven, and when that is back in its place.
  jeep.at = [x-3,z];
  assert.deepEqual([carToShare({}).name,carToShare({}).riding],['jeep',false]);
  climbIn(truck);
  const sent = carToShare({});
  assert.deepEqual([sent.name,sent.riding,sent.parked],['truck',true,[{name:'jeep',at:[x-3,z],facing}]]);
  climbOut();
  assert.deepEqual([car.name,carToShare({}).name,carToShare({}).parked],['truck','jeep',[]]);
  // They arrive as they were sent, and stand on the ground where they are, wherever the player's own are.
  const heard = carsHeard(JSON.parse(JSON.stringify(sent))), stances = [truck,jeep].map(carStance);
  assert.deepEqual(heard.map(({name,at,riding}) => [name,at,riding]),[['truck',truck.at,true],['jeep',[x-3,z],false]]);
  parkCars({});
  assert.deepEqual(heard.map(carStance),stances);
});

test('what another version of the game says of its cars is checked',() => {
  const good = {name:'jeep',at:[1,2],facing:3}, heard = {key:'jeep',...good,steer:0,riding:false};
  assert.deepEqual(carsHeard(good),[heard]);
  assert.deepEqual(carsHeard({...good,steer:9,riding:'no',parked:'no'}),[{...heard,steer:1}]);
  for (const name of ['rocket','constructor']) assert.deepEqual(carsHeard({...good,name}),[{...heard,key:name,name:'truck'}]);
  assert.deepEqual(carsHeard({...good,name:{toString:1}}),[{...heard,key:'',name:'truck'}]);
  for (const odd of [undefined,null,true,'car',{},{...good,at:[1]},{...good,at:[1,null]},{...good,at:7},{...good,facing:'x'}]) {
    assert.deepEqual(carsHeard(odd),[]);
    assert.deepEqual(carsHeard({...good,parked:[odd]}),[heard]);
  }
  // Only one can be driven.
  assert.deepEqual(carsHeard({...good,riding:true,parked:[{...good,name:'truck',riding:true}]}).map(it => it.riding),[true,false]);
});
