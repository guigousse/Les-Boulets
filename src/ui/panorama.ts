/**
 * Panorama de l'aventure : un long tableau continu, un écran portrait par
 * lieu (le Repaire, puis les cinq ères), qu'on fait défiler du doigt. Au
 * lâcher, il se cale sur le lieu le plus proche. Devant, sur la plate-forme,
 * le boulet du joueur roule d'un lieu à l'autre. Au centre de chaque ère, un
 * portail peint sur son propre calque : cadre fixe, tourbillon qui tourne.
 */
import { ART_H, ART_W, ART_X0, libraryArt, PANEL_ART, PANEL_TINT, PLATFORM_Y, PORTAL, wardrobeArt } from './panorama-art';

const frames = import.meta.glob('../assets/art/*/portal.off.png', { eager: true, query: '?url', import: 'default' }) as Record<string, string>;
const vortices = import.meta.glob('../assets/menu/*-vortex.png', { eager: true, query: '?url', import: 'default' }) as Record<string, string>;
const frameUrl = (era: string) => frames[`../assets/art/${era}/portal.off.png`] ?? '';
const vortexUrl = (era: string) => vortices[`../assets/menu/${era}-vortex.png`] ?? '';

/** Diamètre du boulet, dans le repère des tableaux. */
const BALL = 66;
/** Le doigt doit glisser de tant de pixels avant que le panorama ne le suive (en deçà : un toucher). */
const DRAG_SLOP = 8;
/** Durée du calage sur un lieu (ms). */
const SNAP_MS = 420;

export interface PanoramaPlace {
  /** `repaire`, ou l'identifiant d'une ère. */
  id: string;
  /** Le portail est-il ouvert (ères) ? */
  open?: boolean;
}

export interface PanoramaHooks {
  /** Image du boulet du joueur. */
  boulet(): string;
  /** Un nouveau lieu est au centre de l'écran. */
  onPlace(index: number): void;
  /** Le portail d'une ère est touché (le boulet y est entré s'il est ouvert). */
  onPortal(index: number): void;
  onWardrobe(): void;
  onLibrary(): void;
}

const SVG_NS = 'http://www.w3.org/2000/svg';

/** Préfixe les identifiants d'un tableau : plusieurs SVG vivent dans la même page. */
function scopeIds(svg: string, prefix: string): string {
  return svg.replace(/id="([\w-]+)"/g, `id="${prefix}-$1"`).replace(/url\(#([\w-]+)\)/g, `url(#${prefix}-$1)`);
}

export class Panorama {
  readonly el: HTMLElement;
  private readonly track: HTMLElement;
  private readonly ball: HTMLElement;
  private readonly ballImg: HTMLImageElement;
  private readonly portals: (SVGGElement | null)[] = [];
  /** Décalage courant (px) : index × largeur d'écran au repos. */
  private offset = 0;
  private width = 1;
  private scale = 1;
  private anim = 0;
  private drag: { x0: number; off0: number; moved: boolean; id: number; t: number; vx: number; lastX: number } | null = null;
  index: number;
  private interactive = true;
  private busy = false;
  private readonly onResize = () => this.layout();
  private readonly onKey = (e: KeyboardEvent) => {
    if (!this.interactive || !this.el.isConnected) return;
    if (e.key === 'ArrowLeft') this.goTo(this.index - 1);
    else if (e.key === 'ArrowRight') this.goTo(this.index + 1);
  };

  constructor(
    private readonly places: PanoramaPlace[],
    private readonly hooks: PanoramaHooks,
    start: number,
  ) {
    this.index = Math.max(0, Math.min(places.length - 1, start));
    this.el = document.createElement('div');
    this.el.className = 'pano';
    this.track = document.createElement('div');
    this.track.className = 'pano-track';
    places.forEach((p, i) => this.track.append(this.panel(p, i)));
    this.el.append(this.track);

    this.ball = document.createElement('div');
    this.ball.className = 'pano-ball';
    this.ballImg = document.createElement('img');
    this.ballImg.alt = '';
    this.ballImg.src = hooks.boulet();
    this.ball.append(document.createElement('i'), this.ballImg);
    this.el.append(this.ball);

    this.el.addEventListener('pointerdown', (e) => this.down(e));
    this.el.addEventListener('pointermove', (e) => this.move(e));
    this.el.addEventListener('pointerup', (e) => this.up(e));
    this.el.addEventListener('pointercancel', (e) => this.up(e));
    window.addEventListener('resize', this.onResize);
    window.addEventListener('keydown', this.onKey);
    requestAnimationFrame(() => this.layout());
  }

  destroy(): void {
    cancelAnimationFrame(this.anim);
    window.removeEventListener('resize', this.onResize);
    window.removeEventListener('keydown', this.onKey);
  }

  /** L'écran d'accueil recouvre le panorama : il ne réagit plus au doigt. */
  setInteractive(on: boolean): void {
    this.interactive = on;
    this.el.classList.toggle('idle', !on);
  }

  refreshBoulet(): void {
    this.ballImg.src = this.hooks.boulet();
  }

  /** Le boulet ressort du portail (la liste des niveaux se ferme). */
  returnBall(): void {
    this.busy = false;
    this.ball.classList.remove('dive');
    this.ball.style.removeProperty('--dive-y');
  }

  private panel(p: PanoramaPlace, i: number): HTMLElement {
    const panel = document.createElement('section');
    panel.className = `pano-panel pano-${p.id}`;
    panel.style.left = `${i * 100}%`;
    panel.style.background = PANEL_TINT[p.id] ?? '#000';
    const art = document.createElementNS(SVG_NS, 'svg');
    art.setAttribute('class', 'pano-art');
    art.setAttribute('viewBox', `${ART_X0} 0 ${ART_W} ${ART_H}`);
    art.setAttribute('preserveAspectRatio', 'xMidYMax slice');
    art.innerHTML = scopeIds(PANEL_ART[p.id]?.() ?? '', `p${i}`);

    if (p.id === 'repaire') {
      // Deux meubles à toucher : l'armoire (Vestiaire) et la bibliothèque (Talents).
      art.append(this.prop(wardrobeArt(), -4, PLATFORM_Y - 246, 'wardrobe', 'Vestiaire', () => this.hooks.onWardrobe()));
      art.append(this.prop(libraryArt(), 316, PLATFORM_Y - 240, 'library', 'Talents', () => this.hooks.onLibrary()));
      this.portals.push(null);
    } else {
      const g = this.portal(p.id, !!p.open, i);
      art.append(g);
      this.portals.push(g);
    }
    panel.append(art);
    return panel;
  }

  /** Meuble du Repaire, avec son écriteau (décalé vers le centre pour rester visible sur écran étroit). */
  private prop(body: string, x: number, y: number, cls: string, label: string, onTap: () => void): SVGGElement {
    const g = document.createElementNS(SVG_NS, 'g');
    g.setAttribute('class', `pano-prop ${cls}`);
    g.setAttribute('transform', `translate(${x} ${y})`);
    g.innerHTML = `${body}
      <g transform="translate(${cls === 'wardrobe' ? 80 : 12} ${cls === 'wardrobe' ? 262 : 256})">
        <rect x="-48" y="-14" width="96" height="28" rx="14" fill="#2a1608" stroke="#ffd45c" stroke-width="2"/>
        <text x="0" y="6" text-anchor="middle" font-size="16" font-weight="800" fill="#ffd45c">${label}</text>
      </g>`;
    g.addEventListener('click', (e) => {
      e.stopPropagation();
      if (!this.interactive || this.drag?.moved) return;
      onTap();
    });
    return g;
  }

  /** Calque du portail : halo, cadre fixe et tourbillon qui tourne (fermé : cadre éteint et cadenas). */
  private portal(era: string, open: boolean, i: number): SVGGElement {
    const g = document.createElementNS(SVG_NS, 'g');
    g.setAttribute('class', `pano-portal ${open ? 'open' : 'locked'}`);
    const { x, y, d } = PORTAL;
    const inner = d * 0.58;
    g.innerHTML = `
      <circle class="glow" cx="${x}" cy="${y}" r="${d * 0.62}" fill="url(#p${i}-pg)"/>
      <defs><radialGradient id="p${i}-pg"><stop offset=".55" stop-color="#fff6c8" stop-opacity=".9"/><stop offset="1" stop-color="#fff6c8" stop-opacity="0"/></radialGradient></defs>
      <image href="${frameUrl(era)}" x="${x - d / 2}" y="${y - d / 2}" width="${d}" height="${d}"/>
      ${
        open
          ? `<image class="vortex" href="${vortexUrl(era)}" x="${x - inner / 2}" y="${y - inner / 2}" width="${inner}" height="${inner}"/>
             <circle class="sheen" cx="${x}" cy="${y}" r="${inner / 2}" fill="url(#p${i}-pg)" opacity=".25"/>`
          : `<g class="lock" transform="translate(${x} ${y})">
               <path d="M-20 -8 v-12 a20 20 0 0 1 40 0 v12" stroke="#c8c0b0" stroke-width="8" fill="none"/>
               <rect x="-30" y="-10" width="60" height="46" rx="8" fill="#8a7a5a" stroke="#2a1b14" stroke-width="4"/>
               <circle cx="0" cy="8" r="7" fill="#2a1b14"/><rect x="-3" y="8" width="6" height="16" fill="#2a1b14"/>
             </g>`
      }
      <circle class="hit" cx="${x}" cy="${y}" r="${d / 2}" fill="transparent"/>`;
    g.addEventListener('click', (e) => {
      e.stopPropagation();
      if (!this.interactive || this.busy || this.drag?.moved) return;
      if (i !== this.index) return this.goTo(i);
      if (!open) {
        g.classList.remove('shake');
        void g.getBoundingClientRect();
        g.classList.add('shake');
        this.hooks.onPortal(i);
        return;
      }
      this.dive(i);
    });
    return g;
  }

  /** Le boulet bondit dans le portail, puis la liste des niveaux s'ouvre. */
  private dive(i: number): void {
    this.busy = true;
    const h = this.el.clientHeight;
    const portalY = h - (ART_H - PORTAL.y) * this.scale;
    const ballY = h - (ART_H - PLATFORM_Y) * this.scale - (BALL * this.scale) / 2;
    this.ball.style.setProperty('--dive-y', `${portalY - ballY}px`);
    this.ball.classList.add('dive');
    window.setTimeout(() => this.hooks.onPortal(i), 480);
  }

  // ————————————————————————————————————— Mise en page et défilement
  private layout(): void {
    this.width = this.el.clientWidth || window.innerWidth;
    const h = this.el.clientHeight || window.innerHeight;
    // Le tableau déborde de 15 % de chaque côté ; il est mis à l'échelle comme le SVG (« slice »).
    this.scale = Math.max((this.width * 1.3) / ART_W, h / ART_H);
    const size = BALL * this.scale;
    this.ball.style.width = this.ball.style.height = `${size}px`;
    this.ball.style.bottom = `${(ART_H - PLATFORM_Y) * this.scale - size * 0.06}px`;
    this.offset = this.index * this.width;
    this.apply();
  }

  private apply(): void {
    this.track.style.transform = `translate3d(${-this.offset}px,0,0)`;
    // Le boulet roule : un tour de roue pour chaque périmètre parcouru.
    const r = (BALL * this.scale) / 2;
    this.ballImg.style.transform = `rotate(${(this.offset / r) * (180 / Math.PI)}deg)`;
  }

  goTo(i: number, animate = true): void {
    const target = Math.max(0, Math.min(this.places.length - 1, i));
    const changed = target !== this.index;
    this.index = target;
    if (changed) this.hooks.onPlace(target);
    const to = target * this.width;
    cancelAnimationFrame(this.anim);
    if (!animate) {
      this.offset = to;
      this.apply();
      return;
    }
    const from = this.offset;
    const t0 = performance.now();
    const dur = Math.min(SNAP_MS * 1.6, SNAP_MS * (0.6 + Math.abs(to - from) / this.width));
    this.ball.classList.add('rolling');
    const step = (now: number) => {
      const k = Math.min(1, (now - t0) / dur);
      const e = 1 - Math.pow(1 - k, 3);
      this.offset = from + (to - from) * e;
      this.apply();
      if (k < 1) this.anim = requestAnimationFrame(step);
      else this.ball.classList.remove('rolling');
    };
    this.anim = requestAnimationFrame(step);
  }

  private down(e: PointerEvent): void {
    if (!this.interactive || this.busy || this.drag) return;
    cancelAnimationFrame(this.anim);
    this.drag = { x0: e.clientX, off0: this.offset, moved: false, id: e.pointerId, t: performance.now(), vx: 0, lastX: e.clientX };
  }

  private move(e: PointerEvent): void {
    const d = this.drag;
    if (!d || e.pointerId !== d.id) return;
    const dx = e.clientX - d.x0;
    if (!d.moved) {
      if (Math.abs(dx) < DRAG_SLOP) return;
      d.moved = true;
      this.el.setPointerCapture(e.pointerId);
      this.ball.classList.add('rolling');
    }
    const now = performance.now();
    const dt = Math.max(1, now - d.t);
    d.vx = 0.7 * d.vx + 0.3 * ((e.clientX - d.lastX) / dt);
    d.t = now;
    d.lastX = e.clientX;
    let off = d.off0 - dx;
    // Au bout du panorama, il résiste.
    const max = (this.places.length - 1) * this.width;
    if (off < 0) off *= 0.35;
    else if (off > max) off = max + (off - max) * 0.35;
    this.offset = off;
    this.apply();
  }

  private up(e: PointerEvent): void {
    const d = this.drag;
    if (!d || e.pointerId !== d.id) return;
    if (!d.moved) {
      this.drag = null;
      return;
    }
    // Un geste vif passe au lieu suivant, même s'il est court.
    let target = Math.round(this.offset / this.width);
    if (Math.abs(d.vx) > 0.45) target = d.vx < 0 ? Math.ceil(this.offset / this.width - 0.02) : Math.floor(this.offset / this.width + 0.02);
    // Le clic qui suit le lâcher ne doit pas toucher un portail.
    window.setTimeout(() => (this.drag = null), 0);
    this.goTo(target);
  }
}
