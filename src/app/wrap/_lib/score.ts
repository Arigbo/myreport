/**
 * The wrap's soundtrack: four original pieces, synthesised live with the Web Audio API.
 * No audio files, nothing to license. Each piece is an 8-bar loop that builds on later passes.
 */

const mtof = (midi: number) => 440 * Math.pow(2, (midi - 69) / 12);

/** Deterministic 0..1 noise, so "random" variations repeat the same way every loop. */
const hash = (n: number) => {
  const x = Math.sin(n * 127.1 + 311.7) * 43758.5453;
  return x - Math.floor(x);
};

// ───────────────────────── Instruments ─────────────────────────

export class Voices {
  constructor(
    private ctx: BaseAudioContext,
    private dry: AudioNode,
    private wet: AudioNode,
    private noise: AudioBuffer,
  ) {}

  private send(node: AudioNode, amount: number) {
    node.connect(this.dry);
    if (amount > 0) {
      const s = this.ctx.createGain();
      s.gain.value = amount;
      node.connect(s).connect(this.wet);
    }
  }

  private amp(t: number, attack: number, peak: number, hold: number, release: number) {
    const g = this.ctx.createGain();
    g.gain.setValueAtTime(0, t);
    g.gain.linearRampToValueAtTime(peak, t + attack);
    g.gain.setValueAtTime(peak, t + attack + hold);
    g.gain.linearRampToValueAtTime(0, t + attack + hold + release);
    return g;
  }

  private perc(t: number, peak: number, decay: number) {
    const g = this.ctx.createGain();
    g.gain.setValueAtTime(0.0001, t);
    g.gain.exponentialRampToValueAtTime(peak, t + 0.004);
    g.gain.exponentialRampToValueAtTime(0.0001, t + decay);
    return g;
  }

  private noiseSource(t: number, duration: number) {
    const src = this.ctx.createBufferSource();
    src.buffer = this.noise;
    src.start(t, Math.random() * (this.noise.duration - duration - 0.01));
    src.stop(t + duration);
    return src;
  }

  /** Warm detuned-saw chord pad. */
  pad(notes: number[], t: number, len: number, o: { gain?: number; attack?: number; release?: number; cutoff?: number; reverb?: number; voices?: number; vibrato?: boolean } = {}) {
    const { gain = 0.03, attack = 1.2, release = 2, cutoff = 1400, reverb = 0.5, voices = 2, vibrato = false } = o;
    const filter = this.ctx.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.value = cutoff;
    filter.Q.value = 0.4;
    const env = this.amp(t, attack, gain, Math.max(0, len - attack), release);
    filter.connect(env);
    this.send(env, reverb);
    const end = t + len + release + 0.05;
    let lfo: OscillatorNode | null = null;
    let lfoGain: GainNode | null = null;
    if (vibrato) {
      lfo = this.ctx.createOscillator();
      lfo.frequency.value = 4.8;
      lfoGain = this.ctx.createGain();
      lfoGain.gain.value = 7;
      lfo.connect(lfoGain);
      lfo.start(t);
      lfo.stop(end);
    }
    notes.forEach(note => {
      for (let k = 0; k < voices; k++) {
        const osc = this.ctx.createOscillator();
        osc.type = 'sawtooth';
        osc.frequency.value = mtof(note);
        osc.detune.value = (k - (voices - 1) / 2) * 9 + (hash(note + k) - 0.5) * 4;
        if (lfoGain) lfoGain.connect(osc.detune);
        osc.connect(filter);
        osc.start(t);
        osc.stop(end);
      }
    });
  }

  /** Glassy FM bell. */
  bell(note: number, t: number, o: { gain?: number; decay?: number; reverb?: number } = {}) {
    const { gain = 0.05, decay = 2, reverb = 0.6 } = o;
    const f = mtof(note);
    const carrier = this.ctx.createOscillator();
    const mod = this.ctx.createOscillator();
    const modGain = this.ctx.createGain();
    carrier.frequency.value = f;
    mod.frequency.value = f * 3.5;
    modGain.gain.setValueAtTime(f * 1.6, t);
    modGain.gain.exponentialRampToValueAtTime(f * 0.05, t + decay * 0.6);
    mod.connect(modGain).connect(carrier.frequency);
    const env = this.perc(t, gain, decay);
    carrier.connect(env);
    this.send(env, reverb);
    carrier.start(t);
    mod.start(t);
    carrier.stop(t + decay + 0.05);
    mod.stop(t + decay + 0.05);
  }

  /** Electric piano: a two-operator FM tine with a soft bark on the attack. */
  epiano(note: number, t: number, len: number, o: { gain?: number; reverb?: number } = {}) {
    const { gain = 0.05, reverb = 0.3 } = o;
    const f = mtof(note);
    const carrier = this.ctx.createOscillator();
    const mod = this.ctx.createOscillator();
    const modGain = this.ctx.createGain();
    carrier.frequency.value = f;
    mod.frequency.value = f;
    modGain.gain.setValueAtTime(f * 1.4, t);
    modGain.gain.exponentialRampToValueAtTime(f * 0.15, t + 0.5);
    mod.connect(modGain).connect(carrier.frequency);
    const env = this.ctx.createGain();
    env.gain.setValueAtTime(0, t);
    env.gain.linearRampToValueAtTime(gain, t + 0.006);
    env.gain.exponentialRampToValueAtTime(gain * 0.35, t + 0.9);
    env.gain.setTargetAtTime(0.0001, t + len, 0.12);
    carrier.connect(env);
    this.send(env, reverb);
    carrier.start(t);
    mod.start(t);
    carrier.stop(t + len + 0.8);
    mod.stop(t + len + 0.8);
  }

  /** Wooden marimba: fundamental plus a fast-dying fourth partial. */
  marimba(note: number, t: number, o: { gain?: number; reverb?: number } = {}) {
    const { gain = 0.09, reverb = 0.25 } = o;
    const f = mtof(note);
    [
      { ratio: 1, g: gain, d: 0.55 },
      { ratio: 3.98, g: gain * 0.35, d: 0.09 },
    ].forEach(p => {
      const osc = this.ctx.createOscillator();
      osc.frequency.value = f * p.ratio;
      const env = this.perc(t, p.g, p.d);
      osc.connect(env);
      this.send(env, reverb);
      osc.start(t);
      osc.stop(t + p.d + 0.05);
    });
  }

  /** Short muted-guitar style chord stab. */
  stab(notes: number[], t: number, o: { gain?: number; reverb?: number } = {}) {
    const { gain = 0.025, reverb = 0.2 } = o;
    const filter = this.ctx.createBiquadFilter();
    filter.type = 'bandpass';
    filter.frequency.value = 1400;
    filter.Q.value = 0.9;
    const env = this.perc(t, gain, 0.16);
    filter.connect(env);
    this.send(env, reverb);
    notes.forEach(note => {
      const osc = this.ctx.createOscillator();
      osc.type = 'square';
      osc.frequency.value = mtof(note);
      osc.connect(filter);
      osc.start(t);
      osc.stop(t + 0.2);
    });
  }

  /** Round bass: sine body with a little triangle edge so it reads on small speakers. */
  bass(note: number, t: number, len: number, o: { gain?: number; pluck?: boolean } = {}) {
    const { gain = 0.16, pluck = false } = o;
    const f = mtof(note);
    const filter = this.ctx.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.setValueAtTime(pluck ? 1400 : 700, t);
    filter.frequency.exponentialRampToValueAtTime(320, t + (pluck ? 0.18 : 0.6));
    const env = pluck ? this.perc(t, gain, Math.max(0.2, len)) : this.amp(t, 0.015, gain, Math.max(0, len - 0.1), 0.12);
    filter.connect(env);
    this.send(env, 0);
    [{ type: 'sine' as OscillatorType, g: 1 }, { type: 'triangle' as OscillatorType, g: 0.45 }].forEach(p => {
      const osc = this.ctx.createOscillator();
      osc.type = p.type;
      osc.frequency.value = f;
      const g = this.ctx.createGain();
      g.gain.value = p.g;
      osc.connect(g).connect(filter);
      osc.start(t);
      osc.stop(t + len + 0.3);
    });
  }

  /** Brass-like lead: filter opens on the attack, gentle vibrato on long notes. */
  horn(note: number, t: number, len: number, o: { gain?: number; reverb?: number } = {}) {
    const { gain = 0.05, reverb = 0.55 } = o;
    const f = mtof(note);
    const filter = this.ctx.createBiquadFilter();
    filter.type = 'lowpass';
    filter.Q.value = 1.2;
    filter.frequency.setValueAtTime(350, t);
    filter.frequency.linearRampToValueAtTime(2600, t + 0.09);
    filter.frequency.exponentialRampToValueAtTime(1500, t + 0.5);
    const env = this.amp(t, 0.07, gain, Math.max(0, len - 0.07), 0.3);
    filter.connect(env);
    this.send(env, reverb);
    const lfo = this.ctx.createOscillator();
    const lfoGain = this.ctx.createGain();
    lfo.frequency.value = 5.2;
    lfoGain.gain.setValueAtTime(0, t);
    lfoGain.gain.linearRampToValueAtTime(9, t + Math.min(0.6, len));
    lfo.connect(lfoGain);
    [-6, 6].forEach(detune => {
      const osc = this.ctx.createOscillator();
      osc.type = 'sawtooth';
      osc.frequency.value = f;
      osc.detune.value = detune;
      lfoGain.connect(osc.detune);
      osc.connect(filter);
      osc.start(t);
      osc.stop(t + len + 0.4);
    });
    lfo.start(t);
    lfo.stop(t + len + 0.4);
  }

  kick(t: number, o: { gain?: number; soft?: boolean } = {}) {
    const { gain = 0.8, soft = false } = o;
    const osc = this.ctx.createOscillator();
    osc.frequency.setValueAtTime(soft ? 110 : 155, t);
    osc.frequency.exponentialRampToValueAtTime(44, t + 0.13);
    const env = this.perc(t, gain, soft ? 0.5 : 0.42);
    osc.connect(env);
    if (soft) {
      const lp = this.ctx.createBiquadFilter();
      lp.type = 'lowpass';
      lp.frequency.value = 180;
      env.connect(lp);
      this.send(lp, 0.1);
    } else {
      this.send(env, 0);
    }
    osc.start(t);
    osc.stop(t + 0.55);
  }

  snare(t: number, o: { gain?: number; reverb?: number } = {}) {
    const { gain = 0.22, reverb = 0.25 } = o;
    const bp = this.ctx.createBiquadFilter();
    bp.type = 'bandpass';
    bp.frequency.value = 1900;
    bp.Q.value = 0.7;
    const env = this.perc(t, gain, 0.2);
    this.noiseSource(t, 0.25).connect(bp).connect(env);
    this.send(env, reverb);
    const body = this.ctx.createOscillator();
    body.type = 'triangle';
    body.frequency.setValueAtTime(210, t);
    body.frequency.exponentialRampToValueAtTime(150, t + 0.08);
    const bodyEnv = this.perc(t, gain * 0.7, 0.1);
    body.connect(bodyEnv);
    this.send(bodyEnv, 0);
    body.start(t);
    body.stop(t + 0.15);
  }

  clap(t: number, o: { gain?: number } = {}) {
    const { gain = 0.2 } = o;
    const bp = this.ctx.createBiquadFilter();
    bp.type = 'bandpass';
    bp.frequency.value = 1300;
    bp.Q.value = 1.1;
    const env = this.ctx.createGain();
    env.gain.setValueAtTime(0, t);
    [0, 0.011, 0.023].forEach(offset => {
      env.gain.setValueAtTime(gain, t + offset);
      env.gain.exponentialRampToValueAtTime(gain * 0.15, t + offset + 0.009);
    });
    env.gain.setValueAtTime(gain * 0.8, t + 0.03);
    env.gain.exponentialRampToValueAtTime(0.0001, t + 0.2);
    this.noiseSource(t, 0.25).connect(bp).connect(env);
    this.send(env, 0.3);
  }

  hat(t: number, o: { gain?: number; open?: boolean } = {}) {
    const { gain = 0.06, open = false } = o;
    const hp = this.ctx.createBiquadFilter();
    hp.type = 'highpass';
    hp.frequency.value = 7200;
    const env = this.perc(t, gain, open ? 0.32 : 0.045);
    this.noiseSource(t, open ? 0.35 : 0.06).connect(hp).connect(env);
    this.send(env, open ? 0.2 : 0);
  }

  shaker(t: number, o: { gain?: number } = {}) {
    const { gain = 0.035 } = o;
    const bp = this.ctx.createBiquadFilter();
    bp.type = 'bandpass';
    bp.frequency.value = 5500;
    bp.Q.value = 0.9;
    const env = this.ctx.createGain();
    env.gain.setValueAtTime(0.0001, t);
    env.gain.exponentialRampToValueAtTime(gain, t + 0.018);
    env.gain.exponentialRampToValueAtTime(0.0001, t + 0.075);
    this.noiseSource(t, 0.09).connect(bp).connect(env);
    this.send(env, 0.05);
  }

  /** Woodblock-ish click for afro percussion. */
  block(t: number, o: { gain?: number; pitch?: number } = {}) {
    const { gain = 0.05, pitch = 1050 } = o;
    const osc = this.ctx.createOscillator();
    osc.frequency.setValueAtTime(pitch, t);
    osc.frequency.exponentialRampToValueAtTime(pitch * 0.8, t + 0.05);
    const env = this.perc(t, gain, 0.07);
    osc.connect(env);
    this.send(env, 0.15);
    osc.start(t);
    osc.stop(t + 0.1);
  }

  timpani(note: number, t: number, o: { gain?: number } = {}) {
    const { gain = 0.4 } = o;
    const f = mtof(note);
    const osc = this.ctx.createOscillator();
    osc.frequency.setValueAtTime(f * 1.06, t);
    osc.frequency.exponentialRampToValueAtTime(f, t + 0.08);
    const env = this.perc(t, gain, 1.6);
    osc.connect(env);
    this.send(env, 0.45);
    osc.start(t);
    osc.stop(t + 1.7);
    const lp = this.ctx.createBiquadFilter();
    lp.type = 'lowpass';
    lp.frequency.value = 500;
    const hitEnv = this.perc(t, gain * 0.5, 0.12);
    this.noiseSource(t, 0.15).connect(lp).connect(hitEnv);
    this.send(hitEnv, 0.3);
  }

  /** Filtered-noise swell that rises into the next downbeat. */
  riser(t: number, len: number, o: { gain?: number } = {}) {
    const { gain = 0.05 } = o;
    const bp = this.ctx.createBiquadFilter();
    bp.type = 'bandpass';
    bp.Q.value = 2;
    bp.frequency.setValueAtTime(400, t);
    bp.frequency.exponentialRampToValueAtTime(6000, t + len);
    const env = this.ctx.createGain();
    env.gain.setValueAtTime(0.0001, t);
    env.gain.exponentialRampToValueAtTime(gain, t + len * 0.95);
    env.gain.linearRampToValueAtTime(0, t + len + 0.05);
    const src = this.ctx.createBufferSource();
    src.buffer = this.noise;
    src.loop = true;
    src.connect(bp).connect(env);
    this.send(env, 0.6);
    src.start(t);
    src.stop(t + len + 0.1);
  }

  /** Vinyl crackle tick. */
  crackle(t: number, o: { gain?: number } = {}) {
    const { gain = 0.012 } = o;
    const bp = this.ctx.createBiquadFilter();
    bp.type = 'bandpass';
    bp.frequency.value = 2500 + Math.random() * 2500;
    const env = this.perc(t, gain, 0.012);
    this.noiseSource(t, 0.02).connect(bp).connect(env);
    this.send(env, 0);
  }
}

// ───────────────────────── Scores ─────────────────────────

export interface Beat {
  /** When this 16th note starts, in AudioContext seconds. */
  t: number;
  /** 16th note within the bar, 0–15. */
  i: number;
  bar: number;
  /** How many times the loop has come round. */
  pass: number;
  /** Seconds per 16th note. */
  sixteenth: number;
  /** Deterministic 0..1 value for this beat. */
  r: number;
  v: Voices;
}

export interface Score {
  bpm: number;
  bars: number;
  swing?: number;
  /** Overall tone control for the piece. */
  cutoff?: number;
  level: number;
  play: (b: Beat) => void;
}

// 1 · First Light — reflective ambient: pads, bell arpeggios, a slow heartbeat.
const firstLightChords = [
  [53, 57, 60, 64, 67],
  [57, 60, 64, 67],
  [55, 60, 64, 71],
  [55, 60, 62, 67],
  [53, 57, 60, 64, 67],
  [52, 55, 59, 62],
  [50, 53, 57, 60, 64],
  [55, 59, 62, 67],
];
const firstLightRoots = [41, 45, 43, 43, 41, 40, 38, 43];

const firstLight: Score = {
  bpm: 68,
  bars: 8,
  level: 1.15,
  cutoff: 10000,
  play: ({ t, i, bar, pass, sixteenth, r, v }) => {
    const chord = firstLightChords[bar];
    const barLen = sixteenth * 16;
    if (i === 0) {
      v.pad(chord, t, barLen, { gain: 0.03, attack: 1.6, release: 2.8, cutoff: 2400, reverb: 0.7 });
      v.bass(firstLightRoots[bar], t, barLen * 0.95, { gain: 0.04 });
    }
    if (i % 2 === 0) {
      const order = [0, 2, 1, 3, 2, 4, 3, 1];
      const note = chord[order[(i / 2) % order.length] % chord.length] + 12;
      if (pass > 0 || r < 0.8) v.bell(note, t, { gain: 0.055, decay: 2.4, reverb: 0.75 });
      if (pass > 0 && i % 8 === 4) v.bell(note + 12, t + sixteenth * 0.5, { gain: 0.02, decay: 1.6, reverb: 0.8 });
    }
    if (pass > 0 && (i === 0 || i === 3)) v.kick(t, { gain: i === 0 ? 0.25 : 0.14, soft: true });
  },
};

// 2 · Doorsteps — bright Afro-pop: tresillo bass, offbeat stabs, shaker, marimba hook.
const doorstepsChords = [
  [57, 60, 64, 67],
  [53, 57, 60, 64],
  [55, 60, 64, 67],
  [55, 59, 62, 67],
];
const doorstepsRoots = [45, 41, 48, 43];
const doorstepsHook: [number, number][][] = [
  [[0, 76], [3, 74], [6, 72], [8, 69], [10, 72], [12, 74], [14, 76]],
  [[0, 79], [3, 76], [6, 74], [10, 72], [12, 69]],
  [[0, 76], [3, 74], [6, 72], [8, 69], [11, 67], [14, 69]],
  [[0, 72], [2, 74], [4, 76], [7, 74], [10, 72], [12, 74]],
];

const doorsteps: Score = {
  bpm: 108,
  bars: 8,
  level: 1.2,
  cutoff: 9000,
  play: ({ t, i, bar, pass, sixteenth, r, v }) => {
    const chord = doorstepsChords[bar % 4];
    const root = doorstepsRoots[bar % 4];
    if (i === 0 || i === 7 || i === 8) v.kick(t, { gain: i === 7 ? 0.32 : 0.5 });
    if (i === 4 || i === 12) v.clap(t, { gain: 0.16 });
    v.shaker(t, { gain: i % 4 === 2 ? 0.04 : 0.022 + r * 0.01 });
    if ([3, 6, 11, 14].includes(i)) v.block(t, { gain: 0.05, pitch: i === 6 ? 900 : 1150 });
    const bassSteps = [0, 3, 6, 10, 12];
    const bassOffsets = [0, 0, 12, 7, 0];
    const at = bassSteps.indexOf(i);
    if (at >= 0) v.bass(root + bassOffsets[at], t, sixteenth * 2.5, { gain: 0.1, pluck: true });
    if (i % 4 === 2) v.stab(chord.map(n => n + 12).slice(1), t, { gain: 0.05 });
    if (bar >= 4 || pass > 0) {
      const phrase = doorstepsHook[bar % 4];
      const note = phrase.find(([step]) => step === i);
      if (note) v.marimba(note[1], t, { gain: 0.15 });
    }
  },
};

// 3 · On a Roll — lo-fi hip-hop: swung boom-bap, electric-piano jazz chords, vinyl crackle.
const rollChords = [
  [53, 57, 60, 64],
  [53, 59, 64],
  [52, 55, 59, 62],
  [55, 61, 65],
  [53, 57, 60, 64],
  [53, 59, 64],
  [55, 59, 62, 64],
  [55, 61, 64],
];
const rollRoots = [38, 43, 36, 45, 38, 43, 40, 45];
const rollLead: [number, number, number][] = [
  [0, 74, 3], [4, 77, 2], [6, 76, 2], [8, 74, 6],
  [16, 72, 3], [20, 69, 2], [22, 72, 2], [24, 74, 8],
  [32, 76, 3], [36, 79, 3], [40, 78, 2], [42, 76, 2], [44, 74, 4],
  [48, 73, 4], [52, 76, 2], [54, 79, 2], [56, 76, 8],
];

const onARoll: Score = {
  bpm: 86,
  bars: 8,
  swing: 0.2,
  level: 0.82,
  cutoff: 7000,
  play: ({ t, i, bar, pass, sixteenth, r, v }) => {
    const chord = rollChords[bar];
    const barLen = sixteenth * 16;
    if (i === 0) chord.forEach((n, k) => v.epiano(n, t + k * 0.014, barLen * 0.55, { gain: 0.085 }));
    if (i === 10) chord.forEach((n, k) => v.epiano(n, t + k * 0.01, barLen * 0.3, { gain: 0.06 }));
    if (i === 0 || i === 7 || i === 10) v.kick(t, { gain: i === 0 ? 0.55 : 0.4 });
    if (i === 4 || i === 12) v.snare(t, { gain: 0.2 });
    if (i % 2 === 0) v.hat(t, { gain: i % 4 === 0 ? 0.06 : 0.04, open: i === 14 && bar % 4 === 3 });
    if (i === 0) v.bass(rollRoots[bar], t, sixteenth * 6, { gain: 0.1 });
    if (i === 10) v.bass(rollRoots[bar] + 7, t, sixteenth * 4, { gain: 0.08 });
    if (r < 0.28) v.crackle(t + r * sixteenth);
    if (bar >= 4 && pass > 0) {
      const pos = (bar - 4) * 16 + i;
      const note = rollLead.find(([step]) => step === pos);
      if (note) v.epiano(note[1], t, sixteenth * note[2], { gain: 0.1, reverb: 0.45 });
    }
  },
};

// 4 · Purpose — cinematic finale: strings, horn theme, timpani, glockenspiel, a riser into each loop.
const purposeChords = [
  [50, 57, 62, 66],
  [49, 57, 61, 64],
  [47, 54, 59, 62],
  [43, 50, 59, 62],
  [52, 55, 59, 64],
  [42, 57, 62, 66],
  [43, 59, 62, 67],
  [45, 62, 64, 69],
];
const purposeRoots = [38, 37, 35, 31, 40, 30, 31, 33];
const purposeTheme: [number, number, number][][] = [
  [[0, 69, 6], [6, 74, 2], [8, 78, 8]],
  [[0, 76, 12], [12, 73, 4]],
  [[0, 74, 6], [6, 71, 2], [8, 66, 8]],
  [[0, 67, 8], [8, 71, 4], [12, 74, 4]],
  [[0, 71, 6], [6, 76, 2], [8, 79, 8]],
  [[0, 78, 8], [8, 74, 8]],
  [[0, 79, 6], [6, 78, 2], [8, 76, 4], [12, 74, 4]],
  [[0, 76, 16]],
];

const purpose: Score = {
  bpm: 72,
  bars: 8,
  level: 1.45,
  cutoff: 8000,
  play: ({ t, i, bar, pass, sixteenth, v }) => {
    const chord = purposeChords[bar];
    const barLen = sixteenth * 16;
    if (i === 0) {
      v.pad(chord, t, barLen, { gain: 0.02, attack: 0.9, release: 2.2, cutoff: 2200, reverb: 0.6, voices: 3, vibrato: true });
      v.pad([purposeRoots[bar] + 12], t, barLen, { gain: 0.02, attack: 0.5, release: 1.5, cutoff: 500, reverb: 0.3 });
      v.timpani(purposeRoots[bar] + 12, t, { gain: bar === 0 ? 0.5 : 0.3 });
    }
    if (pass > 0 && i === 8) v.timpani(purposeRoots[bar] + 12, t, { gain: 0.18 });
    if (bar === 7 && i >= 8) v.timpani(45, t, { gain: 0.08 + (i - 8) * 0.03 });
    if (bar === 7 && i === 0) v.riser(t, barLen, { gain: 0.045 });
    if (bar >= 4 || pass > 0) {
      const note = purposeTheme[bar].find(([step]) => step === i);
      if (note) v.horn(note[1], t, sixteenth * note[2] * 0.96, { gain: 0.042 });
    }
    if ((bar >= 4 || pass > 1) && i % 2 === 0) {
      const tones = [...chord.slice(1), chord[1] + 12];
      v.bell(tones[(i / 2) % tones.length] + 12, t, { gain: 0.018, decay: 1.2, reverb: 0.5 });
    }
  },
};

export const SCORES: Record<string, Score> = {
  'first-light': firstLight,
  doorsteps,
  'on-a-roll': onARoll,
  purpose,
};

// ───────────────────────── Engine ─────────────────────────

function makeNoise(ctx: BaseAudioContext) {
  const buffer = ctx.createBuffer(1, ctx.sampleRate * 2, ctx.sampleRate);
  const data = buffer.getChannelData(0);
  for (let i = 0; i < data.length; i++) data[i] = Math.random() * 2 - 1;
  return buffer;
}

function makeImpulse(ctx: BaseAudioContext, seconds = 3.2, decay = 2.6) {
  const length = Math.floor(ctx.sampleRate * seconds);
  const buffer = ctx.createBuffer(2, length, ctx.sampleRate);
  for (let c = 0; c < 2; c++) {
    const data = buffer.getChannelData(c);
    for (let i = 0; i < length; i++) data[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / length, decay);
  }
  return buffer;
}

/** One piece: its own bus (for cross-fading) and its own clock. */
export class Piece {
  readonly bus: GainNode;
  private voices: Voices;
  private step = 0;
  private next = 0;
  running = false;

  constructor(private ctx: BaseAudioContext, readonly score: Score, master: AudioNode, reverb: AudioNode, noise: AudioBuffer) {
    this.bus = ctx.createGain();
    this.bus.gain.value = 0;
    const tone = ctx.createBiquadFilter();
    tone.type = 'lowpass';
    tone.frequency.value = score.cutoff ?? 12000;
    const level = ctx.createGain();
    level.gain.value = score.level;
    const wet = ctx.createGain();
    wet.connect(reverb);
    tone.connect(level).connect(this.bus).connect(master);
    this.voices = new Voices(ctx, tone, wet, noise);
  }

  get sixteenth() {
    return 60 / this.score.bpm / 4;
  }

  /** Starts (or picks back up) on the next bar line, so a returning piece comes in on a downbeat. */
  start(at: number) {
    this.running = true;
    this.next = at;
    this.step = Math.ceil(this.step / 16) * 16;
  }

  /**
   * Schedules every 16th note that starts before `horizon`.
   * Notes already more than a moment late (`now` is the context's current time) are skipped rather than
   * played, so a stalled main thread doesn't release a pile-up of notes all at once.
   */
  schedule(horizon: number, now = 0) {
    if (!this.running) return;
    const { score } = this;
    while (this.next < horizon) {
      if (this.next < now - 0.03) {
        this.next += this.sixteenth;
        this.step++;
        continue;
      }
      const i = this.step % 16;
      const bar = Math.floor(this.step / 16) % score.bars;
      const pass = Math.floor(this.step / (16 * score.bars));
      const swing = i % 2 === 1 ? (score.swing ?? 0) * this.sixteenth : 0;
      score.play({ t: this.next + swing, i, bar, pass, sixteenth: this.sixteenth, r: hash(this.step), v: this.voices });
      this.next += this.sixteenth;
      this.step++;
    }
  }
}

/** Routes the pieces through a shared reverb, a gentle master compressor and a limiter. */
export function buildGraph(ctx: BaseAudioContext, ids: string[]) {
  const master = ctx.createGain();
  const comp = ctx.createDynamicsCompressor();
  comp.threshold.value = -16;
  comp.ratio.value = 3;
  comp.attack.value = 0.01;
  comp.release.value = 0.25;
  // A fast, hard second stage catches transients and the overlap of two pieces mid cross-fade.
  const limiter = ctx.createDynamicsCompressor();
  limiter.threshold.value = -3;
  limiter.knee.value = 0;
  limiter.ratio.value = 20;
  limiter.attack.value = 0.002;
  limiter.release.value = 0.12;
  const out = ctx.createGain();
  out.gain.value = 0.9;
  master.connect(comp).connect(limiter).connect(out).connect(ctx.destination);

  const reverb = ctx.createConvolver();
  reverb.buffer = makeImpulse(ctx);
  const reverbReturn = ctx.createGain();
  reverbReturn.gain.value = 0.55;
  reverb.connect(reverbReturn).connect(master);

  const noise = makeNoise(ctx);
  const pieces = ids.map(id => new Piece(ctx, SCORES[id], master, reverb, noise));
  return { pieces, out };
}
