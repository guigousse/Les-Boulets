/** Machinerie de l'ère vapeur : engrenages en marche, tuyauterie et soupapes autour du terrain. */
import * as THREE from 'three';
import type { LevelRuntime, RuntimeRoom } from '../game/level-runtime';
import { SideGate, Train, WallPipe } from '../game/entities';
import { Smoke } from './effects';
import { bake, ball, cyl, glass, ring } from './kit';
import type { Part } from './kit';
import { cog } from './kits';
import type { Style } from './style';

interface Wheel { x: number; y: number; z: number; /** Roue précédente, qu'elle engrène. */ from?: number }
const TEETH = 10;

/** Train d'engrenages identiques : deux appels de dessin pour tout le groupe. */
function gears(root: THREE.Group, r: number, h: number, color: string, hub: string, list: Wheel[]): (a: number) => void {
  if (!list.length) return () => {};
  const src = bake([[cog(r, TEETH, h, 0), color, 1], [cyl(r * 0.2, r * 0.24, h + 2, 0, h / 2 + 1, 0, 10), hub, 0.7]]);
  const sets = src.children.map((m) => {
    const q = m as THREE.Mesh;
    const i = new THREE.InstancedMesh(q.geometry, q.material, list.length);
    i.frustumCulled = false;
    i.receiveShadow = q.receiveShadow;
    root.add(i);
    return i;
  });
  const m = new THREE.Matrix4();
  return (a) => {
    const turn: number[] = [];
    list.forEach((w, i) => {
      const f = w.from === undefined ? null : list[w.from]!;
      // Une dent en face d'un creux : la roue menée tourne à l'envers, au bon cran.
      const q = f ? Math.atan2(f.z - w.z, w.x - f.x) : 0;
      turn.push(f ? 2 * q + Math.PI - Math.PI / TEETH - turn[w.from!]! : a + i);
      m.makeRotationY(turn[i]!).setPosition(w.x, w.y, w.z);
      for (const s of sets) s.setMatrixAt(i, m);
    });
    for (const s of sets) s.instanceMatrix.needsUpdate = true;
  };
}

/** Rayon du hublot de sol, sous lequel tournent les rouages. */
export const WELL = 112;

/** Rend l'animation de la salle. `corners` : grands coins de pierre libres. */
export function works(out: THREE.Group, room: RuntimeRoom, rt: LevelRuntime, st: Style, H: number, sides: { right: boolean; top: number; bottom: number; corner: boolean }[], deck: boolean): (time: number) => void {
  const p: Part[] = [];
  const wall: Wheel[] = [];
  const G = st.metal;
  // Ce qui traverse déjà les murs latéraux : conduits, tunnels, herses.
  const busy: [right: boolean, z: number, half: number][] = [[false, 284, 26], [true, 284, 26]];
  for (const e of rt.entities) {
    if (e.room !== room.index) continue;
    if (e instanceof WallPipe && (e.side === 'left' || e.side === 'right')) busy.push([e.side === 'right', e.y - room.originY, 32]);
    if (e instanceof SideGate) busy.push([e.side === 'right', e.y - room.originY, 58]);
    if (e instanceof Train) for (const y of [e.yTop, e.yBottom]) busy.push([false, y - room.originY, 42], [true, y - room.originY, 42]);
  }
  const free = (right: boolean, z: number, half: number): boolean => busy.every(([r, y, h]) => r !== right || Math.abs(y - z) > h + half);
  const puffs: { s: Smoke; at: number }[] = [];
  for (const { right, top, bottom, corner } of sides) {
    const X = (x: number): number => (right ? 400 - x : x);
    // Conduite de cuivre le long du mur, en tronçons bridés.
    const end = Math.min(bottom, 498) - 8;
    for (let z = Math.max(top, 74) + 6; z + 62 <= end; z += 62) {
      if (!free(right, z + 31, 31)) continue;
      p.push([cyl(4.4, 4.4, 62, 0, 0, 0, 7).rotateX(Math.PI / 2).translate(X(13), H + 7, z + 31), '#c8743a', 1]);
      for (const k of [2, 60]) p.push([cyl(6.6, 6.6, 4, 0, 0, 0, 8).rotateX(Math.PI / 2).translate(X(13), H + 7, z + k), G, 0.8]);
    }
    for (const z of [128, 206, 366, 444]) {
      if (z + 40 > end || z - 20 < top || !free(right, z + 12, 32)) continue;
      const i = wall.length;
      wall.push({ x: X(-7), y: H + 4, z }, { x: X(-7), y: H + 4, z: z + 26.6, from: i });
    }
    // Soupape qui souffle de temps à autre.
    const v = [170, 330, 410].find((z) => z < end && z > top && free(right, z, 12));
    if (v) {
      p.push([cyl(5, 6.5, 12, X(-6), H + 6, v, 10), '#8a3c20', 1], [cyl(7, 7, 3, X(-6), H + 13, v, 10), G, 0.8]);
      const s = new Smoke('steam', 8);
      s.root.position.set(X(-6), H + 14, v);
      s.root.rotation.z = Math.PI / 2;
      out.add(s.root);
      puffs.push({ s, at: v * 0.031 + (right ? 2.2 : 0) + room.index });
    }
    if (corner) {
      const i = wall.length;
      wall.push({ x: X(12), y: H + 10, z: 590 }, { x: X(38), y: H + 10, z: 596, from: i }, { x: X(67), y: H + 10, z: 672 }, { x: X(41.5), y: H + 10, z: 680, from: i + 2 });
      p.push([cyl(3.6, 3.6, 74, 0, 0, 0, 7).rotateX(Math.PI / 2).translate(X(2), H + 13, 646), '#c8743a', 0.9]);
      for (const z of [612, 646, 680]) p.push([cyl(5.6, 5.6, 4, 0, 0, 0, 8).rotateX(Math.PI / 2).translate(X(2), H + 13, z), G, 0.7]);
    }
  }
  const spinWall = gears(out, 15, 4, '#cf9038', '#7a3420', wall);
  let spinFloor: (a: number) => void = () => {};
  if (!deck) {
    // Rouages sous le verre, au centre du plancher.
    const at = (x: number, z: number, from?: number): Wheel => ({ x: 200 + x, y: 0.4, z: 270 + z, from });
    spinFloor = gears(out, 38, 1.6, '#9a6c4c', '#c08850', [at(-58, -30), at(4, -58, 0), at(46, -4, 1), at(4, 50, 2)]);
    const pane = new THREE.Mesh(new THREE.CircleGeometry(WELL, 40).rotateX(-Math.PI / 2).translate(200, 3.4, 270), glass('#7fb8cc', 0.2));
    pane.renderOrder = 1;
    out.add(pane);
    p.push([new THREE.TorusGeometry(WELL, 3, 6, 56).rotateX(Math.PI / 2).scale(1, 0.7, 1).translate(200, 2, 270), G, 0.8]);
    for (let i = 0; i < 16; i++) p.push([ball(2, 200 + Math.cos((i / 16) * 6.283) * WELL, 4.2, 270 + Math.sin((i / 16) * 6.283) * WELL), '#8a4a20', 0]);
  } else p.push([ring(WELL, 1.4, 200, 1, 270), G, 0]);
  out.add(bake(p));
  return (t) => {
    spinWall(t * 0.7);
    spinFloor(t * 0.28);
    for (const q of puffs) {
      const c = (t * 0.22 + q.at) % 1;
      q.s.set(c < 0.4 ? Math.sin((c / 0.4) * Math.PI) : 0, t, 62, 2, 9, 9, { y: 0, speed: 1 });
    }
  };
}
