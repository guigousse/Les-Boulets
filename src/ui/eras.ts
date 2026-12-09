/**
 * Identité visuelle de chaque ère pour l'interface : une scène illustrée (SVG,
 * fond des boutons d'ère et bandeau du menu), une frise et une palette. La
 * palette passe par des variables CSS posées sur #ui : menus, fiches, pause et
 * célébration prennent ainsi l'esthétique de l'ère en cours.
 */

export interface EraLook {
  /** Scène 400 × 200 (fond des boutons et du bandeau). */
  scene: string;
  /** Motif de frise 24 × 12, répété. */
  band: string;
  vars: {
    /** Fond de l'écran. */
    bg: string;
    /** Panneaux (fiches, cartes) : haut et bas du dégradé. */
    panelA: string;
    panelB: string;
    /** Cadres, titres, médaillons. */
    frame: string;
    title: string;
    titleShadow: string;
    /** Boutons ordinaires. */
    btnA: string;
    btnB: string;
    btnBorder: string;
    /** Plaques des niveaux. */
    nodeA: string;
    nodeB: string;
    /** Couleur secondaire (étiquettes, jauges). */
    accent: string;
    /** Encre sur les pastilles claires. */
    ink: string;
  };
}

const svg = (w: number, h: number, body: string, aspect = 'xMidYMid slice'): string =>
  `url("data:image/svg+xml,${encodeURIComponent(
    `<svg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 ${w} ${h}' preserveAspectRatio='${aspect}'>${body}</svg>`,
  )}")`;

const scene = (body: string): string => svg(400, 200, body);
const band = (body: string): string => svg(24, 12, body, 'none');

/** Rayons d'un soleil centré en (cx, cy). */
function rays(cx: number, cy: number, r0: number, r1: number, n: number, fill: string, opacity = 1): string {
  let d = '';
  for (let i = 0; i < n; i++) {
    const a = (i / n) * Math.PI * 2;
    const b = a + Math.PI / n / 1.6;
    const p = (r: number, t: number) => `${(cx + Math.cos(t) * r).toFixed(1)} ${(cy + Math.sin(t) * r).toFixed(1)}`;
    d += `M${p(r0, a)}L${p(r1, (a + b) / 2)}L${p(r0, b)}Z`;
  }
  return `<path d='${d}' fill='${fill}' opacity='${opacity}'/>`;
}

function stars(n: number, seed: number, h = 140): string {
  let s = seed;
  const rnd = () => ((s = (s * 9301 + 49297) % 233280) / 233280);
  let out = '';
  for (let i = 0; i < n; i++) out += `<circle cx='${(rnd() * 400).toFixed(0)}' cy='${(rnd() * h).toFixed(0)}' r='${(0.5 + rnd() * 1.3).toFixed(1)}' fill='#fff' opacity='${(0.4 + rnd() * 0.6).toFixed(2)}'/>`;
  return out;
}

function gear(cx: number, cy: number, r: number, teeth: number, fill: string): string {
  let d = '';
  for (let i = 0; i < teeth * 2; i++) {
    const a = (i / (teeth * 2)) * Math.PI * 2;
    const rr = i % 2 ? r : r * 1.22;
    const a2 = a + Math.PI / teeth;
    d += `${i ? 'L' : 'M'}${(cx + Math.cos(a) * rr).toFixed(1)} ${(cy + Math.sin(a) * rr).toFixed(1)}L${(cx + Math.cos(a2) * rr).toFixed(1)} ${(cy + Math.sin(a2) * rr).toFixed(1)}`;
  }
  return `<path d='${d}Z' fill='${fill}'/><circle cx='${cx}' cy='${cy}' r='${r * 0.35}' fill='#2a1a10'/>`;
}

const AZTEC: EraLook = {
  scene: scene(`
    <defs><linearGradient id='s' x1='0' y1='0' x2='0' y2='1'><stop offset='0' stop-color='#ff9a3c'/><stop offset='.55' stop-color='#e0603a'/><stop offset='1' stop-color='#3a2a1a'/></linearGradient></defs>
    <rect width='400' height='200' fill='url(#s)'/>
    ${rays(300, 70, 34, 70, 16, '#ffd45c', 0.55)}
    <circle cx='300' cy='70' r='30' fill='#ffe07a'/>
    <path d='M0 160 C40 120 70 150 100 125 C130 100 150 140 180 130 L180 200 L0 200Z' fill='#1f5a2a'/>
    <path d='M250 200 L250 135 C290 110 330 140 360 118 C380 108 395 120 400 115 L400 200Z' fill='#1f5a2a'/>
    <path d='M110 200V176h18V158h18V140h18V122h18V108h36v14h18v18h18v18h18v18h18v24z' fill='#7d7461'/>
    <path d='M110 200V176h18V158h18V140h18V122h18V108h36v14h18v18h18v18h18v18h18v24z' fill='none' stroke='#3e382c' stroke-width='2'/>
    <rect x='190' y='86' width='36' height='22' fill='#5e5646'/><rect x='202' y='94' width='12' height='14' fill='#1a120a'/>
    <path d='M186 86h44l-6-8h-32z' fill='#e0a92e'/>
    <rect x='199' y='122' width='18' height='78' fill='#5e5646'/>
    ${[176, 158, 140, 122].map((y) => `<rect x='110' y='${y}' width='196' height='3' fill='#e0a92e' opacity='.55'/>`).join('')}
    <path d='M0 200 C30 170 50 185 70 165 C80 180 95 170 100 200Z' fill='#123d1c'/>
    <path d='M330 200 C345 160 370 175 380 150 C390 170 400 160 400 200Z' fill='#123d1c'/>`),
  band: band(`<rect width='24' height='12' fill='#c23b26'/><path d='M0 12V8h5V4h5V1h4v3h5v4h5v4z' fill='#2fc4b2' stroke='#f4c34a' stroke-width='1'/>`),
  vars: {
    bg: 'radial-gradient(ellipse 80% 40% at 50% 0%, rgba(255,190,100,.35), transparent 70%), radial-gradient(ellipse at 0% 100%, #1f4a26 0, transparent 45%), radial-gradient(ellipse at 100% 90%, #1f4a26 0, transparent 45%), linear-gradient(#3b2614, #1d2b22 45%, #0b0805)',
    panelA: '#4a3420',
    panelB: '#241a10',
    frame: '#f4c34a',
    title: '#f4c34a',
    titleShadow: '#3a1604',
    btnA: '#5a3e24',
    btnB: '#3a2614',
    btnBorder: '#8a6a3a',
    nodeA: '#7a6244',
    nodeB: '#4a3622',
    accent: '#2fc4b2',
    ink: '#3a1604',
  },
};

const EGYPT: EraLook = {
  scene: scene(`
    <defs><linearGradient id='s' x1='0' y1='0' x2='0' y2='1'><stop offset='0' stop-color='#3a6ab0'/><stop offset='.5' stop-color='#f0b45a'/><stop offset='1' stop-color='#e89a3a'/></linearGradient></defs>
    <rect width='400' height='200' fill='url(#s)'/>
    <circle cx='90' cy='62' r='26' fill='#fff1b0'/><circle cx='90' cy='62' r='36' fill='#fff1b0' opacity='.25'/>
    <path d='M170 160 L250 58 L330 160Z' fill='#d9a85a'/><path d='M250 58 L330 160 L262 160Z' fill='#a87a3a'/>
    <path d='M60 165 L115 98 L170 165Z' fill='#d9a85a'/><path d='M115 98 L170 165 L124 165Z' fill='#a87a3a'/>
    <path d='M310 168 L348 122 L386 168Z' fill='#c99a52'/><path d='M348 122 L386 168 L354 168Z' fill='#9a6e34'/>
    <path d='M244 66h12l-6-8z' fill='#ffd45c'/>
    <path d='M0 170 C60 150 120 178 200 162 C280 148 340 176 400 160 L400 200 L0 200Z' fill='#f2c27a'/>
    <path d='M0 186 C80 176 160 196 240 184 C310 174 360 190 400 182 L400 200 L0 200Z' fill='#e0a95e'/>
    <rect x='0' y='191' width='400' height='9' fill='#2a7ac0' opacity='.85'/>
    <path d='M36 190 C34 160 40 140 44 128' stroke='#6a4a20' stroke-width='4' fill='none'/>
    <path d='M44 128 C30 122 22 128 16 136 M44 128 C56 118 66 122 74 130 M44 128 C40 114 46 106 54 104 M44 128 C34 112 24 112 18 116' stroke='#2f7a3a' stroke-width='5' fill='none' stroke-linecap='round'/>`),
  band: band(`<rect width='24' height='12' fill='#1f4fa0'/><path d='M0 12 L6 3 L12 12 L18 3 L24 12Z' fill='#f4c34a'/><circle cx='6' cy='8' r='1.6' fill='#c23b26'/><circle cx='18' cy='8' r='1.6' fill='#3fb6c9'/>`),
  vars: {
    bg: 'radial-gradient(ellipse 80% 40% at 50% 0%, rgba(255,230,150,.35), transparent 70%), radial-gradient(ellipse at 50% 110%, #c98a3a 0, transparent 55%), linear-gradient(#2a4a7a, #5e4a2a 50%, #1a1208)',
    panelA: '#6a5232',
    panelB: '#2e2214',
    frame: '#ffd45c',
    title: '#ffe48a',
    titleShadow: '#1f3a7a',
    btnA: '#2a5aa0',
    btnB: '#183a70',
    btnBorder: '#7fb0ff',
    nodeA: '#c9a062',
    nodeB: '#8a6a3a',
    accent: '#3fb6c9',
    ink: '#1f2a50',
  },
};

const MEDIEVAL: EraLook = {
  scene: scene(`
    <defs><linearGradient id='s' x1='0' y1='0' x2='0' y2='1'><stop offset='0' stop-color='#141a3a'/><stop offset='.7' stop-color='#3a3a6a'/><stop offset='1' stop-color='#5a4a6a'/></linearGradient></defs>
    <rect width='400' height='200' fill='url(#s)'/>
    ${stars(40, 7, 110)}
    <circle cx='320' cy='48' r='20' fill='#f4f0d0'/><circle cx='328' cy='42' r='18' fill='#141a3a' opacity='.9'/>
    <path d='M0 175 C80 140 140 165 200 150 C270 132 330 160 400 140 L400 200 L0 200Z' fill='#2a3a2a'/>
    <rect x='120' y='100' width='160' height='70' fill='#7a7f88'/>
    <path d='M120 100v-8h12v8h12v-8h12v8h12v-8h12v8h12v-8h12v8h12v-8h12v8h12v-8h12v8h12v-8h12v8z' fill='#7a7f88'/>
    <rect x='100' y='70' width='40' height='100' fill='#6a6f78'/><path d='M96 70 L120 38 L144 70Z' fill='#c0392b'/>
    <rect x='260' y='70' width='40' height='100' fill='#6a6f78'/><path d='M256 70 L280 38 L304 70Z' fill='#2b4fc0'/>
    <rect x='180' y='56' width='40' height='114' fill='#6a6f78'/><path d='M176 56 L200 20 L224 56Z' fill='#c0392b'/>
    <path d='M200 20 V6' stroke='#d0d0d0' stroke-width='2'/><path d='M200 6 h16 l-4 4 l4 4 h-16z' fill='#f4c34a'/>
    <path d='M186 170 v-30 a14 14 0 0 1 28 0 v30z' fill='#2a1a10'/>
    ${[[112, 100], [272, 100], [192, 84], [192, 118]].map(([x, y]) => `<rect x='${x}' y='${y}' width='16' height='20' rx='8' fill='#ffcf6a'/>`).join('')}
    <path d='M146 104 v34 l9 -6 l9 6 v-34z' fill='#c0392b'/><path d='M236 104 v34 l9 -6 l9 6 v-34z' fill='#2b4fc0'/>
    <path d='M0 200 L0 182 C60 170 120 190 200 178 C280 168 340 186 400 176 L400 200Z' fill='#1a261a'/>`),
  band: band(`<rect width='24' height='12' fill='#5a5f68'/><path d='M0 12V4h6v4h6V4h6v4h6v4z' fill='#9aa0aa'/><rect x='0' y='10' width='24' height='2' fill='#c0392b'/>`),
  vars: {
    bg: 'radial-gradient(ellipse 70% 40% at 80% 0%, rgba(240,240,210,.18), transparent 70%), radial-gradient(ellipse at 50% 110%, #2a3a2a 0, transparent 55%), linear-gradient(#141a3a, #2a2a44 50%, #0c0c14)',
    panelA: '#4a4e58',
    panelB: '#1e2028',
    frame: '#d6b04a',
    title: '#f0e2b0',
    titleShadow: '#7a1a12',
    btnA: '#8a2a20',
    btnB: '#5a1810',
    btnBorder: '#d6b04a',
    nodeA: '#6a6f78',
    nodeB: '#3e424a',
    accent: '#5a8aff',
    ink: '#2a1208',
  },
};

const STEAM: EraLook = {
  scene: scene(`
    <defs><linearGradient id='s' x1='0' y1='0' x2='0' y2='1'><stop offset='0' stop-color='#6a4a3a'/><stop offset='.6' stop-color='#c8844a'/><stop offset='1' stop-color='#4a3020'/></linearGradient></defs>
    <rect width='400' height='200' fill='url(#s)'/>
    <ellipse cx='90' cy='60' rx='60' ry='16' fill='#e8c8a0' opacity='.35'/><ellipse cx='300' cy='40' rx='80' ry='14' fill='#e8c8a0' opacity='.3'/>
    <g><ellipse cx='250' cy='58' rx='58' ry='18' fill='#8a5a3a'/><ellipse cx='250' cy='52' rx='54' ry='10' fill='#a87048' opacity='.7'/>
    ${[214, 238, 262, 286].map((x) => `<path d='M${x} 41 v34' stroke='#5a3a20' stroke-width='2'/>`).join('')}
    <rect x='236' y='78' width='28' height='10' rx='3' fill='#4a2a18'/><path d='M306 58 l14 -10 v20z' fill='#6a4028'/></g>
    <rect x='40' y='80' width='18' height='90' fill='#3a2418'/><rect x='70' y='60' width='16' height='110' fill='#3a2418'/>
    <circle cx='50' cy='68' r='12' fill='#d8c8b8' opacity='.5'/><circle cx='60' cy='52' r='16' fill='#d8c8b8' opacity='.4'/><circle cx='80' cy='44' r='13' fill='#d8c8b8' opacity='.45'/>
    <rect x='20' y='120' width='120' height='60' fill='#5a3a26'/>
    ${[30, 54, 78, 102].map((x) => `<rect x='${x}' y='132' width='14' height='18' fill='#ffcf6a' opacity='.85'/>`).join('')}
    ${gear(330, 150, 34, 10, '#b87a3a')}${gear(270, 172, 22, 8, '#d89a4a')}${gear(372, 104, 18, 7, '#8a5a2a')}
    <rect x='0' y='182' width='400' height='18' fill='#2a1a10'/><rect x='0' y='182' width='400' height='3' fill='#d68a2e'/>`),
  band: band(`<rect width='24' height='12' fill='#6a4028'/><rect y='0' width='24' height='3' fill='#d68a2e'/><rect y='9' width='24' height='3' fill='#d68a2e'/><circle cx='6' cy='6' r='2' fill='#ffc16b'/><circle cx='18' cy='6' r='2' fill='#ffc16b'/>`),
  vars: {
    bg: 'radial-gradient(ellipse 80% 40% at 50% 0%, rgba(255,190,110,.3), transparent 70%), radial-gradient(ellipse at 100% 100%, #5a3a20 0, transparent 50%), linear-gradient(#4a3020, #2e241c 50%, #120c08)',
    panelA: '#5e4430',
    panelB: '#2a1c12',
    frame: '#e8a24a',
    title: '#ffc16b',
    titleShadow: '#3a1a08',
    btnA: '#7a4a28',
    btnB: '#4a2a14',
    btnBorder: '#e8a24a',
    nodeA: '#8a6a4a',
    nodeB: '#4e3a28',
    accent: '#d6c08a',
    ink: '#3a1a08',
  },
};

const FUTURE: EraLook = {
  scene: scene(`
    <defs><linearGradient id='s' x1='0' y1='0' x2='0' y2='1'><stop offset='0' stop-color='#05081a'/><stop offset='.7' stop-color='#1a1450'/><stop offset='1' stop-color='#3a1a6a'/></linearGradient>
    <linearGradient id='p' x1='0' y1='0' x2='1' y2='1'><stop offset='0' stop-color='#ff7ad9'/><stop offset='1' stop-color='#6a4cff'/></linearGradient></defs>
    <rect width='400' height='200' fill='url(#s)'/>
    ${stars(70, 3, 150)}
    <circle cx='300' cy='64' r='34' fill='url(#p)'/>
    <ellipse cx='300' cy='64' rx='58' ry='12' fill='none' stroke='#3ef0c8' stroke-width='3' transform='rotate(-14 300 64)'/>
    <circle cx='70' cy='40' r='8' fill='#a6fff0' opacity='.8'/>
    ${[[20, 120, 30], [56, 100, 24], [86, 136, 34], [126, 90, 26], [158, 116, 30], [194, 70, 22], [222, 110, 36], [264, 96, 24], [294, 128, 34], [334, 104, 26], [366, 124, 34]]
      .map(([x, y, w]) => `<rect x='${x}' y='${y}' width='${w}' height='${200 - y!}' fill='#121a36'/><rect x='${x}' y='${y}' width='${w}' height='2' fill='${(x! / 10) % 2 > 1 ? '#3ef0c8' : '#ff4fd8'}'/>`)
      .join('')}
    ${[[30, 140], [66, 120], [96, 150], [134, 110], [168, 130], [200, 90], [232, 130], [270, 116], [304, 146], [342, 122], [376, 140]]
      .map(([x, y], i) => `<rect x='${x}' y='${y}' width='6' height='3' fill='${i % 2 ? '#3ef0c8' : '#ffd0ff'}' opacity='.9'/><rect x='${x! + 8}' y='${y! + 14}' width='6' height='3' fill='#3ef0c8' opacity='.7'/>`)
      .join('')}
    <path d='M0 196 H400' stroke='#3ef0c8' stroke-width='3'/>`),
  band: band(`<rect width='24' height='12' fill='#0a0f22'/><path d='M0 6 H8 L11 3 H24' stroke='#3ef0c8' stroke-width='1.5' fill='none'/><circle cx='11' cy='3' r='1.5' fill='#ff4fd8'/><path d='M0 10 H24' stroke='#6a4cff' stroke-width='1'/>`),
  vars: {
    bg: 'radial-gradient(ellipse 70% 40% at 70% 0%, rgba(106,76,255,.35), transparent 70%), radial-gradient(ellipse at 0% 100%, rgba(62,240,200,.18) 0, transparent 50%), linear-gradient(#05081a, #121726 50%, #04050c)',
    panelA: '#1e2848',
    panelB: '#0a0e1e',
    frame: '#3ef0c8',
    title: '#a6fff0',
    titleShadow: '#4a1a8a',
    btnA: '#2a2f5a',
    btnB: '#161a36',
    btnBorder: '#6a4cff',
    nodeA: '#2c3550',
    nodeB: '#161c30',
    accent: '#ff4fd8',
    ink: '#0a1a2a',
  },
};

export const ERA_LOOKS: Record<string, EraLook> = {
  aztec: AZTEC,
  egypt: EGYPT,
  medieval: MEDIEVAL,
  steam: STEAM,
  future: FUTURE,
};

/** Ambiance neutre de l'écran des ères : une salle du temps, or et nuit. */
const TIME_BG =
  'radial-gradient(circle at 50% 18%, rgba(255,212,92,.28), transparent 42%), repeating-conic-gradient(from 0deg at 50% 18%, rgba(255,212,92,.05) 0 6deg, transparent 6deg 15deg), linear-gradient(#1a1020, #120d0a 60%, #08060a)';

export function eraLook(worldId: string): EraLook {
  return ERA_LOOKS[worldId] ?? AZTEC;
}

/** Pose la palette d'une ère (ou celle de l'écran des ères) sur un élément. */
export function applyEra(el: HTMLElement, worldId: string | null): void {
  const look = eraLook(worldId ?? 'aztec');
  const v = look.vars;
  const set = (k: string, val: string) => el.style.setProperty(k, val);
  set('--era-bg', worldId ? v.bg : TIME_BG);
  set('--fret', look.band);
  set('--panel-a', v.panelA);
  set('--panel-b', v.panelB);
  set('--frame', v.frame);
  set('--gold', v.frame);
  set('--title', v.title);
  set('--title-shadow', v.titleShadow);
  set('--btn-a', v.btnA);
  set('--btn-b', v.btnB);
  set('--btn-border', v.btnBorder);
  set('--node-a', v.nodeA);
  set('--node-b', v.nodeB);
  set('--turq', v.accent);
  set('--accent', v.accent);
  set('--era-ink', v.ink);
  set('--scene', look.scene);
  el.dataset.era = worldId ?? 'time';
}
