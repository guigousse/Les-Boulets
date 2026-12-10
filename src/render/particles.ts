import type { FxKind } from '../game/entities';

interface Particle {
  x: number;
  y: number;
  vx: number;
  vy: number;
  life: number;
  max: number;
  size: number;
  color: string;
  gravity: number;
  shape: 'dot' | 'chunk' | 'leaf' | 'ring' | 'star';
  rot: number;
  vr: number;
}

const PALETTES: Record<FxKind, string[]> = {
  spark: ['#fff6c8', '#ffd45c', '#ffae3a'],
  stone: ['#8c826c', '#6b6252', '#a89c80', '#4c4538'],
  leaf: ['#4f9a3f', '#6cc24f', '#2f6a2a'],
  gold: ['#ffd45c', '#fff0a0', '#e0a92e'],
  jam: ['#ff4d6d', '#ff9a3c', '#ffffff'],
  free: ['#ffd45c', '#7dff8a', '#ffffff', '#ffb0d0'],
  shock: ['#a6f0ff', '#5fc6e8'],
  flame: ['#ff7a2a', '#ffd45c', '#ff3d1f'],
  water: ['#bff8ff', '#5fe0e8', '#ffffff', '#36b8c8'],
  warp: ['#c79bff', '#ffffff', '#6a3ad8', '#ff8af0'],
  feather: ['#2fbf5a', '#ffc23a', '#d8402a', '#2fb5a3'],
  coin: ['#ffe27a', '#fff6c8', '#ffc23a'],
  ember: ['#ff8a2a', '#ffd45c', '#ff3d1f', '#3a2018'],
  sand: ['#f2d08a', '#e0b060', '#c8944a', '#fff0c0'],
  steam: ['#ffffff', '#e8e4dc', '#c8c0b4'],
  neon: ['#3ef0c8', '#ff4fd8', '#a6fff0', '#ffffff'],
};

const MAX = 600;

export class Particles {
  private list: Particle[] = [];

  emit(kind: FxKind, x: number, y: number, count: number): void {
    const pal = PALETTES[kind];
    if (kind === 'shock') {
      this.push({ x, y, vx: 0, vy: 0, life: 0.5, max: 0.5, size: 160, color: pal[0]!, gravity: 0, shape: 'ring', rot: 0, vr: 0 });
    }
    for (let i = 0; i < count; i++) {
      const a = Math.random() * Math.PI * 2;
      const sp = (kind === 'free' ? 260 : kind === 'stone' ? 220 : 180) * (0.4 + Math.random());
      const shape: Particle['shape'] =
        kind === 'stone' ? 'chunk' : kind === 'leaf' || kind === 'feather' ? 'leaf' : kind === 'free' && i % 3 === 0 ? 'star' : 'dot';
      const life = 0.35 + Math.random() * (kind === 'free' ? 0.9 : 0.45);
      this.push({
        x,
        y,
        vx: Math.cos(a) * sp,
        vy: Math.sin(a) * sp - (kind === 'flame' ? 120 : 0),
        life,
        max: life,
        size: kind === 'steam' ? 4 + Math.random() * 5 : shape === 'dot' ? 2 + Math.random() * 2.5 : 3 + Math.random() * 4,
        color: pal[i % pal.length]!,
        gravity: kind === 'flame' ? -200 : kind === 'steam' ? -160 : kind === 'neon' ? 0 : kind === 'warp' ? 0 : kind === 'feather' ? 160 : kind === 'spark' || kind === 'gold' ? 300 : kind === 'water' ? 900 : 700,
        shape,
        rot: Math.random() * 6,
        vr: (Math.random() - 0.5) * 12,
      });
    }
  }

  private push(p: Particle): void {
    if (this.list.length >= MAX) this.list.shift();
    this.list.push(p);
  }

  update(dt: number): void {
    for (const p of this.list) {
      p.life -= dt;
      p.vy += p.gravity * dt;
      p.vx *= 1 - dt * 1.5;
      p.x += p.vx * dt;
      p.y += p.vy * dt;
      p.rot += p.vr * dt;
    }
    this.list = this.list.filter((p) => p.life > 0);
  }

  draw(ctx: CanvasRenderingContext2D): void {
    for (const p of this.list) {
      const a = Math.max(0, p.life / p.max);
      ctx.globalAlpha = a;
      ctx.fillStyle = p.color;
      ctx.strokeStyle = p.color;
      switch (p.shape) {
        case 'dot':
          ctx.beginPath();
          ctx.arc(p.x, p.y, p.size, 0, Math.PI * 2);
          ctx.fill();
          break;
        case 'chunk':
          ctx.save();
          ctx.translate(p.x, p.y);
          ctx.rotate(p.rot);
          ctx.fillRect(-p.size / 2, -p.size / 2, p.size, p.size * 0.8);
          ctx.restore();
          break;
        case 'leaf':
          ctx.save();
          ctx.translate(p.x, p.y);
          ctx.rotate(p.rot);
          ctx.beginPath();
          ctx.ellipse(0, 0, p.size, p.size * 0.45, 0, 0, Math.PI * 2);
          ctx.fill();
          ctx.restore();
          break;
        case 'star':
          drawStar(ctx, p.x, p.y, p.size * 1.3, p.rot);
          break;
        case 'ring':
          ctx.lineWidth = 6 * a;
          ctx.beginPath();
          ctx.arc(p.x, p.y, p.size * (1 - a) + 10, 0, Math.PI * 2);
          ctx.stroke();
          break;
      }
    }
    ctx.globalAlpha = 1;
  }
}

export function drawStar(ctx: CanvasRenderingContext2D, x: number, y: number, r: number, rot = 0): void {
  ctx.beginPath();
  for (let i = 0; i < 10; i++) {
    const rr = i % 2 ? r * 0.45 : r;
    const a = rot + (i * Math.PI) / 5 - Math.PI / 2;
    ctx.lineTo(x + Math.cos(a) * rr, y + Math.sin(a) * rr);
  }
  ctx.closePath();
  ctx.fill();
}
