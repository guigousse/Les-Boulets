/**
 * Salles du menu en 3D (WebGL, three.js) : une boîte par salle, toutes de la
 * même taille (src/assets/menu3d/box.json), alignées côte à côte. Deux salles
 * voisines partagent un mur commun percé d'une porte, au même endroit des deux
 * côtés : par la porte, on voit la vraie salle voisine. La caméra glisse de
 * côté, de salle en salle, en boucle.
 *
 * Les faces sont peintes à plat par Gemini (tools/art/menu3d.py). Une salle
 * qui n'a pas encore ses faces est montée en aplats de couleur.
 */
import * as THREE from 'three';
import BOX from '../assets/menu3d/box.json';

const TEX = import.meta.glob('../assets/menu3d/*.webp', { eager: true, query: '?url', import: 'default' }) as Record<string, string>;

/** Angle de vue vertical (degrés). */
const FOV = 50;

export interface Room3DPlace {
  id: string;
  /** Teinte des aplats si la salle n'a pas de faces peintes. */
  tint: string;
}

type Face = 'back' | 'wall' | 'floor' | 'ceil';

/** Texture d'aplat : couleur, léger grain, et les ouvertures en transparence. */
function flatTexture(face: Face, tint: string): THREE.CanvasTexture {
  const [w, h] = face === 'wall' ? [480, 640] : [360, 640];
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  const g = c.getContext('2d')!;
  g.fillStyle = tint;
  g.fillRect(0, 0, w, h);
  // Joints de pierre, pour lire la perspective.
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
    const p = BOX.portal;
    const sx = w / BOX.w;
    const sy = h / BOX.h;
    const x0 = ((BOX.w - p.w) / 2) * sx;
    const r = (p.w / 2) * sx;
    g.beginPath();
    g.moveTo(x0, h - p.y0 * sy);
    g.lineTo(x0, h - p.y1 * sy + r);
    g.arc(x0 + r, h - p.y1 * sy + r, r, Math.PI, 0);
    g.lineTo(x0 + 2 * r, h - p.y0 * sy);
    g.fill();
  } else if (face === 'wall') {
    const d = BOX.door;
    g.fillRect((d.z0 / BOX.d) * w, h - (d.h / BOX.h) * h, ((d.z1 - d.z0) / BOX.d) * w, (d.h / BOX.h) * h);
  }
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  return t;
}

/** Tourbillon du portail, dessiné une fois (le plan tourne). */
function vortexTexture(): THREE.CanvasTexture {
  const s = 512;
  const c = document.createElement('canvas');
  c.width = c.height = s;
  const g = c.getContext('2d')!;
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
        const x = Math.cos(ang) * r;
        const y = Math.sin(ang) * r;
        if (k) g.lineTo(x, y);
        else g.moveTo(x, y);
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

export class Rooms3D {
  readonly renderer: THREE.WebGLRenderer;
  private readonly scene = new THREE.Scene();
  private readonly camera = new THREE.PerspectiveCamera(FOV, 1, 10, 6000);
  private readonly rooms: THREE.Group[] = [];
  private readonly vortex: THREE.Texture[] = [];
  /** Pas entre deux salles (la salle et son mur). */
  readonly step = BOX.w + BOX.t;
  /** Position de la caméra (unités du monde, sans bornes : la boucle la ramène). */
  private camX = 0;
  private raf = 0;
  private readonly loader = new THREE.TextureLoader();

  constructor(
    readonly canvas: HTMLCanvasElement,
    places: Room3DPlace[],
  ) {
    this.renderer = new THREE.WebGLRenderer({ canvas, antialias: true });
    this.renderer.setPixelRatio(Math.min(2, window.devicePixelRatio || 1));
    this.scene.background = new THREE.Color('#0b0807');
    // Le lointain s'assombrit un peu : de la profondeur, et la salle voisine reste en retrait.
    this.scene.fog = new THREE.Fog('#0b0807', 1100, 3200);
    places.forEach((p) => {
      const g = this.room(p);
      this.rooms.push(g);
      this.scene.add(g);
    });
    this.place();
    const tick = (t: number) => {
      for (const v of this.vortex) v.rotation = -t / 900;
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

  private texture(place: Room3DPlace, face: Face): THREE.Texture {
    const url = TEX[`../assets/menu3d/${place.id}-${face}.webp`];
    if (!url) return flatTexture(face, place.tint);
    const t = this.loader.load(url);
    t.colorSpace = THREE.SRGBColorSpace;
    t.anisotropy = this.renderer.capabilities.getMaxAnisotropy();
    return t;
  }

  private room(p: Room3DPlace): THREE.Group {
    const { w, h, d, t, door } = BOX;
    const g = new THREE.Group();
    const mat = (map: THREE.Texture, cut = false) =>
      new THREE.MeshBasicMaterial({ map, alphaTest: cut ? 0.5 : 0, transparent: false, side: THREE.FrontSide });
    const plane = (pw: number, ph: number, m: THREE.Material) => new THREE.Mesh(new THREE.PlaneGeometry(pw, ph), m);

    // Mur du fond, et le tourbillon derrière l'ouverture du portail.
    const back = plane(w, h, mat(this.texture(p, 'back'), true));
    back.position.set(0, h / 2, -d);
    g.add(back);
    const vt = vortexTexture();
    this.vortex.push(vt);
    const P = BOX.portal;
    const vs = Math.max(P.w, P.y1 - P.y0) * 1.3;
    const vortex = plane(vs, vs, new THREE.MeshBasicMaterial({ map: vt, fog: false }));
    vortex.position.set(0, (P.y0 + P.y1) / 2, -d - 4);
    g.add(vortex);

    // Murs latéraux (même texture ; le mur droit la voit en miroir pour garder la porte au même endroit).
    const wallTex = this.texture(p, 'wall');
    const left = plane(d, h, mat(wallTex, true));
    left.rotation.y = Math.PI / 2;
    left.position.set(-w / 2, h / 2, -d / 2);
    g.add(left);
    const wallTexR = wallTex.clone();
    wallTexR.wrapS = THREE.RepeatWrapping;
    wallTexR.repeat.x = -1;
    const right = plane(d, h, mat(wallTexR, true));
    right.rotation.y = -Math.PI / 2;
    right.position.set(w / 2, h / 2, -d / 2);
    g.add(right);

    // Sol et plafond : du fond jusqu'au devant de la scène, et sous le mur commun (côté droit).
    const floor = plane(w + t, d + BOX.front, mat(this.texture(p, 'floor')));
    floor.rotation.x = -Math.PI / 2;
    floor.position.set(t / 2, 0, (BOX.front - d) / 2);
    g.add(floor);
    const ceil = plane(w + t, d + BOX.frontCeil, mat(this.texture(p, 'ceil')));
    ceil.rotation.x = Math.PI / 2;
    ceil.position.set(t / 2, h, (BOX.frontCeil - d) / 2);
    g.add(ceil);

    // Le mur commun avec la salle de droite : son chant sur le devant, et l'embrasure de la porte.
    const stone = wallTex.clone();
    stone.repeat.set(0.06, 1);
    const edge = new THREE.MeshBasicMaterial({ map: stone, color: '#8a8070' });
    const front = plane(t, h, edge);
    front.position.set(w / 2 + t / 2, h / 2, 0);
    g.add(front);
    const jamb = new THREE.MeshBasicMaterial({ map: stone, color: '#6a6258', side: THREE.DoubleSide });
    for (const z of [-door.z0, -door.z1]) {
      const j = plane(t, door.h, jamb);
      j.position.set(w / 2 + t / 2, door.h / 2, z);
      g.add(j);
    }
    const lintel = plane(t, door.z1 - door.z0, jamb);
    lintel.rotation.x = Math.PI / 2;
    lintel.position.set(w / 2 + t / 2, door.h, -(door.z0 + door.z1) / 2);
    g.add(lintel);
    return g;
  }
}
