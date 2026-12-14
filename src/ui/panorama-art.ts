/**
 * Illustrations du panorama de l'aventure : un tableau portrait par lieu
 * (le Repaire, puis les cinq ères), peint en SVG. Repère commun : 400 × 800,
 * débordant de 60 de chaque côté (viewBox -60 0 520 800) pour que deux
 * tableaux voisins se fondent l'un dans l'autre. Le centre est réservé au
 * portail, peint sur un calque à part (voir panorama.ts) ; la plate-forme où
 * roule le boulet occupe le bas (à partir de PLATFORM_Y).
 */

export const ART_X0 = -60;
export const ART_W = 520;
export const ART_H = 800;
/** Dessus de la plate-forme (le boulet roule dessus). */
export const PLATFORM_Y = 652;
/** Centre et diamètre du portail. */
export const PORTAL = { x: 200, y: 410, d: 236 };

type Pt = [number, number];

function rnd(seed: number): () => number {
  let s = seed;
  return () => (s = (s * 9301 + 49297) % 233280) / 233280;
}

const poly = (pts: Pt[], fill: string, extra = ''): string =>
  `<path d="M${pts.map(([x, y]) => `${x.toFixed(1)} ${y.toFixed(1)}`).join('L')}Z" fill="${fill}" ${extra}/>`;

function sky(id: string, stops: [number, string][]): string {
  return `<defs><linearGradient id="${id}" x1="0" y1="0" x2="0" y2="1">${stops
    .map(([o, c]) => `<stop offset="${o}" stop-color="${c}"/>`)
    .join('')}</linearGradient></defs><rect x="-60" y="0" width="520" height="800" fill="url(#${id})"/>`;
}

function stars(n: number, seed: number, y1: number): string {
  const r = rnd(seed);
  let out = '';
  for (let i = 0; i < n; i++)
    out += `<circle cx="${(-60 + r() * 520).toFixed(0)}" cy="${(r() * y1).toFixed(0)}" r="${(0.6 + r() * 1.6).toFixed(1)}" fill="#fff" opacity="${(0.35 + r() * 0.65).toFixed(2)}"/>`;
  return out;
}

function rays(cx: number, cy: number, r0: number, r1: number, n: number, fill: string, op: number): string {
  let d = '';
  for (let i = 0; i < n; i++) {
    const a = (i / n) * Math.PI * 2;
    const b = a + Math.PI / n / 1.6;
    const p = (r: number, t: number) => `${(cx + Math.cos(t) * r).toFixed(1)} ${(cy + Math.sin(t) * r).toFixed(1)}`;
    d += `M${p(r0, a)}L${p(r1, (a + b) / 2)}L${p(r0, b)}Z`;
  }
  return `<path d="${d}" fill="${fill}" opacity="${op}"/>`;
}

/** Une silhouette de relief (collines, dunes) entre x0 et x1, au-dessus de la ligne y. */
function ridge(seed: number, y: number, amp: number, fill: string, step = 40): string {
  const r = rnd(seed);
  const pts: Pt[] = [[-60, 800]];
  for (let x = -60; x <= 460; x += step) pts.push([x, y - r() * amp]);
  pts.push([460, 800]);
  return `<path d="M${pts.map(([x, yy], i) => (i === 0 || i === pts.length - 1 ? `${x} ${yy}` : `${x} ${yy.toFixed(1)}`)).join('L')}Z" fill="${fill}"/>`;
}

function gear(cx: number, cy: number, r: number, teeth: number, fill: string, hole = '#2a1a10'): string {
  let d = '';
  for (let i = 0; i < teeth * 2; i++) {
    const a = (i / (teeth * 2)) * Math.PI * 2;
    const rr = i % 2 ? r : r * 1.2;
    const a2 = a + Math.PI / teeth;
    d += `${i ? 'L' : 'M'}${(cx + Math.cos(a) * rr).toFixed(1)} ${(cy + Math.sin(a) * rr).toFixed(1)}L${(cx + Math.cos(a2) * rr).toFixed(1)} ${(cy + Math.sin(a2) * rr).toFixed(1)}`;
  }
  return `<path d="${d}Z" fill="${fill}"/><circle cx="${cx}" cy="${cy}" r="${(r * 0.38).toFixed(1)}" fill="${hole}"/>`;
}

/** Plate-forme : dalle de façade et rebord, sur toute la largeur. */
function platform(top: string, face: string, edge: string, joints: string, step = 64): string {
  let j = '';
  for (let x = -60 + step / 2; x < 460; x += step) j += `<rect x="${x}" y="${PLATFORM_Y + 14}" width="3" height="${800 - PLATFORM_Y}" fill="${joints}"/>`;
  return `<rect x="-60" y="${PLATFORM_Y}" width="520" height="${800 - PLATFORM_Y}" fill="${face}"/>
    ${j}
    <rect x="-60" y="${PLATFORM_Y}" width="520" height="14" fill="${top}"/>
    <rect x="-60" y="${PLATFORM_Y + 14}" width="520" height="4" fill="${edge}"/>
    <rect x="-60" y="${PLATFORM_Y + 18}" width="520" height="30" fill="#000" opacity=".18"/>`;
}

/** Halo derrière le portail (l'emplacement réservé, lisible même portail éteint). */
function portalBed(color: string): string {
  return `<defs><radialGradient id="pb"><stop offset="0" stop-color="${color}" stop-opacity=".55"/><stop offset="1" stop-color="${color}" stop-opacity="0"/></radialGradient></defs>
    <circle cx="${PORTAL.x}" cy="${PORTAL.y}" r="${PORTAL.d * 0.85}" fill="url(#pb)"/>`;
}

function palm(x: number, y: number, h: number, s = 1): string {
  const top: Pt = [x + 10 * s, y - h];
  const fr = (dx: number, dy: number) =>
    `<path d="M${top[0]} ${top[1]} Q${top[0] + dx * 0.5} ${top[1] + dy - 26} ${top[0] + dx} ${top[1] + dy}" stroke="#2f7a3a" stroke-width="9" fill="none" stroke-linecap="round"/>`;
  return `<path d="M${x} ${y} Q${x - 6 * s} ${y - h * 0.5} ${top[0]} ${top[1]}" stroke="#6a4a20" stroke-width="8" fill="none"/>
    ${fr(-56, 18)}${fr(52, 22)}${fr(-34, 40)}${fr(30, 44)}${fr(4, -30)}`;
}

function leaf(x: number, y: number, len: number, angle: number, fill: string): string {
  return `<g transform="translate(${x} ${y}) rotate(${angle})"><path d="M0 0 C${len * 0.3} ${-len * 0.28} ${len * 0.75} ${-len * 0.22} ${len} 0 C${len * 0.75} ${len * 0.22} ${len * 0.3} ${len * 0.28} 0 0Z" fill="${fill}"/><path d="M0 0 L${len * 0.92} 0" stroke="#0e3016" stroke-width="2" opacity=".5"/></g>`;
}

// ————————————————————————————————————— Le Repaire
function repaire(): string {
  let planks = '';
  for (let x = -60; x < 460; x += 46) planks += `<rect x="${x}" y="0" width="44" height="${PLATFORM_Y}" fill="${(x / 46) % 2 ? '#5a3a22' : '#62402a'}"/><rect x="${x + 44}" y="0" width="2" height="${PLATFORM_Y}" fill="#2e1c10"/>`;
  return `${planks}
    <rect x="-60" y="0" width="520" height="${PLATFORM_Y}" fill="url(#rw)"/>
    <defs><radialGradient id="rw" cx=".5" cy=".55" r=".7"><stop offset="0" stop-color="#ffb060" stop-opacity=".28"/><stop offset="1" stop-color="#000" stop-opacity=".55"/></radialGradient>
    <linearGradient id="rn" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#16204a"/><stop offset="1" stop-color="#3a3a7a"/></linearGradient></defs>
    <rect x="-60" y="96" width="520" height="16" fill="#3a2414"/>
    <g>
      <rect x="128" y="132" width="144" height="150" rx="70" fill="#2e1c10"/>
      <rect x="138" y="142" width="124" height="134" rx="62" fill="url(#rn)"/>
      ${stars(16, 5, 140).replace(/cx="(-?\d+)"/g, (_m, v) => `cx="${150 + (Number(v) + 60) * 0.2}"`).replace(/cy="(\d+)"/g, (_m, v) => `cy="${150 + Number(v) * 0.7}"`)}
      <circle cx="226" cy="176" r="14" fill="#f4f0d0"/><circle cx="232" cy="171" r="12" fill="#2a2e60"/>
      <rect x="198" y="142" width="5" height="134" fill="#2e1c10"/><rect x="138" y="206" width="124" height="5" fill="#2e1c10"/>
    </g>
    <g>
      <rect x="118" y="440" width="164" height="${PLATFORM_Y - 440}" fill="#4a4048"/>
      <rect x="132" y="470" width="136" height="${PLATFORM_Y - 470}" rx="8" fill="#1a1010"/>
      <path d="M150 ${PLATFORM_Y} Q170 560 200 520 Q230 560 250 ${PLATFORM_Y}Z" fill="#ff8a2a"/>
      <path d="M168 ${PLATFORM_Y} Q184 590 200 556 Q216 590 232 ${PLATFORM_Y}Z" fill="#ffd45c"/>
      <rect x="106" y="424" width="188" height="20" rx="4" fill="#6a5a60"/>
      <rect x="150" y="300" width="100" height="124" fill="#4a4048" opacity=".7"/>
    </g>
    <rect x="-60" y="${PLATFORM_Y - 6}" width="520" height="6" fill="#2a1a10"/>
    ${platform('#8a5a32', '#5a3a20', '#3a2414', '#3a2414', 46)}
    <ellipse cx="200" cy="${PLATFORM_Y + 4}" rx="150" ry="9" fill="#a8322a" opacity=".85"/>`;
}

/** Armoire du Repaire (élément touchable : le Vestiaire). */
export function wardrobeArt(): string {
  return `<g>
    <rect x="-22" y="0" width="128" height="16" rx="4" fill="#3a2414"/>
    <rect x="-16" y="14" width="116" height="216" rx="6" fill="#7a4a26" stroke="#2a1608" stroke-width="4"/>
    <rect x="-6" y="26" width="46" height="190" rx="4" fill="#8e5a30" stroke="#2a1608" stroke-width="3"/>
    <rect x="44" y="26" width="46" height="190" rx="4" fill="#8e5a30" stroke="#2a1608" stroke-width="3"/>
    <circle cx="34" cy="122" r="4" fill="#ffd45c"/><circle cx="50" cy="122" r="4" fill="#ffd45c"/>
    <path d="M2 50 h30 M2 70 h30 M52 50 h30 M52 70 h30" stroke="#5a3418" stroke-width="2" opacity=".6"/>
    <path d="M-4 230 v10 M92 230 v10" stroke="#2a1608" stroke-width="6"/>
    <path d="M40 -2 q8 -16 24 -10" stroke="#c23b26" stroke-width="5" fill="none" stroke-linecap="round"/>
  </g>`;
}

/** Bibliothèque du Repaire (élément touchable : les Talents). */
export function libraryArt(): string {
  const r = rnd(41);
  const colors = ['#c23b26', '#2fc4b2', '#f4c34a', '#5a8aff', '#7a3a8a', '#3a8a3a', '#e07a2a'];
  let books = '';
  for (const y of [34, 96, 158]) {
    let x = -4;
    while (x < 84) {
      const w = 8 + Math.floor(r() * 9);
      const h = 40 + Math.floor(r() * 16);
      if (x + w > 88) break;
      const lean = r() < 0.12;
      books += `<rect x="${x}" y="${y + 56 - h}" width="${w}" height="${h}" rx="1.5" fill="${colors[Math.floor(r() * colors.length)]}" stroke="#2a1608" stroke-width="1.5" ${lean ? `transform="rotate(8 ${x} ${y + 56})"` : ''}/>`;
      books += `<rect x="${x + 2}" y="${y + 62 - h}" width="${w - 4}" height="2" fill="#ffd45c" opacity=".7"/>`;
      x += w + 1;
    }
  }
  return `<g>
    <rect x="-16" y="0" width="120" height="240" rx="6" fill="#6a3e20" stroke="#2a1608" stroke-width="4"/>
    <rect x="-8" y="10" width="104" height="222" fill="#2e1a0c"/>
    ${books}
    ${[90, 152, 214].map((y) => `<rect x="-12" y="${y}" width="112" height="8" fill="#7a4a26" stroke="#2a1608" stroke-width="2"/>`).join('')}
    <circle cx="70" cy="22" r="10" fill="#d8d0c0" stroke="#2a1608" stroke-width="2"/><circle cx="66" cy="20" r="2" fill="#2a1608"/><circle cx="74" cy="20" r="2" fill="#2a1608"/>
  </g>`;
}

// ————————————————————————————————————— Ère 1 : jungle aztèque
function aztec(): string {
  const steps = (x0: number, w0: number, y0: number, n: number, sh: number, inset: number, fill: string, line: string): string => {
    let out = '';
    for (let i = 0; i < n; i++) {
      const x = x0 + inset * i;
      const w = w0 - inset * 2 * i;
      const y = y0 - sh * (i + 1);
      out += `<rect x="${x}" y="${y}" width="${w}" height="${sh}" fill="${fill}"/><rect x="${x}" y="${y}" width="${w}" height="3" fill="${line}" opacity=".6"/>`;
    }
    return out;
  };
  let leaves = '';
  const r = rnd(17);
  for (let i = 0; i < 9; i++) leaves += leaf(-60 + r() * 50, 120 + i * 60, 70 + r() * 40, -30 + r() * 60, i % 2 ? '#1f6a2a' : '#2a8a36');
  for (let i = 0; i < 9; i++) leaves += leaf(460 - r() * 50, 140 + i * 58, 70 + r() * 40, 150 + r() * 60, i % 2 ? '#1f6a2a' : '#2a8a36');
  return `${sky('az', [[0, '#ffb04a'], [0.45, '#f07a3a'], [0.8, '#a84a2a'], [1, '#3a2a1a']])}
    ${rays(310, 130, 46, 110, 18, '#ffd45c', 0.45)}
    <circle cx="310" cy="130" r="40" fill="#ffe07a"/>
    ${ridge(3, 470, 70, '#7a4a3a', 60)}
    ${ridge(8, 540, 40, '#2a6a32', 30)}
    ${portalBed('#ffd45c')}
    ${steps(-10, 420, PLATFORM_Y, 8, 46, 22, '#8a806a', '#e0a92e')}
    <rect x="150" y="${PLATFORM_Y - 46 * 8 - 46}" width="100" height="46" fill="#6a6250"/>
    <path d="M140 ${PLATFORM_Y - 46 * 8 - 46} h120 l-12 -18 h-96z" fill="#e0a92e"/>
    <rect x="180" y="${PLATFORM_Y - 46 * 8 - 34}" width="40" height="34" fill="#2a1a10"/>
    ${[-40, 440].map((x) => `<path d="M${x} 0 C${x + (x < 200 ? 40 : -40)} 140 ${x + (x < 200 ? 10 : -10)} 260 ${x + (x < 200 ? 50 : -50)} 360" stroke="#2a6a2a" stroke-width="6" fill="none"/>`).join('')}
    ${leaves}
    ${platform('#9a9078', '#6a6250', '#e0a92e', '#4a4436')}`;
}

// ————————————————————————————————————— Ère 2 : Égypte
function egypt(): string {
  const pyr = (cx: number, base: number, h: number, w: number) =>
    poly([[cx - w / 2, base], [cx, base - h], [cx + w / 2, base]], '#e0b060') + poly([[cx, base - h], [cx + w / 2, base], [cx + w * 0.12, base]], '#b07e3e');
  const obelisk = (x: number) => `${poly([[x - 16, PLATFORM_Y], [x - 11, 250], [x, 226], [x + 11, 250], [x + 16, PLATFORM_Y]], '#d9a85a')}
    ${poly([[x, 226], [x + 11, 250], [x + 16, PLATFORM_Y], [x + 4, PLATFORM_Y]], '#a87a3a')}
    ${poly([[x - 6, 238], [x, 226], [x + 6, 238]], '#ffd45c')}
    ${[300, 360, 420, 480, 540].map((y, i) => `<rect x="${x - 6}" y="${y}" width="${i % 2 ? 10 : 6}" height="${i % 2 ? 6 : 12}" fill="#7a5226" opacity=".55"/>`).join('')}`;
  return `${sky('eg', [[0, '#2a5aa8'], [0.45, '#8ab0d8'], [0.7, '#f4c47a'], [1, '#e89a3a']])}
    <circle cx="90" cy="150" r="38" fill="#fff1b0"/><circle cx="90" cy="150" r="56" fill="#fff1b0" opacity=".25"/>
    ${pyr(-10, 560, 210, 300)}${pyr(400, 560, 250, 340)}${pyr(330, 570, 120, 170)}
    ${ridge(21, 575, 22, '#f2c27a', 40)}
    <rect x="-60" y="${PLATFORM_Y - 40}" width="520" height="16" fill="#2a7ac0" opacity=".85"/>
    <rect x="-60" y="${PLATFORM_Y - 36}" width="520" height="3" fill="#bfe4ff" opacity=".6"/>
    ${portalBed('#ffe48a')}
    ${obelisk(52)}${obelisk(348)}
    ${palm(-34, PLATFORM_Y - 24, 190, 1)}${palm(430, PLATFORM_Y - 24, 170, -1)}
    ${platform('#e8c27a', '#c99a52', '#1f4fa0', '#a87a3a', 52)}
    ${[-34, 18, 70, 122, 174, 226, 278, 330, 382, 434].map((x, i) => `<rect x="${x}" y="${PLATFORM_Y + 22}" width="22" height="6" fill="${i % 2 ? '#c23b26' : '#3fb6c9'}" opacity=".8"/>`).join('')}`;
}

// ————————————————————————————————————— Ère 3 : Moyen Âge
function medieval(): string {
  const tower = (x: number, w: number, top: number, roof: string) => {
    let cren = '';
    for (let cx = x; cx < x + w; cx += 16) cren += `<rect x="${cx}" y="${top - 12}" width="10" height="12" fill="#7a7f88"/>`;
    return `<rect x="${x}" y="${top}" width="${w}" height="${PLATFORM_Y - top}" fill="#727780"/>
      <rect x="${x + w - 18}" y="${top}" width="18" height="${PLATFORM_Y - top}" fill="#5e636c"/>
      ${cren}${poly([[x - 8, top - 12], [x + w / 2, top - 96], [x + w + 8, top - 12]], roof)}
      <path d="M${x + w / 2} ${top - 96} v-30" stroke="#d0d0d0" stroke-width="3"/><path d="M${x + w / 2} ${top - 126} h26 l-7 7 l7 7 h-26z" fill="#f4c34a"/>
      ${[top + 50, top + 150, top + 250].map((y) => `<rect x="${x + w / 2 - 9}" y="${y}" width="18" height="30" rx="9" fill="#ffcf6a"/>`).join('')}`;
  };
  return `${sky('md', [[0, '#0e1430'], [0.6, '#2e3062'], [1, '#5a4a6a']])}
    ${stars(70, 9, 460)}
    <circle cx="320" cy="110" r="32" fill="#f4f0d0"/><circle cx="333" cy="101" r="29" fill="#141a3a" opacity=".92"/>
    ${ridge(31, 560, 60, '#24341f', 50)}
    ${portalBed('#ffcf6a')}
    <rect x="40" y="250" width="320" height="${PLATFORM_Y - 250}" fill="#6a6f78"/>
    ${(() => {
      let c = '';
      for (let x = 40; x < 360; x += 24) c += `<rect x="${x}" y="234" width="14" height="16" fill="#6a6f78"/>`;
      return c;
    })()}
    ${(() => {
      let b = '';
      for (let y = 262; y < PLATFORM_Y; y += 22) for (let x = 40 + ((y / 22) % 2) * 18; x < 360; x += 36) b += `<rect x="${x}" y="${y}" width="34" height="2" fill="#4e535c" opacity=".7"/>`;
      return b;
    })()}
    <path d="M90 ${PLATFORM_Y} V430 A110 110 0 0 1 310 430 V${PLATFORM_Y}Z" fill="#2a1a10"/>
    <path d="M90 430 A110 110 0 0 1 310 430" stroke="#8a8f98" stroke-width="14" fill="none"/>
    ${tower(-50, 90, 190, '#c0392b')}${tower(360, 90, 210, '#2b4fc0')}
    <path d="M110 300 v70 l14 -10 l14 10 v-70z" fill="#c0392b"/><path d="M262 300 v70 l14 -10 l14 10 v-70z" fill="#2b4fc0"/>
    ${platform('#8a8f98', '#5e636c', '#c0392b', '#41454c', 40)}`;
}

// ————————————————————————————————————— Ère 4 : Cité Vapeur
function steam(): string {
  const chimney = (x: number, w: number, top: number) => `<rect x="${x}" y="${top}" width="${w}" height="${PLATFORM_Y - top}" fill="#3a2418"/>
    <rect x="${x - 4}" y="${top}" width="${w + 8}" height="12" fill="#5a3a26"/>
    ${[0, 1, 2].map((k) => `<circle cx="${x + w / 2 + (k - 1) * 14}" cy="${top - 26 - k * 34}" r="${18 + k * 8}" fill="#d8c8b8" opacity="${0.5 - k * 0.12}"/>`).join('')}`;
  return `${sky('st', [[0, '#5a3a3a'], [0.5, '#c8844a'], [1, '#4a3020']])}
    <ellipse cx="60" cy="150" rx="110" ry="24" fill="#e8c8a0" opacity=".3"/><ellipse cx="340" cy="90" rx="120" ry="20" fill="#e8c8a0" opacity=".28"/>
    <g>
      <ellipse cx="270" cy="180" rx="96" ry="30" fill="#8a5a3a"/><ellipse cx="270" cy="170" rx="90" ry="16" fill="#a87048" opacity=".7"/>
      ${[200, 236, 272, 308, 344].map((x) => `<path d="M${x} 152 v56" stroke="#5a3a20" stroke-width="2"/>`).join('')}
      <rect x="246" y="212" width="50" height="18" rx="4" fill="#4a2a18"/><path d="M364 180 l24 -16 v32z" fill="#6a4028"/>
    </g>
    ${chimney(-40, 34, 250)}${chimney(10, 26, 310)}${chimney(380, 34, 270)}
    ${portalBed('#ffc16b')}
    ${gear(200, PORTAL.y, 150, 16, '#8a5a2a', '#3a2418')}
    ${gear(66, 560, 54, 10, '#b87a3a')}${gear(350, 540, 64, 11, '#d89a4a')}${gear(410, 430, 36, 8, '#8a5a2a')}
    <path d="M-60 360 H40 Q60 360 60 380 V${PLATFORM_Y}" stroke="#b87a3a" stroke-width="14" fill="none"/>
    <path d="M460 330 H372 Q352 330 352 350 V470" stroke="#b87a3a" stroke-width="14" fill="none"/>
    ${[[40, 360], [352, 350]].map(([x, y]) => `<circle cx="${x}" cy="${y}" r="10" fill="#d68a2e" stroke="#3a2418" stroke-width="2"/>`).join('')}
    ${platform('#d68a2e', '#3a2418', '#ffc16b', '#5a3a26', 36)}
    ${[-42, -6, 30, 66, 102, 138, 174, 210, 246, 282, 318, 354, 390, 426].map((x) => `<circle cx="${x}" cy="${PLATFORM_Y + 7}" r="2.5" fill="#3a2418"/>`).join('')}`;
}

// ————————————————————————————————————— Ère 5 : Néo-Orbite
function future(): string {
  const r = rnd(77);
  let towers = '';
  for (const [x, w, top] of [[-60, 54, 300], [-10, 44, 220], [30, 46, 360], [330, 50, 250], [370, 44, 340], [410, 54, 200]] as const) {
    towers += `<rect x="${x}" y="${top}" width="${w}" height="${PLATFORM_Y - top}" fill="#121a36"/><rect x="${x}" y="${top}" width="${w}" height="3" fill="${r() < 0.5 ? '#3ef0c8' : '#ff4fd8'}"/>`;
    for (let y = top + 20; y < PLATFORM_Y - 10; y += 26)
      for (let xx = x + 6; xx < x + w - 6; xx += 12) if (r() < 0.45) towers += `<rect x="${xx}" y="${y}" width="6" height="4" fill="${r() < 0.6 ? '#3ef0c8' : '#ffd0ff'}" opacity=".85"/>`;
  }
  return `${sky('fu', [[0, '#04061a'], [0.6, '#1a1450'], [1, '#3a1a6a']])}
    ${stars(110, 3, 560)}
    <defs><linearGradient id="pl" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#ff7ad9"/><stop offset="1" stop-color="#6a4cff"/></linearGradient></defs>
    <circle cx="300" cy="140" r="56" fill="url(#pl)"/>
    <ellipse cx="300" cy="140" rx="96" ry="20" fill="none" stroke="#3ef0c8" stroke-width="4" transform="rotate(-14 300 140)"/>
    <circle cx="70" cy="90" r="12" fill="#a6fff0" opacity=".8"/>
    ${ridge(51, 560, 50, '#1a1a40', 40)}
    ${portalBed('#3ef0c8')}
    <ellipse cx="200" cy="${PORTAL.y}" rx="150" ry="150" fill="none" stroke="#6a4cff" stroke-width="6" opacity=".7"/>
    <ellipse cx="200" cy="${PORTAL.y}" rx="168" ry="40" fill="none" stroke="#3ef0c8" stroke-width="3" opacity=".6" transform="rotate(-18 200 ${PORTAL.y})"/>
    ${towers}
    <rect x="96" y="560" width="208" height="10" rx="5" fill="#3ef0c8" opacity=".35"/>
    ${platform('#2c3550', '#121726', '#3ef0c8', '#ff4fd8', 60)}`;
}

/** Les lieux du panorama, de gauche à droite. */
export const PANEL_ART: Record<string, () => string> = {
  repaire: repaire,
  aztec,
  egypt,
  medieval,
  steam,
  future,
};

/** Couleur du ciel au bord de chaque tableau (fond derrière les fondus). */
export const PANEL_TINT: Record<string, string> = {
  repaire: '#3a2414',
  aztec: '#a84a2a',
  egypt: '#e0a95e',
  medieval: '#2a2a44',
  steam: '#4a3020',
  future: '#120d30',
};
