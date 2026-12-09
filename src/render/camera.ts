import { ROOM_H, ROOM_W } from '../data/geometry';

/**
 * Caméra par sous-zone : elle cadre la salle où se trouve la bille et glisse
 * en douceur vers la suivante quand la bille franchit une ouverture.
 */
export class Camera {
  y = 0;
  scale = 1;
  /** Taille visible en unités monde. */
  viewW = ROOM_W;
  viewH = ROOM_H;
  offX = 0;
  /** Marge haute (unités monde) laissée au HUD quand l'écran est assez haut. */
  padTop = 0;
  shakeX = 0;
  shakeY = 0;
  private snapped = false;

  resize(cssW: number, cssH: number, topInset = 0, bottomInset = 0): void {
    const usableH = Math.max(100, cssH - topInset * 0.6 - bottomInset * 0.4);
    this.scale = Math.min(cssW / ROOM_W, usableH / ROOM_H);
    this.viewW = cssW / this.scale;
    this.viewH = cssH / this.scale;
    this.offX = (this.viewW - ROOM_W) / 2;
    const slack = this.viewH - ROOM_H;
    this.padTop = Math.max(0, Math.min(slack, Math.max(slack / 2, topInset / this.scale)));
    // Laisse au moins la place du bouton du bas si possible.
    if (slack - this.padTop < bottomInset / this.scale) this.padTop = Math.max(slack / 2, slack - bottomInset / this.scale);
  }

  targetFor(roomOriginY: number): number {
    return roomOriginY - this.padTop;
  }

  follow(roomOriginY: number, dt: number, shake: number): void {
    const target = this.targetFor(roomOriginY);
    if (!this.snapped) {
      this.y = target;
      this.snapped = true;
    }
    this.y += (target - this.y) * Math.min(1, dt * 6.5);
    const s = shake * 0.6;
    this.shakeX = (Math.random() - 0.5) * s;
    this.shakeY = (Math.random() - 0.5) * s;
  }

  snap(roomOriginY: number): void {
    this.y = this.targetFor(roomOriginY);
    this.snapped = true;
  }

  /** Transformation monde → pixels du canvas. */
  apply(ctx: CanvasRenderingContext2D, dpr: number): void {
    const k = this.scale * dpr;
    ctx.setTransform(k, 0, 0, k, (this.offX + this.shakeX) * k, (-this.y + this.shakeY) * k);
  }

  toScreen(x: number, y: number): { x: number; y: number } {
    return { x: (x + this.offX) * this.scale, y: (y - this.y) * this.scale };
  }
}
