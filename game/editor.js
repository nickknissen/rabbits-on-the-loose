// The world editor, at ?editor: move over the town like over a map, click on something and write a note about it. The
// notes become an issue on GitHub, for an agent to change the world by. index.html loads this only there, and its names
// are used directly. The game itself stands still.
import * as T from './three.module.min.js';

const version = new URL(import.meta.url).search;
const [{townSpot,townHeight,viewQuery,readView,issueFor},{openSkraafoto,directions},{createViewpoint,metre},{openRelief},
  {createOverlays,switches}] = await Promise.all(['notes','skraafoto','viewpoint','relief','overlays']
  .map(name => import('./'+name+'.js'+version)));

const notesKey = 'rabbit-notes-v1', photoKey = 'rabbit-skraafoto-v1', layersKey = 'rabbit-editor-layers-v1';
function read(key, fallback) {
  try { return JSON.parse(localStorage.getItem(key)) ?? fallback; } catch { return fallback; }
}
function keep(key, value) {
  try { localStorage.setItem(key,JSON.stringify(value)); } catch { /* Kept until the page closes. */ }
}

const page = `
  <div id="skraafoto" hidden></div>
  <canvas id="outlines" aria-hidden="true"></canvas>
  <div id="pane" tabindex="0" role="application" aria-label="Byen set fra oven. Piletasterne flytter, plus og minus zoomer, Skift og piletasterne drejer.">
    <div id="pins"><svg aria-hidden="true"></svg><div></div></div>
  </div>
  <div id="compass" role="group" aria-label="Udsyn">
    <button type="button" value="in" aria-label="Zoom ind">+</button>
    <button type="button" value="out" aria-label="Zoom ud">−</button>
    <button type="button" value="tilt" aria-label="Lige ned eller på skrå">2D</button>
    <button type="button" value="north" aria-label="Nord opad"><svg viewBox="0 0 24 24" aria-hidden="true">
      <path d="M12 2l5 10H7z" fill="#d42a3c"/><path d="M12 22l5-10H7z" fill="#8d9a94"/></svg></button>
  </div>
  <details id="layers" class="panel" open>
    <summary>🗺️ Lag</summary>
    <div id="worlds" role="group" aria-label="Verden"></div>
    <div id="switches"></div>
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
  </details>
  <details id="editor" class="panel" open>
    <summary>📝 Noter <span></span></summary>
    <p id="editor-hint"></p>
    <form id="note" hidden>
      <label for="note-text"></label>
      <textarea id="note-text" rows="4" maxlength="1000" required placeholder="Hvad skal ændres?"></textarea>
      <label><input type="checkbox"> Flere punkter: klik en linje eller et område op</label>
      <div><button class="primary">Gem</button> <button type="button" value="cancel">Fortryd</button>
        <button type="button" value="delete">Slet</button></div>
    </form>
    <ol id="notes"></ol>
    <a id="send" class="primary" target="_blank" rel="noopener" hidden></a>
  </details>`;

export async function startEditor() {
  const style = document.createElement('link');
  Object.assign(style,{rel:'stylesheet',href:new URL('editor.css'+version,import.meta.url).href});
  document.head.append(style);
  canvas.insertAdjacentHTML('afterend',page);
  game.classList.add('editing');
  const [frame,sheet,pane,pins,compass,layers,panel,form,list,send] =
    ['skraafoto','outlines','pane','pins','compass','layers','editor','note','notes','send'].map(id => document.getElementById(id));
  // The game's own keys are not for someone who writes.
  for (const box of [layers,panel]) box.addEventListener('keydown',event => event.stopPropagation());
  // On a small screen there is room for one of them, and Noter opens when something is clicked on.
  const narrow = window.matchMedia('(max-width: 700px)');
  if (narrow.matches || touchLayout.matches) layers.open = panel.open = false;
  for (const [box,other] of [[layers,panel],[panel,layers]])
    box.addEventListener('toggle',event => { if (event.target === box && box.open && narrow.matches) other.open = false; });
  document.querySelector('#editor-hint').textContent = (touchLayout.matches
    ? 'Træk for at flytte. Brug to fingre til at zoome og dreje. Tryk' : 'Træk for at flytte, rul for at zoome, og træk med højre for at dreje. Klik')
    + ' på noget, og skriv, hvad der skal ændres.';

  // ---------- the view ----------

  const {stage} = world, {scene,camera,renderer} = stage;
  const relief = await openRelief({town,stands:stage.stands,
    shrink:Math.min(touchLayout.matches ? 2048 : 4096,renderer.capabilities.maxTextureSize)});
  const {heightAt} = relief;
  scene.add(relief.mesh);
  const spotOf = ([u,y,v]) => [...townSpot([u,v]),(y-heightAt(u,v))/metre];
  const pointOf = ([east,north,up]) => {
    const [u,v] = inTown(east,north);
    return [u,heightAt(u,v)+up*metre,v];
  };
  const viewpoint = createViewpoint({camera,heightAt,limits:town.limits,roofAt:(u,v) => roofAt([u,v])?.top || 0});
  const viewNow = () => {
    const {focus:[u,,v],yaw,tilt,far} = viewpoint;
    return {at:townSpot([u,v]),yaw,tilt,far:far/metre,style:styleId};
  };
  const goTo = ({at,yaw,tilt,far,level = at}) =>
    viewpoint.go({at:inTown(...at),yaw,tilt,far:far*metre,height:heightAt(...inTown(...level))});

  // ---------- what is shown ----------

  // The switches that are on, and the side and strength of the photos.
  const layersKept = {on:['notes'],...read(layersKey,{})};
  const on = new Set(Array.isArray(layersKept.on) ? layersKept.on : []);
  const remember = changes => keep(layersKey,Object.assign(layersKept,changes,{on:[...on]}));
  document.querySelector('#switches').replaceChildren(...switches.map(([name,label,color]) => {
    const row = document.createElement('label'), box = document.createElement('input'), swatch = document.createElement('i');
    Object.assign(box,{type:'checkbox',name,checked:on.has(name)});
    box.setAttribute('role','switch');
    swatch.style.background = color || 'none';
    box.onchange = () => {
      if (box.checked) on.add(name);
      else on.delete(name);
      remember();
      show();
    };
    row.append(box,swatch,label);
    return row;
  }));
  // The buttons of the level screen choose the world, and keep the choice.
  const worlds = document.querySelector('#worlds'), pictures = [...document.querySelectorAll('#styles button')];
  function chooseWorld(id) {
    if (id && id !== styleId) pictures.find(({value}) => value === id)?.click();
    for (const button of worlds.children) button.setAttribute('aria-pressed',button.value === styleId);
    relief.setStyle(styleId);
  }
  worlds.append(...pictures.map(({value,textContent}) => {
    const button = document.createElement('button');
    Object.assign(button,{type:'button',value,textContent:textContent.replace(/★.*/,'').trim()});
    button.onclick = () => chooseWorld(value);
    return button;
  }));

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
    if (y-heightAt(u,v)<.3) return 'ground';
    const {trees} = part?.data || stage.data;
    const tree = near(trees,[u,v],4,fromHome);
    return tree ? `tree (${tree[4]})` : 'something without a name';
  }
  // The first thing on a ray. With the map shown alone the map is all there is.
  function meet(alone) {
    // What floats in the air is in the way.
    return ray.intersectObjects(alone ? [relief.mesh] : scene.children.filter(child => child !== stage.actors),true).find(({object}) =>
      shown(object) && object.name !== 'ink' && object.material.depthWrite !== false);
  }
  const down = new T.Vector3(0,-1,0);
  // What is under a point on the screen, in the world.
  function touch(at) {
    ray.set(camera.position,away.set(...viewpoint.ray(at)));
    return meet(on.has('map'));
  }
  function pick(at) {
    let hit = touch(at);
    if (!hit) return null;
    const point = hit.point.toArray(), [u,,v] = point;
    // The map shows what stands there from above.
    if (on.has('map')) {
      ray.set(away.set(u,heightAt(u,v)+60,v),down);
      hit = meet() || hit;
    }
    const part = atHome([u,v]) ? null : [...town.parts.values()].find(({box}) => u>=box.west && u<=box.east && v>=box.north && v<=box.south);
    return {at:spotOf(point),what:whatIs(hit.object,hit.point.toArray(),part)};
  }

  // ---------- the notes ----------

  let notes = read(notesKey,[]), open = null;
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
  // `drawnAt` is when the picture was last drawn: at 0 it is drawn again at once.
  let guide = null, drawnAt = 0;
  function show() {
    keep(notesKey,notes);
    drawnAt = 0;
    panel.querySelector('summary span').textContent = notes.length || '';
    flags.replaceChildren();
    marks.length = 0;
    if (guide) mark(guide,'★');
    if (open && !notes.includes(open)) mark(open.at,'?');
    drawn = [...notes.filter(note => on.has('notes') || note === open),...open && !notes.includes(open) ? [open] : []]
      .map(note => [note.at,...(note === open ? more : note.more || [])]).filter(points => points.length>1);
    lines.replaceChildren(...drawn.map(() => document.createElementNS('http://www.w3.org/2000/svg','polyline')));
    list.replaceChildren(...notes.map((note,i) => {
      if (on.has('notes') || note === open) mark(note.at,i+1,note);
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
    show();
    text.focus();
  }
  function close() {
    open = null;
    form.hidden = true;
    show();
    pane.focus({preventScroll:true});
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

  function clickOn(at) {
    const hit = pick(at);
    if (!hit) return;
    if (open && several.checked) {
      if (more.length+1<mostPoints) more.push(hit.at);
      return show();
    }
    const seen = photos?.showing;
    edit({...hit,text:open && !notes.includes(open) ? text.value : '',view:viewNow(),
      // Not the photo's name, which would tell where the town is.
      ...seen ? {photo:`${seen.year}, looking ${seen.direction === 'nadir' ? 'straight down' : seen.direction}`} : {}});
  }

  // ---------- moving about ----------

  // What is held under a point on the screen: `place` in the world under the pointer or between two fingers. A zoom goes
  // on for a few frames, `left` of it.
  let grab = null, glide = null, wheel = null;
  const fingers = new Map(), keys = new Set();
  const local = event => {
    const {left,top} = pane.getBoundingClientRect();
    return [event.clientX-left,event.clientY-top];
  };
  // What is under a point on the screen, to hold on to. A thing as high as the camera would run off, so the ground
  // behind it is held instead.
  function placeAt(at) {
    viewpoint.pose();
    const point = touch(at)?.point.toArray(), {y} = camera.position, ground = viewpoint.focus[1];
    return point && point[1]<ground+(y-ground)*.7 ? point : viewpoint.onto(at,ground);
  }
  const between = () => {
    const [a,b] = [...fingers.values()].map(({at}) => at);
    return {at:[(a[0]+b[0])/2,(a[1]+b[1])/2],apart:Math.max(20,Math.hypot(b[0]-a[0],b[1]-a[1])),
      angle:Math.atan2(b[1]-a[1],b[0]-a[0])};
  };
  function letGo() {
    fingers.clear();
    keys.clear();
    grab = null;
    pane.classList.remove('dragging');
  }
  function seize() {
    glide = wheel = null;
    if (fingers.size === 2) {
      const now = between();
      grab = {place:placeAt(now.at),...now};
    } else {
      const [{from,at,turning}] = fingers.values();
      // What was under the pointer as it was pressed, which is a little behind by now.
      grab = turning ? {turning,at} : {place:placeAt(from),at};
    }
    for (const id of fingers.keys()) if (pane.hasPointerCapture(id) === false) pane.setPointerCapture(id);
    pane.classList.add('dragging');
  }
  pane.oncontextmenu = event => event.preventDefault();
  pane.onpointerdown = event => {
    if (event.target.closest('button') || ![0,2].includes(event.button) || fingers.size === 2) return;
    // A lost pointer must not hold on for ever.
    if (event.isPrimary) fingers.clear();
    const at = local(event);
    fingers.set(event.pointerId,{from:at,at,time:event.timeStamp,turning:event.button === 2 || event.ctrlKey || event.metaKey});
    if (fingers.size === 2) seize();
  };
  pane.onpointermove = event => {
    const finger = fingers.get(event.pointerId);
    if (!finger) return;
    const at = local(event), [x,y] = finger.at;
    finger.at = at;
    if (!grab) {
      // A hand is never quite still in a click.
      if (Math.hypot(at[0]-finger.from[0],at[1]-finger.from[1])<(event.pointerType === 'mouse' ? 4 : 9)) return;
      return seize();
    }
    if (fingers.size === 2) {
      const now = between(), around = now.angle-grab.angle;
      viewpoint.turn(Math.atan2(Math.sin(around),Math.cos(around)));
      viewpoint.far *= grab.apart/now.apart;
      Object.assign(grab,now);
    } else if (grab.turning) viewpoint.turn((x-at[0])*.006,(at[1]-y)*.005);
    else grab.at = at;
  };
  pane.onpointerup = pane.onpointercancel = event => {
    const finger = fingers.get(event.pointerId);
    if (!finger) return;
    fingers.delete(event.pointerId);
    if (grab) {
      // The finger still down carries on.
      if (fingers.size) {
        const [other] = fingers.values();
        other.from = other.at;
        return seize();
      }
      moveOn();
      return letGo();
    }
    if (event.type === 'pointerup' && !finger.turning && event.timeStamp-finger.time<600) clickOn(finger.at);
  };
  pane.addEventListener('wheel',event => {
    event.preventDefault();
    if (grab) return;
    const at = local(event), pinch = event.ctrlKey;
    // The same place as long as the pointer is still: looking it up takes longer than a turn of the wheel.
    if (!wheel || Math.hypot(at[0]-wheel.at[0],at[1]-wheel.at[1])>2 || event.timeStamp-wheel.time>1500) wheel = {at,place:placeAt(at)};
    wheel.time = event.timeStamp;
    zoomBy(event.deltaY*(event.deltaMode ? 30 : 1)*(pinch ? .01 : .0016),wheel);
  },{passive:false});
  function zoomBy(amount, {place,at} = {place:[...viewpoint.focus],at:viewpoint.middle}) {
    if (place) glide = {place,at,left:Math.max(-2.5,Math.min(2.5,(glide?.left || 0)+amount))};
  }
  const arrows = {ArrowLeft:[-1,0],ArrowRight:[1,0],ArrowUp:[0,-1],ArrowDown:[0,1]};
  // Before the game's own keys, of which only the one for full screen is left.
  window.addEventListener('keydown',event => {
    if (event.target.closest?.('.panel') || event.ctrlKey || event.metaKey || event.altKey) return;
    if (event.code !== 'KeyH') event.stopImmediatePropagation();
    if (arrows[event.key]) {
      event.preventDefault();
      keys.add(event.key);
    }
    if (event.key === '+' || event.key === '=') zoomBy(-.45);
    if (event.key === '-') zoomBy(.45);
  },true);
  window.addEventListener('keyup',event => keys.delete(event.key),true);
  let shift = false;
  for (const type of ['keydown','keyup']) window.addEventListener(type,event => { shift = event.shiftKey; },true);
  window.addEventListener('blur',letGo);
  const flat = () => viewpoint.tilt>1.5;
  for (const button of compass.children) button.onclick = () => {
    if (button.value === 'north') viewpoint.turn(-viewpoint.yaw);
    else if (button.value === 'tilt') viewpoint.turn(0,flat() ? .8-viewpoint.tilt : Math.PI/2);
    else zoomBy(button.value === 'in' ? -.7 : .7);
  };

  function moveOn(dt = 0) {
    if (grab?.place) viewpoint.hold(grab.place,grab.at);
    if (glide) {
      const step = Math.abs(glide.left)<.004 ? glide.left : glide.left*(1-Math.exp(-16*dt));
      viewpoint.zoom(Math.exp(step),glide.place,glide.at);
      glide.left -= step;
      if (!glide.left) glide = null;
    }
    if (keys.size && !grab) {
      const [across,down] = [0,1].map(axis => [...keys].reduce((sum,key) => sum+arrows[key][axis],0)), pace = viewpoint.far*.9*dt;
      if (shift) viewpoint.turn(-across*dt*1.4,-down*dt);
      else if (across || down) {
        const [u,y,v] = viewpoint.focus, c = Math.cos(viewpoint.yaw), s = Math.sin(viewpoint.yaw);
        viewpoint.hold([u+pace*(across*c+down*s),y,v+pace*(down*c-across*s)],viewpoint.middle);
      }
    }
    viewpoint.settle();
  }

  // ---------- skråfoto ----------

  let photos = null;
  const keyForm = document.querySelector('#photo-key'), photoView = document.querySelector('#photo-view');
  const status = document.querySelector('#photo-status'), sides = photoView.firstElementChild;
  const strength = photoView.querySelector('[type=range]');
  viewpoint.lens = ({focus:[u,y,v],scale,width,height}) =>
    !!photos?.look([...townSpot([u,v]),townHeight(y)/100],scale/metre,width,height);
  function look(side) {
    photos?.choose(side);
    if (side) Object.assign(viewpoint,{tilt:side === 'nadir' ? Math.PI/2 : .8,yaw:photos?.yaw || 0});
    for (const button of sides.children) button.setAttribute('aria-pressed',button.value === (side || ''));
    remember({side});
  }
  function setUp(side = null) {
    photos?.choose(null);
    const saved = read(photoKey,null);
    photos = saved && openSkraafoto({camera,frame,...saved,say:message => { status.textContent = message; }});
    keyForm.hidden = !!saved;
    photoView.hidden = !saved;
    look(saved && side);
  }
  for (const [side,label] of [['','Fra'],...Object.entries(directions)]) {
    const button = document.createElement('button');
    Object.assign(button,{type:'button',value:side,textContent:label});
    button.onclick = () => {
      look(side || null);
      pane.focus({preventScroll:true});
    };
    sides.append(button);
  }
  const fade = () => { frame.style.opacity = strength.value/100; };
  strength.oninput = fade;
  strength.onchange = () => remember({strength:Number(strength.value)});
  strength.value = layersKept.strength ?? 60;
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

  // ---------- and off it goes ----------

  const rim = 3*resolution;
  const overlays = createOverlays({sheet,camera,scene,heightAt,town,survey:pages.survey,datum:stage.data.terrain?.datum || 0,on,
    home:{west:west+3,north:north+3,width:width-6,depth:depth-6,columns:columns-2*rim,rows:rows-2*rim,
      stops:(i,j) => !walkable[(j+rim)*columns+i+rim]}});
  let last = 0, seenBefore;
  function follow(now) {
    requestAnimationFrame(follow);
    const w = canvas.clientWidth, h = canvas.clientHeight, dt = Math.min(.1,(now-last)/1000);
    last = now;
    if (!w || !h) return;
    Object.assign(viewpoint,{width:w,height:h});
    moveOn(dt);
    const {focus,far,through} = viewpoint, at = [focus[0],focus[2]], alone = on.has('map');
    // Pieces a little past the edge of the picture. Further up the map under them shows as much.
    const reach = Math.max(96,Math.min(touchLayout.matches ? 110 : 160,far*1.2));
    town.follow(at,reach);
    // A picture that stands still needs few frames, for what blows in the wind and what arrives.
    const seen = [w,h,...camera.matrixWorld.elements,...camera.projectionMatrix.elements].join();
    if (seen === seenBefore && now<drawnAt+250) return;
    seenBefore = seen;
    drawnAt = now;
    relief.fit(alone);
    camera.layers.set(alone ? 1 : 0);
    // The haze is far off, and gone in a photo.
    Object.assign(scene.fog,through ? {near:1e5,far:2e5} : {near:far*2+300,far:far*5+1500});
    if (world.overlook(now,at,reach,Math.max(32,Math.min(130,far)))) drawnAt = 0;
    if (through) {
      photos.draw();
      viewpoint.yaw = photos.yaw;
    }
    compass.querySelector('[value=north] svg').style.rotate = viewpoint.yaw+'rad';
    compass.querySelector('[value=tilt]').textContent = flat() ? '3D' : '2D';
    for (const button of compass.querySelectorAll('[value=north], [value=tilt]')) button.disabled = through;
    overlays.draw(w,h,[stage.data,...[...town.parts.values()].map(({data}) => data).filter(Boolean)],levelSets[styleId],home);
    for (const {pin,at} of marks) {
      away.set(...pointOf(at)).project(camera);
      pin.hidden = Math.abs(away.z)>1;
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
  guide = marked;
  menu.hidden = levels.hidden = true;
  game.hidden = false;
  view3D(true);
  Object.assign(viewpoint,{width:canvas.clientWidth || 1,height:canvas.clientHeight || 1});
  chooseWorld(wanted);
  // The middle of the town, with some of its big buildings around.
  goTo(view || {at:[-10,40],yaw:0,tilt:.8,far:130});
  // A link leads to the view it was made from, and a photo has a view of its own.
  setUp(view ? null : layersKept.side);
  show();
  // There is no level to pause here, so the button for it leads back to the game.
  const leave = document.querySelector('#pause');
  leave.textContent = '← Spillet';
  leave.removeAttribute('aria-keyshortcuts');
  leave.onclick = () => { location.href = location.pathname; };
  requestAnimationFrame(follow);
}
