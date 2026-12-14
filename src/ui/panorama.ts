/**
 * Panorama de l'aventure : une enfilade de salles, une par écran portrait
 * (le Repaire, puis une par ère), séparées par un mur commun percé d'une
 * porte. On les fait défiler du doigt, en boucle (après la dernière ère
 * revient le Repaire) ; au lâcher, le panorama se cale sur la salle la plus
 * proche. Le boulet du joueur roule sur le sol, de salle en salle. Au fond de
 * chaque ère, le portail est peint sur son propre calque : cadre fixe,
 * tourbillon qui tourne.
 *
 * Les salles peintes (images Gemini) sont montées en 3D (CSS) : mur du fond,
 * murs latéraux, sol et plafond, comme un décor de théâtre vu de face. Quand
 * on glisse, la caméra se déplace de côté : les murs latéraux pivotent en
 * perspective et, par le trou de la porte, on voit la vraie salle voisine.
 * Chaque salle a sa propre scène (son propre point de fuite) ; la plus proche
 * de la caméra passe devant, ses portes laissent voir celle d'à côté.
 */
import {
  ART_H,
  ART_W,
  backImage,
  EYE,
  PAINTED_H,
  PAINTED_Y,
  PANEL_ART,
  PANEL_TINT,
  paintedPortal,
  paintedProp,
  paintedRoom,
  PLATFORM_Y,
  portalCenter,
  portalSvg,
  REPAIRE_PROPS,
  roomVolume,
  type RoomVolume,
} from './panorama-art';

/** Diamètre du boulet, dans le repère des salles. */
const BALL = 58;
/** Le doigt doit glisser de tant de pixels avant que le panorama ne le suive (en deçà : un toucher). */
const DRAG_SLOP = 8;
/** Durée du calage sur un lieu (ms). */
const SNAP_MS = 420;
/** Épaisseur du mur entre deux salles (repère des salles). */
const WALL = 18;

/** Une salle et ses plans. */
interface Room {
  panel: HTMLElement;
  room: HTMLElement;
  /** Ce qui est sur le plan de l'écran (devant tout le reste de la salle), hors de la scène 3D. */
  fore: HTMLElement;
  back: HTMLElement;
  art: SVGSVGElement;
  vol: RoomVolume | null;
  planes: Record<string, HTMLElement>;
}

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
  private readonly rooms: Room[] = [];
  /**
   * Décalage courant (px), sans bornes : le panorama est une boucle, la salle
   * `slot` (modulo le nombre de salles) est au centre au repos.
   */
  private offset = 0;
  /** Position visée, en salles, sans bornes (index = slot modulo le nombre de salles). */
  private slot = 0;
  private width = 1;
  private height = 1;
  /** Pas entre deux salles (px) : la salle et son mur. */
  private step = 1;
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
      const room = this.panel(p, i);
      this.rooms.push(room);
      this.track.append(room.panel);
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

  private panel(p: PanoramaPlace, i: number): Room {
    const panel = document.createElement('section');
    panel.className = `pano-panel pano-${p.id}`;
    const room = document.createElement('div');
    room.className = 'pano-room';
    const back = document.createElement('div');
    back.className = 'pano-plane pano-back';
    const art = document.createElementNS(SVG_NS, 'svg');
    art.setAttribute('class', 'pano-art');
    art.setAttribute('viewBox', `0 0 ${ART_W} ${ART_H}`);
    art.setAttribute('preserveAspectRatio', 'none');
    // Salle peinte découpée en plans (tools/art/menu.py), sinon salle peinte à plat, sinon dessinée en SVG.
    const vol = roomVolume(p.id);
    const painted = paintedRoom(p.id);
    const image = vol ? scopeIds(backImage(vol), `p${i}b`) : (painted?.image ?? '');
    if (!vol) back.style.background = PANEL_TINT[p.id] ?? '#000';
    art.innerHTML = painted ? '' : scopeIds(PANEL_ART[p.id]?.() ?? '', `p${i}`);

    if (p.id === 'repaire') {
      // Deux meubles à toucher : l'armoire (Vestiaire) et la bibliothèque (Talents).
      if (painted) art.innerHTML = image;
      for (const def of REPAIRE_PROPS) {
        const onTap = () => (def.hook === 'wardrobe' ? this.hooks.onWardrobe() : this.hooks.onLibrary());
        const spot = painted ? paintedProp(def.cls) : null;
        art.append(this.prop(spot?.hit ?? def.art(), def.cls, def.label, spot?.at ?? def.at, onTap));
      }
      this.portals.push(null);
    } else {
      const g = this.portal(p.id, !!p.open, i, painted?.meta.hole ? { image, hole: painted.meta.hole } : null);
      art.append(g);
      this.portals.push(g);
    }
    back.append(art);
    room.append(back);

    const fore = document.createElement('div');
    fore.className = 'pano-fore';
    const planes: Record<string, HTMLElement> = {};
    const plane = (k: string, bg: string, layer = room) => {
      const el = document.createElement('div');
      el.className = `pano-plane pano-${k}`;
      el.style.backgroundImage = bg;
      layer.append(el);
      planes[k] = el;
    };
    if (vol) {
      plane('left', `url("${vol.tex.l}")`);
      plane('right', `url("${vol.tex.r}")`);
      plane('floor', `url("${vol.tex.f}")`);
      plane('ceil', `url("${vol.tex.c}")`);
      // Ce qui dépasse du volume (le devant du sol, le haut) reste sur le plan de l'écran.
      // Ils ne sont dans la scène 3D : toujours devant le reste de leur salle, ils
      // en sortent (le tri des plans du navigateur les rognait sinon).
      if (vol.floor < ART_H) plane('front', `url("${vol.url}")`, fore);
      if (vol.ceil > PAINTED_Y) plane('top', `url("${vol.url}")`, fore);
    }
    // Le chant du mur qui sépare cette salle de la suivante.
    plane('wall', '', fore);
    panel.append(room, fore);
    return { panel, room, fore, back, art, vol, planes };
  }

  /** Place les plans d'une salle pour la taille d'écran courante. */
  private layoutRoom(R: Room): void {
    const s = this.scale;
    const W = ART_W * s;
    const H = ART_H * s;
    const oy = this.height - H;
    const v = R.vol;
    const vy = v ? v.box.vy : ART_H / 2;
    for (const el of [R.room, R.fore]) {
      el.style.left = `${(this.width - W) / 2}px`;
      el.style.top = `${oy}px`;
      el.style.width = `${W}px`;
      el.style.height = `${H}px`;
    }
    R.panel.style.perspective = `${EYE * s}px`;
    R.panel.style.perspectiveOrigin = `${this.width / 2}px ${oy + vy * s}px`;
    const place = (k: string, x: number, y: number, w: number, h: number, transform = '') => {
      const el = R.planes[k];
      if (!el) return;
      el.style.left = `${x}px`;
      el.style.top = `${y}px`;
      el.style.width = `${Math.max(0, w)}px`;
      el.style.height = `${Math.max(0, h)}px`;
      el.style.transform = transform;
    };
    place('wall', W, 0, WALL * s, H);
    if (!v) return;
    const E = EYE * s;
    const D = (v.r - 1) * E;
    // Le mur du fond recule de D et grandit d'autant : vu de face, il ne bouge pas.
    // Le plan se limite au mur (le dessin du repère entier y est décalé) : un plan
    // plus grand toucherait le sol et les murs, ce qui trouble le tri des plans.
    const b = v.box;
    Object.assign(R.back.style, {
      left: `${b.x0 * s}px`,
      top: `${b.y0 * s}px`,
      width: `${(b.x1 - b.x0) * s}px`,
      height: `${(b.y1 - b.y0) * s}px`,
      transformOrigin: `${(ART_W / 2 - b.x0) * s}px ${(vy - b.y0) * s}px`,
      transform: `translateZ(${-D}px) scale(${v.r})`,
    });
    Object.assign(R.art.style, { left: `${-b.x0 * s}px`, top: `${-b.y0 * s}px`, width: `${W}px`, height: `${H}px` });
    const wallH = (v.floor - v.ceil) * s;
    place('left', 0, v.ceil * s, D, wallH, 'rotateY(90deg)');
    place('right', W, v.ceil * s, D, wallH, `translateZ(${-D}px) rotateY(-90deg)`);
    place('floor', 0, v.floor * s, W, D - v.zf * E, `translateZ(${-D}px) rotateX(90deg)`);
    place('ceil', 0, v.ceil * s, W, D - v.zc * E, `translateZ(${-v.zc * E}px) rotateX(-90deg)`);
    const bg = (k: string, y: number) => {
      const el = R.planes[k];
      if (!el) return;
      el.style.backgroundSize = `${W}px ${PAINTED_H * s}px`;
      el.style.backgroundPosition = `0 ${-(y - PAINTED_Y) * s}px`;
    };
    place('front', 0, v.floor * s, W, (ART_H - v.floor) * s);
    bg('front', v.floor);
    place('top', 0, PAINTED_Y * s, W, (v.ceil - PAINTED_Y) * s);
    bg('top', PAINTED_Y);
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
  private portal(era: string, open: boolean, i: number, painted: { image: string; hole: NonNullable<NonNullable<ReturnType<typeof paintedRoom>>['meta']['hole']> } | null): SVGGElement {
    const g = document.createElementNS(SVG_NS, 'g');
    g.setAttribute('class', `pano-portal ${open ? 'open' : 'locked'}`);
    // Salle peinte : l'image fait partie du calque (le tourbillon tourne derrière son ouverture).
    g.innerHTML = scopeIds(painted ? paintedPortal(era, open, painted.image, painted.hole) : portalSvg(era, open), `p${i}q`);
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
    const h = (this.height = this.el.clientHeight || window.innerHeight);
    // Le repère des salles couvre l'écran, calé en bas (comme « xMidYMax slice »).
    this.scale = Math.max(this.width / ART_W, h / ART_H);
    this.step = (ART_W + WALL) * this.scale;
    this.rooms.forEach((R) => this.layoutRoom(R));
    const size = BALL * this.scale;
    this.ball.style.width = this.ball.style.height = `${size}px`;
    this.ball.style.bottom = `${(ART_H - PLATFORM_Y) * this.scale - size * 0.06}px`;
    this.offset = this.slot * this.step;
    this.apply();
  }

  private apply(): void {
    // Chaque salle se place au plus près de l'écran, de part et d'autre : la boucle n'a pas de bout.
    const S = this.step;
    const total = S * this.places.length;
    const half = Math.floor(this.places.length / 2) * S;
    this.rooms.forEach((R, k) => {
      const x = ((((k * S - this.offset + half) % total) + total) % total) - half;
      R.room.style.transform = R.fore.style.transform = `translate3d(${x}px,0,0)`;
      // Seules la salle de la caméra et ses voisines sont montées ; la plus proche passe devant.
      const near = Math.abs(x) < S * 1.5;
      R.panel.style.display = near ? '' : 'none';
      R.panel.style.zIndex = String(1000 - Math.round((Math.abs(x) / S) * 100));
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
    const to = slot * this.step;
    cancelAnimationFrame(this.anim);
    if (!animate) {
      this.offset = to;
      this.apply();
      return;
    }
    const from = this.offset;
    const t0 = performance.now();
    const dur = Math.min(SNAP_MS * 1.6, SNAP_MS * (0.6 + Math.abs(to - from) / this.step));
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
    const at = this.offset / this.step;
    let target = Math.round(at);
    if (Math.abs(d.vx) > 0.45) target = d.vx < 0 ? Math.ceil(at - 0.02) : Math.floor(at + 0.02);
    // Le clic qui suit le lâcher ne doit pas toucher un portail.
    window.setTimeout(() => (this.drag = null), 0);
    this.goSlot(target);
  }
}
