/**
 * Lanceurs de relance, un par ère : lance-pierre aztèque, lotus d'or
 * égyptien, arbalète médiévale, canon à vapeur, canon laser.
 *
 * Repère local : origine au pivot, +x dans l'axe de visée ; le boulet attend
 * à LEN du pivot (la « bouche »). Chaque lanceur a son socle (fixe), son
 * animation d'attente et son animation de tir.
 */
import type { Kind } from './decor';

const TAU = Math.PI * 2;
/** Distance pivot → boulet (CANNON_LEN). */
const LEN = 44;
const INK = '#1a0d05';

export interface LauncherState {
  /** Pivot (recul compris). */
  px: number;
  py: number;
  /** Centre du socle. */
  bx: number;
  by: number;
  /** Angle de visée (rad), −π/2 = vers le haut. */
  ang: number;
  /** Horloge (s). */
  t: number;
  /** Secondes depuis le tir (−1 : pas encore tiré). */
  since: number;
  /** En attente du tir (visée possible). */
  waiting: boolean;
}

export function drawLauncher(ctx: CanvasRenderingContext2D, kind: Kind, s: LauncherState): void {
  ctx.save();
  ctx.lineJoin = 'round';
  ctx.lineCap = 'round';
  shadow(ctx, s.bx, s.by);
  switch (kind) {
    case 'aztec':
      slingshot(ctx, s);
      break;
    case 'egypt':
      lotus(ctx, s);
      break;
    case 'medieval':
      crossbow(ctx, s);
      break;
    case 'steam':
      steamCannon(ctx, s);
      break;
    case 'future':
      laser(ctx, s);
      break;
  }
  ctx.restore();
}

function shadow(ctx: CanvasRenderingContext2D, x: number, y: number): void {
  ctx.fillStyle = 'rgba(0,0,0,0.35)';
  ctx.beginPath();
  ctx.ellipse(x + 4, y + 26, 46, 9, 0, 0, TAU);
  ctx.fill();
}

/** Entre dans le repère du pivot, tourné dans l'axe de visée. */
function aim(ctx: CanvasRenderingContext2D, s: LauncherState, fn: () => void): void {
  ctx.save();
  ctx.translate(s.px, s.py);
  ctx.rotate(s.ang);
  fn();
  ctx.restore();
}

function poly(ctx: CanvasRenderingContext2D, pts: number[], fill: string | CanvasGradient, stroke = INK, lw = 2.5): void {
  ctx.beginPath();
  ctx.moveTo(pts[0]!, pts[1]!);
  for (let i = 2; i < pts.length; i += 2) ctx.lineTo(pts[i]!, pts[i + 1]!);
  ctx.closePath();
  ctx.fillStyle = fill;
  ctx.fill();
  ctx.strokeStyle = stroke;
  ctx.lineWidth = lw;
  ctx.stroke();
}

/** Oscillation amortie après le tir (corde, élastique…). */
function twang(since: number, freq = 22, decay = 5): number {
  if (since < 0) return 0;
  return Math.sin(since * freq) * Math.exp(-since * decay);
}

// ————————————————————————————————————————————— Aztèque : lance-pierre
function slingshot(ctx: CanvasRenderingContext2D, s: LauncherState): void {
  const { bx, by, t } = s;
  // Socle : autel de pierre à gradins, frise de jade.
  poly(ctx, [bx - 44, by + 26, bx + 44, by + 26, bx + 36, by + 12, bx - 36, by + 12], '#7a6a52');
  poly(ctx, [bx - 34, by + 12, bx + 34, by + 12, bx + 26, by - 2, bx - 26, by - 2], '#948468');
  ctx.fillStyle = '#2fb5a3';
  for (let k = 0; k < 6; k++) ctx.fillRect(bx - 33 + k * 12, by + 17, 6, 5);
  ctx.fillStyle = '#f4c34a';
  for (let k = 0; k < 4; k++) ctx.fillRect(bx - 21 + k * 12, by + 3, 6, 4);

  aim(ctx, s, () => {
    // Élastiques : tendus vers l'arrière jusqu'à la poche (le boulet), puis
    // claquent vers l'avant au tir.
    const quiver = s.waiting ? Math.sin(t * 30) * 0.8 : 0;
    const snap = s.since >= 0 ? Math.min(1, s.since / 0.06) : 0;
    const pouchX = LEN - 6 + snap * 26 + twang(s.since, 30, 6) * 8;
    const tips: [number, number][] = [
      [70, -32],
      [70, 32],
    ];
    const band = (tx: number, ty: number, back: boolean) => {
      ctx.strokeStyle = back ? '#5a2a18' : '#a8442a';
      ctx.lineWidth = 5.5;
      ctx.beginPath();
      ctx.moveTo(tx, ty);
      ctx.quadraticCurveTo((tx + pouchX) / 2, ty * 0.45 + quiver, pouchX, ty > 0 ? 7 : -7);
      ctx.stroke();
    };
    band(tips[0]![0], tips[0]![1], true);
    // Poche de cuir.
    ctx.fillStyle = '#6a3a1c';
    ctx.strokeStyle = INK;
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.ellipse(pouchX - 4, 0, 7, 11, 0, 0, TAU);
    ctx.fill();
    ctx.stroke();
    // Manche et fourche en bois sculpté.
    const wood = ctx.createLinearGradient(0, -8, 0, 8);
    wood.addColorStop(0, '#c88a4a');
    wood.addColorStop(1, '#6a3a16');
    poly(ctx, [-36, -11, 22, -9, 22, 9, -36, 11], wood);
    // Bandes de la poignée, en tissu turquoise et rouge.
    for (let k = 0; k < 4; k++) {
      ctx.fillStyle = k % 2 ? '#d8402a' : '#2fb5a3';
      ctx.fillRect(-30 + k * 10, -10.5, 6, 21);
    }
    for (const [tx, ty] of tips) {
      ctx.strokeStyle = INK;
      ctx.lineWidth = 17;
      ctx.beginPath();
      ctx.moveTo(16, 0);
      ctx.quadraticCurveTo(44, ty * 0.25, tx, ty);
      ctx.stroke();
      ctx.strokeStyle = '#b07a40';
      ctx.lineWidth = 11.5;
      ctx.stroke();
      // Veines du bois.
      ctx.strokeStyle = 'rgba(70,35,10,0.45)';
      ctx.lineWidth = 1.5;
      ctx.stroke();
      // Pointe : tête de serpent dorée, plume qui flotte.
      ctx.fillStyle = '#f4c34a';
      ctx.strokeStyle = INK;
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.arc(tx, ty, 8.5, 0, TAU);
      ctx.fill();
      ctx.stroke();
      const flutter = Math.sin(t * 6 + ty) * 0.35;
      ctx.save();
      ctx.translate(tx, ty);
      ctx.rotate(Math.PI + (ty > 0 ? 0.5 : -0.5) + flutter);
      ctx.fillStyle = ty > 0 ? '#2fb5a3' : '#d8402a';
      ctx.beginPath();
      ctx.ellipse(14, 0, 14, 5, 0, 0, TAU);
      ctx.fill();
      ctx.restore();
    }
    band(tips[1]![0], tips[1]![1], false);
  });
  // Tourillon de pierre.
  ctx.fillStyle = '#5a4a38';
  ctx.strokeStyle = INK;
  ctx.lineWidth = 2.5;
  ctx.beginPath();
  ctx.arc(s.px, s.py, 10, 0, TAU);
  ctx.fill();
  ctx.stroke();
  ctx.fillStyle = '#2fb5a3';
  ctx.beginPath();
  ctx.arc(s.px, s.py, 4, 0, TAU);
  ctx.fill();
}

// ————————————————————————————————————————————— Égypte : lotus d'or
function lotus(ctx: CanvasRenderingContext2D, s: LauncherState): void {
  const { bx, by, t } = s;
  // Socle : bloc de grès, frise de lapis et cartouche.
  const sand = ctx.createLinearGradient(0, by - 4, 0, by + 26);
  sand.addColorStop(0, '#e8c88a');
  sand.addColorStop(1, '#a8844a');
  poly(ctx, [bx - 44, by + 26, bx + 44, by + 26, bx + 30, by - 4, bx - 30, by - 4], sand);
  ctx.fillStyle = '#2a4ab8';
  ctx.fillRect(bx - 36, by + 14, 72, 4);
  ctx.fillStyle = '#f4c34a';
  for (let k = 0; k < 7; k++) ctx.fillRect(bx - 33 + k * 10, by + 4, 4, 7);

  // Ouverture des pétales : respire en attente, s'ouvre en grand au tir.
  const open = s.since >= 0 ? Math.min(1, s.since / 0.12) * (1 - Math.max(0, s.since - 0.5) / 0.6) : 0.15 + Math.sin(t * 3) * 0.06;
  aim(ctx, s, () => {
    // Tige : colonne papyriforme dorée et lapis.
    const gold = ctx.createLinearGradient(0, -9, 0, 9);
    gold.addColorStop(0, '#ffe27a');
    gold.addColorStop(0.5, '#d8a030');
    gold.addColorStop(1, '#7a5010');
    poly(ctx, [-34, -12, 26, -8, 26, 8, -34, 12], gold);
    for (const x of [-26, -2, 14]) {
      ctx.fillStyle = '#2a4ab8';
      ctx.fillRect(x, -10, 5, 20);
    }
    // Œil d'Horus qui s'illumine.
    const glow = s.waiting ? 0.6 + Math.sin(t * 5) * 0.4 : 0.3;
    ctx.fillStyle = `rgba(90,200,255,${glow})`;
    ctx.beginPath();
    ctx.ellipse(-12, 0, 6, 3.5, 0, 0, TAU);
    ctx.fill();
    ctx.strokeStyle = INK;
    ctx.lineWidth = 1.5;
    ctx.stroke();
    ctx.fillStyle = INK;
    ctx.beginPath();
    ctx.arc(-12, 0, 1.8, 0, TAU);
    ctx.fill();
    // Pétales : de part et d'autre du boulet.
    for (const side of [-1, 1]) {
      for (const [len, spread, col, w] of [
        [46, 0.6, '#ffd45c', 17],
        [38, 0.3, '#fff6e0', 12],
      ] as const) {
        const a = side * (spread + open * 0.75);
        ctx.save();
        ctx.translate(24, 0);
        ctx.rotate(a);
        ctx.fillStyle = col;
        ctx.strokeStyle = INK;
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.moveTo(0, 0);
        ctx.quadraticCurveTo(len * 0.5, side * w, len, 0);
        ctx.quadraticCurveTo(len * 0.5, -side * w * 0.3, 0, 0);
        ctx.fill();
        ctx.stroke();
        // Nervure.
        ctx.strokeStyle = 'rgba(160,100,20,0.5)';
        ctx.lineWidth = 1.2;
        ctx.beginPath();
        ctx.moveTo(4, 0);
        ctx.quadraticCurveTo(len * 0.5, side * w * 0.35, len - 4, 0);
        ctx.stroke();
        ctx.restore();
      }
    }
    // Calice.
    ctx.fillStyle = '#2a4ab8';
    ctx.strokeStyle = INK;
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.arc(26, 0, 9, 0, TAU);
    ctx.fill();
    ctx.stroke();
    // Gerbe de sable au tir.
    if (s.since >= 0 && s.since < 0.6) {
      const k = s.since / 0.6;
      ctx.fillStyle = `rgba(240,210,140,${0.8 * (1 - k)})`;
      for (let i = 0; i < 9; i++) {
        const a = (i - 4) * 0.22;
        const d = LEN + 10 + k * (40 + (i % 3) * 18);
        ctx.beginPath();
        ctx.arc(Math.cos(a) * d, Math.sin(a) * d, 2.5 + k * 2, 0, TAU);
        ctx.fill();
      }
    }
  });
  // Scarabée au pivot.
  ctx.fillStyle = '#1f6a8a';
  ctx.strokeStyle = INK;
  ctx.lineWidth = 2.5;
  ctx.beginPath();
  ctx.ellipse(s.px, s.py, 11, 9, s.ang, 0, TAU);
  ctx.fill();
  ctx.stroke();
  ctx.strokeStyle = '#ffd45c';
  ctx.lineWidth = 1.5;
  ctx.beginPath();
  ctx.moveTo(s.px + Math.cos(s.ang) * 9, s.py + Math.sin(s.ang) * 9);
  ctx.lineTo(s.px - Math.cos(s.ang) * 9, s.py - Math.sin(s.ang) * 9);
  ctx.stroke();
}

// ————————————————————————————————————————————— Médiéval : arbalète
function crossbow(ctx: CanvasRenderingContext2D, s: LauncherState): void {
  const { bx, by, t } = s;
  // Affût de bois sur deux roues cerclées de fer.
  poly(ctx, [bx - 40, by + 14, bx + 40, by + 14, bx + 30, by - 4, bx - 30, by - 4], '#7a4a24');
  ctx.strokeStyle = 'rgba(0,0,0,0.35)';
  ctx.lineWidth = 1.5;
  for (const y of [by + 2, by + 8]) {
    ctx.beginPath();
    ctx.moveTo(bx - 34, y);
    ctx.lineTo(bx + 34, y);
    ctx.stroke();
  }
  for (const wx of [bx - 30, bx + 30]) {
    ctx.fillStyle = '#4a2e14';
    ctx.strokeStyle = '#8a8a90';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.arc(wx, by + 17, 10, 0, TAU);
    ctx.fill();
    ctx.stroke();
    ctx.strokeStyle = '#2a1a0a';
    ctx.lineWidth = 2;
    for (let k = 0; k < 3; k++) {
      const a = (k * Math.PI) / 3 + t * 0.2;
      ctx.beginPath();
      ctx.moveTo(wx + Math.cos(a) * 9, by + 17 + Math.sin(a) * 9);
      ctx.lineTo(wx - Math.cos(a) * 9, by + 17 - Math.sin(a) * 9);
      ctx.stroke();
    }
  }

  aim(ctx, s, () => {
    // Corde : tendue derrière le boulet, elle claque vers l'avant au tir.
    const snap = s.since >= 0 ? Math.min(1, s.since / 0.05) : 0;
    const nockX = LEN - 16 + snap * 30;
    const shiver = s.waiting ? Math.sin(t * 40) * 0.6 : twang(s.since, 45, 7) * 6;
    // Arc (prod) d'acier : il se détend au tir.
    const bend = 14 - snap * 8 + twang(s.since, 45, 7) * 3;
    const tipX = 56 - bend;
    // Fût.
    const wood = ctx.createLinearGradient(0, -7, 0, 7);
    wood.addColorStop(0, '#b07a44');
    wood.addColorStop(1, '#5a3416');
    poly(ctx, [-36, -9, 60, -6, 64, 0, 60, 6, -36, 9], wood);
    // Rainure.
    ctx.strokeStyle = '#3a200a';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(-10, 0);
    ctx.lineTo(60, 0);
    ctx.stroke();
    // Ferrures et blason.
    ctx.fillStyle = '#b8b8c0';
    for (const x of [-30, -6]) ctx.fillRect(x, -9, 4, 18);
    ctx.fillStyle = '#c0392b';
    ctx.strokeStyle = INK;
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.moveTo(-22, -6);
    ctx.lineTo(-14, -6);
    ctx.lineTo(-14, 2);
    ctx.lineTo(-18, 6);
    ctx.lineTo(-22, 2);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
    // Corde.
    ctx.strokeStyle = '#efe4c8';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(tipX, -40);
    ctx.lineTo(nockX, shiver);
    ctx.lineTo(tipX, 40);
    ctx.stroke();
    // Arc.
    ctx.strokeStyle = INK;
    ctx.lineWidth = 8;
    ctx.beginPath();
    ctx.moveTo(tipX, -40);
    ctx.quadraticCurveTo(62 + bend * 0.4, 0, tipX, 40);
    ctx.stroke();
    ctx.strokeStyle = '#a8a8b4';
    ctx.lineWidth = 4.5;
    ctx.stroke();
    // Fanion qui flotte au bout de l'arc.
    const flap = Math.sin(t * 7) * 4;
    ctx.fillStyle = '#2f7a3a';
    ctx.beginPath();
    ctx.moveTo(tipX, -40);
    ctx.lineTo(tipX - 14, -44 + flap);
    ctx.lineTo(tipX - 10, -38 + flap * 0.5);
    ctx.lineTo(tipX - 14, -33 + flap);
    ctx.closePath();
    ctx.fill();
    // Étrier à l'avant.
    ctx.strokeStyle = '#8a8a90';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.arc(66, 0, 5, -Math.PI / 2, Math.PI / 2);
    ctx.stroke();
  });
  // Pivot : cheville de fer.
  ctx.fillStyle = '#6a6a72';
  ctx.strokeStyle = INK;
  ctx.lineWidth = 2.5;
  ctx.beginPath();
  ctx.arc(s.px, s.py, 9, 0, TAU);
  ctx.fill();
  ctx.stroke();
}

// ————————————————————————————————————————————— Vapeur : canon à vapeur
function steamCannon(ctx: CanvasRenderingContext2D, s: LauncherState): void {
  const { bx, by, t } = s;
  // Chaudière en fonte : grille rougeoyante, rouages qui tournent.
  poly(ctx, [bx - 42, by + 26, bx + 42, by + 26, bx + 34, by - 4, bx - 34, by - 4], '#3a3430');
  const fire = 0.55 + Math.sin(t * 9) * 0.2 + Math.sin(t * 23) * 0.1;
  ctx.fillStyle = `rgba(255,${Math.round(110 + fire * 60)},40,${fire})`;
  ctx.fillRect(bx - 16, by + 8, 32, 12);
  ctx.strokeStyle = '#1a1410';
  ctx.lineWidth = 2;
  for (let k = 0; k < 4; k++) {
    ctx.beginPath();
    ctx.moveTo(bx - 12 + k * 8, by + 8);
    ctx.lineTo(bx - 12 + k * 8, by + 20);
    ctx.stroke();
  }
  for (const [gx, dir] of [
    [bx - 30, 1],
    [bx + 30, -1],
  ] as const) gear(ctx, gx, by + 10, 9, t * 2 * dir);
  // Rivets.
  ctx.fillStyle = '#c8924a';
  for (let k = 0; k < 6; k++) {
    ctx.beginPath();
    ctx.arc(bx - 30 + k * 12, by + 1, 1.8, 0, TAU);
    ctx.fill();
  }

  aim(ctx, s, () => {
    // Fût de laiton cerclé, tuyau, manomètre.
    const brass = ctx.createLinearGradient(0, -13, 0, 13);
    brass.addColorStop(0, '#f0c070');
    brass.addColorStop(0.45, '#b87333');
    brass.addColorStop(1, '#4a2a10');
    ctx.fillStyle = brass;
    ctx.strokeStyle = INK;
    ctx.lineWidth = 2.5;
    ctx.beginPath();
    ctx.moveTo(-30, -14);
    ctx.lineTo(LEN + 8, -11);
    ctx.lineTo(LEN + 8, 11);
    ctx.lineTo(-30, 14);
    ctx.arc(-30, 0, 14, Math.PI / 2, -Math.PI / 2);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = '#5a3a18';
    for (const x of [-18, 6, 30]) {
      ctx.fillRect(x, -13, 4, 26);
      ctx.fillStyle = '#e8b060';
      for (const y of [-10, 0, 10]) {
        ctx.beginPath();
        ctx.arc(x + 2, y, 1.4, 0, TAU);
        ctx.fill();
      }
      ctx.fillStyle = '#5a3a18';
    }
    // Bouche évasée.
    ctx.fillStyle = '#8a5424';
    ctx.beginPath();
    ctx.roundRect(LEN + 4, -15, 9, 30, 3);
    ctx.fill();
    ctx.stroke();
    // Manomètre : l'aiguille monte pendant l'attente, retombe au tir.
    const pressure = s.since >= 0 ? Math.max(0, 1 - s.since * 2) : Math.min(1, 0.6 + Math.sin(t * 2.5) * 0.15 + 0.25);
    ctx.save();
    ctx.translate(-6, -20);
    ctx.fillStyle = '#f4ecd8';
    ctx.strokeStyle = INK;
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.arc(0, 0, 8, 0, TAU);
    ctx.fill();
    ctx.stroke();
    ctx.strokeStyle = '#c0392b';
    ctx.lineWidth = 1.6;
    const na = Math.PI * 0.8 + pressure * Math.PI * 1.4 + Math.sin(t * 31) * 0.05;
    ctx.beginPath();
    ctx.moveTo(0, 0);
    ctx.lineTo(Math.cos(na) * 6, Math.sin(na) * 6);
    ctx.stroke();
    ctx.restore();
    // Tuyau de la chaudière au fût.
    ctx.strokeStyle = INK;
    ctx.lineWidth = 7;
    ctx.beginPath();
    ctx.moveTo(-26, 12);
    ctx.quadraticCurveTo(-34, 26, -20, 30);
    ctx.stroke();
    ctx.strokeStyle = '#a86a30';
    ctx.lineWidth = 4;
    ctx.stroke();
    // Bouffées de vapeur de la soupape, toutes les ~0,8 s.
    const puffT = (t % 0.8) / 0.8;
    ctx.fillStyle = `rgba(235,230,220,${0.5 * (1 - puffT)})`;
    ctx.beginPath();
    ctx.arc(-34 - puffT * 10, -14 - puffT * 18, 3 + puffT * 7, 0, TAU);
    ctx.fill();
    // Grand jet de vapeur au tir.
    if (s.since >= 0 && s.since < 0.8) {
      const k = s.since / 0.8;
      ctx.fillStyle = `rgba(240,236,228,${0.7 * (1 - k)})`;
      for (let i = 0; i < 6; i++) {
        const d = LEN + 16 + k * (50 + i * 16);
        ctx.beginPath();
        ctx.arc(d, Math.sin(i * 2.3) * (6 + k * 14), 7 + k * 18, 0, TAU);
        ctx.fill();
      }
    }
  });
  gear(ctx, s.px, s.py, 11, s.ang * 2);
}

function gear(ctx: CanvasRenderingContext2D, x: number, y: number, r: number, rot: number): void {
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(rot);
  ctx.fillStyle = '#c8924a';
  ctx.strokeStyle = INK;
  ctx.lineWidth = 2;
  ctx.beginPath();
  const n = 8;
  for (let i = 0; i < n * 2; i++) {
    const a = (i / (n * 2)) * TAU;
    const rr = i % 2 ? r * 0.78 : r;
    ctx.lineTo(Math.cos(a) * rr, Math.sin(a) * rr);
  }
  ctx.closePath();
  ctx.fill();
  ctx.stroke();
  ctx.fillStyle = '#3a2a1a';
  ctx.beginPath();
  ctx.arc(0, 0, r * 0.3, 0, TAU);
  ctx.fill();
  ctx.restore();
}

// ————————————————————————————————————————————— Futur : canon laser
function laser(ctx: CanvasRenderingContext2D, s: LauncherState): void {
  const { bx, by, t } = s;
  // Plateforme flottante : halo cyan, lévitation.
  const hover = Math.sin(t * 3) * 2;
  const pad = ctx.createRadialGradient(bx, by + 24, 4, bx, by + 24, 50);
  pad.addColorStop(0, 'rgba(90,240,255,0.55)');
  pad.addColorStop(1, 'rgba(90,240,255,0)');
  ctx.fillStyle = pad;
  ctx.beginPath();
  ctx.ellipse(bx, by + 24, 50, 12, 0, 0, TAU);
  ctx.fill();
  const shell = ctx.createLinearGradient(0, by - 4, 0, by + 18);
  shell.addColorStop(0, '#eef4fa');
  shell.addColorStop(1, '#7a8aa0');
  poly(ctx, [bx - 38, by + 14 + hover, bx + 38, by + 14 + hover, bx + 28, by - 4 + hover, bx - 28, by - 4 + hover], shell, '#1a2030');
  // Diodes qui défilent.
  for (let k = 0; k < 7; k++) {
    const on = Math.floor(t * 8) % 7 === k;
    ctx.fillStyle = on ? '#5fe8ff' : '#2a4a5a';
    ctx.fillRect(bx - 27 + k * 8, by + 6 + hover, 5, 3);
  }

  aim(ctx, s, () => {
    // Fût blanc profilé, cœur d'énergie.
    const body = ctx.createLinearGradient(0, -12, 0, 12);
    body.addColorStop(0, '#ffffff');
    body.addColorStop(0.5, '#c8d4e4');
    body.addColorStop(1, '#5a6a80');
    poly(ctx, [-30, -12, 8, -16, LEN + 4, -11, LEN + 10, 0, LEN + 4, 11, 8, 16, -30, 12], body, '#1a2030');
    // Ailettes.
    poly(ctx, [-24, -12, -8, -12, -16, -22, -28, -22], '#8a9ab0', '#1a2030', 2);
    poly(ctx, [-24, 12, -8, 12, -16, 22, -28, 22], '#8a9ab0', '#1a2030', 2);
    // Rainure lumineuse qui se charge.
    const charge = s.since >= 0 ? Math.max(0, 1 - s.since * 3) : 0.5 + Math.sin(t * 6) * 0.5;
    ctx.strokeStyle = `rgba(95,232,255,${0.4 + charge * 0.6})`;
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.moveTo(-20, 0);
    ctx.lineTo(-20 + (LEN + 18) * (s.since >= 0 ? 1 : 0.4 + 0.6 * ((t * 1.2) % 1)), 0);
    ctx.stroke();
    // Anneaux émetteurs qui tournent (plus vite au tir).
    const spin = t * (s.since >= 0 ? 18 : 4);
    for (const [x, r] of [
      [14, 16],
      [32, 13],
    ] as const) {
      ctx.save();
      ctx.translate(x, 0);
      ctx.scale(0.35, 1);
      ctx.strokeStyle = '#1a2030';
      ctx.lineWidth = 6;
      ctx.beginPath();
      ctx.arc(0, 0, r, 0, TAU);
      ctx.stroke();
      ctx.strokeStyle = '#5fe8ff';
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.arc(0, 0, r, spin, spin + Math.PI * 1.2);
      ctx.stroke();
      ctx.restore();
    }
    // Particules d'énergie aspirées vers la bouche pendant l'attente.
    if (s.waiting) {
      for (let i = 0; i < 6; i++) {
        const k = (t * 1.4 + i / 6) % 1;
        const a = i * 1.05 + t;
        const d = (1 - k) * 34;
        ctx.fillStyle = `rgba(160,250,255,${k})`;
        ctx.beginPath();
        ctx.arc(LEN + Math.cos(a) * d, Math.sin(a) * d, 1.8, 0, TAU);
        ctx.fill();
      }
    }
    // Rayon au tir.
    if (s.since >= 0 && s.since < 0.35) {
      const k = s.since / 0.35;
      const g = ctx.createLinearGradient(LEN, 0, LEN + 260, 0);
      g.addColorStop(0, `rgba(255,255,255,${1 - k})`);
      g.addColorStop(0.3, `rgba(95,232,255,${0.8 * (1 - k)})`);
      g.addColorStop(1, 'rgba(95,232,255,0)');
      ctx.fillStyle = g;
      ctx.fillRect(LEN, -9 * (1 - k) - 2, 260, 18 * (1 - k) + 4);
    }
  });
  // Rotule lumineuse.
  ctx.fillStyle = '#1a2030';
  ctx.beginPath();
  ctx.arc(s.px, s.py, 10, 0, TAU);
  ctx.fill();
  ctx.fillStyle = `rgba(95,232,255,${0.6 + Math.sin(t * 5) * 0.3})`;
  ctx.beginPath();
  ctx.arc(s.px, s.py, 5, 0, TAU);
  ctx.fill();
}
