/**
 * Boîte à outils cartoon : matériaux « toon » à aplats, contours à l'encre
 * (coque inversée) et fusion de formes simples en un seul maillage coloré.
 */
import * as THREE from 'three';
import { mergeGeometries, mergeVertices } from 'three/examples/jsm/utils/BufferGeometryUtils.js';

export const INK = '#2a1408';

/** Dégradé à paliers : face éclairée, demi-teinte, face à l'ombre. */
const ramp = new THREE.DataTexture(new Uint8Array([0, 0, 24, 80, 150, 215, 255, 255]), 8, 1, THREE.RedFormat);
ramp.minFilter = ramp.magFilter = THREE.NearestFilter;
ramp.needsUpdate = true;

export const toon = (o: THREE.MeshToonMaterialParameters = {}): THREE.MeshToonMaterial =>
  new THREE.MeshToonMaterial({ gradientMap: ramp, vertexColors: true, ...o });

export const inkMat = new THREE.MeshBasicMaterial({ color: INK, side: THREE.BackSide });
const sharedToon = toon();

/**
 * Une forme, sa couleur et l'épaisseur de son contour (0 = sans). `shell` :
 * contour déjà construit. `foot` : hauteur sur laquelle le pied s'assombrit.
 */
export type Part = [geo: THREE.BufferGeometry, color: string, ink?: number, shell?: THREE.BufferGeometry, foot?: number];

function plain(g: THREE.BufferGeometry): THREE.BufferGeometry {
  const n = g.index ? g.toNonIndexed() : g.clone();
  for (const k of Object.keys(n.attributes)) if (k !== 'position' && k !== 'normal') n.deleteAttribute(k);
  return n;
}

/** Coque du contour : la forme gonflée le long de ses normales lissées. */
function hull(g: THREE.BufferGeometry, w: number): THREE.BufferGeometry {
  const p = g.clone();
  for (const k of Object.keys(p.attributes)) if (k !== 'position') p.deleteAttribute(k);
  const m = mergeVertices(p, 0.01);
  m.computeVertexNormals();
  const pos = m.attributes.position as THREE.BufferAttribute;
  const nor = m.attributes.normal as THREE.BufferAttribute;
  for (let i = 0; i < pos.count; i++) pos.setXYZ(i, pos.getX(i) + nor.getX(i) * w, pos.getY(i) + nor.getY(i) * w, pos.getZ(i) + nor.getZ(i) * w);
  m.deleteAttribute('normal');
  return m.toNonIndexed();
}

/** Fusionne des formes en un maillage coloré et son contour. */
export function bake(parts: Part[], own = false): THREE.Group {
  const c = new THREE.Color();
  const fills: THREE.BufferGeometry[] = [];
  const inks: THREE.BufferGeometry[] = [];
  for (const [geo, color, ink = 1.5, shell, foot = 0] of parts) {
    const g = plain(geo);
    const n = g.attributes.position!.count;
    c.set(color);
    const col = new Float32Array(n * 3);
    const pos = g.attributes.position!;
    for (let i = 0; i < n; i++) {
      const k = foot ? 0.55 + 0.45 * Math.min(1, Math.max(0, pos.getY(i) / foot)) : 1;
      col.set([c.r * k, c.g * k, c.b * k], i * 3);
    }
    g.setAttribute('color', new THREE.BufferAttribute(col, 3));
    fills.push(g);
    if (ink > 0) inks.push(hull(g, ink));
    if (shell) {
      const q = plain(shell);
      q.deleteAttribute('normal');
      if (q.attributes.position!.count) inks.push(q);
    }
  }
  const out = new THREE.Group();
  const mesh = new THREE.Mesh(mergeGeometries(fills), own ? toon() : sharedToon);
  mesh.castShadow = mesh.receiveShadow = true;
  out.add(mesh);
  if (inks.length) out.add(new THREE.Mesh(mergeGeometries(inks), inkMat));
  return out;
}

const litMat = new THREE.MeshBasicMaterial({ vertexColors: true });
/** Formes lumineuses : néons, écrans, regards. Elles ignorent ombres et éclairage. */
export function bakeLit(parts: Part[]): THREE.Group {
  const g = bake(parts);
  const m = g.children[0] as THREE.Mesh;
  m.material = litMat;
  m.castShadow = m.receiveShadow = false;
  return g;
}
/** Matière translucide : verre, bulle, champ d'énergie. */
export const glass = (color: string, opacity: number): THREE.MeshBasicMaterial => new THREE.MeshBasicMaterial({ color, transparent: true, opacity, depthWrite: false });

/** Souffle de petites boules : vapeur, flammes, vent. Il file le long de +x. */
export class Stream {
  readonly root = new THREE.Group();
  private mesh: THREE.InstancedMesh;
  private r: number[] = [];
  constructor(colors: string[], private n = 26, opacity = 0.8) {
    this.mesh = new THREE.InstancedMesh(new THREE.IcosahedronGeometry(1, 1), glass('#ffffff', opacity), n);
    this.mesh.frustumCulled = false;
    this.mesh.renderOrder = 3;
    const c = new THREE.Color();
    for (let i = 0; i < n; i++) {
      // Étalement régulier mais sans motif visible.
      this.r.push(((i * 0.618) % 1) * 2 - 1);
      this.mesh.setColorAt(i, c.set(colors[i % colors.length]!));
    }
    this.root.add(this.mesh);
  }
  /** `k` : force (0 = éteint) ; largeur `w0` au départ, `w1` au bout ; `size` : grosseur des bouffées. */
  set(k: number, time: number, len: number, w0: number, w1: number, size: number, o: { y?: number; rise?: number; back?: boolean; speed?: number } = {}): void {
    this.mesh.visible = k > 0.02;
    if (!this.mesh.visible) return;
    const { y = 18, rise = 0, back = false, speed = 1.4 } = o;
    const m = new THREE.Matrix4();
    for (let i = 0; i < this.n; i++) {
      let t = (time * speed + i / this.n) % 1;
      const s = size * k * Math.sin(Math.PI * Math.min(1, t * 1.05 + 0.02)) ** 0.7 * (0.7 + 0.5 * ((i * 0.37) % 1)) * (back ? 1.2 - t * 0.6 : 0.6 + t * 0.7);
      if (back) t = 1 - t;
      const r = this.r[i]!;
      m.makeScale(s, s, s).setPosition(t * len, y + t * rise + Math.sin(i * 2.4) * 4, r * (w0 + (w1 - w0) * t));
      this.mesh.setMatrixAt(i, m);
    }
    this.mesh.instanceMatrix.needsUpdate = true;
  }
}

/** Fait briller un objet créé avec `own`. */
export function glow(g: THREE.Object3D, color: string, k: number): void {
  const m = (g.children[0] as THREE.Mesh | undefined)?.material;
  if (m instanceof THREE.MeshToonMaterial) m.emissive.set(color).multiplyScalar(k);
}

export function dispose(o: THREE.Object3D): void {
  o.traverse((m) => {
    if (!(m instanceof THREE.Mesh) || m.userData.shared) return;
    m.geometry.dispose();
    const mat = m.material as THREE.MeshBasicMaterial;
    if (mat === (inkMat as THREE.Material) || (mat as THREE.Material) === litMat || (mat as THREE.Material) === sharedToon) return;
    if (!mat.map?.userData.shared) mat.map?.dispose();
    mat.dispose();
  });
}

let blobGeo: THREE.PlaneGeometry | null = null;
let blobMat: THREE.MeshBasicMaterial | null = null;
/** Ombre de contact : tache douce qui ancre un objet au sol. */
export function contact(r: number): THREE.Mesh {
  if (!blobMat || !blobGeo) {
    const c = document.createElement('canvas');
    c.width = c.height = 64;
    const g = c.getContext('2d')!;
    const d = g.createRadialGradient(32, 32, 8, 32, 32, 32);
    d.addColorStop(0, 'rgba(40,12,40,0.62)');
    d.addColorStop(0.6, 'rgba(40,12,40,0.3)');
    d.addColorStop(1, 'rgba(40,12,40,0)');
    g.fillStyle = d;
    g.fillRect(0, 0, 64, 64);
    blobGeo = new THREE.PlaneGeometry(2, 2).rotateX(-Math.PI / 2);
    blobMat = new THREE.MeshBasicMaterial({ map: new THREE.CanvasTexture(c), transparent: true, depthWrite: false });
  }
  const m = new THREE.Mesh(blobGeo, blobMat);
  m.userData.shared = true;
  m.scale.setScalar(r * 1.45);
  m.position.y = 0.5;
  return m;
}

const halos = new Map<boolean, THREE.CanvasTexture>();
/** Halo de lumière ; `beams` : des rayons en éventail. */
function haloMap(beams: boolean): THREE.CanvasTexture {
  let t = halos.get(beams);
  if (!t) {
    const c = document.createElement('canvas');
    c.width = c.height = 256;
    const g = c.getContext('2d')!;
    if (beams) {
      g.fillStyle = '#fff';
      for (let i = 0; i < 12; i++) {
        const a = (i / 12) * Math.PI * 2;
        const w = i % 2 ? 0.1 : 0.17;
        g.beginPath();
        g.moveTo(128, 128);
        g.lineTo(128 + Math.cos(a - w) * 128, 128 + Math.sin(a - w) * 128);
        g.lineTo(128 + Math.cos(a + w) * 128, 128 + Math.sin(a + w) * 128);
        g.fill();
      }
      g.globalCompositeOperation = 'destination-in';
    }
    const d = g.createRadialGradient(128, 128, 0, 128, 128, 128);
    for (const [k, v] of [[0, 1], [0.25, 0.72], [0.5, 0.34], [0.75, 0.1], [1, 0]] as const) d.addColorStop(k, `rgba(255,255,255,${v})`);
    g.fillStyle = d;
    g.fillRect(0, 0, 256, 256);
    // Fond noir : le mélange « écran » ne regarde que la couleur.
    g.globalCompositeOperation = 'destination-over';
    g.fillStyle = '#000';
    g.fillRect(0, 0, 256, 256);
    t = new THREE.CanvasTexture(c);
    t.userData.shared = true;
    halos.set(beams, t);
  }
  return t;
}
/**
 * Lumière posée à plat (rayon 1, à mettre à l'échelle). Mélange « écran » :
 * elle éclaircit sans jamais brûler, et coûte bien moins qu'une vraie lampe.
 */
export function halo(beams = false): { mesh: THREE.Mesh; set: (color: string, k: number) => void } {
  const mat = new THREE.MeshBasicMaterial({
    map: haloMap(beams), transparent: true, depthWrite: false, fog: false,
    blending: THREE.CustomBlending, blendEquation: THREE.AddEquation, blendSrc: THREE.OneMinusDstColorFactor, blendDst: THREE.OneFactor,
  });
  const mesh = new THREE.Mesh(new THREE.PlaneGeometry(2, 2).rotateX(-Math.PI / 2), mat);
  mesh.renderOrder = 2;
  return { mesh, set: (color, k) => void mat.color.set(color).multiplyScalar(k) };
}

// ————————————————————————————————————— Formes placées (y = hauteur)
export const box = (w: number, h: number, d: number, x = 0, y = 0, z = 0, ry = 0): THREE.BufferGeometry =>
  new THREE.BoxGeometry(w, h, d).rotateY(ry).translate(x, y, z);
export const cyl = (r0: number, r1: number, h: number, x = 0, y = 0, z = 0, n = 20): THREE.BufferGeometry =>
  new THREE.CylinderGeometry(r0, r1, h, n).translate(x, y, z);
export const ball = (r: number, x = 0, y = 0, z = 0, sx = 1, sy = 1, sz = 1): THREE.BufferGeometry =>
  new THREE.SphereGeometry(r, r < 4.5 ? 8 : r < 11 ? 12 : 16, r < 4.5 ? 5 : r < 11 ? 8 : 10).scale(sx, sy, sz).translate(x, y, z);
export const cone = (r: number, h: number, x = 0, y = 0, z = 0, n = 8): THREE.BufferGeometry =>
  new THREE.ConeGeometry(r, h, n).translate(x, y, z);
export const ring = (r: number, t: number, x = 0, y = 0, z = 0): THREE.BufferGeometry =>
  new THREE.TorusGeometry(r, t, 8, 28).rotateX(Math.PI / 2).translate(x, y, z);

/** Barre posée entre deux points du plateau. */
export function bar(ax: number, az: number, bx: number, bz: number, w: number, h: number, y = 0, extra = 0): THREE.BufferGeometry {
  const len = Math.hypot(bx - ax, bz - az) + extra;
  return box(len, h, w, 0, 0, 0, -Math.atan2(bz - az, bx - ax)).translate((ax + bx) / 2, y + h / 2, (az + bz) / 2);
}

/** Dalle pleine : polygone du plateau (x, z) extrudé sur `h`. */
export function slab(pts: number[], h: number, y = 0, bevel = 0): THREE.BufferGeometry {
  const s = new THREE.Shape();
  for (let i = 0; i < pts.length; i += 2) i ? s.lineTo(pts[i]!, pts[i + 1]!) : s.moveTo(pts[0]!, pts[1]!);
  return new THREE.ExtrudeGeometry(s, { depth: h - bevel, bevelEnabled: bevel > 0, bevelSize: bevel, bevelThickness: bevel, bevelOffset: -bevel, bevelSegments: 2, curveSegments: 14 })
    .rotateX(Math.PI / 2)
    .translate(0, y + h - bevel, 0);
}
