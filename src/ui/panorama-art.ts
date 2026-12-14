/**
 * Illustrations du panorama de l'aventure : une salle par lieu (le Repaire,
 * puis une par ère), vue de face et peinte en SVG dans un repère 400 × 800.
 *
 * Chaque salle : un mur du fond avec, au centre, le portail sur ses marches
 * (peint sur un calque à part, voir `portalSvg`, pour l'animer), deux piliers,
 * et de chaque côté une porte qui laisse voir la salle voisine (ses couleurs,
 * sa lumière, un motif). Devant : un sol dallé en perspective où roule le
 * boulet, un rebord sculpté et quelques éléments de premier plan.
 */

export const ART_W = 400;
export const ART_H = 800;

/** Lignes du décor communes à toutes les salles. */
const FLOOR_Y0 = 612; // pied du mur du fond
const FLOOR_Y1 = 724; // bord avant du sol
const VP: [number, number] = [200, 340]; // point de fuite
const DOOR = { l: [14, 76] as const, r: [324, 386] as const, top: 400 };
const PILLAR = { l: [78, 112] as const, r: [288, 322] as const, top: 160 };

type Pt = [number, number];
const n = (v: number) => +v.toFixed(1);
/** Un élément tiré au hasard. */
const pick = <T,>(list: readonly T[], r: () => number): T => list[Math.floor(r() * list.length)]!;

function rnd(seed: number): () => number {
  let s = seed;
  return () => (s = (s * 9301 + 49297) % 233280) / 233280;
}

const rect = (x: number, y: number, w: number, h: number, fill: string, extra = ''): string =>
  `<rect x="${n(x)}" y="${n(y)}" width="${n(w)}" height="${n(h)}" fill="${fill}" ${extra}/>`;
const poly = (pts: Pt[], fill: string, extra = ''): string =>
  `<path d="M${pts.map(([x, y]) => `${n(x)} ${n(y)}`).join('L')}Z" fill="${fill}" ${extra}/>`;

function lin(id: string, stops: [number, string, number?][], x2 = 0, y2 = 1): string {
  return `<linearGradient id="${id}" x1="0" y1="0" x2="${x2}" y2="${y2}">${stops
    .map(([o, c, a]) => `<stop offset="${o}" stop-color="${c}" stop-opacity="${a ?? 1}"/>`)
    .join('')}</linearGradient>`;
}
function rad(id: string, stops: [number, string, number?][]): string {
  return `<radialGradient id="${id}">${stops.map(([o, c, a]) => `<stop offset="${o}" stop-color="${c}" stop-opacity="${a ?? 1}"/>`).join('')}</radialGradient>`;
}

/** Arche en plein cintre : `top` est le sommet. */
function archD(x0: number, x1: number, top: number, bottom: number): string {
  const r = (x1 - x0) / 2;
  return `M${n(x0)} ${n(bottom)}V${n(top + r)}A${n(r)} ${n(r)} 0 0 1 ${n(x1)} ${n(top + r)}V${n(bottom)}Z`;
}
/** Arche brisée (gothique) : `top` est la pointe. */
function pointedD(x0: number, x1: number, top: number, bottom: number): string {
  const w = x1 - x0;
  const s = top + w * 0.866;
  return `M${n(x0)} ${n(bottom)}V${n(s)}A${n(w)} ${n(w)} 0 0 1 ${n((x0 + x1) / 2)} ${n(top)}A${n(w)} ${n(w)} 0 0 1 ${n(x1)} ${n(s)}V${n(bottom)}Z`;
}
/** Porte rectangulaire aux coins coupés (vapeur, futur). */
function chamferD(x0: number, x1: number, top: number, bottom: number, c = 14): string {
  return `M${x0} ${bottom}V${top + c}L${x0 + c} ${top}H${x1 - c}L${x1} ${top + c}V${bottom}Z`;
}

/** Appareil de pierres (ou de plaques) : briques décalées, teintes variées. */
function masonry(
  x: number,
  y: number,
  w: number,
  h: number,
  o: { row: number; brick: number; base: string; mortar: string; tones?: string[]; seed: number; op?: number; width?: number },
): string {
  const r = rnd(o.seed);
  let s = rect(x, y, w, h, o.base);
  let j = '';
  for (let yy = y, row = 0; yy < y + h - 0.5; yy += o.row, row++) {
    const y1 = Math.min(y + h, yy + o.row);
    if (yy > y) j += `M${n(x)} ${n(yy)}H${n(x + w)}`;
    for (let xx = x - (row % 2 ? o.brick / 2 : 0); xx < x + w; xx += o.brick) {
      const x0 = Math.max(x, xx);
      const x1 = Math.min(x + w, xx + o.brick);
      if (o.tones && r() < 0.5 && x1 - x0 > 4)
        s += rect(x0 + 1, yy + 1, x1 - x0 - 2, y1 - yy - 2, pick(o.tones, r), `opacity="${(0.25 + r() * 0.5).toFixed(2)}"`);
      if (xx > x) j += `M${n(xx)} ${n(yy)}V${n(y1)}`;
    }
  }
  return s + `<path d="${j}" stroke="${o.mortar}" stroke-width="${o.width ?? 2}" fill="none" opacity="${o.op ?? 0.85}"/>`;
}

/** Abscisse, à la hauteur y du sol, d'une ligne qui part du pied du mur en xb. */
const a0 = (l: number[], k: number) => l[k]!;
const fx = (xb: number, y: number) => VP[0] + ((xb - VP[0]) * (y - VP[1])) / (FLOOR_Y0 - VP[1]);

/** Sol dallé en perspective, du pied du mur au rebord. */
function floor(o: { base: string; line: string; tones: string[]; seed: number; cols?: number; rows?: number; op?: number }): string {
  const r = rnd(o.seed);
  const cols = o.cols ?? 7;
  const rows = o.rows ?? 5;
  const ys: number[] = [];
  for (let k = 0; k <= rows; k++) ys.push(FLOOR_Y0 + (FLOOR_Y1 - FLOOR_Y0) * Math.pow(k / rows, 1.35));
  const step = 400 / cols;
  let s = rect(0, FLOOR_Y0, 400, FLOOR_Y1 - FLOOR_Y0, o.base);
  let d = '';
  for (let k = 0; k < rows; k++) {
    const off = k % 2 ? step / 2 : 0;
    for (let xb = -400 - off; xb < 800; xb += step) {
      const a = ys[k]!;
      const b = ys[k + 1]!;
      const pts: Pt[] = [
        [fx(xb, a), a],
        [fx(xb + step, a), a],
        [fx(xb + step, b), b],
        [fx(xb, b), b],
      ];
      if (fx(xb + step, a) < 0 || fx(xb, a) > 400) continue;
      if (r() < 0.55) s += poly(pts, pick(o.tones, r), `opacity="${(0.3 + r() * 0.5).toFixed(2)}"`);
      d += `M${n(fx(xb, a))} ${n(a)}L${n(fx(xb, b))} ${n(b)}`;
    }
    d += `M0 ${n(a0(ys, k))}H400`;
  }
  return `${s}<path d="${d}" stroke="${o.line}" stroke-width="2" opacity="${o.op ?? 0.7}" fill="none"/>
    <rect x="0" y="${FLOOR_Y0}" width="400" height="${FLOOR_Y1 - FLOOR_Y0}" fill="url(#floorShade)"/>`;
}

/** Ombres et lumières communes : ombre au pied du mur, vignettage. */
function commonDefs(glow: string): string {
  return `${lin('floorShade', [[0, '#000', 0.35], [0.25, '#000', 0], [1, '#000', 0.25]])}
    ${rad('vig', [[0.55, '#000', 0], [1, '#000', 0.55]])}
    ${rad('fireGlow', [[0, '#ffd45c', 0.75], [0.5, '#ff8a2a', 0.3], [1, '#ff8a2a', 0]])}
    ${rad('portalBed', [[0, glow, 0.55], [1, glow, 0]])}
    ${lin('ledgeShade', [[0, '#fff', 0.18], [0.12, '#fff', 0], [1, '#000', 0.45]])}`;
}
const vignette = () => `<ellipse cx="200" cy="470" rx="330" ry="520" fill="url(#vig)"/>`;
/** Halo du portail, sur le mur du fond (lisible même portail fermé). */
const portalBed = (cy = 460) => `<ellipse cx="200" cy="${cy}" rx="150" ry="170" fill="url(#portalBed)"/>`;

/** Flamme animée, posée en (x, y) (y = base). */
function fire(x: number, y: number, s = 1): string {
  return `<g transform="translate(${n(x)} ${n(y)}) scale(${s})">
    <ellipse cx="0" cy="-14" rx="34" ry="34" fill="url(#fireGlow)"/>
    <g class="flick"><path d="M-11 0C-16 -14 -6 -22 -3 -38C2 -24 8 -30 9 -20C15 -12 12 -4 11 0Z" fill="#ff7a22"/>
    <path d="M-6 0C-8 -9 -2 -15 0 -24C4 -15 7 -9 6 0Z" fill="#ffe07a"/></g></g>`;
}
/** Torche murale. */
function torch(x: number, y: number, metal = '#3a2a1c'): string {
  return `<path d="M${x - 3} ${y} l-2 26 h10 l-2 -26z" fill="${metal}"/>
    <path d="M${x - 10} ${y - 2} h20 l-4 10 h-12z" fill="#6a4a2a" stroke="${metal}" stroke-width="2"/>
    ${fire(x, y - 2, 0.75)}`;
}
/** Brasero sur son socle. */
function brazier(x: number, y: number, stone: string, rim: string): string {
  return `${rect(x - 16, y - 34, 32, 34, stone)}${rect(x - 20, y - 38, 40, 6, rim)}${rect(x - 16, y - 6, 32, 6, '#000', 'opacity=".25"')}
    <path d="M${x - 24} ${y - 52} h48 q-4 16 -24 16 q-20 0 -24 -16z" fill="${rim}" stroke="#3a2410" stroke-width="2"/>
    ${fire(x, y - 50, 1)}`;
}

function leaf(x: number, y: number, len: number, angle: number, fill: string, vein = '#0e3016'): string {
  return `<g transform="translate(${n(x)} ${n(y)}) rotate(${n(angle)})"><path d="M0 0C${n(len * 0.3)} ${n(-len * 0.3)} ${n(len * 0.75)} ${n(-len * 0.24)} ${n(len)} 0C${n(len * 0.75)} ${n(len * 0.24)} ${n(len * 0.3)} ${n(len * 0.3)} 0 0Z" fill="${fill}"/><path d="M0 0L${n(len * 0.92)} 0" stroke="${vein}" stroke-width="2" opacity=".45"/></g>`;
}
/** Liane qui pend de (x, y), avec ses feuilles. */
function vine(x: number, y: number, len: number, seed: number, sway = 14): string {
  const r = rnd(seed);
  let d = `M${x} ${y}`;
  let leaves = '';
  const seg = 5;
  for (let i = 1; i <= seg; i++) {
    const yy = y + (len * i) / seg;
    const xx = x + (i % 2 ? sway : -sway) * (0.5 + r() * 0.5);
    d += `Q${n(xx)} ${n(yy - len / seg / 2)} ${n(x + (r() - 0.5) * 6)} ${n(yy)}`;
    leaves += leaf(x, yy - 6, 14 + r() * 8, r() < 0.5 ? 20 + r() * 40 : 120 + r() * 40, r() < 0.5 ? '#2f7a34' : '#3f9a40');
  }
  return `<path d="${d}" stroke="#2a5a24" stroke-width="3" fill="none"/>${leaves}`;
}

function rays(x: number, y: number, spread: number, len: number, color: string, op: number): string {
  return `<path d="M${x - 30} ${y}L${x - spread} ${y + len}L${x + spread * 0.2} ${y + len}Z M${x + 10} ${y}L${x + spread * 0.5} ${y + len}L${x + spread * 1.1} ${y + len}Z" fill="${color}" opacity="${op}" style="mix-blend-mode:screen"/>`;
}

function gear(cx: number, cy: number, r: number, teeth: number, fill: string, hole = '#2a1a10', cls = ''): string {
  let d = '';
  for (let i = 0; i < teeth * 2; i++) {
    const a = (i / (teeth * 2)) * Math.PI * 2;
    const rr = i % 2 ? r : r * 1.16;
    const a2 = a + Math.PI / teeth;
    d += `${i ? 'L' : 'M'}${n(cx + Math.cos(a) * rr)} ${n(cy + Math.sin(a) * rr)}L${n(cx + Math.cos(a2) * rr)} ${n(cy + Math.sin(a2) * rr)}`;
  }
  return `<g class="${cls}"><path d="${d}Z" fill="${fill}" stroke="#2a1a10" stroke-width="2"/><circle cx="${cx}" cy="${cy}" r="${n(r * 0.72)}" fill="none" stroke="#000" stroke-opacity=".2" stroke-width="${n(r * 0.12)}"/><circle cx="${cx}" cy="${cy}" r="${n(r * 0.3)}" fill="${hole}"/></g>`;
}

/** Motif « grecque » (frise aztèque) sur une bande. */
function greekKey(x: number, y: number, w: number, h: number, fill: string, line: string): string {
  let d = '';
  const s = h;
  for (let xx = x + 2; xx + s <= x + w; xx += s + 2) {
    const a = s * 0.2;
    d += `M${n(xx)} ${n(y + h - a)}V${n(y + a)}H${n(xx + s - a)}V${n(y + h - a * 2)}H${n(xx + a * 2)}V${n(y + a * 2.6)}H${n(xx + s - a * 2.4)}`;
  }
  return rect(x, y, w, h, fill) + `<path d="${d}" stroke="${line}" stroke-width="${n(h * 0.13)}" fill="none"/>`;
}

// ————————————————————————————————————— Lieux et palettes

/** Couleurs de chaque lieu, aussi utilisées pour l'apercevoir par une porte voisine. */
const PAL: Record<string, { wall: string; deep: string; glow: string; floor: string }> = {
  repaire: { wall: '#7a4e2e', deep: '#3a2010', glow: '#ffb060', floor: '#6a4428' },
  aztec: { wall: '#7d7a5e', deep: '#2e3a22', glow: '#8ad8ff', floor: '#8a8466' },
  egypt: { wall: '#d6ac6a', deep: '#8a6030', glow: '#ffd86a', floor: '#e0bc80' },
  medieval: { wall: '#5e6270', deep: '#24262e', glow: '#c27cff', floor: '#6a6c76' },
  steam: { wall: '#6a4a32', deep: '#2a1a10', glow: '#ffa24a', floor: '#4a3a2e' },
  future: { wall: '#1e2448', deep: '#0a0c1e', glow: '#7a8cff', floor: '#2a3050' },
};

/** Petit motif de la salle voisine, aperçu au fond du passage (base en (x, y)). */
function motif(place: string, x: number, y: number): string {
  switch (place) {
    case 'repaire':
      return `${rect(x - 10, y - 18, 20, 18, '#3a2010')}<path d="M${x - 6} ${y}q6 -18 12 0z" fill="#ffb040"/>`;
    case 'aztec':
      return `${leaf(x - 2, y - 4, 22, -150, '#3f9a40')}${leaf(x + 2, y - 4, 22, -30, '#2f7a34')}${leaf(x, y - 6, 20, -90, '#4fae48')}`;
    case 'egypt':
      return `${poly([[x - 5, y], [x - 3, y - 34], [x, y - 40], [x + 3, y - 34], [x + 5, y]], '#c8944a')}<path d="M${x - 16} ${y}q16 -10 32 0z" fill="#f2d090"/>`;
    case 'medieval':
      return `${rect(x - 6, y - 40, 12, 26, '#b03030')}<path d="M${x - 6} ${y - 14}l6 -6 6 6z" fill="#b03030"/>${rect(x - 1, y - 14, 2, 14, '#2a2a30')}`;
    case 'steam':
      return gear(x, y - 18, 12, 8, '#c27a3a');
    case 'future':
      return `${rect(x - 12, y - 36, 3, 34, '#3ef0e8')}${rect(x + 9, y - 36, 3, 34, '#ff4fd8')}${rect(x - 8, y - 4, 16, 2, '#3ef0e8')}`;
  }
  return '';
}

/**
 * Porte latérale ouverte sur la salle voisine. `shape` donne la découpe,
 * `frame` l'encadrement (couleur de la salle où l'on est).
 */
function sideDoor(side: 'l' | 'r', neighbour: string, shape: 'arch' | 'pointed' | 'chamfer', frame: string, jamb: string, uid: string): string {
  const [x0, x1] = DOOR[side];
  const top = DOOR.top;
  const bottom = FLOOR_Y0;
  const d = shape === 'arch' ? archD(x0, x1, top, bottom) : shape === 'pointed' ? pointedD(x0, x1, top - 6, bottom) : chamferD(x0, x1, top + 10, bottom);
  const p = PAL[neighbour]!;
  const out = side === 'l' ? -1 : 1; // vers l'extérieur de l'écran
  const cx = (x0 + x1) / 2 + out * 8;
  // Le passage s'enfonce vers la salle voisine : on voit son mur intérieur côté salle.
  const inner = side === 'l' ? x1 : x0;
  const jambPts: Pt[] = [
    [inner, top + 10],
    [inner, bottom],
    [inner + out * 16, bottom - 14],
    [inner + out * 16, top + 30],
  ];
  return `<defs>${lin(`${uid}v`, [[0, p.deep], [0.55, p.wall], [1, p.floor]])}${rad(`${uid}g`, [[0, '#fff', 0.9], [0.35, p.glow, 0.85], [1, p.glow, 0]])}<clipPath id="${uid}c"><path d="${d}"/></clipPath></defs>
    <g clip-path="url(#${uid}c)">
      <rect x="${x0}" y="${top - 10}" width="${x1 - x0}" height="${bottom - top + 10}" fill="url(#${uid}v)"/>
      <ellipse cx="${cx}" cy="${bottom - 50}" rx="38" ry="70" fill="url(#${uid}g)"/>
      <path d="${archD(cx - 13, cx + 13, bottom - 86, bottom - 16)}" fill="${p.glow}" opacity=".55"/>
      ${motif(neighbour, cx, bottom - 18)}
      ${poly([[x0, bottom], [x1, bottom], [cx + 18, bottom - 18], [cx - 18, bottom - 18]], p.floor, 'opacity=".9"')}
      ${poly(jambPts, jamb)}
      <rect x="${x0}" y="${top - 10}" width="${x1 - x0}" height="${bottom - top + 10}" fill="#000" opacity=".12"/>
    </g>
    <path d="${d}" fill="none" stroke="${frame}" stroke-width="9" stroke-linejoin="round"/>
    <path d="${d}" fill="none" stroke="#000" stroke-opacity=".35" stroke-width="2"/>
    <ellipse cx="${(x0 + x1) / 2}" cy="${bottom + 14}" rx="48" ry="12" fill="${p.glow}" opacity=".22"/>`;
}

/** Marches sous le portail. */
function steps(c: { top: string; face: string; line: string }, y0 = 588): string {
  let s = '';
  const ws = [136, 162, 190];
  for (let i = 0; i < 3; i++) {
    const y = y0 + i * 9.5;
    const w = ws[i]!;
    s += rect(200 - w / 2, y, w, 4, c.top) + rect(200 - w / 2, y + 4, w, 6, c.face) + `<path d="M${200 - w / 2} ${y}H${200 + w / 2}" stroke="${c.line}" stroke-width="1.5"/>`;
  }
  return s + rect(110, y0 + 28.5, 180, 6, '#000', 'opacity=".22"');
}

/** Rebord avant de la salle, avec sa frise. */
function ledge(fill: string, band: string): string {
  return `${rect(0, FLOOR_Y1, 400, 800 - FLOOR_Y1, fill)}${band}<rect x="0" y="${FLOOR_Y1}" width="400" height="${800 - FLOOR_Y1}" fill="url(#ledgeShade)"/>
    ${rect(0, FLOOR_Y1, 400, 3, '#fff', 'opacity=".25"')}`;
}

// ————————————————————————————————————— Le Repaire
function repaire(): string {
  let planks = '';
  for (let x = 0; x < 400; x += 32) planks += rect(x, 0, 30, FLOOR_Y0, x % 64 ? '#74492a' : '#7e5230') + rect(x + 30, 0, 2, FLOOR_Y0, '#3a2010');
  const r = rnd(12);
  let knots = '';
  for (let i = 0; i < 22; i++) knots += `<ellipse cx="${n(r() * 400)}" cy="${n(r() * 600)}" rx="3" ry="6" fill="#4a2a14" opacity=".5"/>`;
  return `<defs>${commonDefs('#ffb060')}${lin('night', [[0, '#141c48'], [1, '#3a3a7a']])}${rad('lamp', [[0, '#ffe0a0', 0.8], [1, '#ffb060', 0]])}</defs>
    ${planks}${knots}
    ${[124, 330].map((y) => rect(0, y, 400, 22, '#4a2a14') + rect(0, y + 22, 400, 4, '#000', 'opacity=".25"')).join('')}
    <g>
      <circle cx="200" cy="200" r="52" fill="#3a2010"/><circle cx="200" cy="200" r="44" fill="url(#night)"/>
      <circle cx="214" cy="182" r="10" fill="#f4f0d0"/><circle cx="219" cy="178" r="9" fill="#2a2e60"/>
      ${[[180, 184], [190, 218], [222, 216], [172, 206], [206, 230]].map(([x, y]) => `<circle cx="${x}" cy="${y}" r="1.6" fill="#fff"/>`).join('')}
      <rect x="198" y="156" width="4" height="88" fill="#3a2010"/><rect x="156" y="198" width="88" height="4" fill="#3a2010"/>
    </g>
    ${rect(PILLAR.l[0], 0, 34, FLOOR_Y0, '#5a3418')}${rect(PILLAR.r[0], 0, 34, FLOOR_Y0, '#5a3418')}
    ${rect(PILLAR.l[1] - 6, 0, 6, FLOOR_Y0, '#000', 'opacity=".2"')}${rect(PILLAR.r[0], 0, 6, FLOOR_Y0, '#000', 'opacity=".2"')}
    ${sideDoor('l', 'future', 'arch', '#5a3418', '#4a2a14', 'dl')}
    ${sideDoor('r', 'aztec', 'arch', '#5a3418', '#4a2a14', 'dr')}
    ${torch(PILLAR.l[0] + 17, 420)}${torch(PILLAR.r[0] + 17, 420)}
    <path d="M200 0 V80" stroke="#2a1a10" stroke-width="2"/>
    <ellipse cx="200" cy="100" rx="60" ry="50" fill="url(#lamp)"/>
    <path d="M188 80 h24 l6 26 h-36z" fill="#d9a84a" stroke="#3a2010" stroke-width="2"/><rect x="192" y="88" width="16" height="14" fill="#ffe08a"/>
    ${floor({ base: '#6a4428', line: '#3a2010', tones: ['#7a5030', '#5a3820'], seed: 4, cols: 9, rows: 4 })}
    <ellipse cx="200" cy="676" rx="120" ry="30" fill="#8a2a24"/><ellipse cx="200" cy="676" rx="104" ry="23" fill="none" stroke="#e0a92e" stroke-width="3" stroke-dasharray="6 5"/>
    ${ledge('#5a3418', `${rect(0, 740, 400, 10, '#3a2010')}`)}
    <g transform="translate(372 700)">${rect(-22, -8, 44, 40, '#a8503a')}${rect(-26, -14, 52, 8, '#c86a4a')}
      ${leaf(0, -14, 46, -100, '#2f7a34')}${leaf(0, -14, 40, -140, '#3f9a40')}${leaf(0, -14, 40, -50, '#3f9a40')}${leaf(0, -14, 34, -170, '#2f7a34')}</g>
    ${vignette()}`;
}

/** Armoire du Repaire (le Vestiaire), dans l'alcôve de gauche. */
export function wardrobeArt(): string {
  return `<g>
    <rect x="8" y="384" width="82" height="14" rx="3" fill="#3a2010"/>
    <rect x="12" y="396" width="74" height="214" rx="5" fill="#8a5430" stroke="#2a1608" stroke-width="4"/>
    <rect x="18" y="404" width="29" height="196" rx="3" fill="#9a6236" stroke="#2a1608" stroke-width="3"/>
    <rect x="51" y="404" width="29" height="196" rx="3" fill="#9a6236" stroke="#2a1608" stroke-width="3"/>
    <circle cx="44" cy="500" r="3.5" fill="#ffd45c"/><circle cx="54" cy="500" r="3.5" fill="#ffd45c"/>
    <path d="M22 430h20M22 450h20M55 430h20M55 450h20" stroke="#5a3418" stroke-width="2" opacity=".6"/>
    <path d="M44 384 q8 -16 24 -10" stroke="#c23b26" stroke-width="5" fill="none" stroke-linecap="round"/>
    <rect x="12" y="604" width="74" height="10" fill="#000" opacity=".25"/>
  </g>`;
}

/** Bibliothèque du Repaire (les Talents), au centre. */
export function libraryArt(): string {
  const r = rnd(41);
  const colors = ['#c23b26', '#2fc4b2', '#f4c34a', '#5a8aff', '#7a3a8a', '#3a8a3a', '#e07a2a'];
  let books = '';
  for (const y of [318, 386, 454, 522]) {
    let x = 138;
    while (x < 258) {
      const w = 8 + Math.floor(r() * 9);
      const h = 44 + Math.floor(r() * 14);
      if (x + w > 262) break;
      const lean = r() < 0.1;
      books += `<rect x="${x}" y="${y + 60 - h}" width="${w}" height="${h}" rx="1.5" fill="${colors[Math.floor(r() * colors.length)]}" stroke="#2a1608" stroke-width="1.5" ${lean ? `transform="rotate(7 ${x} ${y + 60})"` : ''}/>`;
      books += `<rect x="${x + 2}" y="${y + 66 - h}" width="${w - 4}" height="2" fill="#ffd45c" opacity=".7"/>`;
      x += w + 1;
    }
  }
  return `<g>
    <rect x="124" y="296" width="152" height="18" rx="3" fill="#4a2a14"/>
    <rect x="128" y="310" width="144" height="300" fill="#6a3e20" stroke="#2a1608" stroke-width="4"/>
    <rect x="134" y="318" width="132" height="284" fill="#2e1a0c"/>
    ${books}
    ${[378, 446, 514, 582].map((y) => `<rect x="130" y="${y}" width="140" height="8" fill="#7a4a26" stroke="#2a1608" stroke-width="2"/>`).join('')}
    <circle cx="246" cy="304" r="9" fill="#d8d0c0" stroke="#2a1608" stroke-width="2"/><circle cx="243" cy="302" r="1.8" fill="#2a1608"/><circle cx="249" cy="302" r="1.8" fill="#2a1608"/>
    <path d="M150 296 l8 -16 l8 16z" fill="#ffd45c" stroke="#2a1608" stroke-width="2"/>
  </g>`;
}

/** Meubles touchables du Repaire : dessin, écriteau (centre). */
export const REPAIRE_PROPS = [
  // Le panorama boucle : le Repaire a une porte de chaque côté, les meubles se rangent au centre.
  { cls: 'wardrobe', label: 'Vestiaire', art: () => `<g transform="translate(212 612) scale(.9) translate(-8 -614)">${wardrobeArt()}</g>`, at: [252, 370] as Pt, hook: 'wardrobe' as const },
  { cls: 'library', label: 'Talents', art: () => `<g transform="translate(100 610) scale(.62) translate(-124 -610)">${libraryArt()}</g>`, at: [148, 386] as Pt, hook: 'library' as const },
];

// ————————————————————————————————————— Ère 1 : temple aztèque
function aztec(): string {
  const stone = { row: 26, brick: 44, base: '#7d7a5e', mortar: '#3e3c2c', tones: ['#8e8a6c', '#6a6a4e', '#7a8a5e'], seed: 3 };
  const pillar = (x: number) =>
    `${masonry(x, PILLAR.top, 34, FLOOR_Y0 - PILLAR.top, { row: 30, brick: 34, base: '#8a8668', mortar: '#3e3c2c', tones: ['#9a967a', '#74705a'], seed: x })}
     ${rect(x - 5, PILLAR.top - 6, 44, 20, '#9a967a')}${rect(x - 5, PILLAR.top + 10, 44, 5, '#d9a83a')}
     ${[260, 470].map((y) => `${rect(x + 7, y, 20, 20, '#2fae8e')}${rect(x + 11, y + 4, 12, 12, '#1e6a58')}${rect(x + 14, y + 7, 6, 6, '#2fae8e')}`).join('')}
     ${rect(x - 4, FLOOR_Y0 - 20, 42, 20, '#9a967a')}${rect(x + 28, PILLAR.top, 6, FLOOR_Y0 - PILLAR.top, '#000', 'opacity=".18"')}`;
  let sunRays = '';
  for (let i = 0; i < 16; i++) {
    const a = (i / 16) * Math.PI * 2;
    sunRays += poly(
      [
        [200 + Math.cos(a - 0.12) * 30, 226 + Math.sin(a - 0.12) * 30],
        [200 + Math.cos(a) * 44, 226 + Math.sin(a) * 44],
        [200 + Math.cos(a + 0.12) * 30, 226 + Math.sin(a + 0.12) * 30],
      ],
      i % 2 ? '#d9a83a' : '#f0c45a',
    );
  }
  return `<defs>${commonDefs('#8ad8ff')}${lin('sky', [[0, '#bfe8f0'], [1, '#f4f0c0']])}</defs>
    ${masonry(0, 0, 400, FLOOR_Y0, stone)}
    <rect x="0" y="0" width="400" height="120" fill="url(#sky)"/>
    ${([[-20, 90, 90], [60, 70, 110], [300, 60, 120], [380, 80, 90]] as const).map(([x, h, w]) => `<ellipse cx="${x}" cy="${120 - h / 3}" rx="${w / 2}" ry="${h / 2}" fill="#5aa04a" opacity=".7"/>`).join('')}
    ${masonry(0, 104, 400, 34, { row: 34, brick: 70, base: '#8a8668', mortar: '#3e3c2c', tones: ['#9a967a'], seed: 9 })}
    ${rect(0, 138, 400, 8, '#000', 'opacity=".25"')}
    ${greekKey(0, 150, 400, 18, '#6e6a50', '#d9a83a')}
    ${rays(200, 120, 150, 500, '#fff4c0', 0.13)}
    <rect x="${PILLAR.l[1]}" y="170" width="${PILLAR.r[0] - PILLAR.l[1]}" height="${FLOOR_Y0 - 170}" fill="#000" opacity=".16"/>
    ${portalBed()}
    <circle cx="200" cy="226" r="50" fill="#3e3c2c" opacity=".35"/>${sunRays}
    <circle cx="200" cy="226" r="30" fill="#e0b040" stroke="#8a6420" stroke-width="3"/><circle cx="200" cy="226" r="20" fill="none" stroke="#8a6420" stroke-width="2"/>
    <circle cx="193" cy="222" r="3" fill="#5a3a10"/><circle cx="207" cy="222" r="3" fill="#5a3a10"/><path d="M193 233q7 5 14 0" stroke="#5a3a10" stroke-width="2.5" fill="none"/>
    ${[150, 236].map((x) => `${rect(x - 10, 218, 22, 16, '#2fae8e')}${rect(x - 6, 222, 14, 8, '#1e6a58')}`).join('')}
    ${sideDoor('l', 'repaire', 'arch', '#8a8668', '#4e4c38', 'dl')}
    ${sideDoor('r', 'egypt', 'arch', '#8a8668', '#4e4c38', 'dr')}
    ${pillar(PILLAR.l[0])}${pillar(PILLAR.r[0])}
    ${torch(PILLAR.l[0] + 17, 400)}${torch(PILLAR.r[0] + 17, 400)}
    ${vine(26, 120, 150, 5)}${vine(96, 140, 110, 7, 10)}${vine(306, 140, 180, 8, 10)}${vine(372, 116, 120, 2)}${vine(150, 160, 60, 11, 8)}
    ${floor({ base: '#8a8466', line: '#4a4834', tones: ['#9a9476', '#76705a', '#6e8256'], seed: 8 })}
    ${([[90, 640, 30], [300, 690, 40], [160, 712, 26]] as const).map(([x, y, r]) => `<ellipse cx="${x}" cy="${y}" rx="${r}" ry="${r / 4}" fill="#5a8a3a" opacity=".55"/>`).join('')}
    ${steps({ top: '#a8a284', face: '#6a664e', line: '#d9a83a' })}
    ${brazier(95, 650, '#8a8668', '#d9a83a')}${brazier(305, 650, '#8a8668', '#d9a83a')}
    ${ledge('#77735a', greekKey(0, 744, 400, 22, '#5a5844', '#2fae8e'))}
    ${leaf(-10, 790, 110, -40, '#1f6a2a')}${leaf(-6, 760, 90, -70, '#2a8a36')}${leaf(20, 800, 80, -20, '#3a9a3e')}
    ${leaf(410, 790, 110, -140, '#1f6a2a')}${leaf(406, 760, 90, -110, '#2a8a36')}${leaf(380, 800, 80, -160, '#3a9a3e')}
    ${vignette()}`;
}

// ————————————————————————————————————— Ère 2 : temple égyptien
function egypt(): string {
  const r = rnd(23);
  const glyphs = (x: number, y: number, w: number, h: number) => {
    let g = rect(x, y, w, h, '#c89a58') + `<rect x="${x}" y="${y}" width="${w}" height="${h}" fill="none" stroke="#8a6030" stroke-width="2"/>`;
    for (let yy = y + 8; yy < y + h - 12; yy += 18)
      for (let xx = x + 6; xx < x + w - 8; xx += 14) {
        const k = r();
        const c = r() < 0.2 ? '#2a6ac0' : '#6a4420';
        g +=
          k < 0.3
            ? `<circle cx="${xx + 4}" cy="${yy + 6}" r="4" fill="none" stroke="${c}" stroke-width="2"/>`
            : k < 0.55
              ? `<path d="M${xx} ${yy + 12}l4 -10 l4 10" stroke="${c}" stroke-width="2" fill="none"/>`
              : k < 0.8
                ? `<path d="M${xx} ${yy + 10}q4 -10 8 0 M${xx + 4} ${yy + 2}v10" stroke="${c}" stroke-width="2" fill="none"/>`
                : rect(xx, yy + 2, 8, 9, c);
      }
    return g;
  };
  const column = (x: number) => {
    const w = 34;
    return `${rect(x, PILLAR.top + 40, w, FLOOR_Y0 - PILLAR.top - 40, 'url(#cyl)')}
      ${[300, 316, 470, 486].map((y) => rect(x, y, w, 6, y % 2 ? '#2a6ac0' : '#e0b040')).join('')}
      <path d="M${x - 14} ${PILLAR.top + 4}h${w + 28}l-14 38h${-w}z" fill="url(#cap)" stroke="#6a4420" stroke-width="2"/>
      ${[0, 1, 2, 3, 4].map((i) => `<path d="M${x - 8 + i * 12.5} ${PILLAR.top + 8}l${3} 30" stroke="#1e8a6a" stroke-width="3"/>`).join('')}
      ${rect(x - 18, PILLAR.top - 6, w + 36, 12, '#e0b040')}
      ${rect(x - 4, FLOOR_Y0 - 16, w + 8, 16, '#c89a58')}`;
  };
  const cat = (x: number, flip: number) => `<g transform="translate(${x} 660) scale(${flip} 1)">
      ${rect(-20, -10, 40, 14, '#c89a58')}${rect(-22, -14, 44, 6, '#e0b040')}
      <path d="M-10 -14 C-14 -40 -10 -62 -2 -74 L-4 -90 L2 -80 L8 -90 L8 -74 C14 -64 12 -46 14 -14Z" fill="#1a1612"/>
      <path d="M-4 -66 h12" stroke="#e0b040" stroke-width="3"/><circle cx="3" cy="-80" r="1.5" fill="#ffd45c"/>
      <path d="M14 -14 q12 -2 10 -18" stroke="#1a1612" stroke-width="4" fill="none"/></g>`;
  let stars = '';
  for (let i = 0; i < 40; i++) stars += `<path d="M${n(r() * 400)} ${n(10 + r() * 90)}l2 5 5 0 -4 3 2 5 -5 -3 -5 3 2 -5 -4 -3 5 0z" fill="#f0c040" opacity=".85"/>`;
  return `<defs>${commonDefs('#ffd86a')}${lin('cyl', [[0, '#a87a3a'], [0.35, '#f0d090'], [1, '#8a5a2a']], 1, 0)}${lin('cap', [[0, '#2a8a7a'], [1, '#1e5a8a']])}${lin('shaft', [[0, '#fff8d0', 0.5], [1, '#fff8d0', 0]])}</defs>
    ${masonry(0, 0, 400, FLOOR_Y0, { row: 30, brick: 60, base: '#d6ac6a', mortar: '#9a7440', tones: ['#e4bc7a', '#c89a58'], seed: 21 })}
    ${rect(0, 0, 400, 110, '#1c3070')}${stars}
    ${[110, 120, 128].map((y, i) => rect(0, y, 400, i === 1 ? 8 : 10, ['#e0b040', '#2a6ac0', '#c23b26'][i]!)).join('')}
    ${(() => {
      let s = '';
      for (let x = 0; x < 400; x += 16) s += rect(x + 2, 138, 12, 18, ['#2a6ac0', '#e0b040', '#2a9a7a'][(x / 16) % 3]!);
      return s;
    })()}
    ${rect(0, 156, 400, 6, '#8a6030')}
    <path d="M60 110 L150 ${FLOOR_Y0} L230 ${FLOOR_Y0} L130 110Z" fill="url(#shaft)" style="mix-blend-mode:screen"/>
    <rect x="${PILLAR.l[1]}" y="170" width="${PILLAR.r[0] - PILLAR.l[1]}" height="${FLOOR_Y0 - 170}" fill="#000" opacity=".1"/>
    ${portalBed(470)}
    <g transform="translate(200 268)">
      <path d="M-14 0 C-40 -18 -70 -10 -86 -2 C-64 2 -40 6 -14 8Z M14 0 C40 -18 70 -10 86 -2 C64 2 40 6 14 8Z" fill="#2a6ac0" stroke="#e0b040" stroke-width="2"/>
      <path d="M-14 4 C-36 6 -56 10 -70 16 M14 4 C36 6 56 10 70 16" stroke="#e0b040" stroke-width="2" fill="none"/>
      <circle cx="0" cy="0" r="15" fill="#d23a1a" stroke="#e0b040" stroke-width="3"/></g>
    ${glyphs(16, 190, 58, 190)}${glyphs(326, 190, 58, 190)}
    ${sideDoor('l', 'aztec', 'arch', '#c89a58', '#9a7440', 'dl')}
    ${sideDoor('r', 'medieval', 'arch', '#c89a58', '#9a7440', 'dr')}
    ${column(PILLAR.l[0])}${column(PILLAR.r[0])}
    ${floor({ base: '#e0bc80', line: '#a07840', tones: ['#ecca90', '#d0a868'], seed: 26 })}
    <path d="M0 ${FLOOR_Y0} q40 -10 90 0 q-40 20 -90 30z M400 ${FLOOR_Y0} q-50 -12 -100 0 q50 24 100 36z" fill="#f2d494"/>
    <path d="M60 700 q60 -18 130 -4 q-60 14 -130 4z M250 650 q50 -12 100 0 q-50 10 -100 0z" fill="#f2d494" opacity=".7"/>
    ${steps({ top: '#ecca90', face: '#b08850', line: '#2a6ac0' })}
    ${cat(98, 1)}${cat(302, -1)}
    ${ledge('#c89a58', `${rect(0, 742, 400, 6, '#2a6ac0')}${rect(0, 750, 400, 10, '#e0b040')}${rect(0, 762, 400, 6, '#c23b26')}`)}
    <g transform="translate(-8 0)">${leaf(0, 40, 120, 30, '#2a7a34')}${leaf(0, 30, 110, 55, '#3a9a3e')}${leaf(0, 60, 100, 10, '#1f6a2a')}</g>
    <g transform="translate(408 0)">${leaf(0, 40, 120, 150, '#2a7a34')}${leaf(0, 30, 110, 125, '#3a9a3e')}${leaf(0, 60, 100, 170, '#1f6a2a')}</g>
    <g transform="translate(372 712)"><path d="M-18 0 C-26 -20 -24 -40 -10 -48 L-10 -58 L10 -58 L10 -48 C24 -40 26 -20 18 0Z" fill="#b8642e" stroke="#5a2a10" stroke-width="2"/>
      <path d="M-20 -24 h40" stroke="#2a6ac0" stroke-width="4"/><path d="M-18 -16 h36" stroke="#e0b040" stroke-width="2"/></g>
    ${vignette()}`;
}

// ————————————————————————————————————— Ère 3 : château médiéval
function medieval(): string {
  const pillar = (x: number) => `${rect(x, PILLAR.top, 34, FLOOR_Y0 - PILLAR.top, '#727684')}
    ${rect(x + 4, PILLAR.top, 8, FLOOR_Y0 - PILLAR.top, '#868a98')}${rect(x + 22, PILLAR.top, 8, FLOOR_Y0 - PILLAR.top, '#5a5e6a')}
    ${rect(x - 6, PILLAR.top - 4, 46, 16, '#868a98')}${rect(x - 4, PILLAR.top + 12, 42, 6, '#5a5e6a')}
    ${rect(x - 6, FLOOR_Y0 - 22, 46, 22, '#868a98')}${rect(x - 6, FLOOR_Y0 - 22, 46, 4, '#a0a4b0')}`;
  const banner = (x: number, color: string) => `<g transform="translate(${x} 176)">
      ${rect(-24, -4, 48, 6, '#6a4a2a')}<path d="M-20 0 h40 v130 l-20 -16 l-20 16z" fill="${color}"/>
      <path d="M-20 0 h40 v130 l-20 -16 l-20 16z" fill="none" stroke="#e0b040" stroke-width="2.5"/>
      <path d="M0 40 l12 6 v14 q0 14 -12 20 q-12 -6 -12 -20 v-14z" fill="#e0b040"/><path d="M0 48 v24 M-7 58 h14" stroke="${color}" stroke-width="3"/></g>`;
  const lancet = (x: number) => `<path d="${pointedD(x - 13, x + 13, 192, 262)}" fill="url(#glass)" stroke="#3a3c46" stroke-width="4"/>
    <path d="M${x} 196 V262 M${x - 13} 228 H${x + 13}" stroke="#3a3c46" stroke-width="2.5"/>`;
  return `<defs>${commonDefs('#c27cff')}${lin('glass', [[0, '#7a6aff'], [0.5, '#b06aff'], [1, '#3a7aff']])}${lin('carpet', [[0, '#7a1a1a'], [1, '#b02a2a']])}</defs>
    ${masonry(0, 0, 400, FLOOR_Y0, { row: 24, brick: 46, base: '#5e6270', mortar: '#2e303a', tones: ['#6a6e7c', '#525662', '#646070'], seed: 31 })}
    ${rect(0, 0, 400, 120, '#24262e')}
    ${[-40, 120, 280].map((x) => `<path d="M${x} 120 Q${x + 80} -20 ${x + 160} 120" stroke="#3e404c" stroke-width="14" fill="none"/>`).join('')}
    ${rect(0, 118, 400, 14, '#4a4c58')}
    ${(() => {
      let s = '';
      for (let x = 0; x < 400; x += 26) s += `<path d="M${x} 132 l13 16 l13 -16z" fill="#3a3c46"/>`;
      return s;
    })()}
    <rect x="${PILLAR.l[1]}" y="160" width="${PILLAR.r[0] - PILLAR.l[1]}" height="${FLOOR_Y0 - 160}" fill="#000" opacity=".2"/>
    ${portalBed(450)}
    ${lancet(168)}${lancet(232)}
    <g transform="translate(200 286)"><path d="M-18 -16 h36 v18 q0 18 -18 26 q-18 -8 -18 -26z" fill="#4a3a8a" stroke="#e0b040" stroke-width="3"/>
      <path d="M0 -10 v30 M-10 2 h20" stroke="#e0b040" stroke-width="3"/></g>
    ${banner(45, '#b03030')}${banner(355, '#2b4fc0')}
    ${sideDoor('l', 'egypt', 'pointed', '#727684', '#3a3c46', 'dl')}
    ${sideDoor('r', 'steam', 'pointed', '#727684', '#3a3c46', 'dr')}
    ${pillar(PILLAR.l[0])}${pillar(PILLAR.r[0])}
    ${torch(PILLAR.l[0] + 17, 410, '#2a2a30')}${torch(PILLAR.r[0] + 17, 410, '#2a2a30')}
    ${floor({ base: '#6a6c76', line: '#34363e', tones: ['#767884', '#5a5c66', '#62646e'], seed: 35, cols: 6, rows: 4 })}
    ${poly([[160, FLOOR_Y0 + 4], [240, FLOOR_Y0 + 4], [fx(240, FLOOR_Y1), FLOOR_Y1], [fx(160, FLOOR_Y1), FLOOR_Y1]], 'url(#carpet)')}
    <path d="M${166} ${FLOOR_Y0 + 4}L${n(fx(166, FLOOR_Y1))} ${FLOOR_Y1}M${234} ${FLOOR_Y0 + 4}L${n(fx(234, FLOOR_Y1))} ${FLOOR_Y1}" stroke="#e0b040" stroke-width="3"/>
    ${steps({ top: '#8a8c96', face: '#4e505a', line: '#a0a4b0' })}
    ${ledge('#52545e', masonry(0, 744, 400, 56, { row: 28, brick: 56, base: '#4a4c56', mortar: '#2a2c34', seed: 37 }))}
    ${[0, 330].map((x) => `<g transform="translate(${x} 676)">${rect(0, 0, 70, 8, '#868a98')}${rect(0, 40, 70, 8, '#868a98')}${[8, 26, 44, 62].map((xx) => `<path d="M${xx - 5} 8 q-3 16 5 32 q8 -16 5 -32z" fill="#727684"/>`).join('')}</g>`).join('')}
    <path d="M20 0 q14 60 0 120 M380 0 q-14 60 0 120" stroke="#2a2a30" stroke-width="5" stroke-dasharray="8 4" fill="none"/>
    ${vignette()}`;
}

// ————————————————————————————————————— Ère 4 : atelier vapeur
function steam(): string {
  const plates = masonry(0, 0, 400, FLOOR_Y0, { row: 64, brick: 80, base: '#6a4a32', mortar: '#2a1a10', tones: ['#7a5638', '#5a3c26', '#8a5a34'], seed: 41, width: 3 });
  let rivets = '';
  for (let y = 8; y < FLOOR_Y0; y += 64) for (let x = 8; x < 400; x += 20) rivets += `<circle cx="${x}" cy="${y}" r="2" fill="#c8945a" opacity=".7"/>`;
  const pipe = (x: number) => `${rect(x + 3, PILLAR.top, 28, FLOOR_Y0 - PILLAR.top, 'url(#copper)')}
    ${[PILLAR.top + 6, 330, 500, FLOOR_Y0 - 14].map((y) => rect(x - 3, y, 40, 12, '#d9a84a') + rect(x - 3, y + 9, 40, 3, '#000', 'opacity=".25"')).join('')}`;
  const puff = (x: number, y: number, d: number) => `<g class="puff" style="animation-delay:${d}s"><circle cx="${x}" cy="${y}" r="10" fill="#e8ded4" opacity=".7"/><circle cx="${x + 8}" cy="${y - 10}" r="13" fill="#e8ded4" opacity=".5"/><circle cx="${x - 4}" cy="${y - 24}" r="15" fill="#e8ded4" opacity=".35"/></g>`;
  const gauge = (x: number, y: number, r = 16) => `<circle cx="${x}" cy="${y}" r="${r}" fill="#f4ead8" stroke="#d9a84a" stroke-width="${r / 3}"/><path d="M${x} ${y}l${r / 2} ${-r / 2}" stroke="#c23b26" stroke-width="2.5"/><circle cx="${x}" cy="${y}" r="2.5" fill="#2a1a10"/>`;
  let grate = '';
  for (let x = 150; x <= 250; x += 10) grate += `<path d="M${x} ${FLOOR_Y0 + 30}L${n(fx(x, FLOOR_Y1))} ${FLOOR_Y1}" stroke="#1a120c" stroke-width="2"/>`;
  return `<defs>${commonDefs('#ffa24a')}${lin('copper', [[0, '#8a4a20'], [0.4, '#e09a5a'], [1, '#6a3414']], 1, 0)}</defs>
    ${plates}${rivets}
    ${rect(0, 0, 400, 130, '#2a1a10')}
    ${gear(110, 60, 70, 14, '#8a5a2a', '#2a1a10', 'spin-slow')}${gear(290, 80, 56, 12, '#b07a3a', '#2a1a10', 'spin-rev')}${gear(200, 10, 40, 10, '#6a4420', '#2a1a10', 'spin-slow')}
    ${rect(0, 128, 400, 12, '#d9a84a')}${rect(0, 140, 400, 4, '#000', 'opacity=".3"')}
    <rect x="${PILLAR.l[1]}" y="144" width="${PILLAR.r[0] - PILLAR.l[1]}" height="${FLOOR_Y0 - 144}" fill="#000" opacity=".18"/>
    ${portalBed(470)}
    ${gear(200, 476, 120, 20, '#5a3a22', '#3a2418', 'spin-slow')}
    <path d="M${PILLAR.l[1]} 250 H150 V300 M${PILLAR.r[0]} 250 H250 V300" stroke="url(#copper)" stroke-width="12" fill="none"/>
    ${gauge(200, 236)}
    ${sideDoor('l', 'medieval', 'chamfer', '#d9a84a', '#3a2418', 'dl')}
    ${sideDoor('r', 'future', 'chamfer', '#d9a84a', '#3a2418', 'dr')}
    <path d="M0 300 H${PILLAR.l[0]} M${PILLAR.r[1]} 320 H400" stroke="url(#copper)" stroke-width="10"/>
    <circle cx="45" cy="300" r="12" fill="none" stroke="#c23b26" stroke-width="4"/><path d="M33 300h24M45 288v24" stroke="#c23b26" stroke-width="3"/>
    ${gauge(355, 280)}
    ${pipe(PILLAR.l[0])}${pipe(PILLAR.r[0])}
    ${puff(PILLAR.l[0] + 40, 318, 0)}${puff(PILLAR.r[0] - 6, 488, 1.3)}
    ${floor({ base: '#4a3a2e', line: '#1e140c', tones: ['#5a4636', '#3e2e22'], seed: 44, cols: 6, rows: 4 })}
    ${poly([[146, FLOOR_Y0 + 30], [254, FLOOR_Y0 + 30], [fx(254, FLOOR_Y1), FLOOR_Y1], [fx(146, FLOOR_Y1), FLOOR_Y1]], '#2a1e16')}${grate}
    ${steps({ top: '#d9a84a', face: '#5a3a22', line: '#ffe08a' })}
    ${[96, 304].map((x) => `<g transform="translate(${x} 650)">${rect(-18, -60, 36, 60, 'url(#copper)', 'rx="10"')}${rect(-20, -8, 40, 8, '#2a1a10')}${gauge(0, -34, 10)}<path d="M0 -60 v-14 h14" stroke="#d9a84a" stroke-width="5" fill="none"/></g>`).join('')}
    ${puff(118, 572, 0.6)}
    ${ledge('#3a2a1e', `${rect(0, 744, 400, 6, '#d9a84a')}${(() => {
      let s = '';
      for (let x = 10; x < 400; x += 26) s += `<circle cx="${x}" cy="772" r="3" fill="#c8945a"/>`;
      return s;
    })()}`)}
    ${rect(0, 664, 90, 6, '#d9a84a')}${rect(310, 664, 90, 6, '#d9a84a')}${[10, 40, 70, 330, 360, 390].map((x) => rect(x, 664, 5, 60, '#b07a3a')).join('')}
    ${gear(392, 790, 52, 12, '#8a5a2a', '#2a1a10', 'spin-rev')}
    ${vignette()}`;
}

// ————————————————————————————————————— Ère 5 : station du futur
function future(): string {
  let panels = masonry(0, 0, 400, FLOOR_Y0, { row: 76, brick: 66, base: '#1e2448', mortar: '#0c1024', tones: ['#242a52', '#1a1f3e'], seed: 51, width: 3 });
  const r = rnd(53);
  for (let i = 0; i < 18; i++) panels += rect(n(r() * 380), n(170 + r() * 420), 10, 2, r() < 0.5 ? '#3ef0e8' : '#ff4fd8', 'opacity=".5"');
  const strut = (x: number) => `${rect(x, PILLAR.top, 34, FLOOR_Y0 - PILLAR.top, '#2a3058')}${rect(x + 4, PILLAR.top, 4, FLOOR_Y0 - PILLAR.top, '#3a4270')}
    <rect class="neon" x="${x + 14}" y="${PILLAR.top + 20}" width="6" height="${FLOOR_Y0 - PILLAR.top - 50}" rx="3" fill="${x < 200 ? '#3ef0e8' : '#ff4fd8'}"/>
    ${rect(x - 6, PILLAR.top - 6, 46, 18, '#343c6a')}${rect(x - 6, FLOOR_Y0 - 20, 46, 20, '#343c6a')}`;
  const screen = (x: number, y: number, c: string) => `<rect x="${x}" y="${y}" width="52" height="38" rx="4" fill="#0a1630" stroke="${c}" stroke-width="2"/>
    <path d="M${x + 6} ${y + 26} l10 -8 8 4 10 -12 10 6" stroke="${c}" stroke-width="2" fill="none"/>${rect(x + 6, y + 30, 30, 3, c, 'opacity=".6"')}`;
  let lines = '';
  for (const xb of [40, 120, 200, 280, 360]) lines += `<path d="M${xb} ${FLOOR_Y0}L${n(fx(xb, FLOOR_Y1))} ${FLOOR_Y1}" stroke="${xb === 200 ? '#ff4fd8' : '#3ef0e8'}" stroke-width="2" opacity=".55"/>`;
  return `<defs>${commonDefs('#7a8cff')}${lin('pad', [[0, '#3ef0e8', 0.5], [1, '#3ef0e8', 0]])}</defs>
    ${panels}
    ${rect(0, 0, 400, 130, '#0a0c1e')}
    ${[60, 200, 340].map((x) => `<path d="M${x - 30} 0 L${x - 10} 120 M${x + 30} 0 L${x + 10} 120" stroke="${x === 200 ? '#ff4fd8' : '#3ef0e8'}" stroke-width="4" opacity=".7"/>`).join('')}
    ${rect(0, 120, 400, 18, '#2a3058')}<rect class="neon" x="0" y="136" width="400" height="3" fill="#3ef0e8"/>
    <rect x="${PILLAR.l[1]}" y="140" width="${PILLAR.r[0] - PILLAR.l[1]}" height="${FLOOR_Y0 - 140}" fill="#000" opacity=".25"/>
    ${portalBed(466)}
    <path d="M140 200 h120 l20 30 v40 h-160 v-40z" fill="#141a36" stroke="#3ef0e8" stroke-width="2" opacity=".8"/>
    ${[160, 190, 220].map((x, i) => rect(x, 226, 20, 6, i === 1 ? '#ff4fd8' : '#3ef0e8', 'opacity=".8"')).join('')}
    ${screen(18, 222, '#3ef0e8')}${screen(330, 222, '#ff4fd8')}
    ${sideDoor('l', 'steam', 'chamfer', '#3a4270', '#141832', 'dl')}
    ${sideDoor('r', 'repaire', 'chamfer', '#3a4270', '#141832', 'dr')}
    ${strut(PILLAR.l[0])}${strut(PILLAR.r[0])}
    ${floor({ base: '#2a3050', line: '#0c1024', tones: ['#323a60', '#222844'], seed: 55, cols: 6, rows: 4 })}${lines}
    <ellipse cx="200" cy="${FLOOR_Y0 + 30}" rx="120" ry="18" fill="url(#pad)"/>
    ${steps({ top: '#4a5490', face: '#1c2244', line: '#3ef0e8' })}
    ${[96, 304].map((x) => `<g transform="translate(${x} 652)"><path d="M-20 0 v-36 l8 -12 h24 l8 12 v36z" fill="#2a3058" stroke="#3ef0e8" stroke-width="2"/>${rect(-12, -42, 24, 12, '#3ef0e8', 'opacity=".55"')}<ellipse cx="0" cy="-60" rx="14" ry="4" fill="none" stroke="#ff4fd8" stroke-width="2" class="neon"/></g>`).join('')}
    ${ledge('#1a1f3e', `<rect class="neon" x="0" y="746" width="400" height="3" fill="#ff4fd8"/>${rect(0, 760, 400, 2, '#3ef0e8', 'opacity=".6"')}`)}
    <g transform="translate(330 120)"><g class="hover"><ellipse cx="0" cy="0" rx="16" ry="7" fill="#3a4270" stroke="#3ef0e8" stroke-width="2"/><circle cx="0" cy="-2" r="4" fill="#ff4fd8"/><path d="M-10 6 l-4 8 M10 6 l4 8" stroke="#3ef0e8" stroke-width="2"/></g></g>
    ${vignette()}`;
}

/** Les lieux du panorama, de gauche à droite. */
export const PANEL_ART: Record<string, () => string> = { repaire, aztec, egypt, medieval, steam, future };

/** Teinte de fond de chaque salle (avant que le SVG ne s'affiche). */
export const PANEL_TINT: Record<string, string> = Object.fromEntries(Object.entries(PAL).map(([k, v]) => [k, v.deep]));

// ————————————————————————————————————— Portails (calque animé)

type PortalShape = { kind: 'arch' | 'pointed' | 'rect'; x0: number; x1: number; top: number; bottom: number } | { kind: 'round'; cx: number; cy: number; r: number };

const PORTAL_SHAPE: Record<string, PortalShape> = {
  aztec: { kind: 'arch', x0: 144, x1: 256, top: 336, bottom: 588 },
  egypt: { kind: 'rect', x0: 148, x1: 252, top: 360, bottom: 588 },
  medieval: { kind: 'pointed', x0: 144, x1: 256, top: 322, bottom: 588 },
  steam: { kind: 'round', cx: 200, cy: 476, r: 82 },
  future: { kind: 'round', cx: 200, cy: 476, r: 84 },
};

/** Couleurs du tourbillon : fond, bras, éclats. */
const VORTEX: Record<string, [string, string, string]> = {
  aztec: ['#10306a', '#4fc8ff', '#c8f4ff'],
  egypt: ['#6a3a08', '#ffb040', '#fff2b8'],
  medieval: ['#240a50', '#a85cff', '#f0caff'],
  steam: ['#4a1430', '#ff8a3a', '#ffe0a0'],
  future: ['#140a50', '#7a5cff', '#7ff8f0'],
};

/** Centre du portail d'une ère (vers où plonge le boulet). */
export function portalCenter(era: string): Pt {
  const h = paintedRoom(era)?.meta.hole;
  if (h) return [(h.x0 + h.x1) / 2, (h.y0 + h.y1) / 2];
  const s = PORTAL_SHAPE[era];
  if (!s) return [200, 460];
  return s.kind === 'round' ? [s.cx, s.cy] : [(s.x0 + s.x1) / 2, (s.top + s.bottom) / 2 + 10];
}

function shapeD(s: PortalShape, grow = 0): string {
  if (s.kind === 'round') return `M${s.cx - s.r - grow} ${s.cy}a${s.r + grow} ${s.r + grow} 0 1 0 ${2 * (s.r + grow)} 0a${s.r + grow} ${s.r + grow} 0 1 0 ${-2 * (s.r + grow)} 0Z`;
  const x0 = s.x0 - grow;
  const x1 = s.x1 + grow;
  const top = s.top - grow;
  if (s.kind === 'arch') return archD(x0, x1, top, s.bottom);
  if (s.kind === 'pointed') return pointedD(x0, x1, top, s.bottom);
  return `M${x0} ${s.bottom}V${top}H${x1}V${s.bottom}Z`;
}

/** Tourbillon centré en (0, 0), de rayon R. */
function spiral(R: number, c: [string, string, string], seed: number): string {
  const r = rnd(seed);
  let arms = '';
  const nArms = 5;
  for (let k = 0; k < nArms; k++) {
    let d = '';
    for (let i = 0; i <= 28; i++) {
      const t = i / 28;
      const a = (k / nArms) * Math.PI * 2 + t * 4.4;
      const rr = R * (0.1 + 0.9 * t);
      d += `${i ? 'L' : 'M'}${n(Math.cos(a) * rr)} ${n(Math.sin(a) * rr)}`;
    }
    arms += `<path d="${d}" stroke="${c[1]}" stroke-width="${n(R * 0.26)}" opacity=".22" fill="none" stroke-linecap="round"/>
      <path d="${d}" stroke="${c[1]}" stroke-width="${n(R * 0.14)}" opacity=".45" fill="none" stroke-linecap="round"/>
      <path d="${d}" stroke="${c[2]}" stroke-width="${n(R * 0.045)}" opacity=".75" fill="none" stroke-linecap="round"/>`;
  }
  let specks = '';
  for (let i = 0; i < 26; i++) {
    const a = r() * Math.PI * 2;
    const d = Math.sqrt(r()) * R * 0.9;
    specks += `<circle cx="${n(Math.cos(a) * d)}" cy="${n(Math.sin(a) * d)}" r="${n(0.8 + r() * 1.8)}" fill="#fff" opacity="${n(0.4 + r() * 0.6)}"/>`;
  }
  return `<circle r="${R}" fill="url(#vbg)"/>${arms}${specks}<circle r="${n(R * 0.07)}" fill="${c[2]}" opacity=".7"/>`;
}

/** Cadre du portail selon l'ère (dessiné par-dessus le tourbillon). */
function portalFrame(era: string, s: PortalShape): string {
  const ring = (w: number, color: string, extra = '') => `<path d="${shapeD(s, w / 2)}" fill="none" stroke="${color}" stroke-width="${w}" ${extra}/>`;
  if (s.kind === 'round') {
    if (era === 'steam') {
      let bolts = '';
      for (let i = 0; i < 12; i++) {
        const a = (i / 12) * Math.PI * 2;
        bolts += `<circle class="${i % 3 ? '' : 'neon'}" cx="${n(s.cx + Math.cos(a) * (s.r + 12))}" cy="${n(s.cy + Math.sin(a) * (s.r + 12))}" r="${i % 3 ? 3.5 : 5}" fill="${i % 3 ? '#5a3a22' : '#7ff8f0'}"/>`;
      }
      return `${ring(26, '#c27a3a')}${ring(4, '#ffe08a', 'opacity=".7"')}${bolts}
        <path d="M${s.cx - s.r - 30} ${s.cy + s.r + 26} h${2 * s.r + 60}" stroke="#d9a84a" stroke-width="10"/>`;
    }
    let ticks = '';
    for (let i = 0; i < 16; i++) {
      const a = (i / 16) * Math.PI * 2;
      ticks += `<path d="M${n(s.cx + Math.cos(a) * (s.r + 6))} ${n(s.cy + Math.sin(a) * (s.r + 6))}L${n(s.cx + Math.cos(a) * (s.r + 18))} ${n(s.cy + Math.sin(a) * (s.r + 18))}" stroke="${i % 4 ? '#3a4270' : '#ff4fd8'}" stroke-width="5"/>`;
    }
    return `${ring(24, '#2a3058')}${ticks}${ring(3, '#3ef0e8', 'class="neon"')}
      <path d="M${s.cx - s.r - 26} ${s.cy + s.r + 22} h${2 * s.r + 52}" stroke="#3ef0e8" stroke-width="4" class="neon"/>`;
  }
  if (era === 'aztec') {
    let jamb = '';
    for (const x of [s.x0 - 20, s.x1 + 4]) for (let y = s.top + 70; y < s.bottom - 20; y += 34) jamb += `${rect(x + 1, y, 14, 14, '#2fae8e')}${rect(x + 4, y + 3, 8, 8, '#1e6a58')}`;
    return `${ring(22, '#8e8a6c')}${ring(22, '#000', 'stroke-dasharray="3 26" opacity=".35"')}${jamb}
      <path d="M188 ${s.top - 24} h24 l-4 22 h-16z" fill="#d9a83a" stroke="#6a4a1a" stroke-width="2"/>${ring(3, '#d9a83a', 'opacity=".8"')}`;
  }
  if (era === 'egypt') {
    return `${rect(s.x0 - 18, s.top - 6, 18, s.bottom - s.top + 6, '#d6ac6a')}${rect(s.x1, s.top - 6, 18, s.bottom - s.top + 6, '#d6ac6a')}
      ${[0, 1, 2, 3, 4, 5].map((i) => rect(s.x0 - 14, s.top + 20 + i * 34, 10, 20, i % 2 ? '#2a6ac0' : '#c23b26') + rect(s.x1 + 4, s.top + 20 + i * 34, 10, 20, i % 2 ? '#c23b26' : '#2a6ac0')).join('')}
      <path d="M${s.x0 - 30} ${s.top - 6} h${s.x1 - s.x0 + 60} l-8 -26 h${-(s.x1 - s.x0 + 44)}z" fill="#e0b040" stroke="#8a6030" stroke-width="2"/>
      ${rect(s.x0 - 30, s.top - 10, s.x1 - s.x0 + 60, 6, '#2a6ac0')}
      <circle cx="200" cy="${s.top - 20}" r="7" fill="#d23a1a"/>`;
  }
  return `${ring(20, '#868a98')}${ring(20, '#2e303a', 'stroke-dasharray="2 18" opacity=".6"')}${ring(3, '#c27cff', 'opacity=".7"')}`;
}

/**
 * Calque du portail d'une ère : tourbillon animé découpé à la forme du
 * passage et son cadre ; fermé, une grille et un cadenas.
 */
export function portalSvg(era: string, open: boolean): string {
  const s = PORTAL_SHAPE[era];
  if (!s) return '';
  const center = portalCenter(era);
  const c = VORTEX[era]!;
  const R = s.kind === 'round' ? s.r + 4 : Math.hypot((s.x1 - s.x0) / 2, (s.bottom - s.top) / 2 + 10) + 4;
  let bars = '';
  for (let x = center[0] - 60; x <= center[0] + 60; x += 20) bars += rect(x - 3, center[1] - 200, 6, 400, '#4a4650');
  bars += rect(center[0] - 100, center[1] - 30, 200, 8, '#4a4650') + rect(center[0] - 100, center[1] + 40, 200, 8, '#4a4650');
  const inner = open
    ? `<g transform="translate(${center[0]} ${center[1]})"><g class="spin">${spiral(R, c, era.length * 7)}</g></g>
       <path d="${shapeD(s)}" fill="url(#vrim)"/>`
    : `<path d="${shapeD(s)}" fill="#14121a"/>${bars}`;
  return `<defs>${rad('vbg', [[0, c[1], 0.9], [0.45, c[0]], [1, c[0]]])}${rad('vrim', [[0.6, '#000', 0], [1, '#000', 0.55]])}
      ${rad('pglow', [[0, c[1], 0.7], [1, c[1], 0]])}<clipPath id="pclip"><path d="${shapeD(s)}"/></clipPath></defs>
    ${open ? `<ellipse class="glow" cx="${center[0]}" cy="${center[1]}" rx="${n(R * 1.15)}" ry="${n(R * 1.15)}" fill="url(#pglow)"/>` : ''}
    <g clip-path="url(#pclip)">${inner}</g>
    <g class="frame">${portalFrame(era, s)}</g>
    ${
      open
        ? ''
        : `<g class="lock" transform="translate(${center[0]} ${center[1]})">
             <path d="M-18 -8 v-12 a18 18 0 0 1 36 0 v12" stroke="#c8c0b0" stroke-width="7" fill="none"/>
             <rect x="-27" y="-10" width="54" height="42" rx="8" fill="#8a7a5a" stroke="#2a1b14" stroke-width="4"/>
             <circle cx="0" cy="7" r="6" fill="#2a1b14"/><rect x="-3" y="7" width="6" height="14" fill="#2a1b14"/></g>`
    }
    <path class="hit" d="${shapeD(s, 10)}" fill="transparent"/>`;
}

// ————————————————————————————————————— Salles peintes (Gemini)
//
// Quand une salle peinte existe (src/assets/menu/<lieu>.webp, produite par
// tools/art/menu.py), elle remplace le dessin : image 9:16 calée en bas du
// repère 400 × 800, ouverture du portail transparente avec le tourbillon
// derrière. rooms.json donne la place de l'ouverture (et, pour le Repaire,
// celle des meubles à toucher).

interface Box {
  x0: number;
  y0: number;
  x1: number;
  y1: number;
}
/** Mur du fond d'une salle peinte et hauteur du point de fuite (repère des salles). */
interface RoomBox extends Box {
  vy: number;
}
interface RoomMeta {
  hole?: Box;
  props?: Record<string, Box>;
  box?: RoomBox;
}

const ROOM_URLS = import.meta.glob('../assets/menu/*.webp', { eager: true, query: '?url', import: 'default' }) as Record<string, string>;
const ROOM_META = (Object.values(import.meta.glob('../assets/menu/rooms.json', { eager: true, import: 'default' }))[0] ?? {}) as Record<string, RoomMeta>;

const WALL_URLS = import.meta.glob('../assets/menu/walls/*.webp', { eager: true, query: '?url', import: 'default' }) as Record<string, string>;

/** Hauteur d'une salle peinte (9:16) et son haut dans le repère des salles. */
export const PAINTED_H = (ART_W * 16) / 9;
export const PAINTED_Y = ART_H - PAINTED_H;

/**
 * Recul de l'œil (repère des salles). Toute valeur donne la même image : il
 * fixe seulement l'unité des profondeurs (les salles sont mesurées en reculs).
 */
export const EYE = 600;

/**
 * Volume d'une salle peinte, découpée en plans par tools/art/menu.py : le mur
 * du fond, deux murs latéraux (portes transparentes), le sol et le plafond.
 * Les murs latéraux vont du mur du fond jusqu'aux bords de l'image, sur le
 * plan de l'écran ; vue de face, la salle redonne exactement l'image peinte.
 * Profondeurs en reculs de l'œil.
 */
export interface RoomVolume {
  box: RoomBox;
  /** Image entière (le mur du fond et les bandeaux de devant en sont découpés). */
  url: string;
  /** Rapport de taille entre l'ouverture de la salle et son mur du fond (= 1 + profondeur). */
  r: number;
  /** Hauteur du sol et du plafond sur le plan de l'écran. */
  floor: number;
  ceil: number;
  /** Profondeur du bord visible le plus proche du sol et du plafond. */
  zf: number;
  zc: number;
  tex: { l: string; r: string; f: string; c: string };
}

/** Le volume d'une salle peinte, si elle a été découpée en plans. */
export function roomVolume(place: string): RoomVolume | null {
  const url = ROOM_URLS[`../assets/menu/${place}.webp`];
  const box = ROOM_META[place]?.box;
  const tex = (k: string) => WALL_URLS[`../assets/menu/walls/${place}-${k}.webp`];
  const [l, rt, f, c] = ['l', 'r', 'f', 'c'].map(tex);
  if (!url || !box || !l || !rt || !f || !c) return null;
  // Mêmes formules que room_geometry (tools/art/menu.py).
  const r = ART_W / (box.x1 - box.x0);
  const floor = box.vy + (box.y1 - box.vy) * r;
  const ceil = box.vy + (box.y0 - box.vy) * r;
  return {
    box,
    url,
    r,
    floor,
    ceil,
    zf: floor > ART_H ? Math.max(0, (floor - box.vy) / (ART_H - box.vy) - 1) : 0,
    zc: ceil < PAINTED_Y ? Math.max(0, (box.vy - ceil) / (box.vy - PAINTED_Y) - 1) : 0,
    tex: { l, r: rt, f, c },
  };
}

/** L'image d'une salle peinte, réduite à son mur du fond. */
export function backImage(v: RoomVolume): string {
  const b = v.box;
  return `<defs><clipPath id="bwall"><rect x="${n(b.x0)}" y="${n(b.y0)}" width="${n(b.x1 - b.x0)}" height="${n(b.y1 - b.y0)}"/></clipPath></defs>
    <image href="${v.url}" x="0" y="${n(PAINTED_Y)}" width="${ART_W}" height="${n(PAINTED_H)}" preserveAspectRatio="none" pointer-events="none" clip-path="url(#bwall)"/>`;
}

/**
 * Le boulet est posé à cette hauteur : sur le devant du sol des salles peintes
 * (vers 73 % de leur hauteur), sinon sur le sol des salles dessinées.
 */
export const PLATFORM_Y = Object.keys(ROOM_URLS).length ? n(PAINTED_Y + 0.735 * PAINTED_H) : 700;

/** Boîte en fractions de l'image peinte → repère des salles. */
const fromFrac = (x0: number, y0: number, x1: number, y1: number): Box => ({
  x0: x0 * ART_W,
  y0: PAINTED_Y + y0 * PAINTED_H,
  x1: x1 * ART_W,
  y1: PAINTED_Y + y1 * PAINTED_H,
});
/** Place des meubles du Repaire si rooms.json ne la précise pas (celle demandée dans le prompt). */
const PROP_BOX: Record<string, Box> = { wardrobe: fromFrac(0.04, 0.46, 0.26, 0.74), library: fromFrac(0.32, 0.3, 0.68, 0.72) };

/** La salle peinte d'un lieu, s'il y en a une. */
export function paintedRoom(place: string): { image: string; meta: RoomMeta } | null {
  const url = ROOM_URLS[`../assets/menu/${place}.webp`];
  if (!url) return null;
  return {
    image: `<image href="${url}" x="0" y="${n(PAINTED_Y)}" width="${ART_W}" height="${n(PAINTED_H)}" preserveAspectRatio="none" pointer-events="none"/>`,
    meta: ROOM_META[place] ?? {},
  };
}

/** Zone à toucher d'un meuble du Repaire peint, et place de son écriteau. */
export function paintedProp(cls: string): { hit: string; at: Pt } {
  const b = ROOM_META.repaire?.props?.[cls] ?? PROP_BOX[cls] ?? fromFrac(0.3, 0.4, 0.7, 0.7);
  return {
    hit: `<rect x="${n(b.x0)}" y="${n(b.y0)}" width="${n(b.x1 - b.x0)}" height="${n(b.y1 - b.y0)}" fill="transparent"/>`,
    at: [Math.max(66, Math.min(334, (b.x0 + b.x1) / 2)), b.y0 - 16],
  };
}

/**
 * Portail d'une salle peinte : derrière l'image (visible par l'ouverture),
 * le halo et le tourbillon, ou une grille si l'ère est fermée ; devant, le
 * cadenas et la zone à toucher.
 */
export function paintedPortal(era: string, open: boolean, image: string, hole: Box): string {
  const c = VORTEX[era] ?? ['#10306a', '#4fc8ff', '#c8f4ff'];
  const cx = (hole.x0 + hole.x1) / 2;
  const cy = (hole.y0 + hole.y1) / 2;
  const R = Math.hypot(hole.x1 - hole.x0, hole.y1 - hole.y0) / 2 + 4;
  let bars = rect(hole.x0 - 4, hole.y0 - 4, hole.x1 - hole.x0 + 8, hole.y1 - hole.y0 + 8, '#14121a');
  for (let x = cx - 60; x <= cx + 60; x += 20) bars += rect(x - 3, hole.y0 - 4, 6, hole.y1 - hole.y0 + 8, '#4a4650');
  bars += rect(hole.x0 - 4, cy - 30, hole.x1 - hole.x0 + 8, 8, '#4a4650') + rect(hole.x0 - 4, cy + 40, hole.x1 - hole.x0 + 8, 8, '#4a4650');
  const behind = open
    ? `<g transform="translate(${n(cx)} ${n(cy)})"><g class="spin">${spiral(R, c, era.length * 7)}</g></g>
       <circle class="glow" cx="${n(cx)}" cy="${n(cy)}" r="${n(R * 0.45)}" fill="url(#pglow)"/>
       <ellipse cx="${n(cx)}" cy="${n(cy)}" rx="${n((hole.x1 - hole.x0) / 2 + 6)}" ry="${n((hole.y1 - hole.y0) / 2 + 6)}" fill="url(#vrim)"/>`
    : bars;
  const lock = open
    ? ''
    : `<g class="lock" transform="translate(${n(cx)} ${n(cy)})">
         <path d="M-18 -8 v-12 a18 18 0 0 1 36 0 v12" stroke="#c8c0b0" stroke-width="7" fill="none"/>
         <rect x="-27" y="-10" width="54" height="42" rx="8" fill="#8a7a5a" stroke="#2a1b14" stroke-width="4"/>
         <circle cx="0" cy="7" r="6" fill="#2a1b14"/><rect x="-3" y="7" width="6" height="14" fill="#2a1b14"/></g>`;
  return `<defs>${rad('vbg', [[0, c[1], 0.9], [0.45, c[0]], [1, c[0]]])}${rad('pglow', [[0, '#fff', 0.7], [0.4, c[2], 0.35], [1, c[1], 0]])}
      ${rad('vrim', [[0.55, '#000', 0], [1, '#000', 0.6]])}</defs>
    ${behind}${image}${lock}
    <rect class="hit" x="${n(hole.x0 - 8)}" y="${n(hole.y0 - 8)}" width="${n(hole.x1 - hole.x0 + 16)}" height="${n(hole.y1 - hole.y0 + 16)}" fill="transparent"/>`;
}
