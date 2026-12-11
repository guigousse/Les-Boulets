/**
 * Musique générée en direct (Web Audio) : un thème par ère, écrit note à
 * note, et un thème de menu. Quatre pistes (nappe + basse, percussions,
 * arpège, mélodie) se superposent selon l'intensité : en jeu, elle suit le
 * multiplicateur de combo, et les boss jouent plus vite et plus fort.
 *
 * Notation des partitions : une case par double croche, 16 par mesure.
 *   '.' silence · '-' prolonge la note · '0'…'9', 'a'…'f' degré de la gamme
 *   (au-delà de la gamme, on monte d'octave). Basse : 'R' fondamentale de
 *   l'accord, '5' quinte, 'O' octave. Arpège : '1' '3' '5' '8' notes de l'accord.
 */

export type MusicId = 'menu' | 'aztec' | 'egypt' | 'medieval' | 'steam' | 'future';

type DrumVoice = 'kick' | 'tom' | 'snare' | 'hat' | 'shaker' | 'doum' | 'tek' | 'frame' | 'tamb' | 'clap';

interface Inst {
  type: OscillatorType;
  /** Fréquence de coupure du filtre passe-bas (Hz). */
  cut: number;
  a: number;
  r: number;
  vol: number;
  /** Second oscillateur désaccordé (cents). */
  detune?: number;
  vibrato?: number;
  /** Pincé : l'enveloppe retombe vite, quelle que soit la durée. */
  pluck?: number;
  oct?: number;
}

interface Song {
  bpm: number;
  /** Tonique (MIDI). */
  root: number;
  scale: number[];
  /** Degré fondamental de l'accord, une valeur par mesure (8 mesures). */
  prog: number[];
  lead: string[];
  bass: string;
  arp?: string;
  drums: Partial<Record<DrumVoice, string>>;
  inst: { lead: Inst; bass: Inst; pad: Inst; arp?: Inst };
  swing?: number;
  /** Correction de volume, pour que tous les thèmes sonnent aussi fort. */
  gain: number;
}

const SONGS: Record<MusicId, Song> = {
  menu: {
    gain: 0.46,
    bpm: 92,
    root: 60,
    scale: [0, 2, 4, 5, 7, 9, 11],
    prog: [0, 5, 3, 4, 0, 5, 3, 4],
    lead: [
      '4---2---4-5-4---',
      '2---0---1-------',
      '4---5---7-6-5---',
      '4-------........',
      '7---6---5-4-2---',
      '3---2---1-------',
      '2-4-5-4-2-1-0---',
      '0-------........',
    ],
    bass: 'R-------5---R---',
    arp: '1.3.5.3.1.3.5.3.',
    drums: { shaker: '..o...o...o...o.', tom: 'o.......o.......' },
    inst: {
      lead: { type: 'triangle', cut: 3200, a: 0.01, r: 0.25, vol: 0.2, pluck: 0.9, oct: 1 },
      bass: { type: 'sine', cut: 900, a: 0.01, r: 0.2, vol: 0.32 },
      pad: { type: 'triangle', cut: 1400, a: 0.6, r: 1.2, vol: 0.06, detune: 8 },
      arp: { type: 'sine', cut: 4000, a: 0.005, r: 0.18, vol: 0.09, pluck: 0.35, oct: 1 },
    },
  },
  aztec: {
    gain: 0.87,
    bpm: 100,
    root: 62,
    scale: [0, 3, 5, 7, 10],
    prog: [0, 4, 2, 3, 0, 2, 4, 0],
    lead: [
      '5--.7--.8-7-5---',
      '4--.5--.3-------',
      '5--.7--.9-8-7---',
      '8-7-5-4-5-------',
      '3-3-5-3-2--.0---',
      '2-3-5---7-5-----',
      '5--.7--.8-9-8-7-',
      '5-------........',
    ],
    bass: 'R...R..5R...O...',
    arp: '1.3.5.3.8.5.3.5.',
    drums: { tom: 'x.....x...x.....', shaker: '..x...x...x...xx', clap: '....o.......o...' },
    inst: {
      lead: { type: 'triangle', cut: 2600, a: 0.04, r: 0.2, vol: 0.2, vibrato: 6 },
      bass: { type: 'sine', cut: 800, a: 0.005, r: 0.15, vol: 0.34, pluck: 0.4 },
      pad: { type: 'sawtooth', cut: 700, a: 0.8, r: 1.4, vol: 0.045, detune: 10 },
      arp: { type: 'sine', cut: 3000, a: 0.003, r: 0.2, vol: 0.1, pluck: 0.25, oct: 1 },
    },
  },
  egypt: {
    gain: 1.5,
    bpm: 96,
    root: 64,
    scale: [0, 1, 4, 5, 7, 8, 10],
    prog: [0, 1, 0, 1, 3, 6, 1, 0],
    lead: [
      '4---5-4-3-2-1---',
      '2-3-4---........',
      '7---8-7-6-5-4---',
      '5-4-3-2-1-------',
      '0-1-2-1-0---4---',
      '5-4-5-6-7-------',
      '8-7-6-5-4-3-2-1-',
      '0-------........',
    ],
    bass: 'R..R..R.R...5...',
    arp: '1...3...5...3...',
    drums: { doum: 'x.....x...x.....', tek: '...x.x.....x.x..', hat: 'o.o.o.o.o.o.o.o.' },
    inst: {
      lead: { type: 'sawtooth', cut: 1900, a: 0.005, r: 0.18, vol: 0.12, pluck: 0.5, vibrato: 4 },
      bass: { type: 'triangle', cut: 700, a: 0.005, r: 0.15, vol: 0.34, pluck: 0.35, oct: -1 },
      pad: { type: 'sawtooth', cut: 600, a: 1, r: 1.5, vol: 0.04, detune: 12 },
      arp: { type: 'triangle', cut: 2400, a: 0.003, r: 0.15, vol: 0.09, pluck: 0.3 },
    },
  },
  medieval: {
    gain: 0.78,
    bpm: 112,
    root: 62,
    scale: [0, 2, 3, 5, 7, 9, 10],
    prog: [0, 6, 0, 4, 3, 0, 6, 0],
    lead: [
      '7-7.6-5.4---3-4-',
      '5-4.3-2.1-------',
      '0-2-4-7-6-4-5-6-',
      '4-------........',
      '4-5-6-7-8-7-6-5-',
      '4-3-4-5-4-------',
      '7-6-5-4-3-2-1-2-',
      '0-------........',
    ],
    bass: 'R-------5-------',
    drums: { frame: 'x...o...x..ox...', tamb: '..x...x...x...x.' },
    inst: {
      lead: { type: 'square', cut: 1800, a: 0.03, r: 0.12, vol: 0.09, vibrato: 5, oct: 1 },
      bass: { type: 'sawtooth', cut: 500, a: 0.1, r: 0.3, vol: 0.16, detune: 6, oct: -1 },
      pad: { type: 'triangle', cut: 1200, a: 0.7, r: 1.2, vol: 0.06, detune: 6 },
    },
  },
  steam: {
    gain: 1.3,
    bpm: 118,
    root: 60,
    scale: [0, 2, 3, 5, 7, 8, 10],
    prog: [0, 5, 3, 4, 0, 5, 4, 0],
    lead: [
      '4-..4-..5-4-2---',
      '3-..3-..4-3-1---',
      '2-3-4-5-6-5-4-2-',
      '4-------........',
      '7-..7-..6-5-4---',
      '5-..5-..4-3-2---',
      '1-2-3-4-3-2-1---',
      '0-------........',
    ],
    bass: 'R...5...R...5...',
    arp: '..35..35..35..35',
    drums: { kick: 'x...x...x...x...', snare: '....x.......x..o', hat: 'x.x.x.x.x.x.x.x.' },
    inst: {
      lead: { type: 'sawtooth', cut: 1500, a: 0.04, r: 0.12, vol: 0.12, vibrato: 3 },
      bass: { type: 'square', cut: 450, a: 0.01, r: 0.1, vol: 0.2, pluck: 0.3, oct: -1 },
      pad: { type: 'sawtooth', cut: 500, a: 0.5, r: 1, vol: 0.04, detune: 9 },
      arp: { type: 'square', cut: 1800, a: 0.005, r: 0.08, vol: 0.05, pluck: 0.15 },
    },
  },
  future: {
    gain: 1.15,
    bpm: 122,
    root: 57,
    scale: [0, 2, 3, 5, 7, 8, 10],
    prog: [0, 5, 2, 6, 0, 5, 2, 6],
    lead: [
      '7---9---a-9-7---',
      '6---5---4-------',
      '7---9---a---c---',
      'b-------........',
      '7-7-9-7-6-5-4---',
      '5-5-6-5-4-2-0---',
      '2-4-5-7-9-7-5-4-',
      '4-------........',
    ],
    bass: 'RORORORORORORORO',
    arp: '1358135813581358',
    drums: { kick: 'x...x...x...x...', clap: '....x.......x...', hat: '..x...x...x...x.' },
    inst: {
      lead: { type: 'sawtooth', cut: 2800, a: 0.02, r: 0.2, vol: 0.1, detune: 12, vibrato: 5 },
      bass: { type: 'sawtooth', cut: 600, a: 0.005, r: 0.08, vol: 0.18, pluck: 0.18, oct: -1 },
      pad: { type: 'sawtooth', cut: 900, a: 0.8, r: 1.5, vol: 0.05, detune: 14 },
      arp: { type: 'square', cut: 2600, a: 0.003, r: 0.08, vol: 0.05, pluck: 0.12, oct: 1 },
    },
  },
};

const STEPS = 16;
const BARS = 8;
const LOOP = STEPS * BARS;
const mtof = (m: number): number => 440 * Math.pow(2, (m - 69) / 12);

interface NoteEv {
  step: number;
  len: number;
  deg: number;
}

/** Partition « 16 cases par mesure » → notes (degré, durée en cases). */
function parseLine(line: string, value: (c: string) => number | null): NoteEv[] {
  const out: NoteEv[] = [];
  for (let i = 0; i < line.length; i++) {
    const v = value(line[i]!);
    if (v === null) continue;
    let len = 1;
    while (line[(i + len) % line.length] === '-' && len < line.length) len++;
    out.push({ step: i, len, deg: v });
  }
  return out;
}

const DEG = '0123456789abcdef';

type Layer = 'pad' | 'drums' | 'arp' | 'lead';

export class Music {
  private ctx: BaseAudioContext | null = null;
  private out: GainNode | null = null;
  private buses: Record<Layer, GainNode> | null = null;
  private noise: AudioBuffer | null = null;
  private song: Song | null = null;
  private id: MusicId | null = null;
  private boss = false;
  private lead: NoteEv[] = [];
  private nextTime = 0;
  private step = 0;
  private timer: number | null = null;
  private target = 0.5;
  private level = 0.5;
  private ducked = false;
  private _muted = false;

  /** Branche la musique sur le contexte audio (créé au premier geste). */
  attach(ctx: BaseAudioContext, dest: AudioNode): void {
    if (this.ctx) return;
    this.ctx = ctx;
    this.out = ctx.createGain();
    this.out.gain.value = 0;
    this.out.connect(dest);
    const mk = (): GainNode => {
      const g = ctx.createGain();
      g.connect(this.out!);
      return g;
    };
    this.buses = { pad: mk(), drums: mk(), arp: mk(), lead: mk() };
    const len = ctx.sampleRate;
    this.noise = ctx.createBuffer(1, len, ctx.sampleRate);
    const d = this.noise.getChannelData(0);
    for (let i = 0; i < len; i++) d[i] = Math.random() * 2 - 1;
    if (this.id) this.begin();
  }

  get muted(): boolean {
    return this._muted;
  }
  set muted(v: boolean) {
    this._muted = v;
    this.applyVolume(0.3);
  }

  /** Change de morceau (fondu) ; sans effet si c'est déjà celui-là. */
  play(id: MusicId, opts: { boss?: boolean } = {}): void {
    const boss = !!opts.boss;
    if (this.id === id && this.boss === boss && this.timer !== null) return;
    this.id = id;
    this.boss = boss;
    if (this.ctx) this.begin();
  }

  stop(): void {
    this.id = null;
    if (this.timer !== null) clearInterval(this.timer);
    this.timer = null;
    if (this.ctx && this.out) this.out.gain.setTargetAtTime(0, this.ctx.currentTime, 0.25);
  }

  /** 0 : nappe et basse seules · 1 : tout l'orchestre. */
  setIntensity(x: number): void {
    this.target = Math.max(this.boss ? 0.75 : 0, Math.min(1, x));
  }

  /** Pause : la musique s'efface à moitié. */
  duck(on: boolean): void {
    this.ducked = on;
    this.applyVolume(0.2);
  }

  private applyVolume(tc: number): void {
    if (!this.ctx || !this.out) return;
    const v = this._muted || !this.id ? 0 : this.ducked ? 0.35 : 1;
    this.out.gain.setTargetAtTime(v * 0.55 * (this.song?.gain ?? 1), this.ctx.currentTime, tc);
  }

  /**
   * Rendu hors ligne (vérifications, aperçus) : programme d'un coup `bars`
   * mesures du morceau sur un contexte hors ligne déjà branché.
   */
  prerender(id: MusicId, bars: number, intensity: number, boss = false): void {
    const ctx = this.ctx!;
    this.id = id;
    this.boss = boss;
    const song = SONGS[id];
    this.song = boss ? { ...song, bpm: Math.round(song.bpm * 1.12) } : song;
    this.lead = parseLine(song.lead.join(''), (c) => (DEG.includes(c) ? DEG.indexOf(c) : null));
    const L = Math.max(boss ? 0.75 : 0, intensity);
    this.out!.gain.value = 0.55 * this.song.gain;
    this.buses!.pad.gain.value = 1;
    this.buses!.drums.gain.value = Math.min(1, 0.25 + L * 1.4);
    this.buses!.arp.gain.value = Math.max(0, Math.min(1, (L - 0.3) * 2.5));
    this.buses!.lead.gain.value = Math.max(0, Math.min(1, (L - 0.5) * 2.5));
    const dt = 60 / this.song.bpm / 4;
    for (let i = 0; i < bars * STEPS; i++) this.tick(i % LOOP, ctx.currentTime + 0.05 + i * dt, dt);
  }

  private begin(): void {
    const ctx = this.ctx!;
    const song = SONGS[this.id!];
    this.song = this.boss ? { ...song, bpm: Math.round(song.bpm * 1.12) } : song;
    this.lead = parseLine(song.lead.join(''), (c) => (DEG.includes(c) ? DEG.indexOf(c) : null));
    this.step = 0;
    this.nextTime = ctx.currentTime + 0.1;
    // Fondu d'entrée : on part du silence.
    this.out!.gain.cancelScheduledValues(ctx.currentTime);
    this.out!.gain.setValueAtTime(0, ctx.currentTime);
    this.applyVolume(0.6);
    if (this.timer === null) this.timer = window.setInterval(() => this.schedule(), 25);
  }

  private schedule(): void {
    const ctx = this.ctx;
    const song = this.song;
    if (!ctx || !song || !this.buses) return;
    // Les pistes montent et descendent doucement.
    this.level += (this.target - this.level) * 0.04;
    const L = this.level;
    const t = ctx.currentTime;
    const ramp = (k: Layer, v: number) => this.buses![k].gain.setTargetAtTime(v, t, 0.4);
    ramp('pad', 1);
    ramp('drums', Math.min(1, 0.25 + L * 1.4));
    ramp('arp', Math.max(0, Math.min(1, (L - 0.3) * 2.5)));
    ramp('lead', Math.max(0, Math.min(1, (L - 0.5) * 2.5)));
    // Si l'onglet a dormi, on ne rattrape pas des secondes de notes.
    if (this.nextTime < t - 0.2) this.nextTime = t + 0.05;
    const dt = 60 / song.bpm / 4;
    while (this.nextTime < t + 0.15) {
      const swing = song.swing && this.step % 2 ? dt * song.swing : 0;
      this.tick(this.step, this.nextTime + swing, dt);
      this.nextTime += dt;
      this.step = (this.step + 1) % LOOP;
    }
  }

  private midi(song: Song, deg: number, oct = 0): number {
    const n = song.scale.length;
    const o = Math.floor(deg / n);
    const i = ((deg % n) + n) % n;
    return song.root + song.scale[i]! + 12 * (o + oct);
  }

  private tick(step: number, time: number, dt: number): void {
    const song = this.song!;
    const bar = Math.floor(step / STEPS);
    const s = step % STEPS;
    const chord = song.prog[bar % song.prog.length]!;
    const tones = [chord, chord + 2, chord + 4];

    // Nappe : l'accord tenu toute la mesure.
    if (s === 0)
      for (const d of tones) this.note(time, mtof(this.midi(song, d)), dt * STEPS, song.inst.pad, this.buses!.pad);

    // Basse.
    const b = song.bass[s];
    if (b && b !== '.' && b !== '-') {
      const deg = b === 'R' ? chord : b === '5' ? chord + 4 : chord + song.scale.length;
      let len = 1;
      while (song.bass[s + len] === '-') len++;
      this.note(time, mtof(this.midi(song, deg, -1 + (song.inst.bass.oct ?? 0))), dt * len, song.inst.bass, this.buses!.pad);
    }

    // Arpège.
    const a = song.arp?.[s];
    if (a && song.inst.arp && a !== '.') {
      const deg = a === '1' ? chord : a === '3' ? chord + 2 : a === '5' ? chord + 4 : chord + song.scale.length;
      this.note(time, mtof(this.midi(song, deg, song.inst.arp.oct ?? 0)), dt, song.inst.arp, this.buses!.arp);
    }

    // Mélodie.
    for (const n of this.lead)
      if (n.step === step) this.note(time, mtof(this.midi(song, n.deg, song.inst.lead.oct ?? 0)), dt * n.len, song.inst.lead, this.buses!.lead);

    // Percussions (les boss ajoutent une grosse caisse à chaque temps).
    for (const [v, line] of Object.entries(song.drums) as [DrumVoice, string][]) {
      const c = line[s];
      if (c === 'x' || c === 'o') this.drum(v, time, c === 'x' ? 1 : 0.5);
    }
    if (this.boss && s % 4 === 0 && !song.drums.kick) this.drum('kick', time, 0.8);
  }

  private note(t: number, f: number, dur: number, inst: Inst, bus: GainNode): void {
    const c = this.ctx!;
    const g = c.createGain();
    const flt = c.createBiquadFilter();
    flt.type = 'lowpass';
    flt.frequency.setValueAtTime(inst.cut * 1.8, t);
    flt.frequency.exponentialRampToValueAtTime(inst.cut, t + Math.min(0.25, dur));
    const end = t + (inst.pluck ? Math.min(dur, inst.pluck) : dur);
    g.gain.setValueAtTime(0.0001, t);
    g.gain.exponentialRampToValueAtTime(inst.vol, t + inst.a);
    if (inst.pluck) g.gain.exponentialRampToValueAtTime(0.0001, end + inst.r);
    else {
      g.gain.setValueAtTime(inst.vol, Math.max(t + inst.a, end - 0.02));
      g.gain.exponentialRampToValueAtTime(0.0001, end + inst.r);
    }
    flt.connect(g).connect(bus);
    const oscs: OscillatorNode[] = [];
    const add = (cents: number) => {
      const o = c.createOscillator();
      o.type = inst.type;
      o.frequency.value = f;
      o.detune.value = cents;
      o.connect(flt);
      oscs.push(o);
    };
    add(0);
    if (inst.detune) add(inst.detune);
    let lfo: OscillatorNode | null = null;
    if (inst.vibrato && dur > 0.2) {
      lfo = c.createOscillator();
      lfo.frequency.value = 5.5;
      const depth = c.createGain();
      depth.gain.setValueAtTime(0, t);
      depth.gain.linearRampToValueAtTime(inst.vibrato * 2, t + Math.min(0.4, dur));
      lfo.connect(depth);
      for (const o of oscs) depth.connect(o.detune);
      lfo.start(t);
      lfo.stop(end + inst.r + 0.05);
    }
    for (const o of oscs) {
      o.start(t);
      o.stop(end + inst.r + 0.05);
    }
  }

  private drum(v: DrumVoice, t: number, vel: number): void {
    const c = this.ctx!;
    const bus = this.buses!.drums;
    const body = (f0: number, f1: number, dec: number, vol: number, type: OscillatorType = 'sine') => {
      const o = c.createOscillator();
      const g = c.createGain();
      o.type = type;
      o.frequency.setValueAtTime(f0, t);
      o.frequency.exponentialRampToValueAtTime(f1, t + dec * 0.6);
      g.gain.setValueAtTime(vol * vel, t);
      g.gain.exponentialRampToValueAtTime(0.0001, t + dec);
      o.connect(g).connect(bus);
      o.start(t);
      o.stop(t + dec + 0.02);
    };
    const hiss = (type: BiquadFilterType, f: number, dec: number, vol: number, q = 0.8) => {
      const src = c.createBufferSource();
      src.buffer = this.noise;
      const flt = c.createBiquadFilter();
      flt.type = type;
      flt.frequency.value = f;
      flt.Q.value = q;
      const g = c.createGain();
      g.gain.setValueAtTime(vol * vel, t);
      g.gain.exponentialRampToValueAtTime(0.0001, t + dec);
      src.connect(flt).connect(g).connect(bus);
      src.start(t, Math.random() * 0.5);
      src.stop(t + dec + 0.02);
    };
    switch (v) {
      case 'kick':
        body(150, 42, 0.28, 0.55);
        break;
      case 'tom':
        body(190, 95, 0.3, 0.4);
        break;
      case 'doum':
        body(115, 70, 0.35, 0.45);
        break;
      case 'frame':
        body(125, 80, 0.22, 0.35);
        hiss('bandpass', 900, 0.06, 0.08);
        break;
      case 'snare':
        hiss('bandpass', 1900, 0.16, 0.22, 0.7);
        body(220, 160, 0.07, 0.12, 'triangle');
        break;
      case 'clap':
        hiss('bandpass', 1400, 0.12, 0.2, 1.2);
        break;
      case 'tek':
        hiss('bandpass', 3200, 0.05, 0.16, 1.5);
        body(700, 500, 0.04, 0.06);
        break;
      case 'hat':
        hiss('highpass', 7500, 0.04, 0.09);
        break;
      case 'shaker':
        hiss('bandpass', 5200, 0.07, 0.07, 1);
        break;
      case 'tamb':
        hiss('highpass', 6000, 0.1, 0.08);
        break;
    }
  }
}
