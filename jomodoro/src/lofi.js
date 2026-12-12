// Lofi-Musik, die direkt im Browser erzeugt wird (Web Audio API).
// Kein Stream, keine Dateien: Akkorde, Bass, Beat, Melodie, Plattenknistern
// und Regen werden live gespielt und variieren ständig ein wenig.

// Akkordfolgen: [Bass-Ton, [Akkord-Töne]] als MIDI-Nummern, dazu die Tonleiter für die Melodie
const PROGRESSIONS = {
  // Dm9 – G13 – Cmaj9 – Am7
  a: {
    chords: [
      [38, [53, 57, 60, 64]],
      [43, [53, 59, 62, 64]],
      [36, [52, 55, 59, 62]],
      [45, [52, 55, 60, 64]],
    ],
    scale: [62, 65, 67, 69, 72, 74, 76],
  },
  // Fmaj7 – Em7 – Dm7 – G7
  b: {
    chords: [
      [41, [52, 57, 60, 64]],
      [40, [50, 55, 59, 62]],
      [38, [48, 53, 57, 60]],
      [43, [50, 53, 59, 62]],
    ],
    scale: [60, 62, 64, 67, 69, 72, 74],
  },
  // Ebmaj7 – Abmaj7 – Fm7 – Bb7sus
  c: {
    chords: [
      [39, [51, 55, 58, 62]],
      [44, [48, 51, 55, 56]],
      [41, [53, 56, 60, 63]],
      [46, [53, 56, 60, 63]],
    ],
    scale: [63, 65, 67, 70, 72, 75, 77],
  },
  // Cmaj7 – A7 – Dm7 – G7
  d: {
    chords: [
      [36, [52, 55, 59, 64]],
      [45, [52, 55, 61, 64]],
      [38, [53, 57, 60, 65]],
      [43, [53, 59, 62, 65]],
    ],
    scale: [60, 62, 64, 67, 69, 72, 74],
  },
};

// Die "Sender" sind verschiedene Stimmungen
export const STATIONS = [
  {
    name: 'Regennacht',
    info: 'Lofi mit Regen',
    bpm: 72,
    progressions: ['a', 'b'],
    rain: 1,
    drums: 1,
    melody: 0.16,
  },
  {
    name: 'Mitternacht',
    info: 'langsam & verträumt',
    bpm: 62,
    progressions: ['c', 'a'],
    rain: 0.4,
    drums: 0.7,
    melody: 0.22,
  },
  {
    name: 'Kaffeepause',
    info: 'jazzig & locker',
    bpm: 84,
    progressions: ['d', 'b'],
    rain: 0,
    drums: 1,
    melody: 0.14,
  },
];

const midiToFreq = (m) => 440 * Math.pow(2, (m - 69) / 12);
const rand = (a, b) => a + Math.random() * (b - a);
const chance = (p) => Math.random() < p;
const pick = (arr) => arr[Math.floor(Math.random() * arr.length)];

function noiseBuffer(ctx, seconds, fill) {
  const buf = ctx.createBuffer(1, Math.floor(ctx.sampleRate * seconds), ctx.sampleRate);
  const data = buf.getChannelData(0);
  fill(data, ctx.sampleRate);
  return buf;
}

// Baut den Klang-Graphen in einem AudioContext auf (auch OfflineAudioContext)
// und liefert eine Funktion, die einen 16tel-Schritt zu einer Zeit einplant.
export function createLofiGraph(ctx, output) {
  // Gesamtklang: etwas dumpf und weich, wie von Kassette
  const bus = ctx.createGain();
  const warmth = ctx.createBiquadFilter();
  warmth.type = 'lowpass';
  warmth.frequency.value = 4200;
  warmth.Q.value = 0.5;
  const comp = ctx.createDynamicsCompressor();
  comp.threshold.value = -18;
  comp.ratio.value = 3;
  bus.connect(warmth).connect(comp).connect(output);

  // Hall aus erzeugtem Impuls
  const reverb = ctx.createConvolver();
  reverb.buffer = (() => {
    const len = Math.floor(ctx.sampleRate * 2.2);
    const buf = ctx.createBuffer(2, len, ctx.sampleRate);
    for (let ch = 0; ch < 2; ch++) {
      const d = buf.getChannelData(ch);
      for (let i = 0; i < len; i++) d[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / len, 3);
    }
    return buf;
  })();
  const reverbGain = ctx.createGain();
  reverbGain.gain.value = 0.25;
  reverb.connect(reverbGain).connect(bus);

  // Echo für die Melodie
  const delay = ctx.createDelay(2);
  const feedback = ctx.createGain();
  feedback.gain.value = 0.32;
  const delayFilter = ctx.createBiquadFilter();
  delayFilter.type = 'lowpass';
  delayFilter.frequency.value = 2000;
  delay.connect(delayFilter).connect(feedback).connect(delay);
  delayFilter.connect(bus);

  // Leichtes "Leiern" wie bei einem alten Tape
  const wow = ctx.createOscillator();
  wow.frequency.value = 0.35;
  const wowDepth = ctx.createGain();
  wowDepth.gain.value = 7; // Cent
  wow.connect(wowDepth);
  wow.start();

  const white = noiseBuffer(ctx, 2, (d) => {
    for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
  });

  // Dauerhafte Geräusche: Plattenknistern und Regen
  const crackle = ctx.createBufferSource();
  crackle.buffer = noiseBuffer(ctx, 5, (d, sr) => {
    for (let i = 0; i < d.length; i++) d[i] = (Math.random() * 2 - 1) * 0.004;
    for (let n = 0; n < 5 * 14; n++) {
      const at = Math.floor(Math.random() * (d.length - sr * 0.004));
      const amp = rand(0.15, 0.6) * (chance(0.5) ? 1 : -1);
      const len = Math.floor(rand(10, 60));
      for (let k = 0; k < len; k++) d[at + k] += amp * Math.exp(-k / (len / 4));
    }
  });
  crackle.loop = true;
  const crackleFilter = ctx.createBiquadFilter();
  crackleFilter.type = 'bandpass';
  crackleFilter.frequency.value = 2500;
  crackleFilter.Q.value = 0.6;
  const crackleGain = ctx.createGain();
  crackleGain.gain.value = 0.18;
  crackle.connect(crackleFilter).connect(crackleGain).connect(bus);
  crackle.start();

  const rain = ctx.createBufferSource();
  rain.buffer = noiseBuffer(ctx, 4, (d) => {
    // Braunes Rauschen mit vielen kleinen Tropfen
    let last = 0;
    for (let i = 0; i < d.length; i++) {
      last = (last + 0.02 * (Math.random() * 2 - 1)) / 1.02;
      d[i] = last * 3.5 + (chance(0.0015) ? rand(-0.4, 0.4) : 0);
    }
  });
  rain.loop = true;
  const rainFilter = ctx.createBiquadFilter();
  rainFilter.type = 'lowpass';
  rainFilter.frequency.value = 1800;
  const rainGain = ctx.createGain();
  rainGain.gain.value = 0;
  rain.connect(rainFilter).connect(rainGain).connect(bus);
  rain.start();

  // --- Instrumente ---

  function keys(midi, t, dur, vel) {
    const f = midiToFreq(midi);
    const out = ctx.createGain();
    const filter = ctx.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.setValueAtTime(2200, t);
    filter.frequency.exponentialRampToValueAtTime(900, t + dur);
    const g = out.gain;
    g.setValueAtTime(0.0001, t);
    g.exponentialRampToValueAtTime(0.07 * vel, t + 0.015);
    g.exponentialRampToValueAtTime(0.028 * vel, t + 0.6);
    g.setValueAtTime(0.028 * vel, t + dur);
    g.exponentialRampToValueAtTime(0.0001, t + dur + 0.5);

    const body = ctx.createOscillator();
    body.type = 'triangle';
    body.frequency.value = f;
    const bell = ctx.createOscillator();
    bell.type = 'sine';
    bell.frequency.value = f * 2;
    const bellGain = ctx.createGain();
    bellGain.gain.setValueAtTime(0.35, t);
    bellGain.gain.exponentialRampToValueAtTime(0.02, t + 0.4);
    wowDepth.connect(body.detune);
    wowDepth.connect(bell.detune);

    body.connect(filter);
    bell.connect(bellGain).connect(filter);
    filter.connect(out);
    out.connect(bus);
    out.connect(reverb);
    [body, bell].forEach((o) => {
      o.start(t);
      o.stop(t + dur + 0.6);
    });
  }

  function bass(midi, t, dur) {
    const o = ctx.createOscillator();
    o.type = 'sine';
    o.frequency.value = midiToFreq(midi);
    const g = ctx.createGain();
    g.gain.setValueAtTime(0.0001, t);
    g.gain.exponentialRampToValueAtTime(0.22, t + 0.02);
    g.gain.exponentialRampToValueAtTime(0.12, t + dur * 0.6);
    g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    o.connect(g).connect(bus);
    o.start(t);
    o.stop(t + dur + 0.05);
  }

  function kick(t, vel) {
    const o = ctx.createOscillator();
    o.frequency.setValueAtTime(110, t);
    o.frequency.exponentialRampToValueAtTime(42, t + 0.12);
    const g = ctx.createGain();
    g.gain.setValueAtTime(0.55 * vel, t);
    g.gain.exponentialRampToValueAtTime(0.0001, t + 0.35);
    o.connect(g).connect(bus);
    o.start(t);
    o.stop(t + 0.4);
  }

  function snare(t, vel) {
    const n = ctx.createBufferSource();
    n.buffer = white;
    const bp = ctx.createBiquadFilter();
    bp.type = 'bandpass';
    bp.frequency.value = 1700;
    bp.Q.value = 0.8;
    const g = ctx.createGain();
    g.gain.setValueAtTime(0.22 * vel, t);
    g.gain.exponentialRampToValueAtTime(0.0001, t + 0.2);
    n.connect(bp).connect(g).connect(bus);
    g.connect(reverb);
    n.start(t, rand(0, 1.5), 0.25);

    const tone = ctx.createOscillator();
    tone.frequency.setValueAtTime(190, t);
    tone.frequency.exponentialRampToValueAtTime(140, t + 0.08);
    const tg = ctx.createGain();
    tg.gain.setValueAtTime(0.08 * vel, t);
    tg.gain.exponentialRampToValueAtTime(0.0001, t + 0.1);
    tone.connect(tg).connect(bus);
    tone.start(t);
    tone.stop(t + 0.12);
  }

  function hat(t, vel) {
    const n = ctx.createBufferSource();
    n.buffer = white;
    const hp = ctx.createBiquadFilter();
    hp.type = 'highpass';
    hp.frequency.value = 7000;
    const g = ctx.createGain();
    g.gain.setValueAtTime(0.07 * vel, t);
    g.gain.exponentialRampToValueAtTime(0.0001, t + 0.05);
    n.connect(hp).connect(g).connect(bus);
    n.start(t, rand(0, 1.5), 0.06);
  }

  function lead(midi, t, dur) {
    const o = ctx.createOscillator();
    o.type = 'sine';
    o.frequency.value = midiToFreq(midi);
    wowDepth.connect(o.detune);
    const g = ctx.createGain();
    g.gain.setValueAtTime(0.0001, t);
    g.gain.exponentialRampToValueAtTime(0.06, t + 0.03);
    g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    o.connect(g);
    g.connect(bus);
    g.connect(delay);
    g.connect(reverb);
    o.start(t);
    o.stop(t + dur + 0.05);
  }

  // --- Ablauf ---
  const state = { progression: null, lastNote: null };

  function setStation(station, t = ctx.currentTime) {
    rainGain.gain.setTargetAtTime(0.09 * station.rain, t, 0.8);
    delay.delayTime.setValueAtTime((60 / station.bpm) * 0.75, t);
  }

  // Plant den 16tel-Schritt `step` zur Zeit `t` ein
  function scheduleStep(step, t, station) {
    const s = step % 16;
    const bar = Math.floor(step / 16);
    const beat = 60 / station.bpm;
    const barLen = beat * 4;

    if (s === 0 && (bar % 8 === 0 || !state.progression)) {
      state.progression = PROGRESSIONS[pick(station.progressions)];
    }
    const prog = state.progression;
    const [root, notes] = prog.chords[bar % 4];
    // Alle 16 Takte zwei Takte ohne Beat – wie ein kleiner Break
    const isBreak = bar % 16 >= 14;

    // Akkorde: langer Anschlag auf der 1, manchmal ein kurzer Nachschlag
    if (s === 0) {
      notes.forEach((n, i) => keys(n, t + i * rand(0.008, 0.02), barLen * 0.92, rand(0.8, 1)));
    } else if (s === 10 && chance(0.3)) {
      notes.forEach((n, i) => keys(n, t + i * 0.01, beat * 1.2, rand(0.5, 0.7)));
    }

    // Bass
    if (s === 0) bass(root, t, beat * 1.8);
    if (s === 8 || (s === 10 && chance(0.4))) bass(root + (chance(0.25) ? 7 : 0), t, beat * 1.2);
    if (s === 14 && chance(0.25)) bass(root + 12, t, beat * 0.4);

    // Beat (Boom-Bap)
    if (!isBreak && station.drums > 0) {
      const d = station.drums;
      if (s === 0 || s === 10 || (s === 7 && chance(0.3)) || (s === 3 && chance(0.15))) {
        kick(t, d * rand(0.85, 1));
      }
      if (s === 4 || s === 12) snare(t, d * rand(0.85, 1));
      if (s === 15 && chance(0.12)) snare(t, d * 0.3);
      if (s % 2 === 0) hat(t, d * rand(0.5, 1));
      else if (chance(0.2)) hat(t, d * rand(0.2, 0.4));
    }

    // Melodie: ab und zu ein paar Töne aus der Tonleiter
    if (s % 2 === 0 && chance(station.melody * (isBreak ? 1.6 : 1))) {
      const scale = prog.scale;
      let idx = state.lastNote == null ? Math.floor(scale.length / 2) : state.lastNote;
      idx = Math.min(scale.length - 1, Math.max(0, idx + pick([-2, -1, -1, 1, 1, 2])));
      state.lastNote = idx;
      lead(scale[idx], t, beat * pick([0.5, 1, 1.5]));
    }
  }

  return {
    scheduleStep,
    setStation,
    stop() {
      [crackle, rain, wow].forEach((n) => {
        try {
          n.stop();
        } catch (e) {
          // schon gestoppt
        }
      });
    },
  };
}

// Echtzeit-Player für die App
export class LofiPlayer {
  constructor() {
    this.ctx = null;
    this.timer = null;
    this.volume = 0.6;
  }

  start(station) {
    const AudioCtx = window.AudioContext || window.webkitAudioContext;
    if (!AudioCtx) throw new Error('Web Audio wird nicht unterstützt');
    this.stop();
    this.station = station;
    const ctx = new AudioCtx();
    this.ctx = ctx;
    this.master = ctx.createGain();
    this.master.gain.value = 0;
    this.master.gain.setTargetAtTime(this.volume, ctx.currentTime, 0.5);

    // Auf dem iPhone ist Web Audio stumm, wenn der Lautlos-Schalter an ist.
    // Über ein <audio>-Element abgespielt läuft es wie normale Musik.
    let routed = false;
    if (ctx.createMediaStreamDestination && typeof window.Audio === 'function') {
      try {
        const dest = ctx.createMediaStreamDestination();
        const el = new Audio();
        el.srcObject = dest.stream;
        const p = el.play();
        this.master.connect(dest);
        this.element = el;
        routed = true;
        if (p && p.catch) {
          p.catch(() => {
            // Abspielen über <audio> verweigert: direkt ausgeben
            this.master.disconnect();
            this.master.connect(ctx.destination);
            this.element = null;
          });
        }
      } catch (e) {
        routed = false;
      }
    }
    if (!routed) this.master.connect(ctx.destination);

    this.graph = createLofiGraph(ctx, this.master);
    this.graph.setStation(station);
    if (ctx.state === 'suspended') ctx.resume();

    this.step = 0;
    this.nextTime = ctx.currentTime + 0.1;
    const lookahead = 0.4;
    const tick = () => {
      const st = this.station;
      const sixteenth = 60 / st.bpm / 4;
      while (this.nextTime < ctx.currentTime + lookahead) {
        // Swing: jedes zweite 16tel etwas später
        const swing = this.step % 2 === 1 ? sixteenth * 0.18 : 0;
        this.graph.scheduleStep(this.step, this.nextTime + swing, st);
        this.nextTime += sixteenth;
        this.step += 1;
      }
    };
    tick();
    this.timer = setInterval(tick, 50);
  }

  setStation(station) {
    this.station = station;
    if (this.graph) this.graph.setStation(station);
  }

  setVolume(v) {
    this.volume = v;
    if (this.master && this.ctx) this.master.gain.setTargetAtTime(v, this.ctx.currentTime, 0.1);
  }

  stop() {
    if (this.timer) clearInterval(this.timer);
    this.timer = null;
    if (this.element) {
      this.element.pause();
      this.element.srcObject = null;
      this.element = null;
    }
    if (this.ctx) {
      const ctx = this.ctx;
      this.graph?.stop();
      ctx.close().catch(() => {});
    }
    this.ctx = null;
    this.graph = null;
  }
}
