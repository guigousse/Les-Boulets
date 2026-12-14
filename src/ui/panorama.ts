/**
 * Panorama de l'aventure : une enfilade de salles, une par écran portrait
 * (le Repaire, puis une par ère), reliées par des portes qui laissent voir la
 * salle voisine. On les fait défiler du doigt, en boucle (après la dernière
 * ère revient le Repaire) ; au lâcher, le panorama se cale sur la salle la
 * plus proche. Le boulet du joueur roule sur le sol, de
 * salle en salle. Au fond de chaque ère, le portail est peint sur son propre
 * calque : cadre fixe, tourbillon qui tourne. Une salle peinte (image Gemini)
 * remplace le dessin quand elle existe.
 */
import { ART_H, ART_W, PANEL_ART, PANEL_TINT, paintedPortal, paintedProp, paintedRoom, PLATFORM_Y, portalCenter, portalSvg, REPAIRE_PROPS } from './panorama-art';

/** Diamètre du boulet, dans le repère des salles. */
const BALL = 58;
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
  private readonly panels: HTMLElement[] = [];
  /**
   * Décalage courant (px), sans bornes : le panorama est une boucle, la salle
   * `slot` (modulo le nombre de salles) est au centre au repos.
   */
  private offset = 0;
  /** Position visée, en salles, sans bornes (index = slot modulo le nombre de salles). */
  private slot = 0;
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
    this.slot = this.index;
    this.el = document.createElement('div');
    this.el.className = 'pano';
    this.track = document.createElement('div');
    this.track.className = 'pano-track';
    places.forEach((p, i) => {
      const panel = this.panel(p, i);
      this.panels.push(panel);
      this.track.append(panel);
    });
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
    panel.style.background = PANEL_TINT[p.id] ?? '#000';
    const art = document.createElementNS(SVG_NS, 'svg');
    art.setAttribute('class', 'pano-art');
    art.setAttribute('viewBox', `0 0 ${ART_W} ${ART_H}`);
    art.setAttribute('preserveAspectRatio', 'xMidYMax slice');
    // Salle peinte s'il y en a une (tools/art/menu.py), sinon dessinée en SVG.
    const painted = paintedRoom(p.id);
    art.innerHTML = painted ? '' : scopeIds(PANEL_ART[p.id]?.() ?? '', `p${i}`);

    if (p.id === 'repaire') {
      // Deux meubles à toucher : l'armoire (Vestiaire) et la bibliothèque (Talents).
      if (painted) art.innerHTML = painted.image;
      for (const def of REPAIRE_PROPS) {
        const onTap = () => (def.hook === 'wardrobe' ? this.hooks.onWardrobe() : this.hooks.onLibrary());
        const spot = painted ? paintedProp(def.cls) : null;
        art.append(this.prop(spot?.hit ?? def.art(), def.cls, def.label, spot?.at ?? def.at, onTap));
      }
      this.portals.push(null);
    } else {
      const g = this.portal(p.id, !!p.open, i, painted?.meta.hole ? painted : null);
      art.append(g);
      this.portals.push(g);
    }
    panel.append(art);
    return panel;
  }

  /** Meuble du Repaire, avec son écriteau. */
  private prop(body: string, cls: string, label: string, [lx, ly]: [number, number], onTap: () => void): SVGGElement {
    const g = document.createElementNS(SVG_NS, 'g');
    g.setAttribute('class', `pano-prop ${cls}`);
    g.innerHTML = `${body}
      <g transform="translate(${lx} ${ly})">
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

  /** Calque du portail : halo, tourbillon qui tourne et cadre (fermé : grille et cadenas). */
  private portal(era: string, open: boolean, i: number, painted: ReturnType<typeof paintedRoom>): SVGGElement {
    const g = document.createElementNS(SVG_NS, 'g');
    g.setAttribute('class', `pano-portal ${open ? 'open' : 'locked'}`);
    // Salle peinte : l'image fait partie du calque (le tourbillon tourne derrière son ouverture).
    const hole = painted?.meta.hole;
    g.innerHTML = scopeIds(painted && hole ? paintedPortal(era, open, painted.image, hole) : portalSvg(era, open), `p${i}q`);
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
    const portalY = h - (ART_H - portalCenter(this.places[i]?.id ?? '')[1]) * this.scale;
    const ballY = h - (ART_H - PLATFORM_Y) * this.scale - (BALL * this.scale) / 2;
    this.ball.style.setProperty('--dive-y', `${portalY - ballY}px`);
    this.ball.classList.add('dive');
    window.setTimeout(() => this.hooks.onPortal(i), 480);
  }

  // ————————————————————————————————————— Mise en page et défilement
  private layout(): void {
    this.width = this.el.clientWidth || window.innerWidth;
    const h = this.el.clientHeight || window.innerHeight;
    // Même mise à l'échelle que le SVG (« slice », calé en bas).
    this.scale = Math.max(this.width / ART_W, h / ART_H);
    const size = BALL * this.scale;
    this.ball.style.width = this.ball.style.height = `${size}px`;
    this.ball.style.bottom = `${(ART_H - PLATFORM_Y) * this.scale - size * 0.06}px`;
    this.offset = this.slot * this.width;
    this.apply();
  }

  private apply(): void {
    // Chaque salle se place au plus près de l'écran, de part et d'autre : la boucle n'a pas de bout.
    const W = this.width;
    const total = W * this.places.length;
    const half = Math.floor(this.places.length / 2) * W;
    this.panels.forEach((panel, k) => {
      const x = ((((k * W - this.offset + half) % total) + total) % total) - half;
      panel.style.transform = `translate3d(${x}px,0,0)`;
      panel.style.visibility = Math.abs(x) < W ? '' : 'hidden';
    });
    // Le boulet roule : un tour de roue pour chaque périmètre parcouru.
    const r = (BALL * this.scale) / 2;
    this.ballImg.style.transform = `rotate(${(this.offset / r) * (180 / Math.PI)}deg)`;
  }

  /** Va à la salle i par le plus court chemin (i peut sortir de la liste : la boucle le ramène). */
  goTo(i: number, animate = true): void {
    const n = this.places.length;
    let d = (((i - this.index) % n) + n) % n;
    if (d > n / 2) d -= n;
    this.goSlot(this.slot + d, animate);
  }

  private goSlot(slot: number, animate = true): void {
    const n = this.places.length;
    const target = ((slot % n) + n) % n;
    const changed = target !== this.index;
    this.slot = slot;
    this.index = target;
    if (changed) this.hooks.onPlace(target);
    const to = slot * this.width;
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
    this.offset = d.off0 - dx;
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
    this.goSlot(target);
  }
}
