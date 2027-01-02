// Playing with a gamepad: what its buttons mean, and how they work the game and whatever menu is on screen.
// A plain script: index.html calls `gamepad.start()` last, and nothing more happens until a pad is pressed.
// Buttons go by where they sit, never by letter: A is on the right of a Nintendo pad and at the bottom of an Xbox one.
const gamepad = (() => {
  // Where a browser that knows the pad puts its buttons: https://w3c.github.io/gamepad/#remapping
  const standard = {bottom:0, right:1, left:2, top:3, l:[4,6], r:[5,7], select:8, start:9, cross:[12,13,14,15]};
  // An 8BitDo pad's own order, which has gaps. Its D-pad is on axes.
  const eightBitDo = {bottom:0, right:1, left:4, top:3, l:[6,8], r:[7,9], select:10, start:11};
  // The SN30 family has the letters of a Nintendo pad, so the first button is A, on the right.
  const sn30 = {...eightBitDo, bottom:1, right:0};
  const sn30Ids = new Set(['2dc8-2830','2dc8-2840','2dc8-2862','2dc8-3000','2dc8-3001','2dc8-5103','2dc8-6000','2dc8-6001',
    '2dc8-6002','2dc8-6100','2dc8-6101','2dc8-6102','2dc8-9012','2dc8-ab20','2dc8-ab21',
    // Older firmware.
    '1235-ab20','1235-ab21','2810-0009','2820-0009']);
  // More small pads without a right stick: Zero 2, N30, M30, Micro, Dogbone, F30, and Nintendo's own for the SNES.
  const small = new Set(['2dc8-9018','2dc8-3230','2dc8-02e0','2dc8-1003','2dc8-1080','2dc8-2820','2dc8-5104','2dc8-ab12',
    '2dc8-0651','2dc8-5001','2dc8-5006','2dc8-5101','2dc8-9020','2dc8-5109','2dc8-2810','2dc8-ab11','057e-2017']);

  // Firefox begins the id with vendor-product-, Chrome ends it with (Vendor: … Product: …).
  function identify(id) {
    const [,vendor,product] = /^([0-9a-f]{1,4})-([0-9a-f]{1,4})-/i.exec(id)
      || /vendor: ([0-9a-f]{4}) product: ([0-9a-f]{4})/i.exec(id) || [];
    return vendor ? [vendor,product].map(part => part.toLowerCase().padStart(4,'0')).join('-') : '';
  }
  function layoutOf({id, mapping}) {
    const known = identify(id), family = sn30Ids.has(known);
    if (mapping === 'standard') {
      // Firefox on Linux calls every pad standard. It takes the SN30's first button for the one at the bottom.
      return family && /^[0-9a-f]{1,4}-/i.test(id) ? {...standard, bottom:1, right:0} : standard;
    }
    if (family) return sn30;
    return known.startsWith('2dc8') ? eightBitDo : {...standard, cross:null};
  }

  // The two axes of the right stick, or null for a pad that has none or keeps it in a place not known here.
  function rightStick({id, mapping, axes}) {
    const known = identify(id);
    // In the SN30 family only the Pro has one.
    if (small.has(known) || sn30Ids.has(known) && !/^2dc8-6/.test(known)) return null;
    if (mapping === 'standard') return [2,3];
    // Chrome on Windows and macOS leaves gaps, with the D-pad on axis 9.
    return known.startsWith('2dc8') ? axes.length>9 ? [2,5] : [2,3] : null;
  }

  // A D-pad on one axis: eight steps of 2/7 clockwise from up at -1, and outside -1 to 1 when let go.
  function hat(value) {
    const step = Math.round((value+1)*3.5);
    if (step<0 || step>7 || Math.abs((value+1)*3.5-step)>.1) return [0,0];
    return [[0,-1],[1,-1],[1,0],[1,1],[0,1],[-1,1],[-1,0],[-1,-1]][step];
  }
  // The D-pad of a pad the browser does not know. An axis counts as one only after it has been seen at rest as one,
  // since a trigger may rest at -1. `memory` belongs to one pad.
  function looseCross(axes, id, memory) {
    axes.forEach((value,i) => { if (i>1 && value>1.05) memory.hat = i; });
    if (memory.hat !== undefined) return hat(axes[memory.hat]);
    // Chrome on Linux has the SN30 Pro's D-pad as two more axes, after the sticks and triggers.
    const pair = axes.slice(-2);
    if (axes.length<6 || !identify(id).startsWith('2dc8') || !pair.every(value => Math.abs(value)<.01 || Math.abs(value)>.99)) return [0,0];
    if (pair.every(value => Math.abs(value)<.01)) memory.pair = true;
    return memory.pair ? pair.map(Math.round) : [0,0];
  }

  // Nothing near the middle, then slowly up to full speed a little before the edge.
  function deadZone(x, y) {
    const length = Math.hypot(x,y), rest = .22;
    if (!(length>rest)) return [0,0];
    const pace = Math.min(1,(length-rest)/(.92-rest))/length;
    return [x*pace,y*pace];
  }

  // What the player asks for: x and y as from the touch stick, and lookX and lookY from the right one.
  // With a right stick R1 digs, R2 is the rabbit's power, and L1 and L2 fly up and down. Without one the shoulder
  // buttons are needed for `turn`, -1 to the left and 1 to the right, and for flying: R up and L down.
  function read(pad, memory = {}) {
    const layout = layoutOf(pad), {buttons} = pad, axes = [...pad.axes];
    const down = i => !!buttons[i] && (buttons[i].pressed || buttons[i].value>.5);
    const any = list => list.some(down);
    const cross = layout.cross ? [down(layout.cross[3])-down(layout.cross[2]),down(layout.cross[1])-down(layout.cross[0])]
      : looseCross(axes,pad.id,memory);
    const length = Math.hypot(...cross);
    // The plain SN30 has its D-pad where others have the stick, so it comes through here as full tilt.
    const [x,y] = length ? cross.map(value => value/length) : deadZone(axes[0] || 0,axes[1] || 0);
    const stick = rightStick(pad), [lookX,lookY] = stick ? deadZone(...stick.map(i => axes[i] || 0)) : [0,0];
    const sides = any(layout.r)-any(layout.l);
    return {x, y, lookX, lookY, turn:stick ? 0 : sides, climb:stick ? down(layout.l[0])-down(layout.l[1]) : sides,
      dig:!!stick && down(layout.r[0]), power:!!stick && down(layout.r[1]),
      bottom:down(layout.bottom), right:down(layout.right), left:down(layout.left), top:down(layout.top),
      select:down(layout.select), start:down(layout.start)};
  }
  const busy = state => Object.values(state).some(Boolean);

  // The way through a menu: one of four directions, or none.
  const wayOf = ({x,y}) => Math.max(Math.abs(x),Math.abs(y))<.5 ? '' : Math.abs(x)>Math.abs(y) ? (x<0 ? 'left' : 'right') : y<0 ? 'up' : 'down';
  // Which of `rects` is next from `from` in that direction, or -1. Rects have left, top, right and bottom.
  function nearest(from, rects, way) {
    // Turned so that the way is always down.
    const turned = ({left,top,right,bottom}) => ({up:[left,right,-bottom,-top], down:[left,right,top,bottom],
      left:[top,bottom,-right,-left], right:[top,bottom,left,right]})[way];
    const [a,b,start,end] = turned(from);
    let best = -1, least = Infinity;
    rects.forEach((rect,i) => {
      const [c,d,near,far] = turned(rect);
      if (near+far<=start+end+2 || near<end-Math.min(end-start,far-near)/2) return;
      const aside = Math.max(0,c-b,a-d);
      const cost = Math.max(0,near-end) + aside*3 + Math.abs(a+b-c-d)*.05;
      if (cost<least) [best,least] = [i,cost];
    });
    return best;
  }

  const css = `
    html.pad :is(button, a, input, select, summary, [role=button], [tabindex]):not(canvas):focus {
      outline: 5px solid #ff8a00; outline-offset: 3px; box-shadow: 0 0 0 3px #fff, 0 0 0 12px #193f36;
    }
    html.pad .choice:focus { transform: translateY(-8px) scale(1.05); border-radius: 32px; }
    .pad-hint {
      display: flex; flex-wrap: wrap; justify-content: center; align-items: center; gap: 4px 14px; width: fit-content;
      padding: 7px 16px; border-radius: 24px; background: #193f36ed; color: #fff9e7; font-size: 16px; line-height: 1.3;
    }
    .pad-hint span { display: inline-flex; align-items: center; gap: 6px; white-space: nowrap; }
    .pad-hint svg { width: 26px; height: 26px; }
    .pad-hint b { padding: 0 8px; border-radius: 9px; background: #fff9e7; color: #193f36; font-size: 13px; line-height: 1.6; }
    .pad-row { order: -1; display: grid; justify-items: center; pointer-events: none; }
    /* In 3D it takes the place of the help for the keyboard, on a line of its own. */
    #game.playing .pad-row { flex-basis: 100%; }
    .pad-row:not(:has(.pad-hint:not([hidden]))) { display: none; }
    #controls:has(.pad-hint:not([hidden])) #help { display: none; }
    body > .pad-hint { position: fixed; z-index: 9; left: 50%; bottom: max(14px, env(safe-area-inset-bottom));
      transform: translateX(-50%); width: max-content; max-width: 94vw; pointer-events: none; box-shadow: 0 3px 10px #142b2566; }
    @media (any-pointer: coarse), (max-width: 600px) { .pad-row { grid-column: 1 / -1; } }
    @media (max-width: 600px), (max-height: 540px) {
      .pad-hint { font-size: 14px; gap: 2px 10px; padding: 5px 12px; }
      .pad-hint svg { width: 21px; height: 21px; }
      .pad-hint .more { display: none; }
    }`;
  // The four round buttons with some of them lit, which is right whatever letters the pad has.
  const face = (...lit) => '<svg viewBox="0 0 24 24" aria-hidden="true">' + [['top',12,4.5],['right',19.5,12],['bottom',12,19.5],['left',4.5,12]]
    .map(([name,x,y]) => '<circle cx="'+x+'" cy="'+y+'" r="4" fill="'+(lit.includes(name) ? '#ffcf52' : '#fff9e755')+'"/>').join('') + '</svg>';
  const cross = '<svg viewBox="0 0 24 24" aria-hidden="true"><path fill="#fff9e7" d="M8.5 2h7v6.5H22v7h-6.5V22h-7v-6.5H2v-7h6.5z"/></svg>';
  const rightStickIcon = '<svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="12" r="10" fill="none" stroke="#fff9e7" stroke-width="2"/>'
    + '<circle cx="12" cy="12" r="7" fill="#fff9e7"/><text x="12" y="15.8" text-anchor="middle" font-size="11" font-weight="700" fill="#193f36">R</text></svg>';
  const item = (icon, text, more) => '<span' + (more ? ' class="more"' : '') + '>' + icon + text + '</span>';
  const key = name => '<b>' + name + '</b>';

  function start() {
    // The pad in use, and what each one held last time.
    let active = null, running = false, before = {}, given = {}, memories = [], lastFrame = 0;
    let steered = false, screen, settled = 0, way = '', again = 0, greeted = 0, levelHint, menuHint;
    const pressed = new Set();
    const root = document.documentElement;

    const shown = element => element.getClientRects().length>0 && getComputedStyle(element).visibility === 'visible';
    // A dialog on top has the pad to itself.
    const dialog = () => [...document.querySelectorAll('dialog[open], [aria-modal=true]')].filter(shown).pop();
    // Every button there is, so a new menu needs nothing here. Links that open another page are left out.
    const choicesIn = area => [...area.querySelectorAll('button, a[href], input, select, summary, [role=button], [tabindex]')]
      .filter(element => !element.disabled && element.tabIndex>=0 && element.target !== '_blank' && shown(element));
    const size = element => element.offsetWidth*element.offsetHeight;
    const wayBack = list => list.find(element => element.textContent.trim().startsWith('←'));

    function focus(element) {
      element.focus({preventScroll:true});
      element.scrollIntoView({block:'center', inline:'nearest'});
    }
    function choose(state, area, now, tapped) {
      const list = choicesIn(area), current = list.includes(document.activeElement) ? document.activeElement : null;
      if (!current) {
        const first = list.find(element => element.matches('.primary'))
          || list.reduce((a,b) => a && size(a)>=size(b) ? a : b,null);
        if (first) focus(first);
      }
      const next = wayOf(state);
      if (next !== way) again = 0;
      way = next;
      if (way && now>=again) {
        again = now+(again ? 140 : 420);
        if (current) {
          const others = list.filter(element => element !== current);
          const found = nearest(current.getBoundingClientRect(),others.map(element => element.getBoundingClientRect()),way);
          if (found>=0) focus(others[found]);
          // Past the last button there may still be something to read.
          else if (way === 'up' || way === 'down') window.scrollBy(0,way === 'up' ? -90 : 90);
        }
      }
      // The jump that ended a level must not choose the next one.
      if (now<settled) return;
      const picked = tapped('select') ? wayBack(list) : current && ['bottom','right','start'].some(tapped) ? current : null;
      if (!picked) return;
      greeted = -Infinity;
      picked.click();
    }

    // Holds and lets go of keys the game already knows, without touching those held on the keyboard.
    function hold(code, wanted) {
      if (wanted && !held.has(code)) {
        if (flying) targetHeight = elevation;
        held.add(code);
        pressed.add(code);
      } else if (!wanted && pressed.delete(code)) held.delete(code);
    }
    // A finger on the touch stick comes first.
    function steerTo(x, y) {
      if (stickId !== null) steered = false;
      else if (x || y || steered) {
        stickX = x;
        stickY = y;
        steered = !!(x || y);
      }
    }
    function letGo() {
      steerTo(0,0);
      for (const code of [...pressed]) hold(code,false);
    }
    function play(state, tapped, dt) {
      const in3D = !canvas.hidden;
      steerTo(state.x,state.y);
      hold('KeyA',in3D && !flying && state.turn<0);
      hold('KeyD',in3D && !flying && state.turn>0);
      hold('KeyC',flying && state.climb<0);
      hold('KeyR',flying && state.climb>0);
      if (in3D && (state.lookX || state.lookY)) world.look(state.lookX*dt*2.8,state.lookY*dt*1.4);
      if (in3D && tapped('bottom')) jumpPress({timeStamp:performance.now()});
      // The button that digs also gets in and out of the car.
      if ((tapped('right') || tapped('dig')) && !ride()) scoop();
      if (tapped('left') || tapped('power')) activate();
      if (in3D && tapped('top')) perspective.click();
      if (world && tapped('select')) view3D(canvas.hidden);
    }

    function fill(element, html) {
      if (element.html !== html) element.innerHTML = element.html = html;
      element.hidden = !html;
    }
    function hint(playing, now, stick) {
      const choosingHint = item(cross,'Flyt') + item(face('bottom','right'),'Vælg');
      fill(menuHint,!playing && now<greeted ? choosingHint : '');
      const in3D = !canvas.hidden;
      const camera = stick ? item(rightStickIcon,'Kig') + (flying ? item(key('L2') + key('L1'),'Ned · Op') : '')
        : item(key('L') + key('R'),flying ? 'Ned · Op' : 'Drej');
      fill(levelHint,!playing ? ''
        : item(cross,car?.riding ? 'Kør' : 'Løb',true) + (in3D ? item(face('bottom'),car?.riding ? 'Dyt' : 'Hop') : '')
          + item(stick ? key('R1') : face('right'),car?.riding ? 'Stå af' : canRide() ? 'Kør' : 'Grav')
          + (poweredDown() ? '' : item(stick ? key('R2') : face('left'),powerName()))
          + (in3D ? item(face('top'),perspective.firstElementChild.textContent,true) + camera : '')
          + (world ? item(key('SELECT'),in3D ? 'Kort' : '3D',true) : '') + item(key('START'),'Pause'));
    }
    // The pad's colours and hints go when the player takes the keyboard, mouse or screen, and come back with the pad.
    function use(on) {
      if (root.classList.contains('pad') === on) return;
      root.classList.toggle('pad',on);
      if (on) greeted = performance.now()+9000;
      else levelHint.hidden = menuHint.hidden = true;
    }
    function build() {
      if (levelHint) return;
      const style = document.createElement('style');
      style.textContent = css;
      document.head.append(style);
      const row = document.createElement('div');
      row.className = 'pad-row';
      document.querySelector('#controls').append(row);
      [levelHint,menuHint] = [row,document.body].map(parent => {
        const element = document.createElement('div');
        element.className = 'pad-hint';
        element.hidden = true;
        parent.append(element);
        return element;
      });
      for (const type of ['pointerdown','keydown']) window.addEventListener(type,event => { if (event.isTrusted) use(false); },true);
    }

    function pads() {
      try { return [...navigator.getGamepads?.() || []].filter(pad => pad?.connected !== false && pad); }
      catch (error) { return []; }
    }
    function frame(now) {
      const here = pads(), dt = Math.max(0,Math.min(.12,(now-lastFrame)/1000));
      lastFrame = now;
      if (!here.length) {
        running = false;
        active = null;
        given = {};
        screen = undefined;
        memories = [];
        letGo();
        use(false);
        return;
      }
      requestAnimationFrame(frame);
      const states = here.map(pad => [pad.index,read(pad,memories[pad.index] ||= {})]);
      // Whichever pad is pressed has the rabbit, until another one is and the first rests.
      let state = states.find(([index]) => index === active)?.[1];
      if (!state || !busy(state)) {
        const other = states.find(([,theirs]) => busy(theirs));
        if (other) {
          // The press that wakes a pad shows the way and does nothing else.
          if (other[0] !== active) given = other[1];
          [active,state] = other;
        }
      }
      before = given;
      given = state || {};
      if (!state || !document.hasFocus()) return letGo();
      if (busy(state)) use(true);
      const tapped = name => state[name] && !before[name];

      const top = dialog(), playing = !game.hidden && !top;
      const view = playing ? 'game' : top || document.querySelector('body > main:not([hidden])');
      if (view !== screen) {
        if (screen === 'game') settled = now+500;
        screen = view;
        way = wayOf(state);
        again = now+420;
      }
      if (root.classList.contains('pad')) {
        // Start opens the pause menu, and closes it wherever the focus is.
        if (tapped('start') && (playing || top === paused)) {
          letGo();
          if (playing) pause();
          else paused.close();
        } else if (!playing) {
          letGo();
          choose(state,top || document.body,now,tapped);
        } else play(state,tapped,dt);
        hint(!game.hidden && !top,now,rightStick(here.find(pad => pad.index === active)));
      } else letGo();
    }
    function run() {
      build();
      if (running) return;
      running = true;
      requestAnimationFrame(frame);
    }
    window.addEventListener('gamepadconnected',run);
    if (pads().length) run();
  }

  return {read, hat, deadZone, nearest, wayOf, start};
})();
