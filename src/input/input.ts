/**
 * Entrées : tactile (moitié gauche/droite de l'écran = flipper gauche/droit,
 * bouton central = secousse) et clavier pour tester sur ordinateur.
 */
import type { InputState } from '../game/session';
import type { HudLayout } from '../render/hud';

const LEFT_KEYS = new Set(['ArrowLeft', 'KeyA', 'KeyZ', 'ShiftLeft', 'KeyQ']);
const RIGHT_KEYS = new Set(['ArrowRight', 'KeyL', 'KeyM', 'ShiftRight', 'Slash', 'KeyP']);
const NUDGE_KEYS = new Set(['Space', 'ArrowUp', 'KeyW']);
const PAUSE_KEYS = new Set(['Escape', 'Backspace']);

export class Input {
  readonly state: InputState = { left: false, right: false, nudge: false };
  private keys = new Set<string>();
  private pointers = new Map<number, 'left' | 'right' | 'nudge' | 'none'>();
  usedTouch = false;
  enabled = false;
  onPause: () => void = () => {};
  onFirstGesture: () => void = () => {};
  layout: () => HudLayout | null = () => null;

  constructor(private el: HTMLElement) {
    el.addEventListener('pointerdown', (e) => this.down(e));
    el.addEventListener('pointerup', (e) => this.up(e));
    el.addEventListener('pointercancel', (e) => this.up(e));
    el.addEventListener('pointerleave', (e) => this.up(e));
    el.addEventListener('contextmenu', (e) => e.preventDefault());
    window.addEventListener('keydown', (e) => this.key(e, true));
    window.addEventListener('keyup', (e) => this.key(e, false));
    window.addEventListener('blur', () => this.clear());
  }

  clear(): void {
    this.keys.clear();
    this.pointers.clear();
    this.sync();
  }

  private down(e: PointerEvent): void {
    this.onFirstGesture();
    if (!this.enabled) return;
    e.preventDefault();
    if (e.pointerType === 'touch') this.usedTouch = true;
    const rect = this.el.getBoundingClientRect();
    const x = e.clientX - rect.left;
    const y = e.clientY - rect.top;
    const L = this.layout();
    if (L) {
      if (Math.hypot(x - L.pause.x, y - L.pause.y) < L.pause.r + 10) {
        this.onPause();
        return;
      }
      if (Math.hypot(x - L.nudge.x, y - L.nudge.y) < L.nudge.r + 8) {
        this.pointers.set(e.pointerId, 'nudge');
        this.sync();
        return;
      }
    }
    this.pointers.set(e.pointerId, x < rect.width / 2 ? 'left' : 'right');
    try {
      this.el.setPointerCapture(e.pointerId);
    } catch {
      // Certains navigateurs refusent la capture pour les pointeurs synthétiques.
    }
    this.sync();
  }

  private up(e: PointerEvent): void {
    if (this.pointers.delete(e.pointerId)) this.sync();
  }

  private key(e: KeyboardEvent, down: boolean): void {
    if (down) this.onFirstGesture();
    const code = e.code;
    if (down && PAUSE_KEYS.has(code) && this.enabled) {
      this.onPause();
      return;
    }
    if (LEFT_KEYS.has(code) || RIGHT_KEYS.has(code) || NUDGE_KEYS.has(code)) {
      if (this.enabled) e.preventDefault();
      if (down) this.keys.add(code);
      else this.keys.delete(code);
      this.sync();
    }
  }

  private sync(): void {
    const p = [...this.pointers.values()];
    const k = [...this.keys];
    this.state.left = p.includes('left') || k.some((c) => LEFT_KEYS.has(c));
    this.state.right = p.includes('right') || k.some((c) => RIGHT_KEYS.has(c));
    this.state.nudge = p.includes('nudge') || k.some((c) => NUDGE_KEYS.has(c));
  }
}
