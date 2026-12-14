/**
 * Éditeur de niveaux : un niveau complet (toutes ses salles empilées), rendu
 * par le vrai moteur du jeu. On s'y déplace au doigt, on zoome en pinçant, on
 * pose et on règle les éléments, on relie les cibles et leviers aux portes,
 * portails et blocs, puis on teste et on exporte le code du niveau.
 */
import '@fontsource/lilita-one/400.css';
import '../ui/style.css';
import './editor.css';
import type { Ambience, ElementDef, PuzzleDef, RoomDef, SectionKind } from '../data/types';
import { WORLDS } from '../data/worlds';
import { ROOM_H, ROOM_W } from '../data/geometry';
import { roomOriginY } from '../game/level-runtime';
import { GameSession } from '../game/session';
import type { InputState } from '../game/session';
import { WorldRenderer } from '../render/renderer';
import { MAX_ITEMS, countedItems, roomProblems } from '../data/room-rules';
import { AMBIENCES, CATEGORIES, ENUMS, ERAS, PALETTE, TARGET_VARIANTS, describe, isNative } from './palette';
import type { Era, PaletteItem } from './palette';
import { bodyDistance, dragHandle, handlesFor } from './handles';
import type { Handle } from './handles';
import { DRAFT_KEY, TEST_START_KEY, elementLine, exportLevel, exportRoom, flatRooms, importText, migrate, newLevel, newRoom, playable } from './model';
import type { LevelDraft, RoomRef } from './model';
import { Thumbs } from './thumbs';
import { activatableName, freePuzzleId, linkKey, puzzleOf, puzzlesUsing, toggleTrigger, triggerId, usersOf } from './links';

const IDLE: InputState = { left: false, right: false, nudge: false };

const $ = <T extends HTMLElement>(id: string) => document.getElementById(id) as T;
const canvas = $<HTMLCanvasElement>('ed-canvas');
const ctx = canvas.getContext('2d', { alpha: false })!;
const stage = $('ed-stage');
const top = $('ed-top');
const sheet = $('ed-sheet');
const pick = $('ed-pick');
const coords = $('ed-coords');
const banner = $('ed-banner');
const toastEl = $('ed-toast');

function el<K extends keyof HTMLElementTagNameMap>(tag: K, cls = '', html = ''): HTMLElementTagNameMap[K] {
  const e = document.createElement(tag);
  if (cls) e.className = cls;
  if (html) e.innerHTML = html;
  return e;
}
function btn(label: string, cls: string, onClick: () => void): HTMLButtonElement {
  const b = el('button', cls, label);
  b.type = 'button';
  b.addEventListener('click', onClick);
  return b;
}
let toastTimer = 0;
function toast(msg: string): void {
  toastEl.textContent = msg;
  toastEl.classList.add('on');
  clearTimeout(toastTimer);
  toastTimer = window.setTimeout(() => toastEl.classList.remove('on'), 2200);
}

// ————————————————————————————————————— État

function loadStored(): LevelDraft {
  try {
    const d = migrate(JSON.parse(localStorage.getItem(DRAFT_KEY) ?? 'null'));
    if (d) return d;
  } catch {
    /* brouillon illisible : on repart de zéro */
  }
  return newLevel('steam');
}

let draft: LevelDraft = loadStored();
/** Salle courante (rang dans l'empilement). */
let cur = 0;
/** Élément sélectionné dans la salle courante. */
let sel: number | null = null;
let undo: string[] = [];
let redo: string[] = [];
let picked: PaletteItem | null = null;
let tab: 'add' | 'item' | 'room' | 'level' = 'add';
const GRID_STEPS = [0, 5, 10, 20, 25, 50];
const GRID_KEY = 'boulets-editor-grid';
let grid = Number(localStorage.getItem(GRID_KEY) ?? 10);
if (!GRID_STEPS.includes(grid)) grid = 10;
const snapStep = () => grid || 1;
const snapv = (v: number) => Math.round(v / snapStep()) * snapStep();
let showAllEras = false;
let preview = false;

/**
 * Liaison en cours : on touche les déclencheurs (cibles, ennemis, leviers) qui
 * activent l'objet `owner` (un élément de la salle courante, ou sa sortie).
 */
let linking: { owner: number | 'exit'; flat: number } | null = null;

const rooms = (): RoomRef[] => flatRooms(draft.level);
const curRef = (): RoomRef => {
  const all = rooms();
  cur = Math.max(0, Math.min(cur, all.length - 1));
  return all[cur]!;
};
const curRoom = (): RoomDef => curRef().room;

function save(): void {
  try {
    localStorage.setItem(DRAFT_KEY, JSON.stringify(draft));
  } catch {
    /* stockage plein ou indisponible */
  }
}
function checkpoint(): void {
  undo.push(JSON.stringify({ draft, cur }));
  if (undo.length > 100) undo.shift();
  redo = [];
}
function changed(rebuildNow = true): void {
  save();
  dirty = true;
  if (rebuildNow) rebuild();
  renderTop();
  renderSheet();
}
function restore(s: string): void {
  const o = JSON.parse(s) as { draft: LevelDraft; cur: number };
  draft = o.draft;
  cur = o.cur;
  if (sel !== null && sel >= curRoom().elements.length) sel = null;
  changed();
}
function doUndo(): void {
  const s = undo.pop();
  if (!s) return;
  redo.push(JSON.stringify({ draft, cur }));
  restore(s);
}
function doRedo(): void {
  const s = redo.pop();
  if (!s) return;
  undo.push(JSON.stringify({ draft, cur }));
  restore(s);
}

/** Identifiants déjà pris dans tout le niveau. */
function takenIds(): Set<string> {
  const s = new Set<string>();
  for (const r of rooms())
    for (const e of r.room.elements) {
      const rec = e as unknown as Record<string, unknown>;
      for (const k of ['id', 'bouletId']) if (typeof rec[k] === 'string') s.add(rec[k] as string);
    }
  return s;
}
function makeId(prefix: string, taken: Set<string>): string {
  for (let i = 1; ; i++) {
    const id = `${prefix}${prefix.length > 1 ? '-' : ''}${i}`;
    if (!taken.has(id)) {
      taken.add(id);
      return id;
    }
  }
}

// ————————————————————————————————————— Rendu par le moteur du jeu

function themeOf(era: Era) {
  return (WORLDS.find((w) => w.id === era) ?? WORLDS[0]!).theme;
}
const renderer = new WorldRenderer(themeOf(draft.era));
let session: GameSession | null = null;
let dirty = true;
let lastBuild = 0;

function rebuild(): void {
  dirty = false;
  lastBuild = performance.now();
  try {
    session = new GameSession(playable(draft, 'editeur'));
  } catch (err) {
    toast(`Élément invalide : ${err instanceof Error ? err.message : String(err)}`);
  }
}

let cssW = 1;
let cssH = 1;
let dpr = 1;
/** Vue : échelle (px par unité), décalage horizontal et haut du cadre (unités monde). */
const view = { scale: 1, offX: 0, y: 0 };
let fitted = false;

function fitScale(): number {
  return Math.min(cssW / (ROOM_W + 16), cssH / (ROOM_H + 16));
}
/** Cadre la salle `flat` en entier. */
function fitRoom(flat: number): void {
  view.scale = fitScale();
  view.offX = (cssW / view.scale - ROOM_W) / 2;
  view.y = roomOriginY(flat) - (cssH / view.scale - ROOM_H) / 2;
}
function clampView(): void {
  const n = rooms().length;
  const s0 = fitScale();
  view.scale = Math.max(s0 * 0.3, Math.min(s0 * 5, view.scale));
  const vw = cssW / view.scale;
  const vh = cssH / view.scale;
  view.offX = Math.max(-ROOM_W + vw * 0.3 - 60, Math.min(vw * 0.7 + 60, view.offX));
  view.y = Math.max(roomOriginY(n - 1) - vh * 0.7, Math.min(ROOM_H - vh * 0.3, view.y));
}

function resize(): void {
  const r = stage.getBoundingClientRect();
  cssW = Math.max(1, r.width);
  cssH = Math.max(1, r.height);
  dpr = Math.min(window.devicePixelRatio || 1, 2.5);
  canvas.width = Math.round(cssW * dpr);
  canvas.height = Math.round(cssH * dpr);
  if (!fitted) {
    fitRoom(cur);
    fitted = true;
  }
  clampView();
  renderer.invalidate();
}
new ResizeObserver(resize).observe(stage);

/** Écran (px du canvas) → monde. */
function toWorld(sx: number, sy: number): { x: number; y: number } {
  return { x: sx / view.scale - view.offX, y: sy / view.scale + view.y };
}
/** Salle sous un point du monde. */
function roomAtWorld(wy: number): number {
  const n = rooms().length;
  return Math.max(0, Math.min(n - 1, Math.floor(-wy / ROOM_H) + 1));
}

function applyView(): void {
  const cam = renderer.camera;
  cam.scale = view.scale;
  cam.offX = view.offX;
  cam.y = view.y;
  cam.viewW = cssW / view.scale;
  cam.viewH = cssH / view.scale;
  cam.shakeX = 0;
  cam.shakeY = 0;
}

/** Position (monde) d'un déclencheur de la section, par son identifiant. */
function findTrigger(section: number, id: string): { x: number; y: number } | null {
  for (const r of rooms()) {
    if (r.s !== section) continue;
    for (const e of r.room.elements) {
      if (triggerId(e) === id || (e.type === 'lever' && e.id === id)) {
        const h = handlesFor(e)[0];
        if (h) return { x: h.x, y: h.y + roomOriginY(r.flat) };
      }
    }
  }
  return null;
}

/** Identifiant (énigme ou levier) qui active l'élément ou la sortie. */
function ownerLink(owner: number | 'exit', room: RoomDef): string | undefined {
  if (owner === 'exit') return room.exit?.requires;
  const e = room.elements[owner];
  const k = e && linkKey(e);
  return k ? ((e as unknown as Record<string, unknown>)[k] as string | undefined) : undefined;
}

function drawOverlay(): void {
  if (!session) return;
  const k = 1 / view.scale;
  ctx.setTransform(view.scale * dpr, 0, 0, view.scale * dpr, view.offX * view.scale * dpr, -view.y * view.scale * dpr);
  const all = rooms();
  const ref = curRef();
  // Les autres salles sont un peu voilées ; la salle courante est encadrée.
  for (const r of all) {
    const oy = roomOriginY(r.flat);
    if (oy > view.y + cssH * k || oy + ROOM_H < view.y) continue;
    if (r.flat !== cur) {
      ctx.fillStyle = 'rgba(0,0,0,0.28)';
      ctx.fillRect(0, oy, ROOM_W, ROOM_H);
    }
    ctx.fillStyle = 'rgba(255,255,255,0.75)';
    ctx.font = `${12 * k}px system-ui`;
    ctx.textAlign = 'left';
    ctx.fillText(`S${r.s + 1} · ${r.room.label || r.room.id}`, 4 * k, oy + ROOM_H - 6 * k);
  }
  const oy = roomOriginY(cur);
  ctx.strokeStyle = 'rgba(244,195,74,0.9)';
  ctx.lineWidth = 2 * k;
  ctx.strokeRect(0, oy, ROOM_W, ROOM_H);
  ctx.save();
  ctx.translate(0, oy);
  if (grid && view.scale > fitScale() * 0.6) {
    const step = Math.max(10, grid);
    ctx.lineWidth = k;
    const line = (x0: number, y0: number, x1: number, y1: number, v: number) => {
      ctx.strokeStyle = v % 100 === 0 ? 'rgba(255,255,255,0.3)' : v % 50 === 0 ? 'rgba(255,255,255,0.16)' : 'rgba(255,255,255,0.07)';
      ctx.beginPath();
      ctx.moveTo(x0, y0);
      ctx.lineTo(x1, y1);
      ctx.stroke();
    };
    for (let x = 0; x <= ROOM_W; x += step) line(x, 0, x, ROOM_H, x);
    for (let y = 0; y <= ROOM_H; y += step) line(0, y, ROOM_W, y, y);
    ctx.fillStyle = 'rgba(255,255,255,0.5)';
    ctx.font = `${10 * k}px system-ui`;
    for (let y = 100; y < ROOM_H; y += 100) ctx.fillText(String(y), 2 * k, y - 2 * k);
    for (let x = 100; x < ROOM_W; x += 100) ctx.fillText(String(x), x + 2 * k, 10 * k);
  }
  ctx.restore();

  // Points de repère de tous les éléments visibles ; poignées de la sélection.
  for (const r of all) {
    const ry = roomOriginY(r.flat);
    if (ry > view.y + cssH * k || ry + ROOM_H < view.y) continue;
    r.room.elements.forEach((e, i) => {
      const hs = handlesFor(e);
      const m = hs[0];
      if (!m) return;
      if (r.flat !== cur || i !== sel) {
        ctx.fillStyle = 'rgba(255,255,255,0.55)';
        ctx.beginPath();
        ctx.arc(m.x, m.y + ry, 3.5 * k, 0, Math.PI * 2);
        ctx.fill();
        return;
      }
      ctx.lineWidth = 2 * k;
      ctx.strokeStyle = 'rgba(244,195,74,0.9)';
      for (const h of hs) {
        if (h.kind === 'mv') {
          // Trajet complet du va-et-vient (±dx, ±dy), en pointillés.
          ctx.save();
          ctx.setLineDash([6 * k, 5 * k]);
          ctx.strokeStyle = 'rgba(197,139,255,0.9)';
          ctx.beginPath();
          ctx.moveTo(2 * m.x - h.x, 2 * m.y - h.y + ry);
          ctx.lineTo(h.x, h.y + ry);
          ctx.stroke();
          ctx.restore();
          continue;
        }
        if (h.kind === 'angle' || h.kind === 'dx' || h.kind === 'a' || h.kind === 'trigger' || h.kind === 'rot') {
          ctx.beginPath();
          ctx.moveTo(m.x, m.y + ry);
          ctx.lineTo(h.x, h.y + ry);
          ctx.stroke();
        }
      }
      for (const h of hs) {
        const rr = (h.kind === 'move' ? 9 : 7) * k;
        ctx.fillStyle = h.kind === 'move' ? '#f4c34a' : h.kind === 'size' || h.kind === 'bsize' ? '#7ff0ff' : h.kind === 'rot' ? '#ff9ad5' : h.kind === 'mv' ? '#c58bff' : '#ffffff';
        ctx.strokeStyle = '#3a1604';
        ctx.beginPath();
        if (h.kind === 'size' || h.kind === 'bsize') ctx.rect(h.x - rr, h.y + ry - rr, rr * 2, rr * 2);
        else ctx.arc(h.x, h.y + ry, rr, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();
      }
    });
  }

  // Liaisons : de l'objet activable (ou de la sortie) vers ses déclencheurs.
  const owner: number | 'exit' | null = linking ? linking.owner : sel;
  if (owner !== null) {
    const room = ref.room;
    const id = ownerLink(owner, room);
    const from =
      owner === 'exit'
        ? { x: room.exit?.side === 'left' ? 40 : room.exit?.side === 'center' ? 200 : 360, y: 40 + oy }
        : (() => {
            const h = room.elements[owner] && handlesFor(room.elements[owner]!)[0];
            return h ? { x: h.x, y: h.y + oy } : null;
          })();
    if (id && from) {
      const p = puzzleOf(ref.section, id);
      const ids = p ? p.targets : [id];
      ctx.strokeStyle = 'rgba(127,240,255,0.85)';
      ctx.fillStyle = 'rgba(127,240,255,0.95)';
      ctx.lineWidth = 2.5 * k;
      ids.forEach((t, n) => {
        const to = findTrigger(ref.s, t);
        if (!to) return;
        ctx.beginPath();
        ctx.moveTo(from.x, from.y);
        ctx.lineTo(to.x, to.y);
        ctx.stroke();
        ctx.beginPath();
        ctx.arc(to.x, to.y, 13 * k, 0, Math.PI * 2);
        ctx.stroke();
        if (p?.kind === 'sequence') {
          ctx.font = `${13 * k}px system-ui`;
          ctx.textAlign = 'center';
          ctx.fillText(String(n + 1), to.x, to.y - 17 * k);
        }
      });
    }
  }

  // Pendant un geste : repères de la position aimantée.
  if (drag?.moved) {
    const e = curRoom().elements[drag.index];
    const h = e && handlesFor(e).find((q) => q.kind === drag!.handle.kind && q.i === drag!.handle.i);
    if (h) {
      ctx.strokeStyle = 'rgba(127,240,255,0.7)';
      ctx.lineWidth = k;
      ctx.beginPath();
      ctx.moveTo(h.x, oy);
      ctx.lineTo(h.x, oy + ROOM_H);
      ctx.moveTo(0, h.y + oy);
      ctx.lineTo(ROOM_W, h.y + oy);
      ctx.stroke();
    }
  }
}

const thumbs = new Thumbs(() => fillThumbs());

let last = performance.now();
function frame(now: number): void {
  const dt = Math.min(0.05, (now - last) / 1000);
  last = now;
  if (dirty && now - lastBuild > 60) rebuild();
  if (session) {
    if (preview) session.update(dt, IDLE);
    session.currentRoom = cur;
    renderer.update(dt, session);
    applyView();
    renderer.draw(ctx, dpr, session);
    drawOverlay();
  }
  // Un aperçu du catalogue par image, quand on ne manipule rien.
  if (!drag && !pinch && !pan) thumbs.pump();
  requestAnimationFrame(frame);
}

// ————————————————————————————————————— Gestes

interface Drag {
  index: number;
  handle: Handle;
  orig: ElementDef;
  fx: number;
  fy: number;
  before: string;
  moved: boolean;
}
let drag: Drag | null = null;
let pan: { sx: number; sy: number; offX: number; y: number; moved: boolean } | null = null;
let pinch: { d0: number; scale0: number; wx: number; wy: number } | null = null;
let lastSheet = 0;
const pointers = new Map<number, { x: number; y: number }>();

function screenPos(e: PointerEvent): { x: number; y: number } {
  const r = canvas.getBoundingClientRect();
  return { x: e.clientX - r.left, y: e.clientY - r.top };
}

function showCoords(x: number, y: number, extra = ''): void {
  coords.textContent = `x ${Math.round(x)} · y ${Math.round(y)}${extra}`;
}

/** Élément sous le doigt dans une salle (le dernier posé l'emporte). */
function hitElement(room: RoomDef, x: number, y: number, R: number): number {
  let best = -1;
  let bestD = R;
  room.elements.forEach((e, i) => {
    const d = bodyDistance(e, x, y);
    if (d <= bestD) {
      best = i;
      bestD = d;
    }
  });
  return best;
}

function startPinch(): void {
  const [a, b] = [...pointers.values()];
  if (!a || !b) return;
  const mid = { x: (a.x + b.x) / 2, y: (a.y + b.y) / 2 };
  const w = toWorld(mid.x, mid.y);
  pinch = { d0: Math.hypot(a.x - b.x, a.y - b.y) || 1, scale0: view.scale, wx: w.x, wy: w.y };
}

canvas.addEventListener('pointerdown', (e) => {
  canvas.setPointerCapture(e.pointerId);
  const sp = screenPos(e);
  pointers.set(e.pointerId, sp);
  if (pointers.size === 2) {
    // Deux doigts : on zoome (le geste en cours est abandonné).
    if (drag?.moved) endDrag();
    drag = null;
    pan = null;
    startPinch();
    return;
  }
  if (pointers.size > 2) return;
  const w = toWorld(sp.x, sp.y);
  const flat = roomAtWorld(w.y);
  const local = { x: w.x, y: w.y - roomOriginY(flat) };
  showCoords(local.x, local.y);
  const R = 22 / view.scale;
  if (linking) {
    linkTap(flat, local.x, local.y, R);
    return;
  }
  const start = (index: number, handle: Handle) => {
    drag = { index, handle, orig: structuredClone(curRoom().elements[index]!), fx: local.x, fy: local.y, before: JSON.stringify({ draft, cur }), moved: false };
  };
  if (flat === cur && sel !== null && curRoom().elements[sel]) {
    const hs = handlesFor(curRoom().elements[sel]!);
    const order = [...hs.filter((h) => h.kind !== 'move'), ...hs.filter((h) => h.kind === 'move')];
    const h = order.find((q) => Math.hypot(q.x - local.x, q.y - local.y) < R);
    if (h) return start(sel, h);
  }
  const room = rooms()[flat]!.room;
  const hit = hitElement(room, local.x, local.y, R);
  if (hit >= 0) {
    if (flat !== cur) {
      cur = flat;
      renderTop();
    }
    sel = hit;
    start(hit, handlesFor(room.elements[hit]!)[0]!);
    tab = 'item';
    sheet.classList.remove('small');
    renderSheet();
    return;
  }
  pan = { sx: sp.x, sy: sp.y, offX: view.offX, y: view.y, moved: false };
});

canvas.addEventListener('pointermove', (e) => {
  if (!pointers.has(e.pointerId)) {
    if (e.pointerType === 'mouse') {
      const w = toWorld(screenPos(e).x, screenPos(e).y);
      const f = roomAtWorld(w.y);
      showCoords(w.x, w.y - roomOriginY(f));
    }
    return;
  }
  const sp = screenPos(e);
  pointers.set(e.pointerId, sp);
  if (pinch && pointers.size >= 2) {
    const [a, b] = [...pointers.values()];
    const d = Math.hypot(a!.x - b!.x, a!.y - b!.y);
    const mid = { x: (a!.x + b!.x) / 2, y: (a!.y + b!.y) / 2 };
    view.scale = pinch.scale0 * (d / pinch.d0);
    clampView();
    view.offX = mid.x / view.scale - pinch.wx;
    view.y = pinch.wy - mid.y / view.scale;
    clampView();
    return;
  }
  if (pan) {
    const dx = sp.x - pan.sx;
    const dy = sp.y - pan.sy;
    if (!pan.moved && Math.hypot(dx, dy) < 6) return;
    pan.moved = true;
    view.offX = pan.offX + dx / view.scale;
    view.y = pan.y - dy / view.scale;
    clampView();
    return;
  }
  if (!drag) return;
  const w = toWorld(sp.x, sp.y);
  const local = { x: w.x, y: w.y - roomOriginY(cur) };
  const h = drag.handle;
  const hx = snapv(h.x + local.x - drag.fx);
  const hy = snapv(h.y + local.y - drag.fy);
  if (!drag.moved && Math.hypot(local.x - drag.fx, local.y - drag.fy) < 2) return;
  drag.moved = true;
  curRoom().elements[drag.index] = dragHandle(drag.orig, h, hx, hy);
  showCoords(hx, hy, h.kind === 'move' ? '' : ` (${h.kind})`);
  dirty = true;
  if (tab === 'item' && performance.now() - lastSheet > 120) {
    lastSheet = performance.now();
    renderSheet();
  }
});

function endDrag(): void {
  if (drag?.moved) {
    undo.push(drag.before);
    redo = [];
    changed(false);
  }
  drag = null;
}
function pointerEnd(e: PointerEvent): void {
  pointers.delete(e.pointerId);
  if (pinch) {
    if (pointers.size < 2) pinch = null;
    return;
  }
  if (pan) {
    if (!pan.moved) {
      // Toucher dans le vide : on désélectionne, et la salle touchée devient courante.
      const sp = screenPos(e);
      const flat = roomAtWorld(toWorld(sp.x, sp.y).y);
      sel = null;
      if (flat !== cur) cur = flat;
      renderTop();
      renderSheet();
    }
    pan = null;
    return;
  }
  endDrag();
}
canvas.addEventListener('pointerup', pointerEnd);
canvas.addEventListener('pointercancel', pointerEnd);
canvas.addEventListener(
  'wheel',
  (e) => {
    e.preventDefault();
    const sp = screenPos(e as unknown as PointerEvent);
    if (e.ctrlKey || e.metaKey || (e.deltaX === 0 && Math.abs(e.deltaY) >= 40)) {
      const w = toWorld(sp.x, sp.y);
      view.scale *= Math.exp(-e.deltaY * 0.0015);
      clampView();
      view.offX = sp.x / view.scale - w.x;
      view.y = w.y - sp.y / view.scale;
    } else {
      view.offX -= e.deltaX / view.scale;
      view.y += e.deltaY / view.scale;
    }
    clampView();
  },
  { passive: false },
);

// ————————————————————————————————————— Liaisons

function linkTap(flat: number, x: number, y: number, R: number): void {
  if (!linking) return;
  const ref = rooms()[flat]!;
  const owner = rooms()[linking.flat]!;
  if (ref.s !== owner.s) {
    toast('Les liaisons restent dans la même section');
    return;
  }
  const i = hitElement(ref.room, x, y, R);
  const e = i >= 0 ? ref.room.elements[i] : undefined;
  if (!e) return;
  const room = owner.room;
  const o = linking.owner;
  const ownerEl = o === 'exit' ? null : room.elements[o];
  // Un levier commande directement l'objet (sans énigme) : chaque coup l'inverse.
  if (e.type === 'lever') {
    checkpoint();
    const same = ownerLink(o, room) === e.id;
    setOwnerLink(o, room, same ? undefined : e.id);
    toast(same ? 'Levier délié' : `Commandé par le levier ${e.id}`);
    changed();
    return;
  }
  const t = triggerId(e);
  if (!t) return toast('Cet objet ne peut pas servir de déclencheur');
  checkpoint();
  let pid = ownerLink(o, room);
  const isLever = pid && owner.section.rooms.some((r) => r.elements.some((x) => x.type === 'lever' && x.id === pid));
  if (!pid || isLever || !puzzleOf(owner.section, pid)) {
    pid = pid && !isLever && !puzzleOf(owner.section, pid) ? pid : freePuzzleId(owner.section, o === 'exit' ? 'sortie' : ownerEl!.type);
    setOwnerLink(o, room, pid);
  }
  const p = toggleTrigger(owner.section, pid, t);
  toast(p.targets.includes(t) ? `${t} ajouté` : `${t} retiré`);
  changed();
}

function setOwnerLink(owner: number | 'exit', room: RoomDef, id: string | undefined): void {
  if (owner === 'exit') {
    if (room.exit) room.exit = { side: room.exit.side, ...(id ? { requires: id } : {}), ...(room.exit.startOpen ? { startOpen: true } : {}) };
    return;
  }
  const e = room.elements[owner];
  const k = e && linkKey(e);
  if (!e || !k) return;
  const next = { ...e } as unknown as Record<string, unknown>;
  if (id) next[k] = id;
  else delete next[k];
  room.elements[owner] = next as unknown as ElementDef;
}

function startLinking(owner: number | 'exit'): void {
  linking = { owner, flat: cur };
  const name = owner === 'exit' ? 'la sortie' : activatableName(curRoom().elements[owner]!);
  banner.innerHTML = '';
  banner.append(el('span', '', `Touche les déclencheurs de ${name}`));
  banner.append(
    btn('Terminé', '', () => {
      linking = null;
      banner.classList.remove('on');
      renderSheet();
    }),
  );
  banner.classList.add('on');
}

/** Panneau « Liaisons » d'un objet activable (ou de la sortie). */
function linkPanel(owner: number | 'exit'): HTMLElement {
  const ref = curRef();
  const room = ref.room;
  const box = el('div', 'ed-links');
  const id = ownerLink(owner, room);
  const p = puzzleOf(ref.section, id);
  box.append(el('div', 'ed-subhead', 'Ouvert / activé par'));
  if (p) {
    const row = el('div', 'ed-row');
    const kind = el('select');
    for (const [v, l] of [
      ['all', 'Toutes les cibles'],
      ['timed', 'Toutes, en temps limité'],
      ['sequence', 'Dans l’ordre'],
    ] as const)
      kind.append(new Option(l, v, false, p.kind === v));
    kind.addEventListener('change', () => {
      checkpoint();
      const k = kind.value as PuzzleDef['kind'];
      const next: PuzzleDef = k === 'timed' ? { id: p.id, kind: 'timed', targets: p.targets, window: 'window' in p ? p.window : 15 } : { id: p.id, kind: k, targets: p.targets };
      ref.section.puzzles = (ref.section.puzzles ?? []).map((q) => (q.id === p.id ? next : q));
      changed();
    });
    row.append(kind);
    if (p.kind === 'timed') {
      const w = el('input');
      w.type = 'number';
      w.value = String(p.window);
      w.style.width = '70px';
      w.addEventListener('change', () => {
        checkpoint();
        (p as Extract<PuzzleDef, { kind: 'timed' }>).window = Number(w.value) || 15;
        changed();
      });
      row.append(w, document.createTextNode(' s'));
    }
    box.append(row);
    const chips = el('div', 'ed-row');
    p.targets.forEach((t, n) =>
      chips.append(
        btn(`${p.kind === 'sequence' ? `${n + 1}. ` : ''}${t} ✕`, 'ed-chip', () => {
          checkpoint();
          toggleTrigger(ref.section, p.id, t);
          changed();
        }),
      ),
    );
    if (!p.targets.length) chips.append(el('span', 'ed-note', 'Aucun déclencheur pour l’instant.'));
    box.append(chips);
  } else if (id) {
    box.append(el('div', 'ed-note', `Levier « ${id} »`));
  } else box.append(el('div', 'ed-note', 'Rien : toujours ouvert.'));
  const row = el('div', 'ed-row');
  row.append(btn('Choisir sur le niveau', 'btn small primary', () => startLinking(owner)));
  if (id)
    row.append(
      btn('Délier', 'btn small', () => {
        checkpoint();
        setOwnerLink(owner, room, undefined);
        changed();
      }),
    );
  box.append(row);
  // État de départ : l'action inverse l'état, quel qu'il soit.
  const start = el('label', 'ed-row');
  const cb = el('input');
  cb.type = 'checkbox';
  cb.checked = owner === 'exit' ? !!room.exit?.startOpen : !!room.elements[owner]?.startOpen;
  cb.addEventListener('change', () => {
    checkpoint();
    if (owner === 'exit') {
      if (room.exit) room.exit = { ...room.exit, startOpen: cb.checked || undefined };
    } else {
      const next = { ...room.elements[owner]! };
      if (cb.checked) next.startOpen = true;
      else delete next.startOpen;
      room.elements[owner] = next;
    }
    changed();
  });
  const isBlock = owner !== 'exit' && room.elements[owner]?.type === 'phaseBlock';
  start.append(cb, document.createTextNode(isBlock ? ' Commence effacé (l’action le lève)' : ' Commence ouvert (l’action le ferme)'));
  box.append(start);
  return box;
}

/** Panneau « Mouvement » : va-et-vient en x et en y. */
function movePanel(index: number): HTMLElement {
  const room = curRoom();
  const e = room.elements[index]!;
  const m = e.move;
  const box = el('div', 'ed-links');
  box.append(el('div', 'ed-subhead', 'Mouvement (va-et-vient)'));
  const on = el('label', 'ed-row');
  const cb = el('input');
  cb.type = 'checkbox';
  cb.checked = !!m;
  cb.addEventListener('change', () => {
    const next = { ...e };
    if (cb.checked) next.move = { dx: 60, dy: 0, period: 4 };
    else delete next.move;
    setSelected(next);
  });
  on.append(cb, document.createTextNode(' Se déplace'));
  box.append(on);
  if (m) {
    const f = el('div', 'ed-fields');
    for (const [k, label, def] of [
      ['dx', 'Écart x', 0],
      ['dy', 'Écart y', 0],
      ['period', 'Durée (s)', 4],
      ['phase', 'Décalage', 0],
    ] as const) {
      f.append(el('label', '', label));
      const t = el('input');
      t.type = 'number';
      t.step = 'any';
      t.inputMode = 'decimal';
      t.value = String(m[k] ?? def);
      t.addEventListener('change', () => {
        const n = Number(t.value);
        if (Number.isFinite(n)) setSelected({ ...e, move: { ...m, [k]: n } });
      });
      f.append(t);
    }
    box.append(f);
    box.append(el('div', 'ed-note', 'Fais glisser la poignée violette pour régler le trajet. « Animer » (onglet Niveau) le montre en mouvement.'));
  }
  return box;
}

// ————————————————————————————————————— Ajout d'éléments

/** Pose le bloc choisi au centre de la vue (dans la salle visible). */
function addPicked(): void {
  if (!picked) return;
  const c = toWorld(cssW / 2, cssH / 2);
  const flat = roomAtWorld(c.y);
  cur = flat;
  const x = snapv(Math.max(60, Math.min(340, c.x)));
  const y = snapv(Math.max(60, Math.min(520, c.y - roomOriginY(flat))));
  checkpoint();
  const taken = takenIds();
  const els = picked.make(draft.era, x, y, (p) => makeId(p, taken));
  curRoom().elements.push(...els);
  sel = curRoom().elements.length - els.length;
  tab = 'item';
  toast(`${picked.label(draft.era)} ajouté en ${x}, ${y}`);
  changed();
}

function renderPick(): void {
  pick.innerHTML = '';
  pick.classList.toggle('on', !!picked && tab === 'add');
  if (!picked) return;
  pick.append(el('span', 'name', picked.label(draft.era)));
  pick.append(btn('Ajouter', 'btn small primary', addPicked));
}

// ————————————————————————————————————— Barre du haut et commandes de la vue

function renderTop(): void {
  top.innerHTML = '';
  top.append(btn('‹ Jeu', 'btn small', () => (location.href = './index.html')));
  const ref = curRef();
  top.append(el('div', 'title', `${draft.level.name} · S${ref.s + 1} ${ref.room.label || ref.room.id}`));
  const u = btn('↶', 'btn small', doUndo);
  u.disabled = !undo.length;
  const r = btn('↷', 'btn small', doRedo);
  r.disabled = !redo.length;
  top.append(u, r, btn('▶ Tester', 'btn small', () => testFrom(ref.s)), btn('Exporter', 'btn small primary', () => void exportDialog(true)));
  gridBtn.textContent = grid ? `▦ ${grid}` : '▦ off';
  gridBtn.classList.toggle('off', !grid);
}

function testFrom(section: number): void {
  save();
  try {
    localStorage.setItem(TEST_START_KEY, String(section));
  } catch {
    /* sans stockage, le test part du début */
  }
  location.href = './index.html?test';
}

function setGrid(g: number): void {
  grid = g;
  try {
    localStorage.setItem(GRID_KEY, String(g));
  } catch {
    /* préférence non gardée */
  }
  renderTop();
  toast(g ? `Grille aimantée : ${g} px` : 'Grille coupée : placement au pixel');
}

const gridBtn = btn('', 'ed-grid', () => setGrid(GRID_STEPS[(GRID_STEPS.indexOf(grid) + 1) % GRID_STEPS.length]!));
stage.append(gridBtn);

/** Zoom autour du centre de la vue. */
function zoomBy(f: number): void {
  const c = toWorld(cssW / 2, cssH / 2);
  view.scale *= f;
  clampView();
  view.offX = cssW / 2 / view.scale - c.x;
  view.y = c.y - cssH / 2 / view.scale;
  clampView();
}
function goRoom(d: number): void {
  cur = Math.max(0, Math.min(rooms().length - 1, cur + d));
  sel = null;
  fitRoom(cur);
  clampView();
  renderTop();
  renderSheet();
}
const nav = el('div', 'ed-nav');
nav.append(
  btn('▲', '', () => goRoom(1)),
  btn('▼', '', () => goRoom(-1)),
  btn('＋', '', () => zoomBy(1.35)),
  btn('－', '', () => zoomBy(1 / 1.35)),
  btn('⤢', '', () => {
    fitRoom(cur);
    clampView();
  }),
);
nav.children[0]!.setAttribute('aria-label', 'Salle du dessus');
nav.children[1]!.setAttribute('aria-label', 'Salle du dessous');
nav.children[4]!.setAttribute('aria-label', 'Cadrer la salle');
stage.append(nav);

async function copyText(text: string, ta?: HTMLTextAreaElement): Promise<boolean> {
  try {
    await navigator.clipboard.writeText(text);
    return true;
  } catch {
    /* refusé : on passe par la sélection */
  }
  const area = ta ?? el('textarea');
  if (!ta) {
    area.value = text;
    area.style.position = 'fixed';
    area.style.opacity = '0';
    document.body.append(area);
  }
  area.focus();
  area.select();
  area.setSelectionRange(0, text.length);
  let ok = false;
  try {
    ok = document.execCommand('copy');
  } catch {
    ok = false;
  }
  if (!ta) area.remove();
  return ok;
}

async function exportDialog(whole: boolean): Promise<void> {
  const text = whole ? exportLevel(draft) : exportRoom(draft, curRef());
  const ok = await copyText(text);
  const modal = el('div', 'ed-modal');
  const card = el('div', 'card');
  const title = el('h2', '', ok ? 'Copié !' : 'Exporter');
  card.append(title);
  const n = rooms().length;
  card.append(
    el(
      'p',
      'ed-note',
      whole ? `Tout le niveau : ${draft.level.sections.length} section(s), ${n} salle(s), énigmes comprises.` : `La salle ${curRoom().label || curRoom().id} et les énigmes de sa section.`,
    ),
  );
  const note = el('p', 'ed-note', ok ? 'Le code est dans le presse-papiers : colle-le dans la conversation.' : 'Touche « Copier », puis colle le code dans la conversation.');
  card.append(note);
  const ta = el('textarea');
  ta.value = text;
  card.append(ta);
  const row = el('div', 'ed-row');
  row.append(
    btn('Copier', 'btn small primary', async () => {
      if (await copyText(text, ta)) {
        title.textContent = 'Copié !';
        note.textContent = 'Le code est dans le presse-papiers : colle-le dans la conversation.';
        toast('Copié !');
      } else note.textContent = 'La copie est bloquée : le texte est sélectionné, utilise « Copier » du menu iOS.';
    }),
  );
  row.append(
    btn(whole ? 'Salle seule' : 'Niveau entier', 'btn small', () => {
      modal.remove();
      void exportDialog(!whole);
    }),
  );
  if (navigator.share) row.append(btn('Partager', 'btn small', () => void navigator.share({ text }).catch(() => {})));
  row.append(btn('Fermer', 'btn small ghost', () => modal.remove()));
  card.append(row);
  modal.append(card);
  modal.addEventListener('click', (e) => e.target === modal && modal.remove());
  document.body.append(modal);
}

// ————————————————————————————————————— Panneau du bas

function renderSheet(): void {
  sheet.innerHTML = '';
  const tabs = el('div', 'tabs');
  const tabBtn = (id: typeof tab, label: string) => {
    tabs.append(
      btn(label, tab === id ? 'on' : '', () => {
        if (tab === id) sheet.classList.toggle('small');
        else sheet.classList.remove('small');
        tab = id;
        renderSheet();
      }),
    );
  };
  tabBtn('add', 'Ajouter');
  tabBtn('item', 'Élément');
  tabBtn('room', `Salle${roomProblems(curRoom()).length ? ' ⚠' : ''}`);
  tabBtn('level', 'Niveau');
  sheet.append(tabs);
  const body = el('div', 'body');
  sheet.append(body);
  if (tab === 'add') renderPalette(body);
  else if (tab === 'item') renderInspector(body);
  else if (tab === 'room') renderRoomTab(body);
  else renderLevelTab(body);
  renderPick();
}

function fillThumbs(): void {
  for (const img of sheet.querySelectorAll<HTMLImageElement>('img[data-k]')) {
    if (img.src) continue;
    const it = PALETTE.find((p) => p.key === img.dataset.k);
    const url = it && thumbs.get(draft.era, it);
    if (url) img.src = url;
  }
}

function renderPalette(body: HTMLElement): void {
  const era = draft.era;
  for (const c of CATEGORIES) {
    const items = PALETTE.filter((p) => p.cat === c.id && (showAllEras || isNative(p, era)));
    if (!items.length) continue;
    const box = el('div', 'ed-cat');
    box.append(el('h3', '', c.name));
    const row = el('div', 'tiles');
    for (const it of items) {
      const tile = btn('', `ed-tile${isNative(it, era) ? '' : ' other'}${picked === it ? ' on' : ''}`, () => {
        picked = it;
        for (const t of sheet.querySelectorAll('.ed-tile.on')) t.classList.remove('on');
        tile.classList.add('on');
        renderPick();
      });
      tile.title = it.label(era);
      const img = el('img');
      img.alt = it.label(era);
      img.dataset.k = it.key;
      const url = thumbs.get(era, it);
      if (url) img.src = url;
      tile.append(img);
      row.append(tile);
    }
    box.append(row);
    body.append(box);
  }
  const all = el('label', 'ed-row');
  const cb = el('input');
  cb.type = 'checkbox';
  cb.checked = showAllEras;
  cb.addEventListener('change', () => {
    showAllEras = cb.checked;
    renderSheet();
  });
  all.append(cb, document.createTextNode(' Montrer aussi les blocs des autres ères'));
  body.append(all);
}

function setSelected(next: ElementDef): void {
  if (sel === null) return;
  checkpoint();
  curRoom().elements[sel] = next;
  changed();
}

function renderInspector(body: HTMLElement): void {
  const room = curRoom();
  const cur0 = sel !== null ? room.elements[sel] : undefined;
  if (!cur0 || sel === null) {
    body.append(
      el(
        'p',
        'ed-note',
        'Touche un élément pour le sélectionner, puis fais-le glisser. Poignées blanches : sommets ; bleue : taille ; rose : rotation ; violette : trajet du déplacement. Un doigt dans le vide fait défiler le niveau, deux doigts zooment.',
      ),
    );
    return;
  }
  const index = sel;
  const e = cur0;
  body.append(el('div', 'ed-head', describe(e)));
  if (linkKey(e)) body.append(linkPanel(index));
  if (e.type !== 'wall' && e.type !== 'hazard' && e.type !== 'coins' && e.type !== 'hint' && e.type !== 'ramp' && e.type !== 'train') body.append(movePanel(index));
  const tid = triggerId(e) ?? (e.type === 'lever' ? e.id : null);
  if (tid) {
    const ref = curRef();
    const users = [...puzzlesUsing(ref.section, tid).flatMap((p) => usersOf(ref.section, p.id)), ...(e.type === 'lever' ? usersOf(ref.section, tid) : [])];
    body.append(el('div', 'ed-note', users.length ? `Active : ${[...new Set(users)].join(', ')}` : 'Ne déclenche rien pour l’instant.'));
  }
  const fields = el('div', 'ed-fields');
  const rec = e as unknown as Record<string, unknown>;
  for (const [key, val] of Object.entries(rec)) {
    if (key === 'type' || key === 'move' || key === 'startOpen') continue;
    fields.append(el('label', '', key));
    let input: HTMLInputElement | HTMLSelectElement;
    const apply = (v: unknown) => setSelected({ ...rec, [key]: v } as unknown as ElementDef);
    if (typeof val === 'string' && ENUMS[key]) {
      const s = el('select');
      const opts = key === 'variant' ? [...new Set([...TARGET_VARIANTS[draft.era], ...ENUMS[key]!])] : ENUMS[key]!;
      for (const o of opts) s.append(new Option(o, o, false, o === val));
      s.addEventListener('change', () => apply(s.value));
      input = s;
    } else if (typeof val === 'boolean') {
      const c = el('input');
      c.type = 'checkbox';
      c.checked = val;
      c.addEventListener('change', () => apply(c.checked));
      input = c;
    } else {
      const t = el('input');
      if (typeof val === 'number') {
        t.type = 'number';
        t.step = 'any';
        t.inputMode = 'decimal';
        t.value = String(val);
        t.addEventListener('change', () => {
          const n = Number(t.value);
          if (Number.isFinite(n)) apply(n);
        });
      } else if (Array.isArray(val) && val.every((v) => typeof v === 'number')) {
        t.value = val.join(', ');
        t.addEventListener('change', () => {
          const arr = t.value.split(/[,\s]+/).filter(Boolean).map(Number);
          if (arr.every(Number.isFinite)) apply(arr);
        });
      } else if (typeof val === 'string') {
        t.value = val;
        t.addEventListener('change', () => apply(t.value));
      } else {
        t.value = JSON.stringify(val);
        t.addEventListener('change', () => {
          try {
            apply(JSON.parse(t.value));
          } catch {
            toast('Valeur illisible');
          }
        });
      }
      input = t;
    }
    if (!(typeof val === 'number' || typeof val === 'boolean' || (typeof val === 'string' && ENUMS[key]))) input.classList.add('wide');
    fields.append(input);
  }
  body.append(fields);

  const row = el('div', 'ed-row');
  row.append(
    btn('Dupliquer', 'btn small', () => {
      checkpoint();
      const copy = structuredClone(e) as unknown as Record<string, unknown>;
      for (const k of ['x', 'y', 'x1', 'x2', 'y1', 'y2']) if (typeof copy[k] === 'number') copy[k] = (copy[k] as number) + 20;
      for (const k of ['points', 'path']) if (Array.isArray(copy[k])) copy[k] = (copy[k] as number[]).map((v) => v + 20);
      if (typeof copy.id === 'string') copy.id = makeId(String(copy.id).replace(/-\d+$/, ''), takenIds());
      room.elements.push(copy as unknown as ElementDef);
      sel = room.elements.length - 1;
      changed();
    }),
  );
  row.append(
    btn('Supprimer', 'btn small', () => {
      checkpoint();
      room.elements.splice(index, 1);
      sel = null;
      changed();
    }),
  );
  if (e.type === 'wall' || e.type === 'hazard' || e.type === 'coins') {
    const pts = e.type === 'coins' ? e.path : e.points;
    row.append(
      btn('+ sommet', 'btn small', () => {
        const p = [...pts];
        p.push(p[p.length - 2]! + 30, p[p.length - 1]!);
        setSelected(e.type === 'coins' ? { ...e, path: p } : { ...e, points: p });
      }),
    );
    if (pts.length > 4)
      row.append(
        btn('− sommet', 'btn small', () => {
          const p = pts.slice(0, -2);
          setSelected(e.type === 'coins' ? { ...e, path: p } : { ...e, points: p });
        }),
      );
  }
  body.append(row);
  body.append(el('p', 'ed-note', 'Code de l’élément (pour ajouter une option, ex. « period: 3 ») :'));
  const ta = el('textarea');
  ta.value = elementLine(e);
  body.append(ta);
  body.append(
    btn('Appliquer le code', 'btn small', () => {
      try {
        const v = importText(`[${ta.value}]`).elements?.[0];
        if (!v || typeof v !== 'object' || !('type' in v)) throw new Error('type manquant');
        setSelected(v);
      } catch (err) {
        toast(`Code illisible : ${err instanceof Error ? err.message : err}`);
      }
    }),
  );
}

/** Bilan de la salle : objets, pièces, paniers et règles de placement du jeu. */
function roomReport(room: RoomDef): HTMLElement {
  let coins = 0;
  let jars = 0;
  for (const e of room.elements) {
    if (e.type === 'coins') coins += e.n;
    else if (e.type === 'gear') coins += e.coins ?? 0;
    else if (e.type === 'jar') {
      jars++;
      coins += e.coins ?? 0;
    }
  }
  const box = el('div', 'ed-report');
  box.append(el('div', '', `Objets : <b>${countedItems(room.elements).length} / ${MAX_ITEMS}</b> · Pièces : <b>${coins}</b> · Paniers : <b>${jars}</b>`));
  const problems = roomProblems(room).map((p) => p.replace(/^salle [^:]+ : /, ''));
  if (problems.length) {
    box.classList.add('warn');
    for (const p of problems) box.append(el('div', '', `⚠ ${p}`));
  } else box.append(el('div', 'ok', '✓ Placement conforme aux règles du jeu'));
  return box;
}

function levelReport(): HTMLElement {
  let coins = 0;
  let jars = 0;
  for (const r of rooms())
    for (const e of r.room.elements) {
      if (e.type === 'coins') coins += e.n;
      else if (e.type === 'gear') coins += e.coins ?? 0;
      else if (e.type === 'jar') {
        jars++;
        coins += e.coins ?? 0;
      }
    }
  const ok = jars === 1 && coins >= 25 && coins <= 40;
  const box = el('div', `ed-report${ok ? '' : ' warn'}`);
  box.append(el('div', '', `Niveau : <b>${coins}</b> pièces (25 à 40) · <b>${jars}</b> panier (exactement 1)`));
  box.append(el('div', ok ? 'ok' : '', ok ? '✓ Pièces et panier conformes' : '⚠ À ajuster avant d’intégrer le niveau'));
  return box;
}

function select<T extends string>(options: [T, string][], value: T, onChange: (v: T) => void): HTMLSelectElement {
  const s = el('select');
  for (const [v, label] of options) s.append(new Option(label, v, false, v === value));
  s.addEventListener('change', () => onChange(s.value as T));
  return s;
}

function renderRoomTab(body: HTMLElement): void {
  const ref = curRef();
  const room = ref.room;
  body.append(el('div', 'ed-head', `Section ${ref.s + 1} « ${ref.section.name} » · salle ${room.label || room.id} (${cur + 1}/${rooms().length})`));
  body.append(roomReport(room));
  const f = el('div', 'ed-fields');
  const row = (label: string, input: HTMLElement) => f.append(el('label', '', label), input);
  const label = el('input');
  label.value = room.label;
  label.addEventListener('change', () => {
    checkpoint();
    room.label = label.value;
    changed();
  });
  row('Nom', label);
  const id = el('input');
  id.value = room.id;
  id.addEventListener('change', () => {
    checkpoint();
    room.id = id.value;
    changed();
  });
  row('Identifiant', id);
  row(
    'Sortie (haut)',
    select<'left' | 'right' | 'center' | 'none'>(
      [
        ['left', 'À gauche'],
        ['right', 'À droite'],
        ['center', 'Au centre (section suivante)'],
        ['none', 'Aucune'],
      ],
      room.exit?.side ?? 'none',
      (v) => {
        checkpoint();
        room.exit = v === 'none' ? undefined : { ...room.exit, side: v };
        changed();
      },
    ),
  );
  body.append(f);
  if (room.exit) {
    body.append(el('div', 'ed-subhead', 'Sortie'));
    body.append(linkPanel('exit'));
  }

  const list = el('div', 'ed-list');
  room.elements.forEach((e, i) => {
    const h = handlesFor(e)[0];
    const at = h ? `  (${Math.round(h.x)}, ${Math.round(h.y)})` : '';
    list.append(
      btn(`${describe(e)}${at}`, i === sel ? 'on' : '', () => {
        sel = i;
        tab = 'item';
        renderSheet();
      }),
    );
  });
  body.append(el('div', 'ed-subhead', `Éléments (${room.elements.length})`));
  body.append(list);

  const ops = el('div', 'ed-row');
  ops.append(
    btn('+ Salle au-dessus', 'btn small', () => {
      checkpoint();
      if (!room.exit) room.exit = { side: 'right' };
      const above = rooms()[cur + 1];
      const taken = new Set(rooms().map((r) => r.room.id));
      let n = rooms().length + 1;
      while (taken.has(String(n))) n++;
      ref.section.rooms.splice(ref.r + 1, 0, newRoom(String(n), above ? 'left' : null));
      cur += 1;
      sel = null;
      fitRoom(cur);
      changed();
    }),
  );
  ops.append(
    btn('Dupliquer la salle', 'btn small', () => {
      checkpoint();
      const copy = structuredClone(room);
      copy.id = `${room.id}b`;
      copy.label = `${room.label || room.id} (copie)`;
      if (!room.exit) room.exit = { side: 'right' };
      ref.section.rooms.splice(ref.r + 1, 0, copy);
      cur += 1;
      fitRoom(cur);
      changed();
    }),
  );
  ops.append(
    btn('Supprimer la salle', 'btn small', () => {
      if (rooms().length <= 1) return toast('Un niveau garde au moins une salle');
      if (room.elements.length && !confirm(`Supprimer la salle ${room.label || room.id} et ses ${room.elements.length} éléments ?`)) return;
      checkpoint();
      ref.section.rooms.splice(ref.r, 1);
      if (!ref.section.rooms.length) draft.level.sections.splice(ref.s, 1);
      cur = Math.max(0, cur - 1);
      sel = null;
      fitRoom(cur);
      changed();
    }),
  );
  body.append(ops);
  body.append(btn('Exporter cette salle', 'btn small', () => void exportDialog(false)));
}

function renderLevelTab(body: HTMLElement): void {
  const L = draft.level;
  const ref = curRef();
  body.append(levelReport());
  const f = el('div', 'ed-fields');
  const row = (label: string, input: HTMLElement) => f.append(el('label', '', label), input);
  row(
    'Ère',
    select(
      ERAS.map((e) => [e.id, e.name]),
      draft.era,
      (v) => setEra(v),
    ),
  );
  const name = el('input');
  name.value = L.name;
  name.addEventListener('change', () => {
    checkpoint();
    L.name = name.value;
    changed();
  });
  row('Nom du niveau', name);
  const sec = ref.section;
  const sname = el('input');
  sname.value = sec.name;
  sname.addEventListener('change', () => {
    checkpoint();
    sec.name = sname.value;
    changed();
  });
  row(`Section ${ref.s + 1}`, sname);
  row(
    'Ambiance',
    select(
      AMBIENCES[draft.era].map((a) => [a, a]),
      sec.ambience ?? AMBIENCES[draft.era][0]!,
      (v) => {
        checkpoint();
        sec.ambience = v as Ambience;
        renderer.invalidate();
        changed();
      },
    ),
  );
  row(
    'Type',
    select<SectionKind>(
      [
        ['puzzle', 'Énigme'],
        ['ascent', 'Ascension'],
        ['enemies', 'Ennemis'],
        ['sprint', 'Sprint'],
        ['boss', 'Boss'],
      ],
      sec.kind,
      (v) => {
        checkpoint();
        sec.kind = v;
        changed();
      },
    ),
  );
  const cp = el('input');
  cp.type = 'checkbox';
  cp.checked = !!sec.checkpoint;
  cp.addEventListener('change', () => {
    checkpoint();
    sec.checkpoint = cp.checked || undefined;
    changed();
  });
  row('Checkpoint', cp);
  row(
    'Grille aimantée',
    select<string>(
      GRID_STEPS.map((g) => [String(g), g ? `${g} px` : 'Coupée']),
      String(grid),
      (v) => setGrid(Number(v)),
    ),
  );
  const anim = el('input');
  anim.type = 'checkbox';
  anim.checked = preview;
  anim.addEventListener('change', () => {
    preview = anim.checked;
    if (!preview) dirty = true;
  });
  row('Animer', anim);
  body.append(f);

  const secOps = el('div', 'ed-row');
  secOps.append(
    btn('+ Section au-dessus', 'btn small', () => {
      checkpoint();
      const lastRoom = sec.rooms[sec.rooms.length - 1]!;
      if (!lastRoom.exit) lastRoom.exit = { side: 'right' };
      const taken = new Set(rooms().map((r) => r.room.id));
      let n = rooms().length + 1;
      while (taken.has(String(n))) n++;
      const hasAbove = ref.s + 1 < L.sections.length;
      L.sections.splice(ref.s + 1, 0, {
        id: `s${L.sections.length + 1}`,
        name: `Section ${L.sections.length + 1}`,
        kind: 'puzzle',
        ambience: sec.ambience,
        checkpoint: true,
        rooms: [newRoom(String(n), hasAbove ? 'left' : null)],
        puzzles: [],
      });
      cur = rooms().findIndex((r) => r.s === ref.s + 1);
      fitRoom(cur);
      changed();
    }),
  );
  secOps.append(btn('▶ Tester tout le niveau', 'btn small', () => testFrom(0)));
  body.append(secOps);

  body.append(el('div', 'ed-subhead', 'Énigmes de la section (code)'));
  const pz = el('textarea');
  pz.value = sec.puzzles?.length ? `[\n${sec.puzzles.map((p) => `  ${elementLine(p as unknown as ElementDef)},`).join('\n')}\n]` : '[]';
  body.append(pz);
  body.append(
    btn('Appliquer les énigmes', 'btn small', () => {
      try {
        const v = importText(pz.value).elements as unknown as PuzzleDef[];
        checkpoint();
        sec.puzzles = v ?? [];
        changed();
      } catch (err) {
        toast(`Énigmes illisibles : ${err instanceof Error ? err.message : err}`);
      }
    }),
  );

  body.append(el('div', 'ed-subhead', 'Ouvrir un niveau du jeu'));
  const levelPick = el('select');
  levelPick.append(new Option('— choisir —', ''));
  for (const w of WORLDS)
    for (const lvl of w.levels) if (lvl.load) levelPick.append(new Option(`${w.name} ${lvl.number}. ${lvl.name}`, `${w.id}|${lvl.id}`));
  levelPick.addEventListener('change', () => {
    const [wid, lid] = levelPick.value.split('|');
    const w = WORLDS.find((x) => x.id === wid);
    const lvl = w?.levels.find((x) => x.id === lid);
    if (!w || !lvl?.load) return;
    checkpoint();
    draft = { version: 2, era: w.id as Era, source: lvl.id, level: structuredClone(lvl.load()) };
    renderer.setTheme(themeOf(draft.era));
    renderer.reset();
    cur = 0;
    sel = null;
    fitRoom(0);
    thumbs.warm(draft.era);
    changed();
    toast(`Niveau ouvert : ${lvl.name}`);
  });
  body.append(levelPick);
  const ops = el('div', 'ed-row');
  ops.append(
    btn('Nouveau niveau', 'btn small', () => {
      if (!confirm('Repartir d’un niveau vide ? (Annuler reste possible)')) return;
      checkpoint();
      draft = newLevel(draft.era);
      cur = 0;
      sel = null;
      fitRoom(0);
      changed();
    }),
  );
  ops.append(btn('Importer du code', 'btn small', importDialog));
  ops.append(btn('Exporter le niveau', 'btn small primary', () => void exportDialog(true)));
  body.append(ops);
}

/** Change d'ère : les cibles prennent leur équivalent de la nouvelle ère. */
function setEra(era: Era): void {
  if (era === draft.era) return;
  checkpoint();
  const from = TARGET_VARIANTS[draft.era];
  const to = TARGET_VARIANTS[era];
  for (const r of rooms())
    r.room.elements = r.room.elements.map((e) => {
      if (e.type !== 'target') return e;
      const i = from.indexOf(e.variant);
      return i >= 0 ? { ...e, variant: to[Math.min(i, to.length - 1)]! } : e;
    });
  for (const s of draft.level.sections) s.ambience = AMBIENCES[era][0] as Ambience;
  draft.era = era;
  renderer.setTheme(themeOf(era));
  renderer.reset();
  thumbs.warm(era);
  changed();
}

function importDialog(): void {
  const modal = el('div', 'ed-modal');
  const card = el('div', 'card');
  card.append(el('h2', '', 'Importer'));
  card.append(el('p', 'ed-note', 'Colle un niveau complet (il remplace le brouillon), une salle (elle remplace la salle courante) ou une liste d’éléments.'));
  const ta = el('textarea');
  card.append(ta);
  const row = el('div', 'ed-row');
  row.append(
    btn('Importer', 'btn small primary', () => {
      try {
        const res = importText(ta.value);
        checkpoint();
        if (res.level) {
          draft = { version: 2, era: draft.era, level: res.level, source: res.level.id };
          cur = 0;
          fitRoom(0);
        } else {
          const ref = curRef();
          if (res.room) {
            ref.section.rooms[ref.r] = {
              id: res.room.id ?? ref.room.id,
              label: res.room.label ?? ref.room.label,
              exit: res.room.exit,
              spawn: res.room.spawn,
              elements: res.elements ?? [],
            };
          } else if (res.elements) ref.room.elements = res.elements;
          if (res.puzzles) ref.section.puzzles = res.puzzles;
        }
        sel = null;
        modal.remove();
        changed();
        toast('Importé');
      } catch (err) {
        toast(`Code illisible : ${err instanceof Error ? err.message : err}`);
      }
    }),
  );
  row.append(btn('Fermer', 'btn small ghost', () => modal.remove()));
  card.append(row);
  modal.append(card);
  document.body.append(modal);
  ta.focus();
}

window.addEventListener('keydown', (e) => {
  const t = e.target as HTMLElement;
  if (t.tagName === 'INPUT' || t.tagName === 'TEXTAREA' || t.tagName === 'SELECT') return;
  if ((e.key === 'Delete' || e.key === 'Backspace') && sel !== null) {
    checkpoint();
    curRoom().elements.splice(sel, 1);
    sel = null;
    changed();
  } else if ((e.metaKey || e.ctrlKey) && e.key === 'z') (e.shiftKey ? doRedo : doUndo)();
  else if (e.key === 'Escape') {
    linking = null;
    banner.classList.remove('on');
    sel = null;
    renderSheet();
  }
});

void document.fonts?.load('20px "Lilita One"').then(() => renderer.invalidate());
thumbs.warm(draft.era);
renderTop();
renderSheet();
resize();
rebuild();
requestAnimationFrame(frame);
