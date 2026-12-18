// 락밴드 키우기 • 120 bpm, 4/4. Each column is one 16th note.
// The band shares a transport, so recruiting a musician never resets the riff.
(() => {
  'use strict';
  const stepTime = 60 / 120 / 4;
  const chords = {
    Em: [40, 47, 52, 55, 59], C: [48, 55, 60, 64, 67],
    G: [43, 50, 55, 59, 62], D: [50, 57, 62, 66, 69],
    Am: [45, 52, 57, 60, 64], B: [47, 54, 59, 63, 66]
  };
  // Chord, bass root, guitar answer, vocal line [start, MIDI pitch, length].
  const street = [
    ['Em', 28, [67, 66, 64], [[2,59,3],[6,62,2],[8,64,4]]],
    ['C',  36, [64, 62, 59], [[0,60,5],[6,59,2],[8,55,5]]],
    ['G',  31, [62, 59, 62], [[2,55,2],[4,59,3],[8,62,3],[11,64,2]]],
    ['D',  38, [66, 64, 62], [[0,62,6],[7,57,4]]],
    ['Em', 28, [67, 71, 67], [[2,59,3],[6,62,2],[8,64,4]]],
    ['C',  36, [67, 64, 62], [[0,67,6],[6,64,2],[9,60,3]]],
    ['Am', 33, [64, 67, 64], [[0,60,3],[4,64,3],[8,69,6]]],
    ['D',  38, [66, 67, 69], [[0,66,8],[10,62,2],[12,64,2],[14,66,2]]],
    ['G',  31, [71, 69, 67], [[0,67,6],[6,71,3],[10,69,2],[12,67,4]]],
    ['D',  38, [69, 66, 62], [[0,66,4],[4,62,2],[6,69,7]]],
    ['Em', 28, [67, 66, 64], [[0,67,6],[6,71,3],[10,69,2],[12,67,4]]],
    ['C',  36, [64, 62, 64], [[0,64,9],[12,62,2],[14,64,2]]],
    ['G',  31, [67, 69, 71], [[0,67,4],[4,69,2],[6,71,4],[10,74,5]]],
    ['D',  38, [69, 66, 62], [[0,69,6],[6,66,5],[12,62,3]]],
    ['C',  36, [67, 64, 62], [[0,64,4],[4,67,2],[6,72,5],[12,71,4]]],
    ['B',  35, [66, 63, 59], [[0,66,7],[8,63,5]]]
  ];

  // Picked verse, then an eight-bar chorus.
  const train = [
    ['Am',33,[69,64,60],[[0,64,3],[3,67,2],[6,69,5],[12,67,3]]],
    ['C',36,[67,64,60],[[0,64,6],[8,60,3],[11,62,2],[13,64,3]]],
    ['G',31,[62,67,71],[[0,62,5],[6,59,3],[10,55,4]]],
    ['D',38,[69,66,62],[[2,57,3],[5,62,3],[8,66,6]]],
    ['Am',33,[60,64,69],[[0,64,3],[3,67,2],[6,69,5],[12,72,3]]],
    ['Em',28,[71,67,64],[[0,71,6],[8,67,3],[11,66,2],[13,64,3]]],
    ['C',36,[60,64,67],[[0,60,4],[4,64,4],[9,67,5]]],
    ['D',38,[62,66,69],[[0,66,5],[6,62,4],[12,66,2],[14,69,2]]],
    ['G',31,[71,67,62],[[0,71,6],[6,69,2],[8,67,4],[12,62,4]]],
    ['Em',28,[64,67,71],[[0,64,3],[3,67,3],[6,71,8]]],
    ['C',36,[72,67,64],[[0,72,6],[6,71,2],[8,67,4],[12,64,4]]],
    ['D',38,[62,66,69],[[0,66,3],[3,67,3],[6,69,8]]],
    ['G',31,[71,67,62],[[0,71,6],[6,69,2],[8,67,4],[12,62,4]]],
    ['Em',28,[64,67,71],[[0,64,3],[3,67,3],[6,71,6],[12,74,4]]],
    ['C',36,[72,67,64],[[0,72,5],[6,71,3],[10,67,5]]],
    ['B',35,[71,66,63],[[0,66,5],[6,63,6]]]
  ];
  const steps = street.length * 16;
  let score = street, combo = 0, finale = false;
  let audio, mix, amp, keys, voice, room;
  let members = 1, live = false, muted = false, paused = false;
  let timer, step = 0, next = 0, pick = 0;
  const lastHit = new Map();

  // Build a small mono sample bank locally. Picks and attacks are part of
  // the samples, so even a full band only needs lightweight buffer players.
  function instrumentBank() {
    const rate = 24000, tau = Math.PI * 2;
    let seed = 42;
    const noise = () => (seed = (seed * 16807) % 2147483647) / 1073741824 - 1;
    function render(duration, fn) {
      const length = Math.ceil(rate * duration);
      const buffer = audio ? audio.createBuffer(1, length, rate)
        : new AudioBuffer({numberOfChannels: 1, length, sampleRate: rate});
      const data = buffer.getChannelData(0);
      let peak = 0;
      for (let i = 0; i < data.length; i++) {
        data[i] = fn(i / rate, i) * Math.min(1, i / 20, (data.length - i - 1) / 500);
        peak = Math.max(peak, Math.abs(data[i]));
      }
      for (let i = 0; i < data.length; i++) data[i] /= peak;
      return buffer;
    }
    // A picked string's partials decay independently. The notch pattern
    // follows the pick and pickup positions along the vibrating string.
    function string(hz, bass = false) {
      const wave = new Float32Array(rate * 1.25);
      for (let h = 1; h <= (bass ? 12 : 28); h++) {
        const phase = tau * hz * h * (1 + .000009 * h * h) / rate;
        const damping = (bass ? 1.6 : 2.4) + h * .23 + h * h * .035;
        const decay = Math.exp(-damping / rate);
        const level = Math.sin(Math.PI * h * .23) * Math.sin(Math.PI * h * (bass ? .29 : .14));
        const c = decay * Math.cos(phase), s = decay * Math.sin(phase);
        const end = Math.min(wave.length, 7 * rate / damping);
        let x = level / h, y = 0;
        for (let i = 0; i < end; i++) {
          const nx = x*c - y*s;
          y = y*c + x*s;
          x = nx;
          wave[i] += y;
        }
      }
      return render(1.25, (t, i) => Math.tanh(wave[i] * (bass ? 1.6 : 1.1)
        + noise() * (bass ? .05 : .22) * Math.exp(-140*t)));
    }
    // A breathy vowel with a soft pitch scoop and a delayed vibrato.
    function vowel(hz) {
      const wave = new Float32Array(2048);
      for (let h = 1; h <= 10; h++) {
        const band = (f, width) => Math.exp(-(((hz*h-f) / width) ** 2));
        const level = (.6 + 2*band(770, 220) + 1.45*band(1200, 250) + band(2550, 430)) / h;
        for (let i = 0; i < wave.length; i++) wave[i] += level * Math.sin(tau*h*i / wave.length);
      }
      return render(1.55, t => {
        const vibrato = .00016 * Math.min(1, t*4) * Math.sin(tau * 5.4 * t);
        const phase = hz * (t + .0018 * Math.exp(-34*t) + vibrato);
        const value = wave[Math.floor(phase * wave.length) % wave.length];
        return (value + .025*noise()) * Math.min(1, 30*t) * Math.exp(-.4*t);
      });
    }
    let prev = 0;
    const make = {
      low: () => string(110), high: () => string(329.63), bass: () => string(55, true),
      piano: () => render(1.5, t => {
        const a = tau * 329.63 * t;
        return (Math.sin(a + 1.1*Math.exp(-6*t)*Math.sin(2.01*a)) + .26*Math.sin(2*a)) * Math.exp(-2.6*t);
      }),
      kick: () => render(.42, t => {
        const a = tau * (54*t - 2.85*Math.exp(-58*t));
        return Math.tanh(1.6*Math.sin(a) + .5*Math.sin(2*a) + .6*noise()*Math.exp(-220*t)) * Math.exp(-10*t);
      }),
      snare: () => render(.34, t => {
        const skin = Math.sin(tau*(184*t - .36*Math.exp(-150*t))) + .5*Math.sin(tau*331*t);
        return skin*Math.exp(-27*t) + noise()*1.08*Math.exp(-16*t);
      }),
      cymbal: () => render(1.15, t => {
        const n = noise(), air = n - prev;
        prev = n;
        return (air + .19*Math.sin(tau*5431*t) + .17*Math.sin(tau*6722*t)) * Math.exp(-3.8*t);
      }),
      ah: () => vowel(261.63), oh: () => vowel(440)
    };
    const bank = {};
    const sample = id => bank[id] || (bank[id] = make[id]());
    // Prepare one instrument at a time between frames. No context is
    // started until a gesture, and an early gesture can play immediately.
    if (window.requestIdleCallback && window.AudioBuffer) {
      const pending = Object.keys(make);
      requestIdleCallback(function warm() {
        if (muted || paused || document.hidden) return;
        sample(pending.shift());
        if (pending.length) requestIdleCallback(warm);
      });
    }
    return sample;
  }
  const sample = instrumentBank();

  function bus(to, level = 1, pan = 0) {
    const gain = audio.createGain();
    gain.gain.value = level;
    if (pan && audio.createStereoPanner) {
      const panner = audio.createStereoPanner();
      panner.pan.value = pan;
      gain.connect(panner).connect(to);
    } else gain.connect(to);
    return gain;
  }
  function drive(to, amount) {
    const shaper = audio.createWaveShaper();
    shaper.curve = Float32Array.from({length: 1025}, (_, i) => .9 * Math.tanh(amount * (i/512 - 1)));
    shaper.connect(to);
    return shaper;
  }
  function wire() {
    mix = bus(drive(audio.destination, 1.65), .68);
    room = bus(mix, live ? .79 : .46);
    const cabinet = audio.createBiquadFilter();
    cabinet.frequency.value = 3870;
    cabinet.Q.value = .55;
    cabinet.connect(bus(mix, .3, -.16));
    amp = drive(cabinet, 3.0);
    amp.oversample = '2x';
    keys = bus(mix, 1, .36);
    voice = bus(mix);
    function reflection(from, seconds, level, pan) {
      const delay = audio.createDelay();
      delay.delayTime.value = seconds;
      from.connect(delay).connect(bus(room, level, pan));
    }
    reflection(cabinet, .027, .19, .7);
    reflection(cabinet, .079, .115, -.75);
    reflection(cabinet, .153, .075, .45);
    reflection(voice, .375, .4, -.45);
    reflection(keys, .244, .26, -.55);
  }

  function play(id, at, duration, volume, semitones = 0, to = mix, release = .035) {
    const source = audio.createBufferSource();
    source.buffer = sample(id);
    source.playbackRate.value = 2 ** (semitones/12);
    if (to === amp) {
      source.detune.setValueAtTime(22, at);
      source.detune.setTargetAtTime(0, at, .022);
    }
    const channel = bus(to, volume);
    source.connect(channel);
    channel.gain.setValueAtTime(volume, at + Math.max(0, duration - release));
    channel.gain.linearRampToValueAtTime(0, at + duration);
    source.start(at);
    source.stop(at + duration);
    return source;
  }

  function schedule(index, t) {
    const bar = Math.floor(index / 16), beat = index % 16;
    const solo = session?.role;
    const [name, root, riff, line] = score[bar];
    const notes = chords[name], chorus = bar >= 8, fill = bar % 4 === 3;
    const guitar = (pitch, at, length, level) => {
      const upper = pitch >= 55;
      const id = upper ? 'high' : 'low', shift = pitch - (upper ? 64 : 45);
      play(id, at, length, solo===0 || solo===4 ? level*.48 : level, shift, amp, .067);
      if (live) play(id, at + .017, length, level*.44, shift - .085, amp, .075);
    };
    function stroke(first, count, length, level) {
      for (let i = 0; i < count; i++) {
        const string = beat === 6 ? count-i-1 : i;
        guitar(notes[first + string], t + .012*i, length, level * (1 - string*.09));
      }
    }
    if (score === train && !chorus) {
      const string = [0,2,4,3,1,2,4,3][beat / 2];
      if (string != null) guitar(notes[string],t,.34,.36);
    } else {
      if (beat === 0) stroke(0, chorus ? 5 : 4, chorus ? .425 : .285, .37);
      if (beat === 2 && !chorus) stroke(0, 2, .09, .21);
      if (beat === 3) stroke(0, 2, bar % 2 ? .105 : .2, .25);
      if (beat === 5) guitar(notes[3], t, .175, .32);
      if (beat === 6) stroke(1, 4, .3, .34);
      if (beat === 8) stroke(0, 3, .23, .35);
      if (beat === 10) stroke(chorus ? 0 : 1, chorus ? 5 : 3, .29, .31);
      if (solo !== 0 && (beat === 12 || beat === 14 || beat === 15)) {
        if (chorus && beat === 12) stroke(0, 3, .38, .32);
        guitar(riff[beat === 12 ? 0 : beat-13], t, beat === 12 ? .31 : .165, .43);
      }
    }
    if (finale || combo >= 25) {
      if (beat % 4 === 1 || ((finale || combo >= 50) && beat % 4 === 3)) {
        const pitch = riff[Math.floor(beat/2) % 3];
        guitar(pitch + (beat % 4 === 1 ? 0 : 12),t,.19,.34);
      }
      if (finale) {
        if (members >= 2 && beat === 14) play('bass', t, .24, .23, root-33);
        if (members >= 3 && [3,5,7].includes(beat)) play('snare', t, .16, .31, -2);
        if (members >= 4 && beat === 8) play('oh', t, .76, .21, notes[3]+12-69, voice, .23);
        if (members >= 5 && beat % 4 === 2) guitar(riff[Math.floor(beat/4)%3]+12,t,.19,.29);
        if (members >= 6 && beat === 12) {
          for (const pitch of notes.slice(2)) play('piano',t,.5,.15,pitch-64,keys,.14);
        }
      }
    }
    if (members >= 2 && solo !== 1) {
      if ([0, 2, 3, 6, 8, 10, 12, 14].includes(beat)) {
        const bass = root + (beat === 10 ? 7 : beat === 14 ? 12 : 0);
        play('bass', t, beat === 2 ? .1 : beat === 3 ? .32 : .23, beat === 2 ? .14 : .21, bass-33);
      }
    }
    if (members >= 3 && solo !== 2) {
      if ([0, 6, 8, 10].includes(beat) || (bar % 2 && beat === 3)) play('kick', t, .36, .41);
      if (beat === 4 || beat === 12) play('snare', t + .008, .32, .51);
      if (fill && beat >= 14) play('snare', t, .2, beat === 14 ? .26 : .36, -2);
      if (!beat && bar % 4 === 0) play('cymbal', t, 1, .19, -5);
      else if (!(beat % 2)) {
        const open = beat === 14 || (chorus && beat === 6);
        play('cymbal', t, open ? .24 : .074, beat % 4 ? .115 : .078, 0, mix, .08);
      }
    }
    if (members >= 4 && solo !== 3) {
      for (const [start, note, length] of line) {
        if (start !== beat) continue;
        const high = note >= 66;
        play(high ? 'oh' : 'ah', t + .012, length*stepTime + .03, .19, note-(high ? 69 : 60), voice, .1);
      }
    }
    if (members >= 5 && solo !== 4) {
      // Second guitar (Seohyun): bright upper-octave harmony & answer riff.
      if (beat === 2 || beat === 8 || beat === 12) {
        const idx = beat === 2 ? 0 : beat === 8 ? 1 : 2;
        play('high', t + .006, .34, .11, riff[idx] - 52, amp, .11);
      }
    }
    if (members >= 6 && solo !== 5) {
      // Keyboard (Taewon): lush synth/piano chords and high shimmer.
      if (beat === 0 || beat === 6 || beat === 10) {
        for (const pitch of notes.slice(2)) play('piano', t, .48, .092, pitch - 64, keys, .14);
      }
      if (beat === 4 || beat === 9 || beat === 14) {
        const high = notes[beat === 4 ? 4 : beat === 9 ? 3 : 2] + 12;
        play('piano', t, .38, .115, high - 64, keys, .12);
      }
    }
  }

  // Eight bars: two passes of the four-bar verse. Both playback and input
  // use this clock, including silent mode when no AudioContext exists.
  let session = null;
  const rhythm = {
    bars: song => (song ? train : street).slice(0,4),
    start(role,song) {
      unlock();
      session = {role, origin:performance.now()+2050, paused:null, index:-16, previous:score};
      score = song ? train : street;
    },
    time() {
      return ((session.paused ?? performance.now()) - session.origin)/1000;
    },
    pause() {
      if (session && session.paused === null) session.paused = performance.now();
    },
    resume() {
      if (!session || session.paused === null) return;
      session.origin += performance.now()-session.paused;
      session.paused = null;
      unlock();
    },
    stop() {
      if (!session) return;
      score = session.previous;
      session = null;
      if (audio) next = audio.currentTime+.13;
    },
    note(role,n) {
      if (!audio || muted || paused || !session || session.paused !== null) return;
      const t = audio.currentTime;
      if (role === 0) play('high',t,.38,.48,n.pitch-64,amp,.09);
      if (role === 1) play('bass',t,.42,.35,n.pitch-33);
      if (role === 2) play(n.lane ? 'snare':'kick',t,.36,.58);
      if (role === 3) return play(n.pitch>=66?'oh':'ah',t,n.length,.31,n.pitch-(n.pitch>=66?69:60),voice,.11);
      if (role === 4) chords[n.name].forEach((pitch,i)=>{
        const high = pitch>=55;
        play(high?'high':'low',t+.012*i,.48,.36,pitch-(high?64:45),amp,.09);
      });
      if (role === 5) play('piano',t,.5,.27,n.pitch-64,keys,.15);
    }
  };
  window.rhythmAudio = rhythm;

  function tickSession(now) {
    if (session.paused !== null) return;
    const elapsed = rhythm.time();
    while (session.index < 128 && session.index*stepTime < elapsed+.12) {
      const i = session.index++, offset = i*stepTime-elapsed;
      if (offset < -.045) continue;
      const at = now + Math.max(0,offset);
      if (i%4 === 0) play('cymbal',at,.065,i < 0 ? .23 : .09,i%16 ? 0 : 4);
      if (i>=0) schedule(i%64,at);
    }
  }
  function tick() {
    if (session) return tickSession(audio.currentTime);
    const now = audio.currentTime;
    if (next < now) next = now + .018; // Avoid catching up in a burst after a stall.
    while (next < now + .16) {
      schedule(step, next);
      step = (step + 1) % steps;
      next += stepTime;
    }
  }
  function sync() {
    if (!audio) return;
    if (muted || paused || document.hidden) {
      clearInterval(timer);
      timer = null;
      if (audio.state !== 'closed') audio.suspend().catch(() => {});
    } else {
      if (audio.state !== 'running') audio.resume().catch(() => {});
      if (!timer) {
        tick();
        timer = setInterval(tick, 40);
      }
    }
  }
  function unlock() {
    if (muted || paused || document.hidden) return;
    if (!audio) {
      try {
        const Context = window.AudioContext || window.webkitAudioContext;
        if (!Context) return;
        audio = new Context({ latencyHint: 'interactive' });
        wire();
        next = audio.currentTime + .025;
      } catch {
        audio?.close().catch(() => {});
        audio = null;
        return;
      }
    }
    sync();
  }
  function set(options) {
    if (options.combo != null) combo = options.combo;
    if (options.finale != null) finale = options.finale;
    if (options.song != null) score = options.song ? train : street;
    if (options.members != null) members = options.members;
    if (options.live != null && live !== options.live) {
      live = options.live;
      if (live) step = 0;
      if (audio) room.gain.setTargetAtTime(live ? .79 : .46, audio.currentTime, .08);
    }
    if (options.muted != null && muted !== options.muted) {
      muted = options.muted;
      if (muted) sync();
      else unlock();
    }
  }
  function hit(kind) {
    if (!audio || muted || paused || document.hidden) return;
    const t = audio.currentTime;
    // Only limit overlapping audio voices, never the player's XP.
    if (t - (lastHit.get(kind) ?? -1) < (kind === 'practice' ? .025 : .075)) return;
    lastHit.set(kind, t);
    if (kind === 'accent') {
      play('cymbal', t, .68, .19, -3);
      const bar = Math.floor(((step + steps - 2) % steps) / 16);
      const notes = chords[score[bar][0]];
      for (const i of [2,3,4]) play('high',t+.035*(i-2),.36,.22,notes[i]-52,amp,.14);
    } else if (kind === 'practice') {
      const bar = Math.floor(((step + steps - 2) % steps) / 16);
      const note = chords[score[bar][0]][[2,3,4,3][pick++ % 4]] + 12;
      play('high', t, .19, .15, note-64, mix, .13);
    } else if (kind === 'go') {
      play('snare', t, .18, .28);
      play('snare', t + .095, .22, .39);
      play('cymbal', t + .19, .88, .26, -4);
    } else if (kind === 'tap') {
      play('piano', t, .08, .11, 7, mix, .07);
    } else if (kind === 'buy' || kind === 'win') {
      const win = kind === 'win';
      if (win) play('cymbal', t, 1, .2, -5);
      const phrase = win ? [62,67,71,74,76,79] : [67,71,76];
      phrase.forEach((pitch, i) => play('piano', t + i*.083, .54, .18, pitch-64, mix, .25));
    }
  }
  window.addEventListener('bandpause', () => { paused = true; sync(); });
  window.addEventListener('bandresume', () => { paused = false; sync(); });
  document.addEventListener('visibilitychange', sync);
  window.bandAudio = {unlock, set, hit};
})();
