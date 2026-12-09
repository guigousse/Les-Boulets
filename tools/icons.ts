/**
 * Génère l'icône et l'écran de lancement de l'app iOS avec le moteur de dessin
 * du jeu. Lancer `npm run dev`, ouvrir /tools/icons.html : les deux images
 * sont exposées en data URL dans window.__icons (lu par le script d'export).
 */
import { characterFor } from '../src/data/boulets';
import { drawBoulet } from '../src/render/boulet';
import '@fontsource/lilita-one/400.css';

await document.fonts.load('150px "Lilita One"');

const TAU = Math.PI * 2;
const tlaco = characterFor('aztec-1', 'b1').look;

/** Pierre du soleil : anneaux turquoise et rouges, rayons dorés. */
function sunStone(g: CanvasRenderingContext2D, cx: number, cy: number, r: number): void {
  g.save();
  g.translate(cx, cy);
  g.fillStyle = '#f4c34a';
  g.beginPath();
  for (let i = 0; i < 32; i++) {
    const a = (i / 32) * TAU;
    const rr = i % 2 ? r * 0.98 : r * 1.12;
    g.lineTo(Math.cos(a) * rr, Math.sin(a) * rr);
  }
  g.closePath();
  g.fill();
  const rings: [number, string][] = [
    [0.94, '#3a1604'],
    [0.9, '#c23b26'],
    [0.78, '#2fb0a0'],
    [0.66, '#7a4a20'],
  ];
  for (const [k, c] of rings) {
    g.fillStyle = c;
    g.beginPath();
    g.arc(0, 0, r * k, 0, TAU);
    g.fill();
  }
  g.fillStyle = '#f4c34a';
  for (let i = 0; i < 24; i++) {
    g.save();
    g.rotate((i / 24) * TAU);
    g.beginPath();
    g.moveTo(-r * 0.04, -r * 0.8);
    g.lineTo(0, -r * 0.88);
    g.lineTo(r * 0.04, -r * 0.8);
    g.fill();
    g.restore();
  }
  g.restore();
}

function background(g: CanvasRenderingContext2D, s: number): void {
  const bg = g.createRadialGradient(s / 2, s * 0.42, s * 0.05, s / 2, s / 2, s * 0.75);
  bg.addColorStop(0, '#5a3a1c');
  bg.addColorStop(1, '#120d0a');
  g.fillStyle = bg;
  g.fillRect(0, 0, s, s);
}

// Icône : opaque (Apple refuse la transparence), carrée, sans coins arrondis.
const icon = document.getElementById('icon') as HTMLCanvasElement;
const gi = icon.getContext('2d')!;
background(gi, 1024);
sunStone(gi, 512, 540, 420);
drawBoulet(gi, 512, 590, 250, { mood: 'happy', character: tlaco, t: 1, lookX: 0, lookY: 0.3 });

// Écran de lancement : fond sombre, boulet au centre (recadré par l'iPhone).
const splash = document.getElementById('splash') as HTMLCanvasElement;
const gs = splash.getContext('2d')!;
background(gs, 2732);
sunStone(gs, 1366, 1300, 380);
drawBoulet(gs, 1366, 1345, 220, { mood: 'happy', character: tlaco, t: 1, lookX: 0, lookY: 0.3 });
gs.font = '150px "Lilita One", system-ui, sans-serif';
gs.textAlign = 'center';
gs.lineWidth = 18;
gs.strokeStyle = '#3a1604';
gs.fillStyle = '#f4c34a';
gs.strokeText('LES BOULETS', 1366, 1880);
gs.fillText('LES BOULETS', 1366, 1880);

(window as unknown as { __icons: Record<string, string> }).__icons = {
  icon: icon.toDataURL('image/png'),
  splash: splash.toDataURL('image/png'),
};
