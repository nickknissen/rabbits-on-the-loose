// Where the rabbit can go in Kaniner på fri fod, and how it moves there.
// A plain script: index.html and the tests use and set its names directly.

// Fallback for the map before the house model loads.
const home = rabbitHome.start.slice();
let cage;

const {west,north,width,depth} = rabbitHome.area;
// Six samples per unit leave room for a rabbit in a 91 cm doorway.
const resolution = 6, columns = width*resolution, rows = depth*resolution;
const neighbors = [1,-1,columns,-columns,columns-1,columns+1,-columns-1,-columns+1];
// After the neighbourhood's cells come those of the twelve pieces town.js keeps around the rabbit.
const homeCells = columns*rows, townCells = 12*393*393;
const walkable = new Uint8Array(homeCells+townCells);
let town, pages;

const floors = new Float32Array(walkable.length);
const hedgeTops = new Uint8Array(walkable.length);
let playFloors = new Float32Array(homeCells), caravanFloors = playFloors, boatFloors = playFloors;
let position, elevation = 0, velocity = 0;
let terrainAt = () => 0;
let hill, medievalStreets = false;
// Gravity and the speed off the trampoline, in units and seconds.
const earth = {gravity:20,leap:16};
let {gravity,leap} = earth;
// The speed off the jumping pillow by the school.
const bounce = 12;
function hillHeight(point) {
  return medievalStreets && hill && !floors[cell(point)] ? hill.height(point) : 0;
}
// An easter egg: a hop from the trampoline reaches the roof.
let roofAt = () => null, trampolines = [], leaping = false;
let lintels = {height:Infinity, boxes:[]};
// Grid cells of the garden fences, tree trunks and parked cars, with the height low gravity lets the rabbit pass over them.
const lowGravityTops = new Map();
// Solid at every height under ordinary gravity, or the lower ones could be jumped.
function fitTops() {
  for (const [i,top] of lowGravityTops) floors[i] = gravity<earth.gravity ? top : Infinity;
}
// Follows the ground rules of a style from styles.js.
function adoptStyle(style) {
  medievalStreets = !!style.medievalStreets;
  ({gravity,leap} = style.gravity ? style : earth);
  fitTops();
}
function fenceTop(fences, [u,v]) {
  for (const {points,top} of fences) for (let i=1; i<points.length; i++) {
    const [[a,b],[c,d]] = [points[i-1],points[i]];
    const t = Math.max(0,Math.min(1,((u-a)*(c-a)+(v-b)*(d-b))/((c-a)**2+(d-b)**2)));
    if (Math.hypot(u-a-t*(c-a),v-b-t*(d-b))<.45) return top;
  }
  return 0;
}

const atHome = ([x,y]) => x>=west+3 && x<=west+width-3 && y>=north+3 && y<=north+depth-3;
// Where the town is not loaded, a point is in cell 0, which is solid.
function cell(point) {
  const [x,y] = point;
  if (!atHome(point)) return pages?.cell(point) || 0;
  return Math.round((y-north)*resolution)*columns + Math.round((x-west)*resolution);
}

// Finds the cells whose centres are in a shape, in a grid with cell 0 at `west`, `north`, and visits each at least once.
// The outermost `edge` cells are left out.
function tracer({west,north,columns,rows,edge=0}) {
  // Makes every shape a little larger, or the thinnest walls could slip between two rows of centres.
  const margin = .02;
  const last = count => Math.min(count-1,count-edge);
  function span(row, from, to, visit) {
    const end = Math.min(last(columns),Math.floor((to-west)*resolution));
    for (let column=Math.max(edge,Math.ceil((from-west)*resolution)); column<=end; column++) visit(row*columns+column);
  }
  function lines(top, bottom, visit) {
    const end = Math.min(last(rows),Math.floor((bottom-north)*resolution));
    for (let row=Math.max(edge,Math.ceil((top-north)*resolution)); row<=end; row++) visit(row,north+row/resolution);
  }
  function disc([x,z], radius, visit) {
    const r = radius+margin;
    lines(z-r,z+r,(row,v) => {
      const half = Math.sqrt(Math.max(0,r*r-(v-z)**2));
      span(row,x-half,x+half,visit);
    });
  }
  function polygon(points, visit) {
    const heights = points.map(p => p[1]);
    lines(Math.min(...heights),Math.max(...heights),(row,v) => {
      const crossings = [];
      points.forEach(([a,b],i) => {
        const [c,d] = points[(i+1)%points.length];
        if (b<=v !== d<=v) crossings.push([a+(c-a)*(v-b)/(d-b),b<d ? 1 : -1]);
      });
      crossings.sort((a,b) => a[0]-b[0]);
      let winding = 0;
      crossings.forEach(([u,turn],i) => {
        if (winding) span(row,crossings[i-1][0],u,visit);
        winding += turn;
      });
    });
  }
  // A closed outline and everything within `reach` of it.
  function outline(points, reach, visit) {
    const far = reach+margin, us = points.map(p => p[0]), vs = points.map(p => p[1]);
    if (!(Math.max(...us)>=west-far && Math.min(...us)<=west+columns/resolution+far
      && Math.max(...vs)>=north-far && Math.min(...vs)<=north+rows/resolution+far)) return;
    polygon(points,visit);
    points.forEach(([a,b],i) => {
      const [c,d] = points[(i+1)%points.length], length = Math.hypot(c-a,d-b);
      disc([a,b],reach,visit);
      if (!length) return;
      const u = (d-b)/length*(reach+margin), v = (a-c)/length*(reach+margin);
      polygon([[a+u,b+v],[c+u,d+v],[c-u,d-v],[a-u,b-v]],visit);
    });
  }
  // A turned box, and the rabbit's radius around it.
  function block([x,z,w,d,angle], visit) {
    const c = Math.cos(angle), s = Math.sin(angle), a = w/2+.08+margin, b = d/2+.08+margin;
    polygon([[-a,-b],[a,-b],[a,b],[-a,b]].map(([u,v]) => [x+u*c+v*s,z-u*s+v*c]),visit);
  }
  return {disc,outline,block};
}
// How high the rabbit must be to land on a hedge. A low one can be jumped over; any other is at least too tall to clear.
const hedgeHeight = ({top,low}) => Math.ceil((low ? top : Math.max(top,1.85))*20)/20;

function buildGrid(files) {
  // Calls back with the first and last cell of each row the rabbit may be in.
  const inside = visit => {
    for (let row=3*resolution; row<=(depth-3)*resolution; row++)
      visit((row*columns)+3*resolution,(row*columns)+(width-3)*resolution);
  };
  floors.fill(Infinity,0,homeCells);
  walkable.fill(0,0,homeCells);
  hedgeTops.fill(0,0,homeCells);
  inside((from,to) => {
    floors.fill(0,from,to+1);
    walkable.fill(1,from,to+1);
  });
  if (!files) return;
  const {footprints, hedges, trunks, barriers, furniture} = files;
  const centre = i => [west+i%columns/resolution,north+Math.floor(i/columns)/resolution];
  const {disc,outline,block} = tracer({west,north,columns,rows,edge:3*resolution});
  const walls = new Uint8Array(homeCells), bushes = new Float32Array(homeCells), things = new Uint8Array(homeCells);
  for (const points of footprints) outline(points,.5,i => { walls[i] = 1; });
  for (const barrier of barriers) block(barrier,i => { walls[i] = 1; });
  for (const hedge of hedges) {
    const top = hedgeHeight(hedge);
    outline(hedge.points,hedge.width/2+.08,i => {
      bushes[i] = Math.max(bushes[i],top);
      floors[i] = bushes[i];
      if (!hedge.ledge) hedgeTops[i] = 1;
      walkable[i] = 0;
    });
  }
  const close = i => {
    floors[i] = Infinity;
    hedgeTops[i] = walkable[i] = 0;
  };
  for (const [x,z,r] of trunks) disc([x,z],r+.08,close);
  walls.forEach((wall,i) => { if (wall) close(i); });
  for (const thing of furniture) block(thing,i => { things[i] = 1; });
  const {tops,play,caravan,boat} = files.surfaces(columns,rows,resolution,floors);
  playFloors = play;
  caravanFloors = caravan;
  boatFloors = boat;
  inside((from,to) => {
    for (let i=from; i<=to; i++) {
      if (!walkable[i]) continue;
      const raised = boat[i] || caravan[i] || play[i];
      if (raised) {
        floors[i] = raised;
        walkable[i] = 0;
        continue;
      }
      if (!floors[i] && !things[i]) continue;
      walkable[i] = 0;
      // Extend the edge to cover the rabbit's radius in the collision mask.
      let top = tops[i];
      if (!top) for (const step of neighbors) top = Math.max(top,tops[i+step]);
      floors[i] = top || Infinity;
      const fence = !top && fenceTop(files.fences,centre(i));
      if (fence) lowGravityTops.set(i,fence);
    }
  });
  for (const [x,z,r,bare] of trunks) {
    disc([x,z],r+.08,i => {
      if (walls[i]) return;
      const fence = fenceTop(files.fences,centre(i));
      lowGravityTops.set(i,Math.max(bare,bushes[i],tops[i],fence,lowGravityTops.get(i) || 0));
    });
  }
  for (const car of files.cars) block(car,i => {
    if (hedgeTops[i]) return;
    walkable[i] = 0;
    lowGravityTops.set(i,car[5]-files.groundAt(...centre(i)));
  });
  fitTops();
  cage = files.cage;
  lintels = files.lintels;
  roofAt = files.roofAt;
  terrainAt = files.groundAt;
  hill = files.hill;
  trampolines = files.trampolines;
  ({town} = files);
  pages = town.pages({first:homeCells,floors,walkable,hedgeTops,lowGravityTops,fitTops,tracer,hedgeHeight});
  [home[0],home[1]] = cage.home;
  for (let x=Math.floor(home[0]-5); x<=home[0]+5; x+=1/resolution) {
    for (let z=Math.floor(home[1]-5); z<=home[1]+5; z+=1/resolution) {
      const point = [x,z], i = cell(point);
      const section = cage.at(point);
      if (walkable[i] && section?.wall && !section.crossing) {
        floors[i] = cage.lid;
        walkable[i] = 0;
      }
    }
  }
}
buildGrid();

// The roof's height when the rabbit is on or over it, otherwise 0.
function roofBelow(point, altitude=elevation) {
  const top = altitude>2 && roofAt(point)?.top;
  return top && altitude>=top-.2 ? top : 0;
}

function floorAt(point) {
  const roof = roofBelow(point);
  if (roof) return roof;
  const section = cage?.at(point);
  if (section?.wall || (section?.covered && elevation>=cage.lid)) return cage.lid;
  return hillHeight(point) || floors[cell(point)];
}

function inDoorway([u,v]) {
  return lintels.boxes.some(([x,z,w,d,angle]) => {
    const c = Math.cos(angle), s = Math.sin(angle);
    return Math.abs((u-x)*c-(v-z)*s)<w/2+.08 && Math.abs((u-x)*s+(v-z)*c)<d/2+.08;
  });
}

function canEnter(point) {
  // A jumping rabbit keeps its height in the world as the ground slopes underneath it.
  const altitude = elevation + (velocity || elevation ? terrainAt(...position)-terrainAt(...point) : 0);
  // It hops over a car, but does not run through it.
  if (cars.some(it => !it.riding && altitude<vehicles[it.name].height && inCar(point,it) && !inCar(position,it))) return false;
  // From a tall cupboard indoors the eaves are close, but the roof is in the way.
  if (roofBelow(point,altitude)) return !roofAt(position) || roofBelow(position)>0;
  if (altitude>2 && altitude>floors[cell(point)]+.04 && altitude+.25>roofAt(point)?.under) return false;
  if (altitude+.25>lintels.height+.001 && inDoorway(point)) return false;
  const section = cage?.at(point);
  if (section && altitude<cage.lid && (section.wall || (section.covered && altitude+.25>cage.lid))) return false;
  const next = cell(point), here = cell(position);
  const slope = hillHeight(point);
  if (slope) return !hill.blocked(point) && (slope<=altitude+.04 || (!velocity && slope<=altitude+.24));
  return floors[next]<=altitude+.04 || (!velocity && playFloors[next] &&
    Math.abs(floors[next]-elevation)<.25 && (playFloors[here] || elevation===0));
}

// Set by the page, to hear of every hop. `leaping` tells whether it is off the trampoline.
let onTakeOff = () => {};
function takeOff() {
  if (car?.riding || velocity || elevation!==floorAt(position)) return;
  leaping = !elevation && trampolines.some(([x,z,r]) => Math.hypot(x-position[0],z-position[1])<r);
  velocity = leaping ? leap : elevation && town?.springy(position) ? bounce : 8;
  onTakeOff();
}

function advanceHeight(dt) {
  const floor = floorAt(position);
  const section = cage?.at(position);
  const ceiling = elevation>1 && !roofBelow(position) &&
    (inDoorway(position) ? lintels.height-.25 : roofAt(position)?.under-.3);
  // Gravity of 20 gives a standing jump a 1.6-unit rise in 0.4 seconds.
  elevation += velocity*dt - gravity/2*dt*dt;
  velocity -= gravity*dt;
  if (section?.covered && floor<cage.lid && elevation>cage.lid-.25) {
    elevation = cage.lid-.25;
    velocity = 0;
  }
  if (ceiling && velocity>0 && elevation>ceiling) {
    elevation = Math.max(floor,ceiling);
    velocity = 0;
  }
  if (elevation<=floor && velocity<=0) {
    elevation = floor;
    velocity = 0;
    leaping = false;
  }
}

// The outer walls reach a little past the roof in the grid. High up, the rabbit passes over that edge.
// Under a roof the wall holds.
function clearEdge([x,z],dx,dy) {
  if (elevation<2 || (roofAt([x,z]) && !roofBelow([x,z]))) return null;
  const length = Math.hypot(dx,dy);
  for (let d=.1; d<=.8; d+=.1) {
    const point = [x+dx/length*d,z+dy/length*d];
    if ((roofBelow(point) || !roofAt(point)) && canEnter(point)) return point;
  }
  return null;
}

function moveRabbit(dx,dy,speed,dt,autoJump=false) {
  const length = Math.hypot(dx,dy);
  const steps = Math.max(1,Math.ceil(dt*60),length ? Math.ceil(speed*resolution*2) : 0);
  const scale = speed / (steps * (length || 1));
  for (let i=0; i<steps; i++) {
    if (length) {
      const [x,z] = position;
      const u = x+dx*scale, v = z+dy*scale;
      // Map controls have no jump button.
      if (autoJump && cage?.at([u,v])?.crossing && elevation<cage.lid) takeOff();
      const oldGround = terrainAt(...position), aboveGround = velocity || elevation;
      const onRoof = !velocity && elevation===roofBelow(position);
      const onHill = !velocity && hillHeight(position);
      const onPlay = !velocity && (playFloors[cell(position)] || onHill || elevation===0);
      const next = cell([u,v]), climbable = lowGravityTops.has(next) && Number.isFinite(floors[next]);
      const past = !climbable && !canEnter([u,v]) && clearEdge(position,dx,dy);
      if (past) position = past;
      else if (canEnter([u,v])) position = [u,v];
      else if (canEnter([u,z])) position = [u,z];
      else if (canEnter([x,v])) position = [x,v];
      if (aboveGround) elevation += oldGround-terrainAt(...position);
      if (onPlay && (onHill || playFloors[cell(position)] || hillHeight(position)) && Math.abs(floorAt(position)-elevation)<.25)
        elevation = floorAt(position);
      // Stay on the tiles down the slope.
      if (onRoof && elevation-roofBelow(position)<.2) elevation = roofBelow(position);
    }
    advanceHeight(dt/steps);
  }
  // A hop that ends on a car slides off it.
  for (const it of cars) if (!it.riding && !velocity && elevation<vehicles[it.name].height && inCar(position,it)) {
    position = besideCar(it);
    elevation = floorAt(position);
  }
}

// The small electric cars there are, by name, and how much room each takes. Their shapes are in car.js.
const vehicles = {
  truck:{long:.9, wide:.47, height:.45},
  jeep:{long:.76, wide:.42, height:.5},
};
// The cars of a level, one of each name at most, and the one the rabbit drives or drove last, which is null where there
// are none. `at` is the middle of a car, and `facing` is as a rabbit's. `speed` is negative backwards, `steer` goes from
// -1 to the left to 1 to the right, `rolled` is how far it has gone, and `riding` whether the rabbit is in it.
let cars = [], car = null;
// Lengths are in the game's units, speeds in units a second, `turn` in radians a second. `free` is how fast it goes
// where no clock runs. In a level it goes `timed`, which is the rabbit's own run, so the stars, the best times
// and the ghosts mean the same with and without it. `circle` is the tightest it turns, and `reach` how near one gets in.
const drive = {free:8, timed:5.5, indoors:2.6, back:3, pull:7, brake:16, roll:4, turn:2.6, circle:.9, reach:.6};
const newCar = (name, [x,z,facing]) => ({name, at:[x,z], facing, speed:0, steer:0, rolled:0, riding:false});
// Where the cars of a level stand as it begins, by name: as at home, unless the level is in town or says otherwise in
// `cars`, which is as in home.js, or null for none. A home from before there were more has only a `car`, the truck.
function carsOf(stage) {
  const {cars:own = stage.start ? null : rabbitHome.cars || rabbitHome.car && {truck:rabbitHome.car}} = stage;
  return own || {};
}
function parkCars(stage) {
  cars = Object.entries(carsOf(stage)).filter(([name]) => Object.hasOwn(vehicles,name)).map(([name,place]) => newCar(name,place));
  car = cars[0] || null;
}
// A point so far ahead of the middle of a car and to the right of it, and the other way around.
function byCar(ahead, right, {at:[x,z],facing} = car) {
  const s = Math.sin(facing), c = Math.cos(facing);
  return [x+ahead*s-right*c,z+ahead*c+right*s];
}
function fromCar([u,v], {at:[x,z],facing} = car) {
  const s = Math.sin(facing), c = Math.cos(facing), a = u-x, b = v-z;
  return [a*s+b*c,b*s-a*c];
}
// Whether the rabbit would touch the car there. Its radius is .08, as in the grid.
function inCar(point, it = car) {
  const [ahead,right] = fromCar(point,it), {long,wide} = vehicles[it.name];
  return Math.abs(ahead)<long/2+.08 && Math.abs(right)<wide/2+.08;
}
// Whether two cars are clear of each other: then all of one is beyond a side of the other.
function apart(one, other) {
  return [[one,other],[other,one]].some(([a,b]) => {
    const own = vehicles[a.name], {long,wide} = vehicles[b.name];
    const corners = [[1,1],[1,-1],[-1,1],[-1,-1]].map(([i,j]) => fromCar(byCar(i*long/2,j*wide/2,b),a));
    return [own.long/2,own.wide/2].some((half,k) => corners.every(corner => corner[k]>half) || corners.every(corner => corner[k]<-half));
  });
}
// A car keeps to the ground the rabbit walks on, and out of the cage.
const openTo = point => walkable[cell(point)]>0 && !cage?.at(point) && !(hillHeight(point) && hill.blocked(point));
// `pose` is a car, or one as it would stand somewhere else.
function carFits(pose) {
  const {long,wide} = vehicles[pose.name], a = long/2-.08, b = wide/2-.08;
  return [-1,-.5,0,.5,1].every(i => [-1,0,1].every(j => openTo(byCar(i*a,j*b,pose))))
    && cars.every(other => other.name === pose.name || apart(pose,other));
}
// Moves a car that stands in the way of another to the nearest free place.
function makeRoom(it) {
  const [x,z] = it.at;
  for (let r=0; r<6; r+=.3) for (let k=0; k<12; k++) {
    const at = [x+r*Math.sin(k*Math.PI/6),z+r*Math.cos(k*Math.PI/6)];
    if (carFits({...it,at})) return void (it.at = at);
  }
}
// A free place to step out: on the driver's side, or else the other, behind or in front.
function besideCar(it = car) {
  const {long,wide} = vehicles[it.name], a = long/2, b = wide/2;
  const free = point => openTo(point) && !cars.some(other => other !== it && inCar(point,other));
  for (const [i,j] of [[0,-1],[0,1],[-1,0],[1,0]])
    if ([.1,.2,.3].every(out => free(byCar(i*(a+out),j*(b+out),it)))) return byCar(i*(a+.3),j*(b+.3),it);
  return it.at.slice();
}
// The car the rabbit can get into from where it stands, the nearest if there are more, or undefined.
function carInReach() {
  if (car?.riding || velocity || elevation !== floorAt(position)) return;
  const gap = it => {
    const [ahead,right] = fromCar(position,it).map(Math.abs), {long,wide} = vehicles[it.name];
    return Math.hypot(Math.max(0,ahead-long/2),Math.max(0,right-wide/2));
  };
  return cars.filter(it => gap(it)<drive.reach && clearSight(position,it.at)
    && Math.abs(terrainAt(...position)+elevation-terrainAt(...it.at)-hillHeight(it.at))<.5).sort((a,b) => gap(a)-gap(b))[0];
}
function climbIn(it = carInReach()) {
  car = it;
  Object.assign(car,{riding:true,speed:0});
  position = car.at;
  elevation = 0;
  elevation = floorAt(position);
}
function climbOut() {
  Object.assign(car,{riding:false,speed:0,steer:0});
  position = besideCar();
  elevation = floorAt(position);
}
// What the driver asks for, as {pull, turn} from -1 to 1, from the direction that the stick or the keys give: x to the
// right and y down. In 3D the car is steered. A stick held to the side also drives on, so one thumb is enough.
// On the map the car turns until it goes the way that was pressed.
function driverWants(x, y, {stick,map}) {
  const length = Math.min(1,Math.hypot(x,y)), within = value => Math.max(-1,Math.min(1,value));
  if (!length) return {pull:0,turn:0};
  if (map) {
    const aside = Math.atan2(x,y)-car.facing, off = Math.atan2(Math.sin(aside),Math.cos(aside));
    return {pull:length*(Math.abs(off)>1 ? .4 : 1),turn:within(-2.5*off)};
  }
  return {pull:stick ? (y>.8*Math.abs(x) ? -length : length) : -Math.sign(y),turn:within(x)};
}
// Drives for `dt` seconds at no more than `top`, and takes the rabbit along. Gives 'bump' when something stops the car.
function driveCar({pull,turn}, top, dt) {
  const goal = pull*(pull<0 ? Math.min(drive.back,top) : top), faster = goal*car.speed>=0 && Math.abs(goal)>Math.abs(car.speed);
  const change = dt*(faster ? drive.pull : pull || Math.abs(car.speed)>top ? drive.brake : drive.roll);
  const ease = (from, to, most) => from+Math.max(-most,Math.min(most,to-from));
  car.speed = ease(car.speed,goal,change);
  car.steer = ease(car.steer,turn,6*dt);
  const steps = Math.max(1,Math.ceil(Math.abs(car.speed)*dt*resolution*2)), before = Math.abs(car.speed);
  for (let i=0; i<steps && car.speed; i++) {
    const way = car.speed*dt/steps, bend = -car.steer*Math.sign(way)*Math.min(Math.abs(car.speed)/drive.circle,drive.turn)*dt/steps;
    // Along a wall it finds its own way, by turning a little. Where there is none it turns on the spot,
    // or edges away as it turns, so holding the stick to one side is enough to get free.
    // A driver who steers decides to which side.
    const side = Math.abs(car.steer)>.3 ? -Math.sign(car.steer*way) : 0;
    const tries = [0,-bend,...[.06,.14,.25].flatMap(more => side ? [side*more] : [more,-more])].map(more => [way,bend+more]);
    const spin = side*drive.turn*dt/steps;
    if (side) tries.push([0,spin],[-Math.sign(way)*dt/steps,spin]);
    const found = tries.find(([far,angle]) => {
      const facing = car.facing+angle;
      return carFits({name:car.name,at:byCar(far,0,{at:car.at,facing}),facing});
    });
    if (!found) {
      car.speed = 0;
      break;
    }
    car.facing += found[1];
    car.at = byCar(found[0],0);
    car.rolled += found[0];
    if (found[0] !== way) car.speed = Math.sign(car.speed)*Math.min(Math.abs(car.speed),1);
    else if (found[1] !== bend) car.speed *= .93;
  }
  position = car.at;
  elevation = floorAt(position);
  if (!car.speed && before>1.5) return 'bump';
}
// What the other players are told of the cars: the one that is driven, or was last, with any other in `parked`.
// Those that still stand where the level put them are left out, as the others have their own there. Null if all do.
function carToShare(stage) {
  const places = carsOf(stage), gone = cars.filter(({name,at:[x,z],riding}) => riding || places[name]?.[0] !== x || places[name][1] !== z);
  const first = gone.includes(car) ? car : gone[0];
  if (!first) return null;
  const {name,at,facing,steer,riding} = first;
  return {name, at, facing, steer, riding, parked:gone.filter(it => it !== first).map(({name,at,facing}) => ({name,at,facing}))};
}
// The same from another player, whose game may be older, newer or broken, as a list of the cars there are to draw.
// One that only a newer version has is taken for the truck. `key` tells it from the real one.
function carsHeard(sent) {
  const parked = Array.isArray(sent?.parked) ? sent.parked.slice(0,4) : [];
  return [sent,...parked].flatMap((it,i) => {
    const {name,at,facing,steer,riding} = it || {}, key = typeof name === 'string' ? name : '';
    if (!Array.isArray(at) || at.length !== 2 || ![...at,facing].every(Number.isFinite)) return [];
    return [{key, name:Object.hasOwn(vehicles,key) ? key : 'truck', at, facing,
      steer:Number.isFinite(steer) ? Math.max(-1,Math.min(1,steer)) : 0, riding:!i && riding === true}];
  });
}
// How a car, or another player's, stands on the ground under its wheels: the height of its middle over the sea, and how
// far it points up and leans to the right, in radians.
function carStance(it = car) {
  const {long,wide} = vehicles[it.name], a = long*.38, b = wide*.4;
  const at = (i,j) => { const point = byCar(i*a,j*b,it); return terrainAt(...point)+hillHeight(point); };
  const [fl,fr,bl,br] = [at(1,-1),at(1,1),at(-1,-1),at(-1,1)];
  return {height:(fl+fr+bl+br)/4, pitch:Math.atan2(fl+fr-bl-br,4*a), lean:Math.atan2(fl+bl-fr-br,4*b)};
}

// What sets the two rabbits apart, beside the power each has in index.html.
// Snefnug digs: a scoop fewer for everything under the ground, and less of a pause between scoops, in seconds.
// Stormy hops: faster through the air, so a hop reaches a quarter further. The trampoline's leap is the same for both.
const gifts = {Snefnug:{scoops:-1, pause:.35}, Stormy:{air:1.25}};
const scoopsFor = (name, sand) => (sand ? 2 : 3)+(gifts[name]?.scoops || 0);
// How fast a rabbit moves, in units a second. `spurt` is Stormy's power.
function paceOf(name, {indoors, spurt}) {
  const hopping = !leaping && (velocity || elevation>floorAt(position));
  return (indoors ? 2.6 : 5.5)*(spurt ? 1.5 : 1)*(leaping ? 1.35 : 1)*(hopping && gifts[name]?.air || 1);
}

// A chaser of a level in levels.js: an animal that dozes at its post and runs after a rabbit it sees.
// Distances are in the game's units, speeds in units a second and times in seconds. The rabbit runs 5.5.
const chase = {sight:8, leash:18, speed:4.8, stroll:2.6, rest:2.5, wind:10, reach:.55, height:.6};
const newChaser = post => ({post, at:post.slice(0,2), mood:'rest', rested:chase.rest, facing:0});
// Whether nothing taller than a hedge to jump stands between two points.
function clearSight(a, b) {
  const steps = Math.ceil(Math.hypot(b[0]-a[0],b[1]-a[1])*resolution);
  for (let i=1; i<steps; i++) {
    if (floors[cell([a[0]+(b[0]-a[0])*i/steps,a[1]+(b[1]-a[1])*i/steps])]>1) return false;
  }
  return true;
}
// Moves one chaser for `dt` seconds. It keeps to the ground the rabbit walks on, so it climbs nothing.
// `rabbits` are {point, elevation}, the player's own first. Gives 'seen' when a chase begins
// and 'caught' when it ends at the player's rabbit.
function advanceChaser(chaser, rabbits, dt) {
  const far = (a,b) => Math.hypot(a[0]-b[0],a[1]-b[1]);
  const nearest = list => list.reduce((a,b) => !a || far(b.point,chaser.at)<far(a.point,chaser.at) ? b : a,null);
  function walk(to, speed) {
    const length = far(to,chaser.at), steps = Math.ceil(speed*dt*resolution);
    if (length<.01 || !steps) return;
    const [dx,dy] = [(to[0]-chaser.at[0])/length,(to[1]-chaser.at[1])/length];
    chaser.facing = Math.atan2(dx,dy);
    const stride = Math.min(length,speed*dt)/steps, free = point => walkable[cell(point)];
    for (let i=0; i<steps; i++) {
      const [x,z] = chaser.at, u = x+dx*stride, v = z+dy*stride;
      if (free([u,v])) chaser.at = [u,v];
      else if (free([u,z])) chaser.at = [u,z];
      else if (free([x,v])) chaser.at = [x,v];
    }
  }
  const tire = () => Object.assign(chaser,{mood:'back',strolled:0}) && undefined;
  if (chaser.mood === 'back') {
    walk(chaser.post,chase.stroll);
    chaser.strolled += dt;
    // One that is stuck behind something on the way lies down where it is.
    if (far(chaser.post,chaser.at)<.1 || chaser.strolled>chase.leash/chase.stroll+3) Object.assign(chaser,{mood:'rest',rested:0});
    return;
  }
  if (chaser.mood === 'rest') {
    chaser.rested += dt;
    const seen = chaser.rested>=chase.rest && nearest(rabbits.filter(({point,elevation}) => elevation<chase.height
      && far(point,chaser.at)<chase.sight && far(point,chaser.post)<chase.leash && clearSight(chaser.at,point)));
    if (!seen) return;
    Object.assign(chaser,{mood:'chase',chased:0,lost:0});
    return 'seen';
  }
  const prey = nearest(rabbits.filter(({point}) => far(point,chaser.post)<chase.leash));
  chaser.chased += dt;
  // A rabbit in the air comes down again. One that stays up is standing on something.
  chaser.lost = prey?.elevation>=chase.height ? chaser.lost+dt : 0;
  if (!prey || chaser.chased>chase.wind || chaser.lost>16/gravity+.7) return tire();
  walk(prey.point,chase.speed);
  if (far(prey.point,chaser.at)>=chase.reach || prey.elevation>=chase.height) return;
  tire();
  if (prey === rabbits[0]) return 'caught';
}

// The other rabbit in a race for the carrots of a level in levels.js. It always runs to the carrot it has the
// shortest way to, rests a little after taking one, and never hops. How hard it is to beat changes only its pace,
// as a part of the rabbit's `run`, and its pause in seconds. `stars` is what beating it gives.
const race = {run:5.5, reach:1.25, margin:6, rivals:{
  easy:{label:'Let', pace:.65, pause:1.2, stars:1},
  normal:{label:'Mellem', pace:.85, pause:.7, stars:2},
  hard:{label:'Svær', pace:1, pause:.3, stars:3},
}};
// The open ground around the spots of a race, noted down once, so the race goes on where the player's town is let go.
// It is in squares two cells wide, open where every cell they touch is. Null while some of the town is not here yet.
function surveyRace({start,rival,points}) {
  const spots = [start,rival,...points], us = spots.map(p => p[0]), vs = spots.map(p => p[1]), step = 2/resolution;
  const left = Math.min(...us)-race.margin, top = Math.min(...vs)-race.margin;
  const wide = Math.ceil((Math.max(...us)+race.margin-left)/step), deep = Math.ceil((Math.max(...vs)+race.margin-top)/step);
  for (let j=0; j<=8; j++) for (let i=0; i<=8; i++)
    if (!cell([left+wide*step*i/8,top+deep*step*j/8])) return null;
  const across = 2*wide+1, cells = new Uint8Array(across*(2*deep+1)), open = new Uint8Array(wide*deep);
  const cellAt = (a,b) => cell([left+(a-1)*step/2,top+(b-1)*step/2]);
  for (let b=0; b<=2*deep; b++) for (let a=0; a<across; a+=32) {
    // Along a row the cells of one piece of town follow each other, so its two ends are enough to look up.
    const count = Math.min(31,across-1-a), first = cellAt(a,b), whole = cellAt(a+count,b)-first === count;
    for (let k=0; k<=count; k++) cells[b*across+a+k] = walkable[whole ? first+k : cellAt(a+k,b)];
  }
  // The outermost squares stay closed, so a search never runs over an edge.
  for (let j=1; j<deep-1; j++) for (let i=1; i<wide-1; i++) {
    let free = 1;
    for (let b=2*j; b<=2*j+2; b++) for (let a=2*i; a<=2*i+2; a++) free &= cells[b*across+a];
    open[j*wide+i] = free;
  }
  return {open,wide,deep,left,top,step};
}
const squareOf = ({left,top,step,wide}, [u,v]) => Math.round((v-top)/step)*wide+Math.round((u-left)/step);
// Whether every square that a straight line touches is open.
function clearWay({open,left,top,step,wide}, from, to) {
  const [a,b,c,d] = [(from[0]-left)/step,(from[1]-top)/step,(to[0]-left)/step,(to[1]-top)/step];
  const [low,high] = [Math.min(a,c),Math.max(a,c)], rise = high-low>1e-9 ? (d-b)/(c-a) : 0;
  for (let i=Math.round(low); i<=Math.round(high); i++) {
    // Where the line comes into this column of squares, and where it leaves it.
    const [y,z] = rise ? [Math.max(low,i-.5),Math.min(high,i+.5)].map(x => b+(x-a)*rise) : [b,d];
    for (let j=Math.round(Math.min(y,z)-1e-6); j<=Math.round(Math.max(y,z)+1e-6); j++) if (!open[j*wide+i]) return false;
  }
  return true;
}
// The shortest way over open squares to the nearest of some points, as {goal, path}, or null if there is none.
// Dijkstra's search, with a straight step costing 5 and a slanting one 7. No slanting step cuts a corner.
function findWay(ground, from, goals) {
  const {open,wide,left,top,step} = ground, begin = squareOf(ground,from), ends = new Map(goals.map(p => [squareOf(ground,p),p]));
  const cost = new Uint32Array(open.length).fill(-1), came = new Uint32Array(open.length), waiting = Array.from({length:8},() => []);
  // The straight steps, then the slanting ones with the two straight ones beside each.
  const straight = [1,-1,wide,-wide], slanting = [1,-1].flatMap(a => [wide,-wide].map(b => [a+b,a,b])).flat();
  function reach(i, next, total) {
    if (!open[next] || cost[next]<=total) return 0;
    cost[next] = total;
    came[next] = i;
    waiting[total%8].push(next);
    return 1;
  }
  cost[begin] = 0;
  waiting[0].push(begin);
  for (let far=0, count=1; count; far++) {
    const turn = waiting[far%8];
    for (const i of turn) {
      count--;
      if (cost[i] !== far) continue;
      if (ends.has(i)) return {goal:ends.get(i), path:straighten(i)};
      for (let k=0; k<4; k++) count += reach(i,i+straight[k],far+5);
      for (let k=0; k<12; k+=3) if (open[i+slanting[k+1]] && open[i+slanting[k+2]]) count += reach(i,i+slanting[k],far+7);
    }
    turn.length = 0;
  }
  return null;
  // Leaves out the turns that a straight line can do without.
  function straighten(end) {
    const way = [ends.get(end).slice(0,2)], path = [];
    for (let i=came[end]; end !== begin && i !== begin; i=came[i]) way.unshift([left+i%wide*step,top+Math.floor(i/wide)*step]);
    for (let at=from, k=0; k<way.length; k++) {
      while (k+1<way.length && clearWay(ground,at,way[k+1])) k++;
      path.push(at = way[k]);
    }
    return path;
  }
}
const newRacer = at => ({at:at.slice(0,2), goal:null, path:[], rest:0, seen:0});
// Moves a racer for `dt` seconds over the ground of surveyRace, at the pace and pause of one of race.rivals.
// `points` are the carrots left. Gives the one it takes, if any.
function advanceRacer(racer, points, ground, {pace,pause}, dt) {
  const far = p => Math.hypot(p[0]-racer.at[0],p[1]-racer.at[1]);
  const rested = Math.min(racer.rest,dt);
  racer.rest -= rested;
  // Those high up take a hop, so it leaves them. It looks again only when a carrot is gone.
  if (!points.includes(racer.goal) && racer.seen !== points.length) {
    racer.seen = points.length;
    const way = findWay(ground,racer.at,points.filter(point => !point[2]));
    Object.assign(racer,way || {goal:null,path:[]});
  }
  if (!racer.goal) return;
  for (let left=pace*race.run*(dt-rested); left>0 && racer.path.length;) {
    const [to] = racer.path, length = far(to), part = Math.min(1,left/(length || 1));
    racer.at = length<=left ? racer.path.shift() : racer.at.map((value,i) => value+(to[i]-value)*part);
    left -= length;
  }
  if (racer.rest || far(racer.goal)>=race.reach) return;
  const {goal} = racer;
  Object.assign(racer,{goal:null,path:[],rest:pause});
  return goal;
}
// A race is over as soon as one side has more than half: 'won' or 'lost' for the player, or null.
const raceEnd = (own, rivals, total) => 2*own>total ? 'won' : 2*rivals>total ? 'lost' : null;
// The stars of a race are for the hardest rival beaten, and an easier one afterwards takes none away.
const raceStars = (before, beaten) => Math.max(before || 0,race.rivals[beaten]?.stars || 0);
