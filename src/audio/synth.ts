/**
 * Audio synthétique léger (Web Audio) : aucun fichier, aucune dépendance.
 * Le contexte n'est créé qu'au premier geste de l'utilisateur.
 */
import type { SfxName } from '../game/entities';

type Wave = OscillatorType;

export class Synth {
  private ctx: AudioContext | null = null;
  private master: GainNode | null = null;
  private noiseBuf: AudioBuffer | null = null;
  private last = new Map<string, number>();
  muted = false;
  /** Appelé une fois le contexte audio créé (la musique s'y branche). */
  onReady: ((ctx: AudioContext, dest: AudioNode) => void) | null = null;

  /** À appeler depuis un gestionnaire d'événement utilisateur. */
  unlock(): void {
    if (this.ctx) {
      if (this.ctx.state === 'suspended') void this.ctx.resume();
      return;
    }
    const Ctor = window.AudioContext ?? (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
    if (!Ctor) return;
    this.ctx = new Ctor();
    this.master = this.ctx.createGain();
    this.master.gain.value = 0.32;
    const comp = this.ctx.createDynamicsCompressor();
    this.master.connect(comp);
    comp.connect(this.ctx.destination);
    this.onReady?.(this.ctx, comp);
    const len = this.ctx.sampleRate * 0.5;
    this.noiseBuf = this.ctx.createBuffer(1, len, this.ctx.sampleRate);
    const d = this.noiseBuf.getChannelData(0);
    for (let i = 0; i < len; i++) d[i] = Math.random() * 2 - 1;
  }

  private tone(freq: number, dur: number, type: Wave, vol: number, slideTo?: number, delay = 0): void {
    const c = this.ctx;
    if (!c || !this.master) return;
    const t0 = c.currentTime + delay;
    const o = c.createOscillator();
    const g = c.createGain();
    o.type = type;
    o.frequency.setValueAtTime(freq, t0);
    if (slideTo) o.frequency.exponentialRampToValueAtTime(Math.max(20, slideTo), t0 + dur);
    g.gain.setValueAtTime(0.0001, t0);
    g.gain.exponentialRampToValueAtTime(vol, t0 + 0.008);
    g.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
    o.connect(g).connect(this.master);
    o.start(t0);
    o.stop(t0 + dur + 0.02);
  }

  private noise(dur: number, vol: number, freq: number, delay = 0): void {
    const c = this.ctx;
    if (!c || !this.master || !this.noiseBuf) return;
    const t0 = c.currentTime + delay;
    const src = c.createBufferSource();
    src.buffer = this.noiseBuf;
    const f = c.createBiquadFilter();
    f.type = 'bandpass';
    f.frequency.value = freq;
    f.Q.value = 0.9;
    const g = c.createGain();
    g.gain.setValueAtTime(vol, t0);
    g.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
    src.connect(f).connect(g).connect(this.master);
    src.start(t0);
    src.stop(t0 + dur + 0.02);
  }

  private arp(notes: number[], step: number, type: Wave, vol: number, dur = 0.18): void {
    notes.forEach((n, i) => this.tone(n, dur, type, vol, undefined, i * step));
  }

  play(name: SfxName, intensity = 1): void {
    if (this.muted || !this.ctx) return;
    // Anti-saturation : un même son pas plus d'une fois toutes les 35 ms.
    const now = this.ctx.currentTime;
    if (now - (this.last.get(name) ?? -1) < 0.035) return;
    this.last.set(name, now);
    const i = Math.max(0.2, Math.min(1, intensity));
    switch (name) {
      case 'ramp':
        // Le boulet grimpe : glissando montant + roulement.
        this.tone(220, 0.35, 'triangle', 0.18 * i, 880);
        this.noise(0.4, 0.12, 1200);
        this.arp([659, 880, 1175], 0.07, 'square', 0.06, 0.12);
        break;
      case 'rampMiss':
        this.tone(440, 0.3, 'triangle', 0.14, 160);
        this.noise(0.2, 0.08, 700);
        break;
      case 'secret':
        // Petite révélation : accord mystérieux puis carillon.
        this.arp([392, 494, 622, 784, 988, 1245], 0.07, 'sine', 0.22, 0.4);
        this.tone(1568, 0.6, 'triangle', 0.08, undefined, 0.45);
        break;
      case 'flipper':
        this.noise(0.05, 0.25, 1800);
        this.tone(180, 0.05, 'square', 0.06);
        break;
      case 'bumper':
        this.tone(520 + i * 200, 0.12, 'triangle', 0.35, 260);
        this.noise(0.04, 0.2, 3000);
        break;
      case 'sling':
        this.tone(330, 0.08, 'square', 0.12, 660);
        break;
      case 'wall':
        this.noise(0.05, 0.12 * i, 600);
        break;
      case 'target':
        this.tone(660 + i * 440, 0.14, 'sine', 0.3);
        this.tone(1320 + i * 880, 0.1, 'sine', 0.12, undefined, 0.03);
        break;
      case 'puzzle':
        this.arp([523, 659, 784, 1046, 1318], 0.06, 'triangle', 0.28, 0.22);
        break;
      case 'fail':
        this.tone(330, 0.25, 'sawtooth', 0.12, 140);
        break;
      case 'totem':
        this.tone(880, 0.08, 'square', 0.12);
        this.tone(1175, 0.12, 'square', 0.12, undefined, 0.05);
        this.noise(0.12, 0.25, 900);
        break;
      case 'crack':
        this.noise(0.09, 0.35, 700);
        this.tone(140, 0.08, 'square', 0.1, 90);
        break;
      case 'break':
        this.noise(0.28, 0.5, 500);
        this.tone(200, 0.25, 'sawtooth', 0.14, 60);
        break;
      case 'clank':
        this.tone(1500, 0.08, 'square', 0.1, 1200);
        this.tone(2300, 0.06, 'triangle', 0.08);
        break;
      case 'shieldDown':
        this.tone(900, 0.25, 'sine', 0.2, 300);
        break;
      case 'jam':
        this.tone(220, 0.3, 'sawtooth', 0.2, 70);
        this.tone(233, 0.3, 'sawtooth', 0.15, 75);
        break;
      case 'free':
        this.arp([392, 523, 659, 784, 1046], 0.07, 'square', 0.14, 0.16);
        this.arp([784, 1046, 1318], 0.07, 'sine', 0.2, 0.3);
        break;
      case 'drain':
        this.tone(440, 0.6, 'triangle', 0.3, 80);
        break;
      case 'checkpoint':
        this.arp([523, 784, 1046], 0.09, 'triangle', 0.3, 0.3);
        break;
      case 'gate':
        this.noise(0.4, 0.3, 250);
        this.tone(110, 0.4, 'sawtooth', 0.1, 220);
        break;
      case 'nudge':
        this.noise(0.15, 0.4, 150);
        this.tone(70, 0.15, 'sine', 0.4, 40);
        break;
      case 'boss':
        this.arp([196, 262, 330, 392, 523, 659, 784], 0.08, 'sawtooth', 0.14, 0.3);
        this.noise(0.8, 0.4, 300);
        break;
      case 'bossHit':
        this.tone(150, 0.3, 'sawtooth', 0.3, 50);
        this.noise(0.2, 0.4, 400);
        break;
      case 'portal':
        this.arp([523, 659, 784, 1046, 784, 1046, 1318, 1568], 0.075, 'triangle', 0.25, 0.28);
        break;
      case 'tick':
        this.tone(1000 + i * 600, 0.03, 'square', 0.06);
        break;
      case 'comboLost':
        this.tone(500, 0.15, 'triangle', 0.1, 300);
        break;
      case 'splash':
        this.noise(0.25, 0.25 + i * 0.25, 1400);
        this.tone(600, 0.12, 'sine', 0.08, 1400);
        break;
      case 'sluice':
        this.noise(0.3, 0.3, 350);
        this.tone(160, 0.2, 'square', 0.08, 110);
        this.arp([392, 494, 587], 0.06, 'triangle', 0.15, 0.14);
        break;
      case 'warp':
        this.tone(1400, 0.25, 'sine', 0.12, 180);
        this.tone(220, 0.25, 'triangle', 0.1, 1200);
        this.noise(0.15, 0.15, 3000);
        break;
      case 'lever':
        this.tone(320, 0.06, 'square', 0.1, 520);
        this.noise(0.08, 0.2, 2200);
        this.arp([659, 880], 0.05, 'triangle', 0.12, 0.1);
        break;
      case 'spawn':
        this.tone(300, 0.2, 'sine', 0.15, 900);
        break;
      case 'sand':
        this.noise(0.35, 0.22 + i * 0.2, 700);
        this.noise(0.2, 0.12, 2400, 0.05);
        break;
      case 'vortex':
        this.noise(0.8, 0.25, 500);
        this.tone(140, 0.8, 'sawtooth', 0.06, 520);
        break;
      case 'beam':
        this.arp([1046, 1318, 1568, 2093], 0.05, 'sine', 0.1, 0.3);
        this.tone(523, 0.5, 'triangle', 0.08, 1046);
        break;
      case 'hourglass':
        this.tone(620, 0.08, 'triangle', 0.12, 420);
        this.noise(0.6, 0.14, 3200, 0.05);
        break;
      case 'forge':
        this.noise(0.5, 0.3, 400);
        this.tone(180, 0.4, 'sawtooth', 0.08, 90);
        break;
      case 'sword':
        // Fil de l'épée : sifflement qui monte, puis claquement.
        this.noise(0.18, 0.2 + i * 0.25, 4200);
        this.tone(900, 0.12, 'sawtooth', 0.05 * i, 2400);
        break;
      case 'bolt':
        this.tone(220, 0.05, 'square', 0.12, 110);
        this.noise(0.12, 0.22, 2600, 0.02);
        break;
      case 'key':
        this.arp([1318, 1760, 2093, 2637], 0.05, 'triangle', 0.12, 0.18);
        break;
      case 'burn':
        this.noise(0.25, 0.18, 900);
        break;
      case 'armor':
        this.tone(1100, 0.1, 'square', 0.12, 700);
        this.tone(1700, 0.08, 'triangle', 0.1);
        this.noise(0.12, 0.25, 3200);
        break;
      case 'coin': {
        // Tintement qui monte quand on enchaîne les pièces.
        const f = 988 * (0.85 + i * 0.75);
        this.tone(f, 0.06, 'square', 0.06);
        this.tone(f * 1.5, 0.14, 'square', 0.05, undefined, 0.05);
        break;
      }
      case 'jar':
        this.noise(0.18, 0.3, 1600);
        this.tone(320, 0.12, 'triangle', 0.14, 160);
        this.arp([1318, 1568, 1976, 2637], 0.04, 'square', 0.05, 0.12);
        break;
      case 'shield':
        this.tone(660, 0.25, 'sine', 0.16, 1320);
        this.tone(990, 0.2, 'triangle', 0.08, 1980, 0.04);
        break;
      case 'boost':
        this.arp([523, 659, 784, 1046, 1318], 0.05, 'triangle', 0.12, 0.25);
        break;
      // Cité Vapeur.
      case 'steam':
        // Sifflement de soupape.
        this.noise(0.55, 0.16 + i * 0.18, 5200);
        this.noise(0.4, 0.1 + i * 0.1, 1800, 0.04);
        break;
      case 'pipe':
        // Aspiration pneumatique : « fwoump ».
        this.tone(520, 0.22, 'sine', 0.16, 140);
        this.noise(0.25, 0.2, 900);
        break;
      case 'piston':
        this.tone(90, 0.12, 'square', 0.16, 60);
        this.noise(0.1, 0.25, 2600);
        this.tone(1300, 0.06, 'triangle', 0.06, undefined, 0.03);
        break;
      case 'fan':
        this.tone(240, 0.18, 'sawtooth', 0.06, 380);
        this.noise(0.3, 0.12, 1400);
        break;
      // Néo-Orbite.
      case 'zap':
        this.tone(1800, 0.09, 'square', 0.06 + i * 0.05, 300);
        this.noise(0.08, 0.12, 6000);
        break;
      case 'dash':
        this.tone(330, 0.28, 'sawtooth', 0.08, 1320);
        this.tone(660, 0.22, 'sine', 0.1, 2640, 0.03);
        break;
      case 'float':
        this.tone(440, 0.6, 'sine', 0.08, 660);
        this.tone(660, 0.5, 'sine', 0.05, 990, 0.08);
        break;
      case 'node':
        this.tone(880 * (0.8 + i * 0.6), 0.14, 'square', 0.08);
        this.tone(1760 * (0.8 + i * 0.6), 0.12, 'sine', 0.06, undefined, 0.04);
        break;
      case 'error':
        this.tone(220, 0.16, 'square', 0.1);
        this.tone(165, 0.24, 'square', 0.1, undefined, 0.12);
        break;
    }
  }

  /** Petite fanfare de fin de niveau ; `step` = rythme des chiffres qui défilent. */
  fanfare(): void {
    if (this.muted || !this.ctx) return;
    this.arp([392, 392, 392, 523, 659, 784, 1046], 0.11, 'square', 0.12, 0.2);
    this.arp([196, 262, 330, 392], 0.22, 'triangle', 0.2, 0.4);
  }

  /** Une prime de pièces apparaît : tintement qui monte de ligne en ligne. */
  coinLine(i: number): void {
    if (this.muted || !this.ctx) return;
    const f = 988 * Math.pow(2, Math.min(i, 8) / 12);
    this.tone(f, 0.07, 'square', 0.07);
    this.tone(f * 1.5, 0.16, 'square', 0.06, undefined, 0.06);
  }

  /**
   * Jackpot : une pièce tombe dans le porte-monnaie (k = 0 → 1 au fil de la
   * pluie de pièces) ; cliquetis métallique de plus en plus aigu.
   */
  jackpotCoin(k: number): void {
    if (this.muted || !this.ctx) return;
    const now = this.ctx.currentTime;
    if (now - (this.last.get('jackpot') ?? -1) < 0.03) return;
    this.last.set('jackpot', now);
    const f = 1318 * (1 + k * 0.6) * (0.97 + Math.random() * 0.06);
    this.tone(f, 0.05, 'square', 0.05);
    this.tone(f * 1.26, 0.09, 'triangle', 0.06, undefined, 0.03);
    this.noise(0.05, 0.08, 6000);
  }

  /** Fin de la pluie de pièces : cascade de cloches façon machine à sous. */
  jackpotEnd(): void {
    if (this.muted || !this.ctx) return;
    this.arp([1046, 1318, 1568, 2093, 1568, 2093, 2637], 0.06, 'square', 0.07, 0.16);
    this.arp([523, 659, 784, 1046], 0.09, 'triangle', 0.12, 0.3);
    for (let i = 0; i < 6; i++) this.noise(0.06, 0.06, 5000 + i * 400, 0.05 + i * 0.07);
  }

  countTick(): void {
    if (this.muted || !this.ctx) return;
    this.tone(1400, 0.025, 'square', 0.04);
  }
}
