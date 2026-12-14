/**
 * Pictogrammes de l'interface, dessinés pour le jeu (les emojis changent
 * d'allure d'un appareil à l'autre et font « amateur »). Formes pleines,
 * cernées de brun comme le titre, couleur reprise du texte (currentColor).
 * Grille 24 × 24.
 */
export type IconName =
  | 'book'
  | 'shield'
  | 'cloud'
  | 'disk'
  | 'lock'
  | 'skull'
  | 'build'
  | 'palette'
  | 'sound'
  | 'mute'
  | 'home'
  | 'gear'
  | 'check'
  | 'play'
  | 'chest'
  | 'plus'
  | 'burst'
  | 'magnet'
  | 'flame'
  | 'halo'
  | 'jar'
  | 'tag'
  | 'wind'
  | 'horn'
  | 'vibrate'
  | 'hand'
  | 'note'
  | 'keyhole';

const P: Record<IconName, string> = {
  book: '<path d="M4 4.5h6.5A2.5 2.5 0 0 1 12 6v14a2 2 0 0 0-2-1.5H4z"/><path d="M20 4.5h-6.5A2.5 2.5 0 0 0 12 6v14a2 2 0 0 1 2-1.5h6z"/>',
  shield: '<path d="M12 2.5 20 5.5v6c0 5-3.4 8.6-8 10-4.6-1.4-8-5-8-10v-6z"/><path class="d" d="M12 6v12M7.5 10.5h9"/>',
  cloud: '<path d="M7 19a4.5 4.5 0 0 1-.6-9A6 6 0 0 1 18 9.2 4.9 4.9 0 0 1 17.5 19z"/>',
  disk: '<path d="M4 4h13l3 3v13H4z"/><path class="d" d="M8 4v5h8V4M8 20v-6h8v6"/>',
  lock: '<path d="M5 10.5h14V21H5z"/><path class="o" d="M8 10.5V8a4 4 0 0 1 8 0v2.5"/><path class="d" d="M12 14.5v3"/>',
  skull:
    '<path d="M12 2.5c-5 0-8.5 3.4-8.5 8 0 2.7 1.2 4.6 3 5.6V20h11v-3.9c1.8-1 3-2.9 3-5.6 0-4.6-3.5-8-8.5-8z"/><circle class="h" cx="8.6" cy="11" r="2.1"/><circle class="h" cx="15.4" cy="11" r="2.1"/><path class="d" d="M10 20v-2.5M14 20v-2.5"/>',
  build: '<path d="M3 20 9.5 6h5L21 20z"/><path class="d" d="M7 15h10M8.6 11.5h6.8"/>',
  palette:
    '<path d="M12 3a9 9 0 0 0 0 18c1.6 0 2-1 1.4-2.2-.8-1.5.2-3 1.8-3H18a3 3 0 0 0 3-3C21 7 17 3 12 3z"/><circle class="h" cx="7.5" cy="11" r="1.5"/><circle class="h" cx="10.5" cy="7" r="1.5"/><circle class="h" cx="15.5" cy="7.5" r="1.5"/>',
  sound: '<path d="M3 9h4l5-4.5v15L7 15H3z"/><path class="o" d="M15.5 8.5a5 5 0 0 1 0 7M18.5 6a8.5 8.5 0 0 1 0 12"/>',
  mute: '<path d="M3 9h4l5-4.5v15L7 15H3z"/><path class="o" d="m15.5 9 5 6m0-6-5 6"/>',
  home: '<path d="M3 11.5 12 3.5l9 8V21h-6v-6h-6v6H3z"/>',
  gear:
    '<path d="m10.2 2.5h3.6l.6 2.6 1.9.8 2.3-1.4 2.5 2.5-1.4 2.3.8 1.9 2.6.6v3.6l-2.6.6-.8 1.9 1.4 2.3-2.5 2.5-2.3-1.4-1.9.8-.6 2.6h-3.6l-.6-2.6-1.9-.8-2.3 1.4-2.5-2.5 1.4-2.3-.8-1.9-2.6-.6v-3.6l2.6-.6.8-1.9-1.4-2.3 2.5-2.5 2.3 1.4 1.9-.8z"/><circle class="h" cx="12" cy="12" r="3.2"/>',
  check: '<path class="o" d="m4.5 12.5 5 5 10-11"/>',
  play: '<path d="M7 4.5v15l12-7.5z"/>',
  chest: '<path d="M3 10h18v10H3z"/><path d="M3 10a9 5 0 0 1 18 0"/><path class="d" d="M3 13h18M12 11.5v4"/>',
  plus: '<circle cx="12" cy="12" r="9"/><path class="d" d="M12 7.5v9M7.5 12h9"/>',
  burst: '<path d="m12 2 2.4 5.6L20 5l-2 5.8 4 3.2-5.4.7L17 21l-5-3.5L7 21l.4-6.3L2 14l4-3.2L4 5l5.6 2.6z"/>',
  magnet: '<path d="M4 4h5v8a3 3 0 0 0 6 0V4h5v8a8 8 0 0 1-16 0z"/><path class="d" d="M4 8h5M15 8h5"/>',
  flame: '<path d="M12 2.5c1 3.8 6 6 6 11.5a6 6 0 0 1-12 0c0-2.5 1.2-4.2 2.7-5.5.2 1.7 1 2.8 2 3.2C10 9 10.4 5.2 12 2.5z"/>',
  halo: '<ellipse class="o" cx="12" cy="4.5" rx="5.5" ry="2"/><circle cx="12" cy="14.5" r="6.5"/>',
  jar: '<path d="M8 3h8v3c3 1.5 4.5 4.3 4.5 7.5 0 4.4-3.7 7.5-8.5 7.5s-8.5-3.1-8.5-7.5C3.5 10.3 5 7.5 8 6z"/><path class="d" d="M6 12h12"/>',
  tag: '<path d="M3 12.5V4h8.5L21 13.5 13.5 21z"/><circle class="h" cx="7.5" cy="8" r="1.7"/>',
  wind: '<path class="o" d="M3 9h11.5a3 3 0 1 0-3-3M3 14h15a3 3 0 1 1-3 3M3 19h6"/>',
  horn: '<path d="M3 10h3l11-6v16L6 14H3z"/><path d="M17 8a4 4 0 0 1 0 8z"/><path class="d" d="M6 14l1.5 6h3L9 14.8"/>',
  vibrate: '<path d="M8 3h8v18H8z"/><path class="o" d="M4 8v8M20 8v8"/>',
  hand: '<path d="M7 21v-6.5L4.5 11a1.6 1.6 0 0 1 2.4-2l1.6 1.6V4.5a1.5 1.5 0 0 1 3 0V10V3.5a1.5 1.5 0 0 1 3 0V10V5a1.5 1.5 0 0 1 3 0v10c0 3-2 6-5 6z"/>',
  note: '<path class="o" d="M9 18.5V5l11-2.5v13"/><ellipse cx="6.5" cy="18.5" rx="3.2" ry="2.6"/><ellipse cx="17.5" cy="15.5" rx="3.2" ry="2.6"/>',
  keyhole: '<circle cx="12" cy="12" r="9.5"/><path class="h" d="M12 6.5a2.8 2.8 0 0 1 1.5 5.2l1 5.3h-5l1-5.3A2.8 2.8 0 0 1 12 6.5z"/>',
};

/** SVG en ligne, prêt à glisser dans du HTML. */
export function icon(name: IconName, cls = ''): string {
  return `<svg class="ico${cls ? ' ' + cls : ''}" viewBox="0 0 24 24" aria-hidden="true">${P[name]}</svg>`;
}
