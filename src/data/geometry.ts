/**
 * Coque standard d'une sous-zone : murs, coins arrondis, pentes vers les
 * flippers, lance-pierres, entonnoir de vidange, couloir d'entrée par le bas
 * et ouverture au plafond. Tout est exprimé en coordonnées locales de salle.
 *
 * Empilement vertical : le plancher d'une salle touche le plafond de la salle
 * du dessus. Une ouverture latérale au plafond (x ∈ [20, 60] ou [340, 380])
 * débouche dans le couloir latéral de la salle supérieure ; l'entonnoir sous
 * les flippers d'une salle supérieure débouche par un trou central dans le
 * plafond de la salle inférieure (même section seulement).
 *
 * Passage vers la section suivante : sur le côté, la salle de base du dessus
 * est symétrique (pentes et lance-pierres des deux côtés) ; son couloir
 * d'arrivée traverse la pente par une trappe qui se referme derrière le
 * boulet. Au centre, le boulet remonte par l'entonnoir, entre les flippers.
 */
import type { ExitSide, Side } from './types';

export const ROOM_W = 400;
export const ROOM_H = 700;
export const WALL_L = 20;
export const WALL_R = 380;
export const LANE_W = 40;
export const CEILING_Y = 20;
export const LANE_TOP = 480;
/** Sous cette ligne (locale), une bille dans la salle de base d'une section est perdue. */
export const DRAIN_Y = 672;
export const FLIPPER_Y = 610;
export const FLIPPER_LX = 122;
export const FLIPPER_RX = 278;
export const HOLE_X0 = 160;
export const HOLE_X1 = 240;
/** Le passage se referme quand le boulet remonte au-dessus de ces ordonnées (locales). */
export const PASSAGE_SIDE_SEAL = 470;
export const PASSAGE_CENTER_SEAL = 540;

/**
 * `door` : trappe d'un passage latéral (ouverte tant que le boulet n'est pas
 * passé) ; `lane` : parois du couloir d'arrivée d'un passage, sous la pente.
 */
export type ShellRole = 'wall' | 'sling' | 'dropGate' | 'exitGate' | 'door' | 'lane';

export interface ShellSegment {
  ax: number;
  ay: number;
  bx: number;
  by: number;
  role: ShellRole;
}

export interface Zone {
  x0: number;
  x1: number;
  y0: number;
  y1: number;
  /** Abscisse vers laquelle le courant recentre la bille. */
  cx: number;
}

export interface RoomShell {
  segments: ShellSegment[];
  flippers: { side: Side; x: number; y: number }[];
  /** Courant ascendant vers l'ouverture du plafond. */
  exitUpdraft: Zone | null;
  /** Courant ascendant dans le couloir d'entrée. */
  laneUpdraft: Zone | null;
  exitOpening: { x0: number; x1: number } | null;
  /** Arrivée depuis la section du dessous : côté et courant qui monte le boulet. */
  passage: { side: ExitSide; updraft: Zone } | null;
}

export interface ShellOptions {
  /** Couloir d'entrée depuis la salle inférieure (même section). */
  entry?: Side;
  /** Arrivée depuis la section inférieure, par un passage qui se referme. */
  passage?: ExitSide;
  /** Ouverture au plafond vers la salle supérieure. */
  exit?: ExitSide;
  /** La salle supérieure (même section) se vide dans celle-ci par le trou central. */
  dropHole?: boolean;
  /** L'ouverture du plafond est fermée par une porte (passage entre sections). */
  exitGated?: boolean;
}

const mirror = (s: ShellSegment): ShellSegment => ({
  ...s,
  ax: ROOM_W - s.ax,
  bx: ROOM_W - s.bx,
});

/** Côté gauche de la coque ; le côté droit est obtenu par symétrie. */
function halfShell(entry: boolean, exit: boolean, exitGated: boolean, passage = false): ShellSegment[] {
  const s: ShellSegment[] = [];
  const add = (ax: number, ay: number, bx: number, by: number, role: ShellRole = 'wall') =>
    s.push({ ax, ay, bx, by, role });

  const wallBottom = entry ? ROOM_H : 500;
  if (exit) {
    add(WALL_L, 0, WALL_L, wallBottom);
    add(WALL_L + LANE_W, 0, WALL_L + LANE_W, CEILING_Y);
    if (exitGated) add(WALL_L, CEILING_Y, WALL_L + LANE_W, CEILING_Y, 'exitGate');
  } else {
    // Coin arrondi (quart de cercle de rayon 50).
    const r = 50;
    const cx = WALL_L + r;
    const cy = CEILING_Y + r;
    const steps = 5;
    for (let i = 0; i < steps; i++) {
      const a0 = Math.PI + (i / steps) * (Math.PI / 2);
      const a1 = Math.PI + ((i + 1) / steps) * (Math.PI / 2);
      add(cx + Math.cos(a0) * r, cy + Math.sin(a0) * r, cx + Math.cos(a1) * r, cy + Math.sin(a1) * r);
    }
    add(WALL_L, cy, WALL_L, wallBottom);
  }

  if (entry) {
    add(WALL_L + LANE_W, LANE_TOP, WALL_L + LANE_W, ROOM_H);
    add(WALL_L + LANE_W, 525, 112, 600);
  } else if (passage) {
    // La pente est coupée par la trappe du couloir d'arrivée.
    add(WALL_L, 500, WALL_L + LANE_W, PASSAGE_Y, 'door');
    add(WALL_L + LANE_W, PASSAGE_Y, 112, 600);
    add(WALL_L, wallBottom, WALL_L, ROOM_H, 'lane');
    add(WALL_L + LANE_W, PASSAGE_Y, WALL_L + LANE_W, ROOM_H, 'lane');
    add(62, 410, 62, 492);
    add(62, 492, 98, 522);
    add(62, 410, 98, 522, 'sling');
  } else {
    add(WALL_L, 500, 112, 600);
    // Lance-pierre : face intérieure qui frappe, faces extérieures neutres.
    add(62, 410, 62, 492);
    add(62, 492, 98, 522);
    add(62, 410, 98, 522, 'sling');
  }
  // Entonnoir de vidange sous le flipper.
  add(112, 622, HOLE_X0 + 5, ROOM_H);
  return s;
}

/** Ordonnée locale où la paroi intérieure du couloir d'arrivée rejoint la pente. */
export const PASSAGE_Y = 500 + (LANE_W / (112 - WALL_L)) * 100;

export function buildShell(opts: ShellOptions): RoomShell {
  const left = halfShell(opts.entry === 'left', opts.exit === 'left', !!opts.exitGated, opts.passage === 'left');
  const right = halfShell(opts.entry === 'right', opts.exit === 'right', !!opts.exitGated, opts.passage === 'right').map(mirror);
  const segments = [...left, ...right];

  // Plafond : reconstruit d'un seul tenant, avec trou central éventuel.
  const xL = opts.exit === 'left' ? WALL_L + LANE_W : WALL_L + 50;
  const xR = opts.exit === 'right' ? WALL_R - LANE_W : WALL_R - 50;
  if (opts.exit === 'center') {
    // Passage central vers la section du dessus, fermé par une porte.
    segments.push({ ax: xL, ay: CEILING_Y, bx: HOLE_X0, by: CEILING_Y, role: 'wall' });
    segments.push({ ax: HOLE_X1, ay: CEILING_Y, bx: xR, by: CEILING_Y, role: 'wall' });
    segments.push({ ax: HOLE_X0, ay: CEILING_Y, bx: HOLE_X1, by: CEILING_Y, role: 'exitGate' });
    segments.push({ ax: HOLE_X0, ay: 0, bx: HOLE_X0, by: CEILING_Y, role: 'wall' });
    segments.push({ ax: HOLE_X1, ay: 0, bx: HOLE_X1, by: CEILING_Y, role: 'wall' });
  } else if (opts.dropHole) {
    segments.push({ ax: xL, ay: CEILING_Y, bx: HOLE_X0, by: CEILING_Y, role: 'wall' });
    segments.push({ ax: HOLE_X1, ay: CEILING_Y, bx: xR, by: CEILING_Y, role: 'wall' });
    segments.push({ ax: HOLE_X0, ay: CEILING_Y, bx: HOLE_X1, by: CEILING_Y, role: 'dropGate' });
    segments.push({ ax: HOLE_X0, ay: 0, bx: HOLE_X0, by: CEILING_Y, role: 'wall' });
    segments.push({ ax: HOLE_X1, ay: 0, bx: HOLE_X1, by: CEILING_Y, role: 'wall' });
  } else {
    segments.push({ ax: xL, ay: CEILING_Y, bx: xR, by: CEILING_Y, role: 'wall' });
  }

  const zoneFor = (side: Side, y0: number, y1: number, wide: number): Zone =>
    side === 'left'
      ? { x0: WALL_L - 5, x1: WALL_L + LANE_W + wide, y0, y1, cx: WALL_L + LANE_W / 2 }
      : { x0: WALL_R - LANE_W - wide, x1: WALL_R + 5, y0, y1, cx: WALL_R - LANE_W / 2 };

  return {
    segments,
    flippers: [
      { side: 'left', x: FLIPPER_LX, y: FLIPPER_Y },
      { side: 'right', x: FLIPPER_RX, y: FLIPPER_Y },
    ],
    exitUpdraft: !opts.exit
      ? null
      : opts.exit === 'center'
        ? { x0: HOLE_X0 - 10, x1: HOLE_X1 + 10, y0: -10, y1: 250, cx: ROOM_W / 2 }
        : zoneFor(opts.exit, -10, 250, 45),
    laneUpdraft: opts.entry ? zoneFor(opts.entry, LANE_TOP - 10, ROOM_H + 10, 0) : null,
    exitOpening: !opts.exit
      ? null
      : opts.exit === 'center'
        ? { x0: HOLE_X0, x1: HOLE_X1 }
        : opts.exit === 'left'
          ? { x0: WALL_L, x1: WALL_L + LANE_W }
          : { x0: WALL_R - LANE_W, x1: WALL_R },
    passage: !opts.passage
      ? null
      : {
          side: opts.passage,
          // Au centre, le courant porte le boulet par l'entonnoir, entre les flippers.
          updraft:
            opts.passage === 'center'
              ? { x0: HOLE_X0 + 5, x1: HOLE_X1 - 5, y0: PASSAGE_CENTER_SEAL - 10, y1: ROOM_H + 10, cx: ROOM_W / 2 }
              : zoneFor(opts.passage, LANE_TOP - 10, ROOM_H + 10, 0),
        },
  };
}
