/**
 * Volumes propres : les emprises au sol sont fusionnées et découpées entre
 * elles avant d'être mises en relief. Deux volumes ne partagent donc jamais le
 * même espace : ni encoche aux angles, ni surfaces qui scintillent.
 */
import * as THREE from 'three';
import ClipperLib from 'clipper-lib';
import { toCreasedNormals } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import type { Part } from './kit';

/** Contours en unités du plateau, à l'échelle entière de Clipper. */
export type Area = ClipperLib.Paths;
const S = 100;
const { ctUnion, ctDifference, ctIntersection } = ClipperLib.ClipType;
const SUBJECT = ClipperLib.PolyType.ptSubject;
const CLIP = ClipperLib.PolyType.ptClip;
const NZ = ClipperLib.PolyFillType.pftNonZero;

function run(type: ClipperLib.ClipType, a: Area, b: Area): Area {
  const c = new ClipperLib.Clipper();
  if (a.length) c.AddPaths(a, SUBJECT, true);
  if (b.length) c.AddPaths(b, CLIP, true);
  const out: Area = [];
  c.Execute(type, out, NZ, NZ);
  return ClipperLib.Clipper.CleanPolygons(out, 4).filter((p) => p.length > 2);
}
export const union = (...a: Area[]): Area => run(ctUnion, a.flat(), []);
export const minus = (a: Area, ...b: Area[]): Area => run(ctDifference, a, b.flat());
export const inter = (a: Area, b: Area): Area => run(ctIntersection, a, b);

/** Polygone [x, z, x, z…], quel que soit son sens. */
export function poly(pts: number[]): Area {
  const p: ClipperLib.Path = [];
  for (let i = 0; i < pts.length; i += 2) p.push({ X: Math.round(pts[i]! * S), Y: Math.round(pts[i + 1]! * S) });
  if (!ClipperLib.Clipper.Orientation(p)) p.reverse();
  return [p];
}
/** Contours d'un glyphe : les creux tournent à l'envers des pleins, on garde leur sens. */
export const fromRings = (rings: number[][]): Area =>
  union(rings.map((r) => Array.from({ length: r.length / 2 }, (_, i) => ({ X: Math.round(r[i * 2]! * S), Y: Math.round(r[i * 2 + 1]! * S) }))));
export const rect = (x0: number, z0: number, x1: number, z1: number): Area => poly([x0, z0, x1, z0, x1, z1, x0, z1]);
export function disc(x: number, z: number, r: number): Area {
  const p: number[] = [];
  for (let i = 0; i < 28; i++) p.push(x + Math.cos((i / 28) * 6.28319) * r, z + Math.sin((i / 28) * 6.28319) * r);
  return poly(p);
}

/** Traits épais aux bouts ronds, fondus en une seule emprise. */
export function strokes(segs: readonly (readonly [number, number, number, number])[], w: number): Area {
  const o = new ClipperLib.ClipperOffset(2, 6);
  for (const [ax, az, bx, bz] of segs)
    o.AddPath([{ X: Math.round(ax * S), Y: Math.round(az * S) }, { X: Math.round(bx * S), Y: Math.round(bz * S) }], ClipperLib.JoinType.jtRound, ClipperLib.EndType.etOpenRound);
  const out: Area = [];
  o.Execute(out, (w / 2) * S);
  return union(out);
}
/** Gonfle (ou rentre, si `d` < 0) une emprise. */
export function grow(a: Area, d: number): Area {
  const o = new ClipperLib.ClipperOffset(2, 6);
  o.AddPaths(a, d > 0 ? ClipperLib.JoinType.jtRound : ClipperLib.JoinType.jtMiter, ClipperLib.EndType.etClosedPolygon);
  const out: Area = [];
  o.Execute(out, d * S);
  return out;
}
export const move = (a: Area, dx: number, dz: number): Area => a.map((p) => p.map((v) => ({ X: v.X + Math.round(dx * S), Y: v.Y + Math.round(dz * S) })));

/** Surface, en unités² du plateau. */
export const areaOf = (a: Area): number => Math.abs(a.reduce((n, p) => n + ClipperLib.Clipper.Area(p), 0)) / (S * S);
/** Oublie les éclats laissés par une découpe. */
export const tidy = (a: Area, min = 30): Area => a.filter((p) => Math.abs(ClipperLib.Clipper.Area(p)) / (S * S) > min);

function shapes(a: Area): THREE.Shape[] {
  const c = new ClipperLib.Clipper();
  if (!a.length) return [];
  c.AddPaths(a, SUBJECT, true);
  const tree = new ClipperLib.PolyTree();
  c.Execute(ctUnion, tree, NZ, NZ);
  const pts = (p: ClipperLib.Path): THREE.Vector2[] => p.map((v) => new THREE.Vector2(v.X / S, v.Y / S));
  return ClipperLib.JS.PolyTreeToExPolygons(tree).map((e) => {
    const s = new THREE.Shape(pts(e.outer));
    s.holes = e.holes.map((h) => new THREE.Path(pts(h)));
    return s;
  });
}

function extrude(a: Area, h: number, y: number, bevel: number): THREE.BufferGeometry {
  const g = new THREE.ExtrudeGeometry(shapes(a), { depth: h - bevel, bevelEnabled: bevel > 0, bevelSize: bevel, bevelThickness: bevel, bevelOffset: -bevel, bevelSegments: 1 })
    .rotateX(Math.PI / 2)
    .translate(0, y + h - bevel, 0);
  return g;
}

/** Retire les faces verticales posées sur les lignes `cuts` : raccord invisible d'une salle à l'autre. */
function openAt(g: THREE.BufferGeometry, cuts: number[]): THREE.BufferGeometry {
  const n = g.index ? g.toNonIndexed() : g;
  const p = n.attributes.position!;
  const keep: number[] = [];
  for (let i = 0; i < p.count; i += 3) {
    const on = cuts.some((z) => [0, 1, 2].every((k) => Math.abs(p.getZ(i + k) - z) < 0.05));
    if (!on) for (let k = 0; k < 3; k++) keep.push(p.getX(i + k), p.getY(i + k), p.getZ(i + k));
  }
  return new THREE.BufferGeometry().setAttribute('position', new THREE.Float32BufferAttribute(keep, 3));
}

export interface SolidOptions {
  /** Hauteur du pied. */
  y?: number;
  bevel?: number;
  /** Épaisseur du contour à l'encre (0 = sans). */
  ink?: number;
  /** Bande de salle [z0, z1] : volume et contour y sont coupés net, sans trait au raccord. */
  clip?: [number, number];
}

/** Met une emprise en relief, avec un contour à l'encre d'épaisseur constante. */
export function solid(a: Area, h: number, color: string, o: SolidOptions = {}): Part {
  const { y = 0, bevel = 1.2, ink = 1.2, clip } = o;
  const band = clip && rect(-4000, clip[0], 4000, clip[1]);
  const foot = band ? inter(a, band) : a;
  // Le biseau du pied est enterré : la base reste nette au sol.
  const sink = y === 0 ? bevel : 0;
  const body = toCreasedNormals(extrude(foot, h + sink, y - sink, bevel), 0.6);
  let shell: THREE.BufferGeometry | undefined;
  if (ink > 0) {
    const fat = grow(a, ink);
    // Un cheveu au-dessus du sol : sinon le dessous du contour scintille avec lui.
    const lift = y === 0 ? 0.35 : 0;
    shell = extrude(band ? inter(fat, band) : fat, h + ink - lift, y + lift, 0);
    if (clip) shell = openAt(shell, clip);
  }
  return [body, color, 0, shell, y === 0 ? h : 0];
}
