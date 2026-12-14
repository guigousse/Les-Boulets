/**
 * Salles du menu en 3D (WebGL, three.js) : une boîte par salle, toutes de la
 * même taille (src/assets/menu3d/box.json), alignées côte à côte. Deux salles
 * voisines partagent un mur commun percé d'une porte, au même endroit des deux
 * côtés : par la porte, on voit la vraie salle voisine. La caméra glisse de
 * côté, de salle en salle, en boucle.
 *
 * Relief : les faces peintes à plat par Gemini (tools/art/menu3d.py) ont une
 * carte de normales (le relief des pierres accroche la lumière) ; le cadre du
 * portail et ceux des portes sont en saillie, avec des marches et des piliers ; des torches qui vacillent et la lueur du portail
 * éclairent la salle ; les angles s'assombrissent (occlusion ambiante).
 * Une salle qui n'a pas encore ses faces est montée en aplats de couleur.
 */
import * as THREE from 'three';
import BOX from '../assets/menu3d/box.json';

const TEX = import.meta.glob('../assets/menu3d/*.webp', { eager: true, query: '?url', import: 'default' }) as Record<string, string>;

/** Angle de vue vertical (degrés). */
const FOV = 50;
/** Largeur du cadre du portail et de celui des portes (unités du monde, d'après les faces peintes). */
const PORTAL_FRAME = 40;
const DOOR_FRAME = 55;
const DOOR_LINTEL = 110;

export interface Room3DPlace {
  id: string;
  /** Teinte des aplats si la salle n'a pas de faces peintes. */
  tint: string;
}

type Face = 'back' | 'wall' | 'floor' | 'ceil';

function canvas(w: number, h: number): [HTMLCanvasElement, CanvasRenderingContext2D] {
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  return [c, c.getContext('2d')!];
}

/** Arche du portail (repère du mur du fond : x centré, y depuis le sol), agrandie de `grow`. */
function archPath(p: THREE.Path, grow: number, bottom: number): void {
  const P = BOX.portal;
  const r = P.w / 2 + grow;
  const top = P.y1 - P.w / 2;
  p.moveTo(-r, bottom);
  p.lineTo(r, bottom);
  p.lineTo(r, top);
  p.absarc(0, top, r, 0, Math.PI, false);
  p.lineTo(-r, bottom);
}

/** Texture d'aplat : couleur, joints de pierre, et les ouvertures en transparence. */
function flatTexture(face: Face, tint: string): THREE.CanvasTexture {
  const [w, h] = face === 'wall' ? [480, 640] : [360, 640];
  const [c, g] = canvas(w, h);
  g.fillStyle = tint;
  g.fillRect(0, 0, w, h);
  g.strokeStyle = 'rgba(0,0,0,.25)';
  g.lineWidth = 3;
  for (let y = 0; y < h; y += 48) {
    g.beginPath();
    g.moveTo(0, y);
    g.lineTo(w, y);
    g.stroke();
    for (let x = (y / 48) % 2 ? 0 : 40; x < w; x += 80) {
      g.beginPath();
      g.moveTo(x, y);
      g.lineTo(x, y + 48);
      g.stroke();
    }
  }
  g.globalCompositeOperation = 'destination-out';
  if (face === 'back') {
    const P = BOX.portal;
    const sx = w / BOX.w;
    const sy = h / BOX.h;
    const r = (P.w / 2) * sx;
    const cx = w / 2;
    g.beginPath();
    g.moveTo(cx - r, h - P.y0 * sy);
    g.lineTo(cx - r, h - P.y1 * sy + r);
    g.arc(cx, h - P.y1 * sy + r, r, Math.PI, 0);
    g.lineTo(cx + r, h - P.y0 * sy);
    g.fill();
  } else if (face === 'wall') {
    const d = BOX.door;
    g.fillRect((d.z0 / BOX.d) * w, h - (d.h / BOX.h) * h, ((d.z1 - d.z0) / BOX.d) * w, (d.h / BOX.h) * h);
  }
  const t = new THREE.CanvasTexture(c);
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
  const [c, g] = canvas(S, S);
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

/** Tourbillon du portail, dessiné une fois (le plan tourne). */
function vortexTexture(): THREE.CanvasTexture {
  const s = 512;
  const [c, g] = canvas(s, s);
  const grd = g.createRadialGradient(s / 2, s / 2, 0, s / 2, s / 2, s / 2);
  grd.addColorStop(0, '#dff8ff');
  grd.addColorStop(0.25, '#4fc8ff');
  grd.addColorStop(1, '#0a2a66');
  g.fillStyle = grd;
  g.fillRect(0, 0, s, s);
  g.translate(s / 2, s / 2);
  for (let arm = 0; arm < 5; arm++) {
    for (const [lw, a] of [
      [26, 0.22],
      [12, 0.45],
      [4, 0.8],
    ] as const) {
      g.beginPath();
      for (let k = 0; k <= 60; k++) {
        const t = k / 60;
        const r = (s / 2) * (0.08 + 0.92 * t);
        const ang = (arm / 5) * Math.PI * 2 + t * Math.PI * 2.2;
        if (k) g.lineTo(Math.cos(ang) * r, Math.sin(ang) * r);
        else g.moveTo(Math.cos(ang) * r, Math.sin(ang) * r);
      }
      g.strokeStyle = `rgba(230,250,255,${a})`;
      g.lineWidth = lw;
      g.stroke();
    }
  }
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  t.center.set(0.5, 0.5);
  return t;
}

/** Coordonnées de texture d'une extrusion : projection à plat sur la face d'où elle sort. */
function planarUV(f: (x: number, y: number) => [number, number]): THREE.UVGenerator {
  const at = (v: number[], i: number) => new THREE.Vector2(...f(v[i * 3]!, v[i * 3 + 1]!));
  return {
    generateTopUV: (_g, v, a, b, c) => [at(v, a), at(v, b), at(v, c)],
    generateSideWallUV: (_g, v, a, b, c, d) => [at(v, a), at(v, b), at(v, c), at(v, d)],
  };
}

/** Une texture vue par un autre morceau : même image, autre cadrage. */
function crop(t: THREE.Texture, u0: number, v0: number, u1: number, v1: number): THREE.Texture {
  const c = t.clone();
  c.offset.set(u0, v0);
  c.repeat.set(u1 - u0, v1 - v0);
  return c;
}

interface Torch {
  light: THREE.PointLight;
  base: number;
  seed: number;
}

export class Rooms3D {
  readonly renderer: THREE.WebGLRenderer;
  private readonly scene = new THREE.Scene();
  private readonly camera = new THREE.PerspectiveCamera(FOV, 1, 10, 6000);
  private readonly rooms: THREE.Group[] = [];
  private readonly vortex: THREE.Texture[] = [];
  private readonly torches: Torch[] = [];
  /** Pas entre deux salles (la salle et son mur). */
  readonly step = BOX.w + BOX.t;
  /** Position de la caméra (unités du monde, sans bornes : la boucle la ramène). */
  private camX = 0;
  private raf = 0;
  private readonly loader = new THREE.TextureLoader();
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

  constructor(
    readonly canvas: HTMLCanvasElement,
    places: Room3DPlace[],
  ) {
    this.renderer = new THREE.WebGLRenderer({ canvas, antialias: true });
    this.renderer.setPixelRatio(Math.min(2, window.devicePixelRatio || 1));
    this.scene.background = new THREE.Color('#0b0807');
    // Le lointain s'assombrit un peu : de la profondeur, et la salle voisine reste en retrait.
    this.scene.fog = new THREE.Fog('#0b0807', 1100, 3200);
    // Lumière d'ambiance chaude (assombrie dans les angles), et une lumière de face pour faire ressortir le relief.
    this.scene.add(new THREE.HemisphereLight('#fff0dc', '#6a5846', 2.1));
    const key = new THREE.DirectionalLight('#fff4e0', 0.9);
    key.position.set(-0.35, 0.8, 1);
    this.scene.add(key);
    places.forEach((p) => {
      const g = this.room(p);
      this.rooms.push(g);
      this.scene.add(g);
    });
    this.place();
    const tick = (t: number) => {
      for (const v of this.vortex) v.rotation = -t / 900;
      // Les torches vacillent, chacune à son rythme.
      for (const f of this.torches) {
        const s = t / 1000 + f.seed;
        f.light.intensity = f.base * (0.86 + 0.08 * Math.sin(s * 9.1) + 0.06 * Math.sin(s * 23.7 + 1.3));
      }
      this.renderer.render(this.scene, this.camera);
      this.raf = requestAnimationFrame(tick);
    };
    this.raf = requestAnimationFrame(tick);
  }

  destroy(): void {
    cancelAnimationFrame(this.raf);
    this.renderer.dispose();
  }

  /** Taille de l'écran : la caméra recule pour que l'ouverture d'une salle remplisse la largeur. */
  resize(width: number, height: number): void {
    this.renderer.setSize(width, height, false);
    const aspect = width / height;
    this.camera.aspect = aspect;
    const half = Math.tan(THREE.MathUtils.degToRad(FOV / 2));
    const dist = BOX.w / 2 / (half * aspect);
    this.camera.position.set(0, BOX.eye, dist);
    this.camera.lookAt(0, BOX.eye, 0);
    this.camera.updateProjectionMatrix();
  }

  /** Déplace la caméra (en pas de salle : 1 = une salle vers la droite). */
  setOffset(rooms: number): void {
    this.camX = rooms * this.step;
    this.place();
  }

  /** Chaque salle se place au plus près de la caméra, de part et d'autre : la boucle n'a pas de bout. */
  private place(): void {
    const n = this.rooms.length;
    const S = this.step;
    const total = S * n;
    const half = Math.floor(n / 2) * S;
    this.rooms.forEach((g, k) => {
      const x = ((((k * S - this.camX + half) % total) + total) % total) - half;
      g.position.x = x;
      g.visible = Math.abs(x) < S * 2;
    });
  }

  private texture(place: Room3DPlace, face: Face): { map: THREE.Texture; normal?: THREE.Texture } {
    const url = TEX[`../assets/menu3d/${place.id}-${face}.webp`];
    if (!url) return { map: flatTexture(face, place.tint) };
    const load = (u: string, srgb: boolean) => {
      const t = this.loader.load(u);
      if (srgb) t.colorSpace = THREE.SRGBColorSpace;
      t.anisotropy = this.renderer.capabilities.getMaxAnisotropy();
      return t;
    };
    const n = TEX[`../assets/menu3d/${place.id}-${face}-n.webp`];
    return { map: load(url, true), normal: n ? load(n, false) : undefined };
  }

  private torch(parent: THREE.Object3D, x: number, y: number, z: number, color: string, power: number, range: number): void {
    const light = new THREE.PointLight(color, power, range, 2);
    light.position.set(x, y, z);
    parent.add(light);
    this.torches.push({ light, base: power, seed: Math.random() * 100 });
  }

  private room(p: Room3DPlace): THREE.Group {
    const { w, h, d, t, door } = BOX;
    const P = BOX.portal;
    const g = new THREE.Group();
    const lambert = (tx: { map: THREE.Texture; normal?: THREE.Texture }, ao?: THREE.Texture, cut = false, extra: THREE.MeshLambertMaterialParameters = {}) =>
      new THREE.MeshLambertMaterial({
        map: tx.map,
        normalMap: tx.normal ?? null,
        normalScale: new THREE.Vector2(1, 1),
        aoMap: ao ?? null,
        aoMapIntensity: 1,
        alphaTest: cut ? 0.5 : 0,
        ...extra,
      });
    const sub = (tx: { map: THREE.Texture; normal?: THREE.Texture }, u0: number, v0: number, u1: number, v1: number) => ({
      map: crop(tx.map, u0, v0, u1, v1),
      normal: tx.normal ? crop(tx.normal, u0, v0, u1, v1) : undefined,
    });

    // ——— Mur du fond, cadre du portail en saillie, marches, tourbillon et sa lueur.
    const backTx = this.texture(p, 'back');
    const backMat = lambert(backTx, this.ao.back, true);
    const back = new THREE.Mesh(new THREE.PlaneGeometry(w, h), backMat);
    back.position.set(0, h / 2, -d);
    g.add(back);
    const frameShape = new THREE.Shape();
    archPath(frameShape, PORTAL_FRAME, 0);
    const hole = new THREE.Path();
    archPath(hole, 0, P.y0);
    frameShape.holes.push(hole);
    const frame = new THREE.Mesh(
      new THREE.ExtrudeGeometry(frameShape, {
        depth: 26,
        bevelEnabled: false,
        curveSegments: 24,
        UVGenerator: planarUV((x, y) => [(x + w / 2) / w, y / h]),
      }),
      lambert(backTx),
    );
    frame.position.set(0, 0, -d);
    g.add(frame);
    const floorTx = this.texture(p, 'floor');
    const stepMat = lambert(sub(floorTx, 0.2, 0.55, 0.8, 0.62));
    for (const [sw, sh, sd, sz] of [
      [P.w + 2 * PORTAL_FRAME + 70, 18, 56, -d + 26 + 28],
      [P.w + 2 * PORTAL_FRAME + 30, 36, 28, -d + 26 + 14],
    ] as const) {
      const s = new THREE.Mesh(new THREE.BoxGeometry(sw, sh, sd), stepMat);
      s.position.set(0, sh / 2, sz);
      g.add(s);
    }
    const vt = vortexTexture();
    this.vortex.push(vt);
    const vs = Math.max(P.w, P.y1 - P.y0) * 1.3;
    const vortex = new THREE.Mesh(new THREE.PlaneGeometry(vs, vs), new THREE.MeshBasicMaterial({ map: vt, fog: false }));
    vortex.position.set(0, (P.y0 + P.y1) / 2, -d - 6);
    g.add(vortex);
    this.torch(g, 0, (P.y0 + P.y1) / 2, -d + 60, '#59c8ff', 90000, 700);

    // ——— Un côté de la salle (le mur gauche, son cadre de porte, sa plinthe, le pilier du fond, sa torche) ;
    // l'autre côté en est le reflet, la porte reste au même endroit.
    const side = new THREE.Group();
    const wallTx = this.texture(p, 'wall');
    // Repère du mur : X = profondeur depuis l'ouverture de la salle, Y = hauteur ; il sort vers l'intérieur.
    const wallSpace = (o: THREE.Object3D) => {
      o.rotation.y = Math.PI / 2;
      o.position.x = -w / 2;
      return o;
    };
    const wallGeo = new THREE.PlaneGeometry(d, h);
    wallGeo.translate(d / 2, h / 2, 0);
    // Le plan tourné voit X vers -z : son bord gauche (u = 0) est l'ouverture de la salle.
    side.add(wallSpace(new THREE.Mesh(wallGeo, lambert(wallTx, this.ao.wall, true))));
    const doorShape = new THREE.Shape();
    doorShape.moveTo(door.z0 - DOOR_FRAME, 0);
    doorShape.lineTo(door.z1 + DOOR_FRAME, 0);
    doorShape.lineTo(door.z1 + DOOR_FRAME, door.h + DOOR_LINTEL);
    doorShape.lineTo(door.z0 - DOOR_FRAME, door.h + DOOR_LINTEL);
    const doorHole = new THREE.Path();
    doorHole.moveTo(door.z0, 0);
    doorHole.lineTo(door.z0, door.h);
    doorHole.lineTo(door.z1, door.h);
    doorHole.lineTo(door.z1, 0);
    doorShape.holes.push(doorHole);
    const doorFrame = new THREE.Mesh(
      new THREE.ExtrudeGeometry(doorShape, { depth: 16, bevelEnabled: false, UVGenerator: planarUV((x, y) => [x / d, y / h]) }),
      lambert(wallTx),
    );
    // L'extrusion sort vers +z de son repère, soit vers l'intérieur une fois tournée.
    side.add(wallSpace(doorFrame));
    // Pilier dans l'angle du fond.
    const pillar = new THREE.Mesh(new THREE.BoxGeometry(34, h, 34), lambert(sub(backTx, 0, 0, 0.085, 1)));
    pillar.position.set(-w / 2 + 17, h / 2, -d + 17);
    side.add(pillar);
    // Torches : celle peinte sur le mur, et celle du mur du fond de ce côté.
    this.torch(side, -w / 2 + 45, 300, -0.14 * d, '#ff9a40', 60000, 520);
    this.torch(side, -0.37 * w, 265, -d + 50, '#ffa04a', 50000, 480);
    g.add(side);
    const mirror = side.clone();
    mirror.scale.x = -1;
    g.add(mirror);
    for (const o of mirror.children) if (o instanceof THREE.PointLight) this.torches.push({ light: o, base: o.intensity, seed: Math.random() * 100 });

    // ——— Sol et plafond : du fond jusqu'au devant de la scène, et sous le mur commun (côté droit).
    const floor = new THREE.Mesh(new THREE.PlaneGeometry(w + t, d + BOX.front), lambert(floorTx, this.ao.floor));
    floor.rotation.x = -Math.PI / 2;
    floor.position.set(t / 2, 0, (BOX.front - d) / 2);
    g.add(floor);
    const ceilTx = this.texture(p, 'ceil');
    // Le plafond ne reçoit guère que la lumière du sol : il garde une part de sa propre lumière (ciel, reflets peints).
    const ceil = new THREE.Mesh(
      new THREE.PlaneGeometry(w + t, d + BOX.frontCeil),
      lambert(ceilTx, this.ao.ceil, false, { emissive: '#ffffff', emissiveMap: ceilTx.map, emissiveIntensity: 0.45 }),
    );
    ceil.rotation.x = Math.PI / 2;
    ceil.position.set(t / 2, h, (BOX.frontCeil - d) / 2);
    g.add(ceil);

    // ——— Le mur commun avec la salle de droite : son chant sur le devant, et l'embrasure de la porte.
    const stone = lambert(sub(wallTx, 0, 0, 0.06, 1), undefined, false, { color: '#a89c88' });
    const front = new THREE.Mesh(new THREE.PlaneGeometry(t, h), stone);
    front.position.set(w / 2 + t / 2, h / 2, 0);
    g.add(front);
    const jamb = lambert(sub(wallTx, 0, 0, 0.06, 0.5), undefined, false, { color: '#8a8070', side: THREE.DoubleSide });
    for (const z of [-door.z0, -door.z1]) {
      const j = new THREE.Mesh(new THREE.PlaneGeometry(t, door.h), jamb);
      j.position.set(w / 2 + t / 2, door.h / 2, z);
      g.add(j);
    }
    const lintel = new THREE.Mesh(new THREE.PlaneGeometry(t, door.z1 - door.z0), jamb);
    lintel.rotation.x = Math.PI / 2;
    lintel.position.set(w / 2 + t / 2, door.h, -(door.z0 + door.z1) / 2);
    g.add(lintel);
    return g;
  }
}
