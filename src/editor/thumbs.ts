/**
 * Aperçus du catalogue : chaque bloc est posé seul dans une salle de l'ère,
 * rendu par le vrai moteur, puis recadré sur lui. Fabriqués un par un (pour
 * ne pas figer l'éditeur) et gardés en mémoire.
 */
import type { Ambience, ElementDef, LevelDef } from '../data/types';
import { WORLDS } from '../data/worlds';
import { GameSession } from '../game/session';
import { WorldRenderer } from '../render/renderer';
import { handlesFor } from './handles';
import { AMBIENCES, PALETTE } from './palette';
import type { Era, PaletteItem } from './palette';

const SIZE = 144;
const IDLE = { left: false, right: false, nudge: false };

/** Cadre (centre et côté) qui englobe les éléments d'un bloc. */
function frame(els: ElementDef[]): { cx: number; cy: number; size: number } {
  let x0 = Infinity;
  let y0 = Infinity;
  let x1 = -Infinity;
  let y1 = -Infinity;
  const add = (x: number, y: number, r: number) => {
    x0 = Math.min(x0, x - r);
    y0 = Math.min(y0, y - r);
    x1 = Math.max(x1, x + r);
    y1 = Math.max(y1, y + r);
  };
  for (const e of els) {
    const rec = e as unknown as Record<string, number>;
    const r =
      e.type === 'block' || e.type === 'phaseBlock' ? Math.hypot(e.w, e.h ?? e.w) / 2 + 8 : typeof rec.r === 'number' ? rec.r + 8 : e.type === 'gear' ? 78 : 26;
    for (const h of handlesFor(e)) add(h.x, h.y, r);
    if (e.type === 'train') add(200, (e.y + e.y2) / 2, 0), add(30, e.y, 0), add(370, e.y2, 0);
  }
  const size = Math.max(90, x1 - x0 + 16, y1 - y0 + 16);
  return { cx: (x0 + x1) / 2, cy: (y0 + y1) / 2, size };
}

export class Thumbs {
  private readonly cache = new Map<string, string>();
  private readonly queue: { era: Era; item: PaletteItem }[] = [];
  private readonly canvas = document.createElement('canvas');
  private readonly renderer = new WorldRenderer(WORLDS[0]!.theme);

  constructor(private readonly onReady: () => void) {
    this.canvas.width = SIZE;
    this.canvas.height = SIZE;
  }

  /** Aperçu prêt (URL d'image), ou `null` : il est mis en file d'attente. */
  get(era: Era, item: PaletteItem): string | null {
    const k = `${era}/${item.key}`;
    const url = this.cache.get(k);
    if (url) return url;
    if (!this.queue.some((q) => q.era === era && q.item === item)) this.queue.push({ era, item });
    return null;
  }

  /** Prépare toute l'ère (en tâche de fond). */
  warm(era: Era): void {
    for (const it of PALETTE) this.get(era, it);
  }

  /** Fabrique le prochain aperçu de la file ; vrai s'il en reste. */
  pump(): boolean {
    const job = this.queue.shift();
    if (!job) return false;
    const k = `${job.era}/${job.item.key}`;
    try {
      this.cache.set(k, this.render(job.era, job.item));
    } catch {
      this.cache.set(k, '');
    }
    if (!this.queue.length) this.onReady();
    else if (this.cache.size % 6 === 0) this.onReady();
    return this.queue.length > 0;
  }

  private render(era: Era, item: PaletteItem): string {
    let n = 0;
    const els = item.make(era, 200, 300, (p) => `${p}-${++n}`);
    const def: LevelDef = {
      id: `${era}-apercu`,
      name: '',
      parTime: 60,
      sections: [{ id: 's', name: '', kind: 'puzzle', ambience: AMBIENCES[era][Math.min(1, AMBIENCES[era].length - 1)] as Ambience, rooms: [{ id: '1', label: '', elements: els }] }],
    };
    const session = new GameSession(def);
    // Un instant d'animation (le train entre, les engrenages tournent).
    for (let i = 0; i < 20; i++) session.update(1 / 30, IDLE);
    // Ni canon ni trajectoire de visée sur l'aperçu.
    session.cannon = null;
    const r = this.renderer;
    r.setTheme((WORLDS.find((w) => w.id === era) ?? WORLDS[0]!).theme);
    r.reset();
    r.update(0, session);
    const f = frame(els);
    const cam = r.camera;
    cam.scale = SIZE / f.size;
    cam.viewW = f.size;
    cam.viewH = f.size;
    cam.offX = f.size / 2 - f.cx;
    cam.y = f.cy - f.size / 2;
    cam.shakeX = 0;
    cam.shakeY = 0;
    const ctx = this.canvas.getContext('2d', { alpha: false })!;
    r.draw(ctx, 1, session);
    return this.canvas.toDataURL('image/jpeg', 0.85);
  }
}
