/**
 * Consigne de la salle en lettres 3D : elles surgissent une à une au-dessus du
 * plateau, ondulent le temps d'être lues, puis s'envolent.
 */
import * as THREE from 'three';
import GLYPHS from './glyphs.json';
import { bake, dispose, glow } from './kit';
import { fromRings, grow, solid } from './volumes';

const FONT = GLYPHS as Record<string, { w: number; p: number[][] }>;
const LINE = 92;
const IN = 0.5;
const OUT = 0.38;
/** Durée de lecture, une fois toutes les lettres posées (s). */
const HOLD = 2.1;

/** Lettres déjà fabriquées : elles resservent d'une consigne à l'autre. */
const cache = new Map<string, THREE.Group>();
export function letter(ch: string): THREE.Group {
  let g = cache.get(ch);
  if (!g) {
    const a = fromRings(FONT[ch]!.p);
    g = bake([
      solid(a, 15, '#ff8a1f', { bevel: 1.5, ink: 4 }),
      solid(grow(a, -1.6), 2.5, '#fff1b8', { y: 15, bevel: 0.8, ink: 0 }),
    ], true);
    // Lisible à toute heure : la face brille un peu d'elle-même.
    glow(g, '#ffd890', 0.22);
    // Lettre centrée sur son pied : elle pivote sur elle-même.
    g.children.forEach((m) => {
      (m as THREE.Mesh).geometry.translate(-FONT[ch]!.w / 2, 0, 36);
      m.userData.shared = true;
      m.castShadow = m.receiveShadow = false;
    });
    cache.set(ch, g);
  }
  return g.clone();
}

/** Coupe une consigne longue en deux lignes équilibrées. */
export function lines(text: string): string[] {
  if (text.length <= 13) return [text];
  const w = text.split(' ');
  let best = [text];
  let gap = Infinity;
  for (let i = 1; i < w.length; i++) {
    const a = w.slice(0, i).join(' ');
    const b = w.slice(i).join(' ');
    // Un « : » ou « ! » ne commence jamais une ligne.
    if (/^[:!?;]/.test(b)) continue;
    if (Math.abs(a.length - b.length) < gap) (gap = Math.abs(a.length - b.length)), (best = [a, b]);
  }
  return best;
}

const back = (k: number): number => 1 + 2.7 * (k - 1) ** 3 + 1.7 * (k - 1) ** 2;
const clamp = (k: number): number => Math.max(0, Math.min(1, k));

export class Title {
  readonly root = new THREE.Group();
  private items: { m: THREE.Group; x: number; z: number }[] = [];
  private t = 0;

  constructor(tilt: number) {
    // Le dessus des lettres regarde la caméra.
    this.root.rotation.x = Math.PI / 2 - tilt;
    this.root.visible = false;
  }
  get busy(): boolean {
    return this.items.length > 0;
  }
  clear(): void {
    this.items = [];
    dispose(this.root);
    this.root.clear();
    this.root.visible = false;
  }
  show(text: string): void {
    this.clear();
    const rows = lines(text);
    const wide = (r: string): number => [...r].reduce((n, c) => n + (FONT[c]?.w ?? 30), 0);
    rows.forEach((r, i) => {
      let x = -wide(r) / 2;
      for (const c of r) {
        const w = FONT[c]?.w ?? 30;
        if (FONT[c]?.p.length) {
          const m = letter(c);
          m.scale.setScalar(0);
          this.root.add(m);
          this.items.push({ m, x: x + w / 2, z: (i - (rows.length - 1) / 2) * LINE });
        }
        x += w;
      }
    });
    this.root.scale.setScalar(Math.min(0.58, 285 / Math.max(...rows.map(wide))));
    this.root.visible = true;
    this.t = 0;
  }
  update(dt: number, x: number, z: number): void {
    if (!this.items.length) return;
    this.t += dt;
    this.root.position.set(x, 105, z);
    const n = this.items.length;
    const leave = IN + n * 0.035 + HOLD;
    this.items.forEach(({ m, x: lx, z: lz }, i) => {
      const a = clamp((this.t - i * 0.035) / IN);
      const o = clamp((this.t - leave - i * 0.022) / OUT);
      const s = Math.max(0, a ? back(a) : 0) * (1 - o * o * o);
      const wave = Math.sin(this.t * 4.2 - i * 0.45) * a * (1 - o);
      m.visible = s > 0.01;
      m.scale.setScalar(Math.max(0.001, s));
      m.position.set(lx + o * o * lx * 0.35, (1 - a) * -60 + wave * 5 + o * o * 90, lz - wave * 2.5 - o * o * 70);
      m.rotation.set((1 - a) * -2.2 - o * 1.3, 0, wave * 0.05 + (1 - a) * (i % 2 ? 0.6 : -0.6) + o * (i % 2 ? 0.9 : -0.9), 'XYZ');
    });
    if (this.t > leave + n * 0.022 + OUT) this.clear();
  }
}
