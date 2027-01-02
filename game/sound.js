// The sounds of Kaniner på fri fod. Each one is made in the browser as it is needed: there are no sound files.
// A plain script: index.html uses `sound` directly.
const sound = (() => {
  // How each style of styles.js sounds. `scale` and `fanfare` are in semitones over `root`, which is in hertz.
  // `ring` is how long a note lasts in seconds, `tint` where the low-pass closes, `echo` how much comes back,
  // `bend` how far over its pitch a plucked note starts, and `float` how much slower a hop sounds.
  const voices = {
    regular:{wave:'triangle', root:523.25, scale:[0,2,4,7,9], fanfare:[0,4,7,12], ring:.25, tint:6000, echo:0, bend:1, float:1, level:1},
    manga:{wave:'triangle', root:587.33, scale:[0,2,5,7,9], fanfare:[0,5,7,12], ring:.5, tint:4500, echo:.12, bend:1.04, float:1, level:1},
    medieval:{wave:'sawtooth', root:392, scale:[0,2,3,5,7,9,10], fanfare:[0,7,5,12], ring:.4, tint:1700, echo:0, bend:1, float:1, level:.7},
    moon:{wave:'sine', root:440, scale:[0,2,4,6,8,10], fanfare:[0,4,8,12], ring:.6, tint:3500, echo:.45, bend:1, float:1.7, level:1},
  };
  let voice = voices.regular;

  // Sound is a choice for the device, whoever plays on it.
  const saved = 'rabbit-sound-v1';
  let muted = false;
  try { muted = localStorage.getItem(saved) === 'off'; } catch (error) { /* Play with sound. */ }

  // Everything goes to `bus`, and the notes go through `tint` first. `send` feeds the echo.
  let audio, bus, tint, send, grain;
  function build() {
    audio = new (window.AudioContext || window.webkitAudioContext)();
    const master = audio.createGain(), limiter = audio.createDynamicsCompressor();
    const delay = audio.createDelay(1), back = audio.createGain();
    bus = audio.createGain();
    tint = audio.createBiquadFilter();
    send = audio.createGain();
    master.gain.value = .6;
    delay.delayTime.value = .28;
    back.gain.value = .35;
    tint.connect(bus);
    bus.connect(master);
    bus.connect(send);
    send.connect(delay);
    delay.connect(back);
    back.connect(delay);
    delay.connect(master);
    master.connect(limiter);
    limiter.connect(audio.destination);
    // A second of white noise, for everything that rustles.
    grain = audio.createBuffer(1,audio.sampleRate,audio.sampleRate);
    const samples = grain.getChannelData(0);
    for (let i=0; i<samples.length; i++) samples[i] = Math.random()*2-1;
    tune();
  }
  function tune() {
    if (!audio) return;
    tint.frequency.value = voice.tint;
    send.gain.value = voice.echo;
  }
  // A browser plays nothing before the player has touched the page, so every touch tries again.
  function wake() {
    if (muted) return;
    try {
      if (!audio) build();
      if (audio.state !== 'running') audio.resume().catch(() => {});
    } catch (error) { /* Play without sound. */ }
  }
  for (const type of ['pointerdown','pointerup','keydown','click'])
    window.addEventListener(type,wake,{capture:true,passive:true});

  function fade(amp, start, length, level) {
    amp.gain.setValueAtTime(0,start);
    amp.gain.linearRampToValueAtTime(level,start+.006);
    amp.gain.exponentialRampToValueAtTime(.0001,start+length);
  }
  // One pitch, in hertz, that may slide to another.
  function tone(pitch, {at=0, length=.2, wave='sine', level=.2, slide, bend=1, into=bus}={}) {
    const start = audio.currentTime+at, source = audio.createOscillator(), amp = audio.createGain();
    source.type = wave;
    source.frequency.setValueAtTime(pitch*bend,start);
    if (bend !== 1) source.frequency.exponentialRampToValueAtTime(pitch,start+.05);
    if (slide) source.frequency.exponentialRampToValueAtTime(slide,start+length);
    fade(amp,start,length,level);
    source.connect(amp);
    amp.connect(into);
    source.start(start);
    source.stop(start+length+.05);
  }
  // Noise through a band that may move.
  function hiss({at=0, length=.15, from=1000, to=from, level=.15, sharp=1}) {
    const start = audio.currentTime+at, source = audio.createBufferSource();
    const band = audio.createBiquadFilter(), amp = audio.createGain();
    source.buffer = grain;
    source.loop = true;
    band.type = 'bandpass';
    band.Q.value = sharp;
    band.frequency.setValueAtTime(from,start);
    band.frequency.exponentialRampToValueAtTime(to,start+length);
    fade(amp,start,length,level);
    source.connect(band);
    band.connect(amp);
    amp.connect(bus);
    source.start(start,Math.random());
    source.stop(start+length+.05);
  }
  // A note of the style, in semitones over its root,
  function ring(semitones, {at=0, length=voice.ring, level=.2}={}) {
    tone(voice.root*2**(semitones/12),{at,length,level:level*voice.level,wave:voice.wave,bend:voice.bend,into:tint});
  }
  // or by its step up the style's scale.
  function note(step, details) {
    const {scale} = voice;
    ring(scale[step%scale.length]+12*Math.floor(step/scale.length),details);
  }
  // No two hops sound quite the same.
  const vary = () => .94+Math.random()*.12;

  // Nothing is lined up while the browser holds the sound back, or it would all play at once later.
  const cue = make => (...details) => {
    if (muted || audio?.state !== 'running') return;
    try { make(...details); } catch (error) { /* Play without this sound. */ }
  };

  const cues = {
    hop() {
      const pitch = 240*vary();
      tone(pitch,{slide:pitch*2,length:.11*voice.float,level:.12});
    },
    // Off the trampoline.
    leap() {
      tone(160,{slide:900,length:.5*voice.float,level:.2,wave:'triangle'});
      hiss({from:600,to:3000,length:.4*voice.float,level:.05});
    },
    // `weight` is 0 for a step down and 1 for the longest fall.
    land(weight) {
      tone(130,{slide:45,length:.1+.08*weight,level:.1+.22*weight});
      hiss({from:500,to:150,length:.08,level:.04+.1*weight});
    },
    step() {
      tone(95*vary(),{slide:55,length:.05,level:.05});
    },
    // The electric motor of the car: a hum for every tenth of a second, higher the faster it goes.
    motor(speed) {
      const pitch = 85+22*speed;
      tone(pitch,{slide:pitch*1.03,length:.22,level:.035,wave:'triangle'});
      tone(pitch*3.01,{length:.2,level:.008});
    },
    horn() {
      for (const at of [0,.17]) for (const semitones of [-12,-8]) ring(semitones,{at,length:at ? .3 : .14,level:.13});
    },
    bump() {
      tone(110,{slide:50,length:.14,level:.2});
      hiss({from:900,to:250,length:.09,level:.1});
    },
    // Each carrot of a level is a step higher than the one before.
    carrot(count) {
      note(count,{level:.22});
      note(count+voice.scale.length,{at:.07,level:.12});
      hiss({from:3000,to:1500,length:.05,level:.06});
    },
    // The other rabbit takes one in a race: two notes down.
    rival() {
      note(3,{level:.13});
      note(1,{at:.1,level:.13});
    },
    // The basket is full, or the last carrot is in it.
    full() {
      ring(voice.fanfare[1],{at:.22,level:.16});
      ring(voice.fanfare[2],{at:.32,level:.16});
    },
    // Carrots handed over, with more to do.
    drop() {
      ring(voice.fanfare[0],{level:.18});
      ring(voice.fanfare[2],{at:.1,level:.18});
    },
    finish() {
      const {fanfare} = voice, end = fanfare.length*.13+.05;
      fanfare.forEach((semitones,i) => ring(semitones,{at:i*.13,level:.22}));
      for (const semitones of [...fanfare,fanfare.at(-1)+12]) ring(semitones,{at:end,length:1.2,level:.12});
    },
    dig(sand) {
      hiss({from:sand ? 2600 : 1100,to:sand ? 1200 : 350,length:.2,level:.22,sharp:.8});
      if (!sand) tone(90,{slide:50,length:.08,level:.15});
    },
    treasure() {
      const {length} = voice.scale;
      for (let i=0; i<6; i++) note(length+i,{at:i*.06,level:.15});
      note(2*length,{at:.42,length:.9,level:.18});
    },
    // A place reached, or a friend arriving.
    discover() {
      const {length} = voice.scale;
      [0,2,4].forEach((step,i) => note(length+step,{at:i*.09,level:.18}));
    },
    // Stormy's sprint rushes, Snefnug's wayfinder pings.
    power(fast) {
      if (fast) {
        hiss({from:300,to:5000,length:.4,level:.16});
        tone(200,{slide:800,length:.35,level:.08,wave:'triangle'});
      } else {
        ring(voice.fanfare.at(-1),{length:.5,level:.2});
        ring(voice.fanfare.at(-1),{at:.22,length:.5,level:.09});
      }
    },
    // The power can be used again.
    ready() {
      ring(voice.fanfare[2],{length:.15,level:.08});
    },
    // Taking off to fly, and coming down.
    whoosh(up) {
      hiss({from:up ? 400 : 3000,to:up ? 3000 : 400,length:.35,level:.14});
    },
    // A chaser has seen the rabbit: two quick warnings.
    alarm() {
      for (const at of [0,.16]) tone(520,{at,slide:780,length:.12,level:.08,wave:'square'});
    },
    // and has caught it: a tumble down.
    caught() {
      tone(420,{slide:110,length:.45,level:.2,wave:'triangle'});
      hiss({from:1800,to:300,length:.3,level:.1});
    },
  };
  for (const name in cues) cues[name] = cue(cues[name]);

  return {
    ...cues,
    get muted() { return muted; },
    setStyle(id) {
      voice = voices[id] || voices.regular;
      tune();
    },
    // Called from a press, so the browser lets the sound through at once.
    toggle() {
      muted = !muted;
      try { localStorage.setItem(saved,muted ? 'off' : 'on'); } catch (error) { /* Kept until the page closes. */ }
      wake();
      cues.ready();
      return muted;
    },
  };
})();
