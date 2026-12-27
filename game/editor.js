// The world editor, at ?editor: explore the world, click on something and write a note about it. The notes become an
// issue on GitHub, for an agent to change the world by. index.html loads this only there, and its names are used directly.
import * as T from './three.module.min.js';

const version = new URL(import.meta.url).search;
const [{townSpot,townHeight,viewQuery,readView,issueFor},{openSkraafoto,directions}] =
  await Promise.all([import('./notes.js'+version),import('./skraafoto.js'+version)]);

const notesKey = 'rabbit-notes-v1', photoKey = 'rabbit-skraafoto-v1';
function read(key, fallback) {
  try { return JSON.parse(localStorage.getItem(key)) ?? fallback; } catch { return fallback; }
}
function keep(key, value) {
  try { localStorage.setItem(key,JSON.stringify(value)); } catch { /* Kept until the page closes. */ }
}

const page = `
  <div id="skraafoto" hidden></div>
  <div id="pins"><svg aria-hidden="true"></svg><div></div></div>
  <details id="editor" open>
    <summary>📝 Noter <span></span></summary>
    <p id="editor-hint">Klik på noget i verden, og skriv, hvad der skal ændres.</p>
    <form id="note" hidden>
      <label for="note-text"></label>
      <textarea id="note-text" rows="4" maxlength="1000" required placeholder="Hvad skal ændres?"></textarea>
      <label><input type="checkbox"> Flere punkter: klik en linje eller et område op</label>
      <div><button class="primary">Gem</button> <button type="button" value="cancel">Fortryd</button>
        <button type="button" value="delete">Slet</button></div>
    </form>
    <ol id="notes"></ol>
    <a id="send" class="primary" target="_blank" rel="noopener" hidden></a>
    <details id="photos">
      <summary>📷 Skråfoto</summary>
      <form id="photo-key">
        <label>Nøgle fra <a href="https://dataforsyningen.dk/" target="_blank" rel="noopener">Dataforsyningen</a>
          <input name="key" type="password" autocomplete="off" required></label>
        <label>Byens midte i UTM 32: øst, nord, højde i meter
          <input name="middle" inputmode="text" autocomplete="off" required placeholder="øst, nord, højde"></label>
        <p>Begge dele bliver i denne browser. De kommer ikke med på GitHub.</p>
        <button class="primary">Gem</button>
      </form>
      <div id="photo-view">
        <div role="group" aria-label="Skråfoto set mod"></div>
        <label>Foto <input type="range" min="0" max="100" value="60" aria-label="Hvor tydeligt fotoet er"> </label>
        <button type="button" value="forget">Ret nøgle og midte</button>
        <p><small>Foto: Klimadatastyrelsen, CC BY 4.0</small></p>
      </div>
      <p id="photo-status" role="status"></p>
    </details>
  </details>`;

export function startEditor() {
  const style = document.createElement('link');
  Object.assign(style,{rel:'stylesheet',href:new URL('editor.css'+version,import.meta.url).href});
  document.head.append(style);
  canvas.insertAdjacentHTML('afterend',page);
  game.classList.add('editing');
  const [frame,pins,panel,form,list,send] = ['skraafoto','pins','editor','note','notes','send'].map(id => document.getElementById(id));
  // On a small screen it opens when something is clicked on.
  panel.open = !touchLayout.matches;
  // The game's own keys are not for someone who writes.
  panel.addEventListener('keydown',event => event.stopPropagation());

  // ---------- where the rabbit is and looks ----------

  const {stage} = world;
  const spotOf = ([u,y,v]) => [...townSpot([u,v]),(y-terrainAt(u,v))/1.36];
  const pointOf = ([east,north,up]) => {
    const [u,v] = inTown(east,north);
    return [u,terrainAt(u,v)+up*1.36,v];
  };
  const viewNow = () => ({at:[...townSpot(position),elevation/1.36],...world.view,style:styleId});
  function goTo({at:[east,north,up],yaw,pitch,zoom}) {
    position = inTown(east,north).slice(0,2);
    elevation = up*1.36;
    if (up>.2) {
      flightUI(true);
      velocity = 0;
      targetHeight = elevation;
    }
    world.view = {yaw,pitch,zoom};
  }

  // ---------- what was clicked on ----------

  const ray = new T.Raycaster(), away = new T.Vector3();
  const shown = object => {
    for (let part = object; part; part = part.parent) if (!part.visible) return false;
    return true;
  };
  const near = (rows, [u,v], reach, spot) => {
    let best = null, least = reach;
    for (const row of rows) {
      const [a,b] = spot(row), far = Math.hypot(a-u,b-v);
      if (far<least) [best,least] = [row,far];
    }
    return best;
  };
  const fromHome = ([east,north]) => [75+east*.0136,68.2-north*.0136];
  function whatIs(object, [u,y,v], part) {
    const names = [];
    for (let up = object; up; up = up.parent) {
      if (up.userData.house) {
        const {name,at} = up.userData.house;
        return 'house'+(name ? ` "${name}"` : '')+(at ? `, "at" [${at}] in its file` : '');
      }
      if (up.name && up.name !== 'town') names.push(up.name);
    }
    if (names.includes('landmarks')) {
      const thing = near(part?.things || [],[u,v],8,({at}) => inTown(...at));
      if (thing) return `"${thing.kind}" at [${thing.at.map(value => Math.round(value*10)/10)}] in game/landmarks.js`;
    }
    if (names.length) return names[0];
    if (y-terrainAt(u,v)<.3) return 'ground';
    const {trees} = part?.data || stage.data;
    const tree = near(trees,[u,v],4,fromHome);
    return tree ? `tree (${tree[4]})` : 'something without a name';
  }
  function pick(event) {
    const {left,top,width:w,height:h} = canvas.getBoundingClientRect();
    ray.setFromCamera({x:(event.clientX-left)/w*2-1,y:1-(event.clientY-top)/h*2},stage.camera);
    // From above, the sky and what floats in the air are in the way, and so is the rabbit.
    const hit = ray.intersectObjects(stage.scene.children.filter(child => child !== stage.actors),true).find(({object}) =>
      shown(object) && object.name !== 'ink' && object.material.depthWrite !== false);
    if (!hit) return null;
    const point = hit.point.toArray(), [u,,v] = point;
    const part = atHome([u,v]) ? null : [...town.parts.values()].find(({box}) => u>=box.west && u<=box.east && v>=box.north && v<=box.south);
    return {at:spotOf(point),what:whatIs(hit.object,point,part)};
  }

  // ---------- the notes ----------

  let notes = read(notesKey,[]), open = null, press = null;
  if (!Array.isArray(notes)) notes = [];
  // A note is at a point, and may have `more` after it: a line, or an area by its corners. `more` here is the open note's.
  const mostPoints = 20, marks = [], [lines,flags] = pins.children, several = form.querySelector('[type=checkbox]');
  let more = [], drawn = [];
  function mark(at, label, note) {
    const pin = document.createElement('button');
    pin.textContent = label;
    pin.setAttribute('aria-label','Note '+label);
    pin.onclick = () => note && edit(note);
    flags.append(pin);
    marks.push({pin,at});
  }
  let guide = null;
  function show() {
    keep(notesKey,notes);
    panel.querySelector('summary span').textContent = notes.length || '';
    flags.replaceChildren();
    marks.length = 0;
    if (guide) mark(guide,'★');
    if (open && !notes.includes(open)) mark(open.at,'?');
    drawn = [...notes,...open && !notes.includes(open) ? [open] : []]
      .map(note => [note.at,...(note === open ? more : note.more || [])]).filter(points => points.length>1);
    lines.replaceChildren(...drawn.map(() => document.createElementNS('http://www.w3.org/2000/svg','polyline')));
    list.replaceChildren(...notes.map((note,i) => {
      mark(note.at,i+1,note);
      const row = document.createElement('li'), number = document.createElement('b'), box = document.createElement('input'), text = document.createElement('button');
      number.textContent = i+1;
      Object.assign(box,{type:'checkbox',checked:!note.sent});
      box.setAttribute('aria-label',`Send note ${i+1} med`);
      box.onchange = () => {
        note.sent = !box.checked;
        show();
      };
      text.type = 'button';
      text.textContent = note.text;
      text.onclick = () => edit(note);
      row.append(number,box,text);
      return row;
    }));
    const waiting = notes.filter(note => !note.sent);
    send.hidden = !waiting.length;
    if (!waiting.length) return;
    const {href,count} = issueFor(waiting,rabbitHost.editor);
    send.href = href;
    send.textContent = count<waiting.length ? `Opret issue med de første ${count} af ${waiting.length}`
      : count === 1 ? 'Opret issue med 1 note' : `Opret issue med ${count} noter`;
    send.onclick = () => {
      // Once the browser has followed the link.
      setTimeout(() => {
        for (const note of waiting.slice(0,count)) note.sent = true;
        show();
      });
    };
  }
  const text = form.querySelector('textarea');
  function edit(note) {
    open = note;
    panel.open = true;
    form.hidden = false;
    form.querySelector('label').textContent = note.what;
    form.querySelector('[value=delete]').hidden = !notes.includes(note);
    text.value = note.text;
    more = [...note.more || []];
    several.checked = !!more.length;
    resetInput();
    show();
    text.focus();
  }
  function close() {
    open = null;
    form.hidden = true;
    show();
    canvas.focus({preventScroll:true});
  }
  form.onsubmit = event => {
    event.preventDefault();
    if (!text.value.trim()) return;
    // A changed note is one to send again.
    const next = {text:text.value.trim(),more};
    if (JSON.stringify(next) !== JSON.stringify({text:open.text,more:open.more || []})) Object.assign(open,next,{sent:false});
    if (!notes.includes(open)) notes.push(open);
    close();
  };
  form.onkeydown = event => {
    if (event.key === 'Escape') close();
    if (event.key === 'Enter' && (event.ctrlKey || event.metaKey)) form.requestSubmit();
  };
  form.querySelector('[value=cancel]').onclick = close;
  several.onchange = () => {
    if (!several.checked) more = [];
    show();
  };
  form.querySelector('[value=delete]').onclick = () => {
    notes = notes.filter(note => note !== open);
    close();
  };

  // A click is a press that does not turn into a look around. On a touch screen the stick's half lies over the world.
  const world3D = [canvas,document.querySelector('#move-zone')];
  game.addEventListener('pointerdown',event => {
    press = world3D.includes(event.target) && event.isPrimary && event.button === 0 && !canvas.hidden
      ? {x:event.clientX,y:event.clientY,time:event.timeStamp} : null;
  });
  game.addEventListener('pointerup',event => {
    const still = press && event.isPrimary && Math.hypot(event.clientX-press.x,event.clientY-press.y)<6 && event.timeStamp-press.time<600;
    press = null;
    const hit = still && pick(event);
    if (!hit) return;
    if (open && several.checked) {
      if (more.length+1<mostPoints) more.push(hit.at);
      return show();
    }
    const seen = photos?.showing;
    edit({...hit,text:open && !notes.includes(open) ? text.value : '',view:viewNow(),
      ...mission.explore ? {} : {level:mission.name},
      // Not the photo's name, which would tell where the town is.
      ...seen ? {photo:`${seen.year}, looking ${seen.direction === 'nadir' ? 'straight down' : seen.direction}`} : {}});
  });

  // ---------- skråfoto ----------

  let photos = null;
  const keyForm = document.querySelector('#photo-key'), photoView = document.querySelector('#photo-view');
  const status = document.querySelector('#photo-status'), sides = photoView.firstElementChild;
  const strength = photoView.querySelector('[type=range]');
  function look(side) {
    photos?.look(side);
    for (const button of sides.children) button.setAttribute('aria-pressed',button.value === (side || ''));
  }
  function setUp() {
    look(null);
    const saved = read(photoKey,null);
    photos = saved && openSkraafoto({world,frame,...saved,say:message => { status.textContent = message; },
      spot:() => [...townSpot(position),townHeight(terrainAt(...position))/100]});
    keyForm.hidden = !!saved;
    photoView.hidden = !saved;
  }
  for (const [side,label] of [['','Fra'],...Object.entries(directions)]) {
    const button = document.createElement('button');
    Object.assign(button,{type:'button',value:side,textContent:label});
    button.onclick = () => {
      look(side || null);
      canvas.focus({preventScroll:true});
    };
    sides.append(button);
  }
  const fade = () => { frame.style.opacity = strength.value/100; };
  strength.oninput = fade;
  fade();
  keyForm.onsubmit = event => {
    event.preventDefault();
    const {key,middle} = keyForm.elements, place = middle.value.trim().split(/[\s;,]+/).map(Number);
    // Denmark in UTM 32.
    const [east,north,up] = place, right = place.length === 3 && east>4e5 && east<9e5 && north>6e6 && north<64e5 && Math.abs(up)<200;
    middle.setCustomValidity(right ? '' : 'Skriv tre tal i meter: øst, nord og højde.');
    if (!keyForm.reportValidity()) return;
    keep(photoKey,{key:key.value.trim(),middle:place});
    setUp();
  };
  keyForm.elements.middle.oninput = event => event.target.setCustomValidity('');
  photoView.querySelector('[value=forget]').onclick = () => {
    const saved = read(photoKey,null);
    keyForm.elements.key.value = saved?.key || '';
    keyForm.elements.middle.value = saved?.middle.join(', ') || '';
    try { localStorage.removeItem(photoKey); } catch { /* It was never kept. */ }
    setUp();
  };
  setUp();

  // ---------- and off it goes ----------

  function follow() {
    requestAnimationFrame(follow);
    pins.hidden = game.hidden || canvas.hidden;
    if (canvas.hidden && photos?.showing) look(null);
    if (pins.hidden) return;
    const {camera} = stage, w = canvas.clientWidth, h = canvas.clientHeight;
    for (const {pin,at} of marks) {
      const point = pointOf(at);
      away.set(...point).project(camera);
      pin.hidden = Math.abs(away.z)>1 || Math.hypot(point[0]-position[0],point[2]-position[1])>90;
      pin.style.translate = `${(away.x+1)/2*w}px ${(1-away.y)/2*h}px`;
    }
    drawn.forEach((points,i) => {
      const seen = points.map(at => away.set(...pointOf(at)).project(camera).toArray());
      // A line that goes behind the camera would come out on the wrong side.
      lines.children[i].setAttribute('points',seen.some(([,,far]) => Math.abs(far)>1) ? ''
        : seen.map(([a,b]) => [(a+1)/2*w,(1-b)/2*h]).join(' '));
    });
  }
  const {style:wanted,view,mark:marked} = readView(location.search);
  if (wanted && wanted !== styleId) document.querySelector(`#styles button[value="${CSS.escape(wanted)}"]`)?.click();
  guide = marked;
  rabbit ||= 'Snefnug';
  menu.hidden = levels.hidden = true;
  startMission(null,exploration);
  if (view) goTo(view);
  show();
  follow();
}
