// The notes of the world editor: where things are in the files behind the world, links to a view of it, and the issue
// a list of notes becomes. Rules only, without a page. `inTown` and `rabbitHome` come from levels.js and home.js.

// Metres east and north of the middle of the town, the other way of `inTown`.
export function townSpot([u,v]) {
  const [east,north] = rabbitHome.place;
  return [((u-75)/.0136+east)/100,((68.2-v)/.0136+north)/100];
}
// Centimetres over the level the heights in ../town count from.
export const townHeight = y => y/.0136-rabbitHome.place[2];

const metres = (value, digits = 1) => Number(value.toFixed(digits));

// Where a point is, for someone who is to change what is there: as code, and in which file.
function whereabouts(point) {
  const [u,v] = point, [east,north] = townSpot(point);
  const {west,east:right,north:top,south} = rabbitHome.drawn, a = (u-75)/.0136, b = (68.2-v)/.0136;
  if (a>=west && a<=right && b>=south && b<=top) return {
    code:`by(${metres(a/100)}, ${metres(-b/100)}) in \`game/home/home.js\``,
    file:`\`game/home/neighborhood.json\`, written by \`scripts/build_home.py\`, near [${Math.round(a)}, ${Math.round(b)}] in its centimetres from the house`};
  const piece = [east,north].map(value => Math.floor(value/48)).join('_');
  return {code:`inTown(${metres(east)}, ${metres(north)})`,
    file:`\`game/town/${piece}.json\`, near [${Math.round(east*100)}, ${Math.round(north*100)}] in its centimetres`};
}

// A view is {at:[east,north], yaw, tilt, far, style}: the place in the middle, in metres in town, seen from `far` metres
// away and down by `tilt`. `mark` is a point to show in it, with its height over the ground.
// The links of older issues have `at` with a height as a third number and `look` with a zoom: a rabbit flew around here
// then, and that was its place. So have the notes from then that are still in a browser.
export function viewQuery({at,yaw,style,...view}, mark) {
  const list = values => values.map(value => metres(value,2)).join(',');
  return '?editor&style='+style+'&at='+list(at)
    +'&look='+list([yaw,...'far' in view ? [view.tilt,view.far] : [view.pitch,view.zoom]])+(mark ? '&mark='+list(mark) : '');
}
export function readView(query) {
  const given = new URLSearchParams(query);
  const list = (name, ...lengths) => {
    const text = given.get(name) || '', values = text.split(',').map(Number);
    return text && lengths.includes(values.length) && values.every(Number.isFinite) ? values : null;
  };
  const at = list('at',2,3), look = list('look',3);
  return {style:given.get('style'),mark:list('mark',3),view:at && (at.length === 3 ? behindRabbit(at,look || [0,0,1])
    : {at,yaw:look?.[0] ?? 0,tilt:look?.[1] ?? .8,far:look?.[2] ?? 60})};
}
// What a rabbit saw from `up` metres over the ground, where the camera stood a little behind it, as in world.js.
function behindRabbit([east,north,up], [yaw,pitch,zoom]) {
  const angle = Math.min(1.42,(up>.2 ? .63 : .42)+Math.max(-.24,Math.min(.65,pitch)));
  const away = 3.02*Math.max(.65,Math.min(2.4,zoom)), back = away*Math.cos(angle);
  const over = away*Math.sin(angle)+Math.max(0,1.3-back)*.72, high = .14+Math.max(0,up)*1.36+over;
  const tilt = Math.atan2(over,back+Math.min(.95,back*.5+.05)), ahead = (high/Math.tan(tilt)-back)/1.36;
  return {at:[east-Math.sin(yaw)*ahead,north+Math.cos(yaw)*ahead],yaw,tilt,far:high/Math.sin(tilt)/1.36,
    // The ground its height was counted from.
    level:[east,north]};
}

function describe(note, number, site) {
  const {code,file} = whereabouts(inTown(...note.at)), up = metres(note.at[2]);
  return [`### Note ${number}`,'',note.text,'',
    `- What: ${note.what}`,
    `- Where: ${code.startsWith('by') ? '`'+code.replace(' in ','` in ') : '`'+code+'`'}${up>.2 ? `, ${up} m over the ground` : ''}`,
    ...note.more?.length ? [`- On through: ${note.more.map(at => '`'+whereabouts(inTown(...at)).code.split(' in ')[0]+'`').join(', ')} (a line, or the outline of an area)`] : [],
    `- Data: ${file}`,
    `- World: ${note.view.style}${note.level ? `, level "${note.level}"` : ''}`,
    ...note.photo ? [`- Seen on skråfoto: ${note.photo}`] : [],
    `- [See it](${site}${viewQuery(note.view,note.at)})`].join('\n');
}

// GitHub refuses an address much longer than this.
const longest = 7500;
// The address of a new issue filled in with as many of the notes, from the first on, as one address has room for.
export function issueFor(notes, {repository,site}) {
  const address = count => {
    const some = notes.slice(0,count), first = [...some[0].text.split('\n')[0]];
    const title = 'World: '+(first.length>60 ? first.slice(0,59).join('')+'…' : first.join(''))+(count>1 ? ` (+${count-1})` : '');
    const body = ['From the world editor. "World editor" in README.md tells how to work with these notes.',
      ...some.map((note,i) => describe(note,i+1,site))].join('\n\n');
    return repository+'/issues/new?'+new URLSearchParams({title,body,labels:'ready-for-agent'});
  };
  let count = 1;
  while (count<notes.length && address(count+1).length<=longest) count++;
  return {href:address(count),count};
}
