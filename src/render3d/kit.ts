/**
 * Boîte à outils cartoon : matériaux « toon » à aplats, contours à l'encre
 * (coque inversée) et fusion de formes simples en un seul maillage coloré.
 */
import * as THREE from 'three';
import { mergeGeometries, mergeVertices } from 'three/examples/jsm/utils/BufferGeometryUtils.js';

export const INK = '#2a1408';

/** Dégradé à trois tons : c'est lui qui donne les aplats de dessin animé. */
const ramp = new THREE.DataTexture(new Uint8Array([120, 120, 190, 255, 255]), 5, 1, THREE.RedFormat);
ramp.minFilter = ramp.magFilter = THREE.NearestFilter;
ramp.needsUpdate = true;

export const toon = (o: THREE.MeshToonMaterialParameters = {}): THREE.MeshToonMaterial =>
  new THREE.MeshToonMaterial({ gradientMap: ramp, vertexColors: true, ...o });

export const inkMat = new THREE.MeshBasicMaterial({ color: INK, side: THREE.BackSide });
const sharedToon = toon();

/** Une forme, sa couleur et l'épaisseur de son contour (0 = sans). */
export type Part = [geo: THREE.BufferGeometry, color: string, ink?: number];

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
  for (const [geo, color, ink = 1.5] of parts) {
    const g = plain(geo);
    const n = g.attributes.position!.count;
    c.set(color);
    const col = new Float32Array(n * 3);
    for (let i = 0; i < n; i++) c.toArray(col, i * 3);
    g.setAttribute('color', new THREE.BufferAttribute(col, 3));
    fills.push(g);
    if (ink > 0) inks.push(hull(g, ink));
  }
  const out = new THREE.Group();
  const mesh = new THREE.Mesh(mergeGeometries(fills), own ? toon() : sharedToon);
  mesh.castShadow = mesh.receiveShadow = true;
  out.add(mesh);
  if (inks.length) out.add(new THREE.Mesh(mergeGeometries(inks), inkMat));
  return out;
}

/** Fait briller un objet créé avec `own`. */
export function glow(g: THREE.Object3D, color: string, k: number): void {
  const m = (g.children[0] as THREE.Mesh | undefined)?.material;
  if (m instanceof THREE.MeshToonMaterial) m.emissive.set(color).multiplyScalar(k);
}

export function dispose(o: THREE.Object3D): void {
  o.traverse((m) => {
    if (!(m instanceof THREE.Mesh)) return;
    m.geometry.dispose();
    const mat = m.material as THREE.MeshBasicMaterial;
    if (mat === (inkMat as THREE.Material) || (mat as THREE.Material) === sharedToon) return;
    mat.map?.dispose();
    mat.dispose();
  });
}

// ————————————————————————————————————— Formes placées (y = hauteur)
export const box = (w: number, h: number, d: number, x = 0, y = 0, z = 0, ry = 0): THREE.BufferGeometry =>
  new THREE.BoxGeometry(w, h, d).rotateY(ry).translate(x, y, z);
export const cyl = (r0: number, r1: number, h: number, x = 0, y = 0, z = 0, n = 20): THREE.BufferGeometry =>
  new THREE.CylinderGeometry(r0, r1, h, n).translate(x, y, z);
export const ball = (r: number, x = 0, y = 0, z = 0, sx = 1, sy = 1, sz = 1): THREE.BufferGeometry =>
  new THREE.SphereGeometry(r, 18, 12).scale(sx, sy, sz).translate(x, y, z);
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
