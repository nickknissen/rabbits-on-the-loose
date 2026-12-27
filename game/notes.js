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

// A view is {at:[east,north,up], yaw, pitch, zoom, style}: `at` in metres in town, and `up` over the ground.
// `mark` is a point to show in it, the same way.
export function viewQuery({at,yaw,pitch,zoom,style}, mark) {
  const list = values => values.map(value => metres(value,2)).join(',');
  return '?editor&style='+style+'&at='+list(at)+'&look='+list([yaw,pitch,zoom])+(mark ? '&mark='+list(mark) : '');
}
export function readView(query) {
  const given = new URLSearchParams(query);
  const list = name => {
    const values = (given.get(name) || '').split(',').map(Number);
    return values.length === 3 && values.every(Number.isFinite) ? values : null;
  };
  const at = list('at'), [yaw,pitch,zoom] = list('look') || [0,0,1];
  return {style:given.get('style'),mark:list('mark'),
    view:at && {at,yaw,pitch:Math.max(-1.3,Math.min(1.3,pitch)),zoom:Math.max(.65,Math.min(2.4,zoom))}};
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
