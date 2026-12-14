/**
 * Salles du menu en 3D (WebGL, three.js) : une boîte par salle, toutes de la
 * même taille (src/assets/menu3d/box.json), alignées côte à côte. Deux salles
 * voisines partagent un mur commun percé d'une porte, au même endroit des deux
 * côtés : par la porte, on voit la vraie salle voisine. La caméra glisse de
 * côté, de salle en salle, en boucle.
 *
 * Relief : les faces peintes à plat par Gemini (tools/art/menu3d.py) ont une
 * carte de normales (le relief des pierres accroche la lumière) ; le fond est
 * plat, seul le cadre du portail (et ses marches) et ceux des portes sont en
 * saillie ; une corniche raccorde murs et plafond ;
 * des torches qui vacillent et la lueur du portail éclairent la salle ; les
 * angles s'assombrissent (occlusion ambiante).
 *
 * Au fond de chaque ère, le portail : un tourbillon aux couleurs de l'ère qui
 * tourne derrière l'ouverture, ou une grille et un cadenas si l'ère est fermée.
 * Au fond du Repaire, la cheminée, la bibliothèque et l'armoire (à toucher).
 *
 * La scène s'arrête au bord avant des murs. Le boulet roule au sol, dans
 * l'axe des portes : en changeant de salle, il passe par la porte (les murs le
 * cachent comme il faut).
 */
import * as THREE from 'three';
import BOX from '../assets/menu3d/box.json';

const TEX = import.meta.glob('../assets/menu3d/*.webp', { eager: true, query: '?url', import: 'default' }) as Record<string, string>;

/** Angle de vue vertical (degrés). */
const FOV = 50;
/** Lumières par salle (torches, portail ou feu) ; seules les trois salles les plus proches sont éclairées. */
const LIGHTS_PER_ROOM = 4;
const LIT_ROOMS = 3;
/** Diamètre du boulet (unités du monde) ; il roule dans l'axe des portes. */
const BALL = 84;
const BALL_Z = -(BOX.door.z0 + BOX.door.z1) / 2;
/** Avance maximale du boulet sur la caméra quand on change de salle. */
const BALL_LEAD = 140;
/** Corniche entre murs et plafond : hauteur, saillie. */
const CORNICE = [34, 16] as const;
/** Couleur des torches de chaque lieu. */
const TORCH: Record<string, string> = {
  repaire: '#ffa050',
  aztec: '#ff9a40',
  egypt: '#ffb050',
  medieval: '#ff9040',
  steam: '#ffb060',
  future: '#5fe0ff',
};

type Face = 'back' | 'wall' | 'floor' | 'ceil';
type Pts = number[][];
type Shapes = Record<string, string | null>;
const PORTALS = BOX.portals as Record<string, { hole: Pts; frame: Pts }>;
const PROPS = BOX.props as Record<string, number[]>;

export interface Room3DPlace {
  /** `repaire`, ou l'identifiant d'une ère. */
  id: string;
  /** Le portail est-il ouvert (ères) ? */
  open?: boolean;
  /** Couleurs du tourbillon : fond, bras, cœur. */
  vortex?: [string, string, string];
}

/** Ce que le doigt a touché. */
export type Room3DHit = { room: number; kind: 'portal' | 'library' | 'wardrobe' };

function makeCanvas(w: number, h: number): [HTMLCanvasElement, CanvasRenderingContext2D] {
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  return [c, c.getContext('2d')!];
}

function srgb(t: THREE.Texture): THREE.Texture {
  t.colorSpace = THREE.SRGBColorSpace;
  return t;
}

/**
 * Occlusion ambiante d'une face : les bords qui touchent une autre face
 * s'assombrissent. `edges` : bords concernés (haut, bas, gauche, droite du
 * dessin de la face) et la part de la face qu'ils couvrent.
 */
function aoTexture(edges: { side: 'top' | 'bottom' | 'left' | 'right'; size: number; from?: number; to?: number }[]): THREE.CanvasTexture {
  const S = 128;
  const [c, g] = makeCanvas(S, S);
  g.fillStyle = '#fff';
  g.fillRect(0, 0, S, S);
  for (const e of edges) {
    const n = e.size * S;
    const a = (e.from ?? 0) * S;
    const b = (e.to ?? 1) * S;
    let grd: CanvasGradient;
    if (e.side === 'top') grd = g.createLinearGradient(0, 0, 0, n);
    else if (e.side === 'bottom') grd = g.createLinearGradient(0, S, 0, S - n);
    else if (e.side === 'left') grd = g.createLinearGradient(0, 0, n, 0);
    else grd = g.createLinearGradient(S, 0, S - n, 0);
    grd.addColorStop(0, 'rgba(0,0,0,.62)');
    grd.addColorStop(0.35, 'rgba(0,0,0,.25)');
    grd.addColorStop(1, 'rgba(0,0,0,0)');
    g.fillStyle = grd;
    if (e.side === 'top' || e.side === 'bottom') g.fillRect(a, e.side === 'top' ? 0 : S - n, b - a, n);
    else g.fillRect(e.side === 'left' ? 0 : S - n, a, n, b - a);
  }
  return new THREE.CanvasTexture(c);
}

/** Tourbillon du portail aux couleurs de l'ère, dessiné une fois (le plan tourne). */
function vortexTexture([deep, arm, core]: [string, string, string]): THREE.Texture {
  const s = 512;
  const [c, g] = makeCanvas(s, s);
  const grd = g.createRadialGradient(s / 2, s / 2, 0, s / 2, s / 2, s / 2);
  grd.addColorStop(0, core);
  grd.addColorStop(0.28, arm);
  grd.addColorStop(1, deep);
  g.fillStyle = grd;
  g.fillRect(0, 0, s, s);
  g.translate(s / 2, s / 2);
  for (let k = 0; k < 5; k++) {
    for (const [lw, a, col] of [
      [26, 0.22, '#ffffff'],
      [12, 0.45, '#ffffff'],
      [4, 0.8, core],
    ] as const) {
      g.beginPath();
      for (let i = 0; i <= 60; i++) {
        const t = i / 60;
        const r = (s / 2) * (0.08 + 0.92 * t);
        const ang = (k / 5) * Math.PI * 2 + t * Math.PI * 2.2;
        if (i) g.lineTo(Math.cos(ang) * r, Math.sin(ang) * r);
        else g.moveTo(Math.cos(ang) * r, Math.sin(ang) * r);
      }
      g.globalAlpha = a;
      g.strokeStyle = col;
      g.lineWidth = lw;
      g.stroke();
    }
  }
  const t = srgb(new THREE.CanvasTexture(c));
  t.center.set(0.5, 0.5);
  return t;
}

/** Ère fermée : l'ouverture est sombre, barrée d'une grille, avec un cadenas. */
function lockedTexture(): THREE.Texture {
  const s = 512;
  const [c, g] = makeCanvas(s, s);
  const grd = g.createRadialGradient(s / 2, s / 2, 0, s / 2, s / 2, s / 2);
  grd.addColorStop(0, '#2a2630');
  grd.addColorStop(1, '#0c0a10');
  g.fillStyle = grd;
  g.fillRect(0, 0, s, s);
  g.fillStyle = '#5a5560';
  for (let x = 40; x < s; x += 72) g.fillRect(x, 0, 16, s);
  g.fillRect(0, 150, s, 18);
  g.fillRect(0, 360, s, 18);
  // Cadenas.
  g.translate(s / 2, s / 2 + 10);
  g.strokeStyle = '#c8c0b0';
  g.lineWidth = 16;
  g.beginPath();
  g.arc(0, -40, 40, Math.PI, 0);
  g.lineTo(40, -10);
  g.moveTo(-40, -40);
  g.lineTo(-40, -10);
  g.stroke();
  g.fillStyle = '#8a7a5a';
  g.strokeStyle = '#2a1b14';
  g.lineWidth = 8;
  g.beginPath();
  g.rect(-62, -16, 124, 96);
  g.fill();
  g.stroke();
  g.fillStyle = '#2a1b14';
  g.beginPath();
  g.arc(0, 22, 12, 0, Math.PI * 2);
  g.fill();
  g.fillRect(-6, 22, 12, 30);
  return srgb(new THREE.CanvasTexture(c));
}

/** Coordonnées de texture d'une extrusion : projection à plat sur la face d'où elle sort. */
function planarUV(f: (x: number, y: number) => [number, number]): THREE.UVGenerator {
  const at = (v: number[], i: number) => new THREE.Vector2(...f(v[i * 3]!, v[i * 3 + 1]!));
  return {
    generateTopUV: (_g, v, a, b, c) => [at(v, a), at(v, b), at(v, c)],
    generateSideWallUV: (_g, v, a, b, c, d) => [at(v, a), at(v, b), at(v, c), at(v, d)],
  };
}

/** Coordonnées de texture du sol au point (x, z) d'une salle : le sol va de -(w+t)/2 à (w+t)/2, du fond au devant. */
function floorUV(x: number, z: number): [number, number] {
  return [(x + (BOX.w + BOX.t) / 2) / (BOX.w + BOX.t), (BOX.front - z) / (BOX.d + BOX.front)];
}

/** Recalcule les coordonnées de texture d'une géométrie (dans le repère de la salle, après `place`). */
function remapUV(geo: THREE.BufferGeometry, place: (v: THREE.Vector3) => void, f: (v: THREE.Vector3) => [number, number]): void {
  const pos = geo.getAttribute('position');
  const uv = geo.getAttribute('uv');
  const v = new THREE.Vector3();
  for (let k = 0; k < pos.count; k++) {
    v.fromBufferAttribute(pos, k);
    place(v);
    uv.setXY(k, ...f(v));
  }
  uv.needsUpdate = true;
}

/** Une texture vue par un autre morceau : même image, autre cadrage. */
function crop(t: THREE.Texture, u0: number, v0: number, u1: number, v1: number): THREE.Texture {
  const c = t.clone();
  c.offset.set(u0, v0);
  c.repeat.set(u1 - u0, v1 - v0);
  return c;
}

function shapeOf(pts: Pts): THREE.Shape {
  return new THREE.Shape(pts.map(([x, y]) => new THREE.Vector2(x, y)));
}

/** Boîte englobante d'un contour. */
function bbox(pts: Pts): { x0: number; y0: number; x1: number; y1: number } {
  const xs = pts.map((p) => p[0]!);
  const ys = pts.map((p) => p[1]!);
  return { x0: Math.min(...xs), y0: Math.min(...ys), x1: Math.max(...xs), y1: Math.max(...ys) };
}

/** Une lumière de salle : sa place (dans la salle), sa couleur et sa force. */
interface LightSlot {
  at: THREE.Vector3;
  color: THREE.Color;
  power: number;
  range: number;
  flicker: boolean;
  seed: number;
}

interface Room {
  group: THREE.Group;
  lights: LightSlot[];
  /** Calque du portail (tourbillon ou grille), pour le faire tourner ou trembler. */
  portal: THREE.Mesh | null;
  spin: THREE.Texture | null;
  shakeUntil: number;
}

type Textures = { map: THREE.Texture; normal?: THREE.Texture };

export class Rooms3D {
  readonly renderer: THREE.WebGLRenderer;
  private readonly scene = new THREE.Scene();
  private readonly camera = new THREE.PerspectiveCamera(FOV, 1, 10, 6000);
  private readonly rooms: Room[] = [];
  private readonly pool: THREE.PointLight[] = [];
  private readonly raycaster = new THREE.Raycaster();
  /** Pas entre deux salles (la salle et son mur), et largeur d'une salle à son ouverture (elle remplit l'écran). */
  static readonly STEP = BOX.w + BOX.t;
  static readonly WIDTH = BOX.w;
  /** Position de la caméra (unités du monde, sans bornes : la boucle la ramène). */
  private camX = 0;
  private raf = 0;
  private width = 1;
  private height = 1;
  private readonly loader = new THREE.TextureLoader();
  /** Le boulet : une image toujours de face, qui tourne en roulant, et son ombre au sol. */
  private readonly ball = new THREE.Sprite(new THREE.SpriteMaterial({ transparent: true, alphaTest: 0.05 }));
  private readonly shadow: THREE.Mesh;
  /** Plongeon dans un portail en cours : départ, arrivée, durée. */
  private diving: { from: THREE.Vector3; to: THREE.Vector3; t0: number; ms: number } | null = null;
  /**
   * Avance du boulet sur la caméra (unités), dans le sens du mouvement : il passe la porte avant elle,
   * et on voit le mur de biais (de face, son chant le cacherait). Au repos, il revient au centre.
   */
  private lead = 0;
  private lastCam = 0;
  private lastT = 0;
  private speed = 0;
  private readonly ao = {
    back: aoTexture([
      { side: 'left', size: 0.18 },
      { side: 'right', size: 0.18 },
      { side: 'bottom', size: 0.1 },
      { side: 'top', size: 0.12 },
    ]),
    wall: aoTexture([
      { side: 'bottom', size: 0.12 },
      { side: 'top', size: 0.12 },
      { side: 'right', size: 0.16 },
    ]),
    floor: aoTexture([
      { side: 'top', size: 0.14 },
      { side: 'left', size: 0.16, to: BOX.d / (BOX.d + BOX.front) },
      { side: 'right', size: 0.2, to: BOX.d / (BOX.d + BOX.front) },
    ]),
    ceil: aoTexture([
      { side: 'bottom', size: 0.14 },
      { side: 'left', size: 0.16, from: 1 - BOX.d / (BOX.d + BOX.frontCeil) },
      { side: 'right', size: 0.2, from: 1 - BOX.d / (BOX.d + BOX.frontCeil) },
    ]),
  };

  /** Toutes les salles ont-elles leurs faces peintes ? */
  static ready(places: { id: string }[]): boolean {
    return places.every((p) => (['back', 'wall', 'floor', 'ceil'] as const).every((f) => TEX[`../assets/menu3d/${p.id}-${f}.webp`]));
  }

  /** La scène, ou null si l'appareil n'a pas WebGL. */
  static create(canvas: HTMLCanvasElement, places: Room3DPlace[]): Rooms3D | null {
    try {
      return new Rooms3D(canvas, places);
    } catch {
      return null;
    }
  }

  private constructor(
    readonly canvas: HTMLCanvasElement,
    private readonly places: Room3DPlace[],
  ) {
    this.renderer = new THREE.WebGLRenderer({ canvas, antialias: true, powerPreference: 'high-performance' });
    this.renderer.setPixelRatio(Math.min(2, window.devicePixelRatio || 1));
    this.scene.background = new THREE.Color('#0b0807');
    // Le lointain s'assombrit un peu : de la profondeur, et la salle voisine reste en retrait.
    this.scene.fog = new THREE.Fog('#0b0807', 1100, 3200);
    // Lumière d'ambiance chaude (assombrie dans les angles), et une lumière de face pour faire ressortir le relief.
    this.scene.add(new THREE.HemisphereLight('#fff0dc', '#6a5846', 2.1));
    const key = new THREE.DirectionalLight('#fff4e0', 0.9);
    key.position.set(-0.35, 0.8, 1);
    this.scene.add(key);
    // Un jeu fixe de lumières, posé sur les salles les plus proches : leur nombre ne change jamais
    // (sinon le navigateur recompile les matériaux, et l'image saute).
    for (let i = 0; i < LIGHTS_PER_ROOM * LIT_ROOMS; i++) {
      const l = new THREE.PointLight('#fff', 0, 500, 2);
      this.pool.push(l);
      this.scene.add(l);
    }
    this.ball.scale.set(BALL, BALL, 1);
    this.ball.position.set(0, BALL / 2, BALL_Z);
    this.ball.visible = false;
    this.scene.add(this.ball);
    const [sc, sg] = makeCanvas(64, 64);
    const grd = sg.createRadialGradient(32, 32, 0, 32, 32, 32);
    grd.addColorStop(0, 'rgba(0,0,0,.55)');
    grd.addColorStop(1, 'rgba(0,0,0,0)');
    sg.fillStyle = grd;
    sg.fillRect(0, 0, 64, 64);
    this.shadow = new THREE.Mesh(
      new THREE.PlaneGeometry(BALL * 0.95, BALL * 0.32),
      new THREE.MeshBasicMaterial({ map: new THREE.CanvasTexture(sc), transparent: true, depthWrite: false }),
    );
    this.shadow.rotation.x = -Math.PI / 2;
    this.shadow.position.set(0, 0.6, BALL_Z);
    this.scene.add(this.shadow);
    places.forEach((p, i) => {
      const r = this.room(p, i);
      this.rooms.push(r);
      this.scene.add(r.group);
    });
    this.place();
    const tick = (t: number) => {
      this.frame(t);
      this.raf = requestAnimationFrame(tick);
    };
    this.raf = requestAnimationFrame(tick);
  }

  destroy(): void {
    cancelAnimationFrame(this.raf);
    this.scene.traverse((o) => {
      if (o instanceof THREE.Mesh) {
        o.geometry.dispose();
        const m = o.material as THREE.MeshLambertMaterial;
        m.map?.dispose();
        m.normalMap?.dispose();
        m.dispose();
      }
    });
    this.renderer.dispose();
  }

  /** Taille de l'écran : la caméra recule pour que l'ouverture d'une salle remplisse la largeur. */
  resize(width: number, height: number): void {
    this.width = width;
    this.height = height;
    this.renderer.setSize(width, height, false);
    const aspect = width / height;
    this.camera.aspect = aspect;
    const half = Math.tan(THREE.MathUtils.degToRad(FOV / 2));
    const dist = BOX.w / 2 / (half * aspect);
    // La scène s'arrête au bord avant des murs, calée en haut de l'écran : sur un écran plus haut que
    // la salle, le vide qui reste est en bas (le panneau de l'ère s'y loge).
    const H2 = dist * half;
    const eye = BOX.h - H2;
    this.camera.position.set(0, eye, dist);
    this.camera.lookAt(0, eye, 0);
    this.camera.updateProjectionMatrix();
    this.camera.updateMatrixWorld();
  }

  /** Déplace la caméra (en salles : 1 = une salle vers la droite). */
  setOffset(rooms: number): void {
    this.camX = rooms * Rooms3D.STEP;
    this.place();
  }

  /** Image du boulet (URL) : il apparaît au sol, dans l'axe des portes. */
  setBall(url: string): void {
    const img = new Image();
    img.onload = () => {
      // On ne garde que le boulet lui-même (sans les marges transparentes de l'image), centré dans un
      // carré : il touche le sol et tourne rond autour de son centre.
      const iw = img.naturalWidth || 256;
      const ih = img.naturalHeight || 256;
      const [src, sg] = makeCanvas(iw, ih);
      sg.drawImage(img, 0, 0, iw, ih);
      const a = sg.getImageData(0, 0, iw, ih).data;
      let x0 = iw, y0 = ih, x1 = 0, y1 = 0;
      for (let y = 0; y < ih; y++)
        for (let x = 0; x < iw; x++)
          if (a[(y * iw + x) * 4 + 3]! > 160) {
            x0 = Math.min(x0, x);
            x1 = Math.max(x1, x);
            y0 = Math.min(y0, y);
            y1 = Math.max(y1, y);
          }
      if (x1 < x0) [x0, y0, x1, y1] = [0, 0, iw - 1, ih - 1];
      const side = Math.max(x1 - x0, y1 - y0) + 1;
      const cx = (x0 + x1 + 1) / 2;
      const cy = (y0 + y1 + 1) / 2;
      const [c, g] = makeCanvas(256, 256);
      g.drawImage(src, cx - side / 2, cy - side / 2, side, side, 0, 0, 256, 256);
      const m = this.ball.material;
      m.map?.dispose();
      m.map = srgb(new THREE.CanvasTexture(c));
      m.map.center.set(0.5, 0.5);
      m.needsUpdate = true;
      this.ball.visible = !this.diving;
    };
    img.src = url;
  }

  /** Le boulet bondit dans le portail de la salle (ms : durée du saut). */
  dive(room: number, ms: number): void {
    const g = this.rooms[room]?.group;
    const [x, y, z] = this.portalCenter(room);
    this.diving = { from: this.ball.position.clone(), to: new THREE.Vector3(x + (g?.position.x ?? 0), y, z - 10), t0: performance.now(), ms };
  }

  /** Le boulet ressort : de nouveau au sol. */
  land(): void {
    this.diving = null;
    this.lead = 0;
    this.ball.position.set(0, BALL / 2, BALL_Z);
    this.ball.scale.set(BALL, BALL, 1);
    this.ball.visible = !!this.ball.material.map;
    this.shadow.visible = true;
  }

  /** Point d'une salle (repère de la salle) projeté à l'écran (px, depuis le coin du canvas). */
  project(room: number, x: number, y: number, z: number): { x: number; y: number } {
    const g = this.rooms[room]?.group;
    const v = new THREE.Vector3(x + (g?.position.x ?? 0), y, z).project(this.camera);
    return { x: ((v.x + 1) / 2) * this.width, y: ((1 - v.y) / 2) * this.height };
  }

  /** Bas de l'ouverture de la salle à l'écran (px depuis le haut) : en dessous, plus rien n'est dessiné. */
  roomBottom(): number {
    return new THREE.Vector3(0, 0, 0).project(this.camera).y * -0.5 * this.height + this.height / 2;
  }

  /**
   * Où écrire le nom d'une salle (px) : dans l'axe de son mur du fond, à mi-hauteur entre `top` (le haut
   * utile de l'écran) et le haut du cadre du portail (au Repaire, le haut des meubles) ; et si elle est en vue.
   */
  nameAnchor(room: number, top: number): { x: number; y: number; shown: boolean } {
    const shape = (BOX.shapes as Shapes)[this.places[room]?.id ?? ''];
    const frameTop = shape ? bbox(PORTALS[shape]!.frame).y1 : Math.max(...Object.values(PROPS).map((b) => b[3] ?? 0));
    const at = this.project(room, 0, frameTop, -BOX.d);
    return { x: at.x, y: (top + at.y) / 2, shown: !!this.rooms[room]?.group.visible };
  }

  /** Centre de l'ouverture du portail d'une salle (repère de la salle). */
  portalCenter(room: number): [number, number, number] {
    const shape = (BOX.shapes as Shapes)[this.places[room]?.id ?? ''];
    const b = shape ? bbox(PORTALS[shape]!.hole) : { x0: 0, y0: 60, x1: 0, y1: 200 };
    return [(b.x0 + b.x1) / 2, (b.y0 + b.y1) / 2, -BOX.d];
  }

  /** Ce qui est sous le doigt (px depuis le coin du canvas), s'il y a un portail ou un meuble. */
  pick(px: number, py: number): Room3DHit | null {
    this.raycaster.setFromCamera(new THREE.Vector2((px / this.width) * 2 - 1, 1 - (py / this.height) * 2), this.camera);
    const visible = this.rooms.filter((r) => r.group.visible).map((r) => r.group);
    const data = this.raycaster.intersectObjects(visible, true)[0]?.object.userData as Partial<Room3DHit> | undefined;
    return data?.kind !== undefined && data.room !== undefined ? { room: data.room, kind: data.kind } : null;
  }

  /** Le portail fermé tremble (l'ère n'est pas encore ouverte). */
  shake(room: number): void {
    const r = this.rooms[room];
    if (r) r.shakeUntil = performance.now() + 420;
  }

  private frame(t: number): void {
    for (const r of this.rooms) {
      if (!r.group.visible) continue;
      if (r.spin) r.spin.rotation = -t / 900;
      if (r.portal) r.portal.position.x = t < r.shakeUntil ? Math.sin(t / 22) * 7 * ((r.shakeUntil - t) / 420) : 0;
    }
    // Les torches vacillent, chacune à son rythme.
    for (const l of this.pool) {
      const s = l.userData as Partial<LightSlot>;
      if (s.power === undefined) continue;
      const k = s.flicker ? 0.86 + 0.08 * Math.sin((t / 1000 + s.seed!) * 9.1) + 0.06 * Math.sin((t / 1000 + s.seed!) * 23.7 + 1.3) : 1;
      l.intensity = s.power * k;
    }
    // Le boulet roule avec la caméra (un tour par périmètre parcouru), ou plonge dans le portail.
    if (this.diving) {
      const { from, to, t0, ms } = this.diving;
      const k = Math.min(1, (t - t0) / ms);
      const e = k * k * (3 - 2 * k);
      this.ball.position.lerpVectors(from, to, e);
      this.ball.position.y += Math.sin(Math.PI * k) * 140;
      this.ball.scale.setScalar(BALL * (1 - 0.7 * e));
      this.ball.visible = k < 1 && !!this.ball.material.map;
      this.shadow.visible = false;
    } else {
      const dt = Math.max(1, t - (this.lastT || t));
      this.speed = 0.75 * this.speed + 0.25 * ((this.camX - this.lastCam) / dt);
      const target = Math.max(-BALL_LEAD, Math.min(BALL_LEAD, this.speed * 220));
      this.lead += (target - this.lead) * Math.min(1, dt / 120);
      this.ball.position.set(this.lead, BALL / 2, BALL_Z);
      this.shadow.position.x = this.lead;
      this.ball.material.rotation = -(this.camX + this.lead) / (BALL / 2);
    }
    this.lastCam = this.camX;
    this.lastT = t;
    this.renderer.render(this.scene, this.camera);
  }

  /** Chaque salle se place au plus près de la caméra, de part et d'autre : la boucle n'a pas de bout. */
  private place(): void {
    const n = this.rooms.length;
    const S = Rooms3D.STEP;
    const total = S * n;
    const half = Math.floor(n / 2) * S;
    const order: { r: Room; x: number }[] = [];
    this.rooms.forEach((r, k) => {
      const x = ((((k * S - this.camX + half) % total) + total) % total) - half;
      r.group.position.x = x;
      r.group.visible = Math.abs(x) < S * 2;
      order.push({ r, x });
    });
    // Les lumières vont aux trois salles les plus proches.
    order.sort((a, b) => Math.abs(a.x) - Math.abs(b.x));
    let i = 0;
    for (const { r, x } of order.slice(0, LIT_ROOMS)) {
      for (const s of r.lights) {
        const l = this.pool[i++];
        if (!l) break;
        l.position.set(s.at.x + x, s.at.y, s.at.z);
        l.color.copy(s.color);
        l.distance = s.range;
        l.userData = s;
      }
    }
    for (; i < this.pool.length; i++) {
      this.pool[i]!.userData = {};
      this.pool[i]!.intensity = 0;
    }
  }

  private texture(place: string, face: Face): Textures {
    const load = (u: string, color: boolean) => {
      const t = this.loader.load(u);
      if (color) t.colorSpace = THREE.SRGBColorSpace;
      t.anisotropy = Math.min(8, this.renderer.capabilities.getMaxAnisotropy());
      return t;
    };
    const n = TEX[`../assets/menu3d/${place}-${face}-n.webp`];
    return { map: load(TEX[`../assets/menu3d/${place}-${face}.webp`]!, true), normal: n ? load(n, false) : undefined };
  }

  private room(p: Room3DPlace, index: number): Room {
    const { w, h, d, t, door } = BOX;
    const g = new THREE.Group();
    const lights: LightSlot[] = [];
    const light = (x: number, y: number, z: number, color: string, power: number, range: number, flicker = true) =>
      lights.push({ at: new THREE.Vector3(x, y, z), color: new THREE.Color(color), power, range, flicker, seed: Math.random() * 100 });
    const lambert = (tx: Textures, ao?: THREE.Texture, cut = false, extra: THREE.MeshLambertMaterialParameters = {}) =>
      new THREE.MeshLambertMaterial({ map: tx.map, normalMap: tx.normal ?? null, aoMap: ao ?? null, alphaTest: cut ? 0.5 : 0, ...extra });
    const sub = (tx: Textures, u0: number, v0: number, u1: number, v1: number): Textures => ({
      map: crop(tx.map, u0, v0, u1, v1),
      normal: tx.normal ? crop(tx.normal, u0, v0, u1, v1) : undefined,
    });
    /** Zone à toucher, invisible. */
    const hitZone = (x0: number, y0: number, x1: number, y1: number, z: number, kind: Room3DHit['kind']) => {
      const m = new THREE.Mesh(new THREE.PlaneGeometry(x1 - x0, y1 - y0), new THREE.MeshBasicMaterial({ transparent: true, opacity: 0, depthWrite: false }));
      m.position.set((x0 + x1) / 2, (y0 + y1) / 2, z);
      m.userData = { room: index, kind } satisfies Room3DHit;
      g.add(m);
    };
    const torch = TORCH[p.id] ?? '#ffa050';

    // ——— Mur du fond, avec le portail (ou, au Repaire, la cheminée et les meubles).
    const backTx = this.texture(p.id, 'back');
    const back = new THREE.Mesh(new THREE.PlaneGeometry(w, h), lambert(backTx, this.ao.back, true));
    back.position.set(0, h / 2, -d);
    g.add(back);
    const backCornice = new THREE.Mesh(
      new THREE.BoxGeometry(w, CORNICE[0], CORNICE[1]),
      lambert(sub(backTx, 0, 1 - CORNICE[0] / h, 1, 1), undefined, false, { color: '#cfc6bc' }),
    );
    backCornice.position.set(0, h - CORNICE[0] / 2, -d + CORNICE[1] / 2);
    g.add(backCornice);
    let portal: THREE.Mesh | null = null;
    let spin: THREE.Texture | null = null;
    const shape = (BOX.shapes as Shapes)[p.id];
    const floorTx = this.texture(p.id, 'floor');
    if (shape) {
      const P = PORTALS[shape]!;
      const hb = bbox(P.hole);
      // Cadre en saillie (il descend jusqu'au sol, sauf autour d'un hublot rond).
      const frameShape = shapeOf(P.frame);
      frameShape.holes.push(shapeOf(P.hole));
      const frame = new THREE.Mesh(
        new THREE.ExtrudeGeometry(frameShape, { depth: 26, bevelEnabled: false, curveSegments: 24, UVGenerator: planarUV((x, y) => [(x + w / 2) / w, y / h]) }),
        lambert(backTx),
      );
      frame.position.set(0, 0, -d);
      g.add(frame);
      // Marches au pied du portail.
      const fb = bbox(P.frame);
      // Elles reprennent le sol juste dessous (le tapis médiéval y monte), contremarches dépliées dans son prolongement.
      const stepMat = lambert(floorTx, this.ao.floor);
      for (const [sw, sh, sd, sz] of [
        [fb.x1 - fb.x0 + 70, 16, 56, -d + 26 + 28],
        [fb.x1 - fb.x0 + 30, 32, 28, -d + 26 + 14],
      ] as const) {
        const geo = new THREE.BoxGeometry(sw, sh, sd);
        remapUV(geo, (v) => v.set(v.x, v.y + sh / 2, v.z + sz), (v) => floorUV(v.x, v.z - v.y));
        const s = new THREE.Mesh(geo, stepMat);
        s.position.set(0, sh / 2, sz);
        g.add(s);
      }
      // Derrière l'ouverture : le tourbillon (ou la grille d'une ère fermée).
      const size = Math.max(hb.x1 - hb.x0, hb.y1 - hb.y0) * 1.25;
      const colors = p.vortex ?? ['#10306a', '#4fc8ff', '#c8f4ff'];
      if (p.open) spin = vortexTexture(colors);
      portal = new THREE.Mesh(new THREE.PlaneGeometry(size, size), new THREE.MeshBasicMaterial({ map: spin ?? lockedTexture(), fog: false }));
      portal.position.set(0, (hb.y0 + hb.y1) / 2, -d - 6);
      g.add(portal);
      light(0, (hb.y0 + hb.y1) / 2, -d + 60, p.open ? colors[1] : '#ffb070', p.open ? 90000 : 15000, 700, false);
      hitZone(hb.x0 - 20, hb.y0 - 20, hb.x1 + 20, hb.y1 + 20, -d + 30, 'portal');
    } else {
      // Repaire : le feu de la cheminée éclaire la pièce, les meubles se touchent.
      light(0, 60, -d + 50, '#ff7a30', 80000, 650);
      for (const [kind, [x0 = 0, y0 = 0, x1 = 0, y1 = 0]] of Object.entries(PROPS)) hitZone(x0, y0, x1, y1, -d + 6, kind as Room3DHit['kind']);
    }

    // ——— Un côté de la salle (le mur gauche, son cadre de porte, sa corniche) ;
    // l'autre côté en est le reflet, la porte reste au même endroit.
    const side = new THREE.Group();
    const wallTx = this.texture(p.id, 'wall');
    // Repère du mur : X = profondeur depuis l'ouverture de la salle, Y = hauteur ; il sort vers l'intérieur.
    const wallSpace = (o: THREE.Object3D) => {
      o.rotation.y = Math.PI / 2;
      o.position.x = -w / 2;
      return o;
    };
    const wallGeo = new THREE.PlaneGeometry(d, h);
    wallGeo.translate(d / 2, h / 2, 0);
    side.add(wallSpace(new THREE.Mesh(wallGeo, lambert(wallTx, this.ao.wall, true))));
    const DOOR_FRAME = 55;
    const DOOR_LINTEL = 110;
    const doorShape = shapeOf([
      [door.z0 - DOOR_FRAME, 0],
      [door.z1 + DOOR_FRAME, 0],
      [door.z1 + DOOR_FRAME, door.h + DOOR_LINTEL],
      [door.z0 - DOOR_FRAME, door.h + DOOR_LINTEL],
    ]);
    doorShape.holes.push(
      shapeOf([
        [door.z0, 0],
        [door.z0, door.h],
        [door.z1, door.h],
        [door.z1, 0],
      ]),
    );
    const doorFrame = new THREE.Mesh(
      new THREE.ExtrudeGeometry(doorShape, { depth: 16, bevelEnabled: false, UVGenerator: planarUV((x, y) => [x / d, y / h]) }),
      lambert(wallTx),
    );
    side.add(wallSpace(doorFrame));
    // Corniche en haut du mur : elle reprend le haut du mur peint, et cache la jonction avec le plafond.
    const [ch, cd] = CORNICE;
    // (wallSpace fixe la position en X : la corniche est placée par sa géométrie.)
    const corniceGeo = new THREE.BoxGeometry(d, ch, cd);
    corniceGeo.translate(d / 2, h - ch / 2, cd / 2);
    const cornice = new THREE.Mesh(corniceGeo, lambert(sub(wallTx, 0, 1 - ch / h, 1, 1), undefined, false, { color: '#cfc6bc' }));
    side.add(wallSpace(cornice));
    g.add(side);
    const mirror = side.clone();
    mirror.scale.x = -1;
    g.add(mirror);
    // Lampes peintes sur chaque mur latéral, et une lumière commune pour celles du fond (ou le plafond du Repaire).
    const [lz = 75, ly = 300] = BOX.lights.wall;
    for (const sx of [-1, 1]) light(sx * (w / 2 - 40), ly, -lz, torch, 60000, 520);
    if (shape) light(0, BOX.lights.back[1] ?? 265, -d + 50, torch, 45000, 520);
    else light(0, 420, -d + 120, '#ffd9a0', 30000, 600);

    // ——— Sol et plafond : du fond jusqu'au bord avant des murs (rien ne dépasse), et sous la moitié de
    // chaque mur commun (la salle voisine couvre l'autre moitié) : centrés, comme leur peinture.
    const floorGeo = new THREE.PlaneGeometry(w + t, d);
    remapUV(floorGeo, (v) => v.set(v.x, 0, -v.y - d / 2), (v) => floorUV(v.x, v.z));
    const floor = new THREE.Mesh(floorGeo, lambert(floorTx, this.ao.floor));
    floor.rotation.x = -Math.PI / 2;
    floor.position.set(0, 0, -d / 2);
    g.add(floor);
    const ceilTx = this.texture(p.id, 'ceil');
    // Le plafond ne reçoit guère que la lumière du sol : il garde une part de sa propre lumière (ciel, reflets peints).
    const ceilGeo = new THREE.PlaneGeometry(w + t, d);
    // La peinture du plafond va du fond (en bas de l'image) jusqu'à un peu en avant de l'ouverture : on en garde la salle.
    remapUV(ceilGeo, (v) => v.set(v.x, 0, v.y - d / 2), (v) => [(v.x + (w + t) / 2) / (w + t), (v.z + d) / (d + BOX.frontCeil)]);
    const ceil = new THREE.Mesh(
      ceilGeo,
      lambert(ceilTx, this.ao.ceil, false, { emissive: '#ffffff', emissiveMap: ceilTx.map, emissiveIntensity: 0.45 }),
    );
    ceil.rotation.x = Math.PI / 2;
    ceil.position.set(0, h, -d / 2);
    g.add(ceil);

    // ——— Le mur commun avec la salle de droite : son chant sur le devant, et l'embrasure de la porte.
    // Les tranches du mur (là où la maquette est coupée) sont noires.
    const cutMat = new THREE.MeshBasicMaterial({ color: '#000000', side: THREE.DoubleSide, fog: false });
    const front = new THREE.Mesh(new THREE.PlaneGeometry(t, h), cutMat);
    front.position.set(w / 2 + t / 2, h / 2, 0);
    g.add(front);
    const jamb = cutMat;
    for (const z of [-door.z0, -door.z1]) {
      const j = new THREE.Mesh(new THREE.PlaneGeometry(t, door.h), jamb);
      j.position.set(w / 2 + t / 2, door.h / 2, z);
      g.add(j);
    }
    const lintel = new THREE.Mesh(new THREE.PlaneGeometry(t, door.z1 - door.z0), jamb);
    lintel.rotation.x = Math.PI / 2;
    lintel.position.set(w / 2 + t / 2, door.h, -(door.z0 + door.z1) / 2);
    g.add(lintel);
    return { group: g, lights: lights.slice(0, LIGHTS_PER_ROOM), portal, spin, shakeUntil: 0 };
  }
}
