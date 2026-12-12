/**
 * Éditeur de niveaux : on pose et on déplace au doigt les éléments d'une salle,
 * rendue par le vrai moteur du jeu, puis on copie le code de la salle pour le
 * transmettre (il se colle tel quel dans `src/data/<ère>/levelN.ts`).
 */
import '@fontsource/lilita-one/400.css';
import '../ui/style.css';
import './editor.css';
import type { ElementDef, PuzzleDef } from '../data/types';
import { WORLDS } from '../data/worlds';
import { ROOM_H, ROOM_W } from '../data/geometry';
import { GameSession } from '../game/session';
import type { InputState } from '../game/session';
import { WorldRenderer } from '../render/renderer';
import { AMBIENCES, CATEGORIES, ENUMS, ERAS, PALETTE, TARGET_VARIANTS, describe, isNative } from './palette';
import type { Era, PaletteItem } from './palette';
import { bodyDistance, dragHandle, handlesFor } from './handles';
import type { Handle } from './handles';
import { exportDraft, elementLine, importText } from './export';
import { MAX_ITEMS, countedItems, roomProblems } from '../data/room-rules';
import type { Draft } from './export';
import { DRAFT_KEY, editLevel } from './test-level';

const EDITED = 1;
const IDLE: InputState = { left: false, right: false, nudge: false };

const $ = <T extends HTMLElement>(id: string) => document.getElementById(id) as T;
const canvas = $<HTMLCanvasElement>('ed-canvas');
const ctx = canvas.getContext('2d', { alpha: false })!;
const stage = $('ed-stage');
const top = $('ed-top');
const sheet = $('ed-sheet');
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

function emptyDraft(era: Era = 'steam'): Draft {
  return {
    era,
    ambience: AMBIENCES[era][0]!,
    entry: 'left',
    room: { id: '1', label: 'Nouvelle salle', exit: { side: 'right' }, elements: [] },
    puzzles: [],
  };
}

function loadStored(): Draft {
  try {
    const s = localStorage.getItem(DRAFT_KEY);
    if (s) return JSON.parse(s) as Draft;
  } catch {
    /* brouillon illisible : on repart de zéro */
  }
  return emptyDraft();
}

let draft: Draft = loadStored();
let sel: number | null = null;
let undo: string[] = [];
let redo: string[] = [];
let placing: PaletteItem | null = null;
let tab: 'add' | 'item' | 'list' | 'room' = 'add';
/** Pas de la grille aimantée (0 = grille coupée, placement au pixel). */
const GRID_STEPS = [0, 5, 10, 20, 25, 50];
const GRID_KEY = 'boulets-editor-grid';
let grid = Number(localStorage.getItem(GRID_KEY) ?? 10);
if (!GRID_STEPS.includes(grid)) grid = 10;
const snapStep = () => grid || 1;
let showAllEras = false;
let preview = false;

function save(): void {
  try {
    localStorage.setItem(DRAFT_KEY, JSON.stringify(draft));
  } catch {
    /* stockage plein ou indisponible */
  }
}

/** Mémorise l'état avant une modification (annuler / rétablir). */
function checkpoint(): void {
  undo.push(JSON.stringify(draft));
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
function doUndo(): void {
  const s = undo.pop();
  if (!s) return;
  redo.push(JSON.stringify(draft));
  draft = JSON.parse(s) as Draft;
  if (sel !== null && sel >= draft.room.elements.length) sel = null;
  changed();
}
function doRedo(): void {
  const s = redo.pop();
  if (!s) return;
  undo.push(JSON.stringify(draft));
  draft = JSON.parse(s) as Draft;
  if (sel !== null && sel >= draft.room.elements.length) sel = null;
  changed();
}

/** Identifiant libre dans la salle : `cible-1`, `cible-2`… */
function makeId(prefix: string, taken: Set<string>): string {
  for (let i = 1; ; i++) {
    const id = `${prefix}${prefix.length > 1 ? '-' : ''}${i}`;
    if (!taken.has(id)) {
      taken.add(id);
      return id;
    }
  }
}
function takenIds(): Set<string> {
  const s = new Set<string>();
  for (const e of draft.room.elements) {
    const r = e as unknown as Record<string, unknown>;
    for (const k of ['id', 'bouletId']) if (typeof r[k] === 'string') s.add(r[k] as string);
  }
  return s;
}

// ————————————————————————————————————— Rendu par le moteur du jeu

const renderer = new WorldRenderer(themeOf(draft.era));
let session: GameSession | null = null;
let dirty = true;
let lastBuild = 0;
let buildError = '';

function themeOf(era: Era) {
  return (WORLDS.find((w) => w.id === era) ?? WORLDS[0]!).theme;
}

function rebuild(): void {
  dirty = false;
  lastBuild = performance.now();
  try {
    session = new GameSession(editLevel(draft));
    session.currentRoom = EDITED;
    buildError = '';
  } catch (err) {
    buildError = err instanceof Error ? err.message : String(err);
    toast(`Élément invalide : ${buildError}`);
  }
}

let cssW = 0;
let cssH = 0;
let dpr = 1;
function resize(): void {
  const r = stage.getBoundingClientRect();
  cssW = Math.max(1, r.width);
  cssH = Math.max(1, r.height);
  dpr = Math.min(window.devicePixelRatio || 1, 2.5);
  canvas.width = Math.round(cssW * dpr);
  canvas.height = Math.round(cssH * dpr);
  renderer.camera.resize(cssW, cssH, 6, 6);
  renderer.invalidate();
  if (session) renderer.camera.snap(session.runtime.rooms[EDITED]!.originY);
}
new ResizeObserver(resize).observe(stage);

/** Écran (px CSS du canvas) → coordonnées locales de la salle éditée. */
function toLocal(sx: number, sy: number): { x: number; y: number } {
  const cam = renderer.camera;
  const origin = session?.runtime.rooms[EDITED]?.originY ?? 0;
  return { x: sx / cam.scale - cam.offX, y: sy / cam.scale + cam.y - origin };
}

function drawOverlay(): void {
  if (!session) return;
  const cam = renderer.camera;
  const k = 1 / cam.scale;
  cam.apply(ctx, dpr);
  ctx.translate(0, session.runtime.rooms[EDITED]!.originY);
  if (grid) {
    // Une ligne par pas (au moins tous les 10 px), plus marquée tous les 50 et 100.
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
  // Pendant un geste : repères de la position aimantée.
  if (drag?.moved) {
    const h = handlesFor(draft.room.elements[drag.index]!).find((q) => q.kind === drag!.handle.kind && q.i === drag!.handle.i);
    if (h) {
      ctx.strokeStyle = 'rgba(127,240,255,0.7)';
      ctx.lineWidth = k;
      ctx.beginPath();
      ctx.moveTo(h.x, 0);
      ctx.lineTo(h.x, ROOM_H);
      ctx.moveTo(0, h.y);
      ctx.lineTo(ROOM_W, h.y);
      ctx.stroke();
    }
  }
  draft.room.elements.forEach((e, i) => {
    const hs = handlesFor(e);
    const m = hs[0];
    if (!m) return;
    if (i !== sel) {
      ctx.fillStyle = 'rgba(255,255,255,0.55)';
      ctx.beginPath();
      ctx.arc(m.x, m.y, 3.5 * k, 0, Math.PI * 2);
      ctx.fill();
      return;
    }
    ctx.lineWidth = 2 * k;
    // Liaisons : sommets d'un mur, extrémités d'un segment, orientation.
    ctx.strokeStyle = 'rgba(244,195,74,0.9)';
    for (const h of hs) {
      if (h.kind === 'move') continue;
      if (h.kind === 'angle' || h.kind === 'dx' || h.kind === 'a' || h.kind === 'trigger') {
        ctx.beginPath();
        ctx.moveTo(m.x, m.y);
        ctx.lineTo(h.x, h.y);
        ctx.stroke();
      }
    }
    for (const h of hs) {
      const r = (h.kind === 'move' ? 9 : 7) * k;
      ctx.fillStyle = h.kind === 'move' ? '#f4c34a' : h.kind === 'size' ? '#7ff0ff' : '#ffffff';
      ctx.strokeStyle = '#3a1604';
      ctx.beginPath();
      if (h.kind === 'size') ctx.rect(h.x - r, h.y - r, r * 2, r * 2);
      else ctx.arc(h.x, h.y, r, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
    }
  });
}

let last = performance.now();
function frame(now: number): void {
  const dt = Math.min(0.05, (now - last) / 1000);
  last = now;
  if (dirty && now - lastBuild > 60) rebuild();
  if (session) {
    if (preview) session.update(dt, IDLE);
    session.currentRoom = EDITED;
    renderer.update(dt, session);
    renderer.draw(ctx, dpr, session);
    drawOverlay();
  }
  requestAnimationFrame(frame);
}

// ————————————————————————————————————— Gestes sur le niveau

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
let lastSheet = 0;
const snapv = (v: number) => Math.round(v / snapStep()) * snapStep();

function hitRadius(): number {
  return 22 / renderer.camera.scale;
}

function pointerLocal(e: PointerEvent): { x: number; y: number } {
  const r = canvas.getBoundingClientRect();
  return toLocal(e.clientX - r.left, e.clientY - r.top);
}

function showCoords(x: number, y: number, extra = ''): void {
  coords.textContent = `x ${Math.round(x)} · y ${Math.round(y)}${extra}`;
}

canvas.addEventListener('pointerdown', (e) => {
  canvas.setPointerCapture(e.pointerId);
  const p = pointerLocal(e);
  showCoords(p.x, p.y);
  if (placing) {
    place(placing, snapv(p.x), snapv(p.y));
    return;
  }
  const R = hitRadius();
  const start = (index: number, handle: Handle) => {
    drag = { index, handle, orig: structuredClone(draft.room.elements[index]!), fx: p.x, fy: p.y, before: JSON.stringify(draft), moved: false };
  };
  // Poignées de l'élément sélectionné d'abord (sommets avant le centre).
  if (sel !== null && draft.room.elements[sel]) {
    const hs = handlesFor(draft.room.elements[sel]!);
    const order = [...hs.filter((h) => h.kind !== 'move'), ...hs.filter((h) => h.kind === 'move')];
    const h = order.find((q) => Math.hypot(q.x - p.x, q.y - p.y) < R);
    if (h) return start(sel, h);
  }
  // Sinon l'élément le plus proche sous le doigt (le dernier posé l'emporte).
  let best = -1;
  let bestD = R;
  draft.room.elements.forEach((el, i) => {
    const d = bodyDistance(el, p.x, p.y);
    if (d <= bestD) {
      best = i;
      bestD = d;
    }
  });
  if (best >= 0) {
    sel = best;
    start(best, handlesFor(draft.room.elements[best]!)[0]!);
    if (tab === 'add') tab = 'item';
  } else sel = null;
  renderSheet();
});

canvas.addEventListener('pointermove', (e) => {
  const p = pointerLocal(e);
  if (!drag) {
    if (e.pointerType === 'mouse') showCoords(p.x, p.y);
    return;
  }
  const h = drag.handle;
  const hx = snapv(h.x + p.x - drag.fx);
  const hy = snapv(h.y + p.y - drag.fy);
  if (!drag.moved && Math.hypot(p.x - drag.fx, p.y - drag.fy) < 2) return;
  drag.moved = true;
  draft.room.elements[drag.index] = dragHandle(drag.orig, h, hx, hy);
  showCoords(hx, hy, h.kind === 'move' ? '' : ` (${h.kind})`);
  dirty = true;
  // L'inspecteur suit le doigt (sans trop redessiner).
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
canvas.addEventListener('pointerup', endDrag);
canvas.addEventListener('pointercancel', endDrag);

function place(item: PaletteItem, x: number, y: number): void {
  checkpoint();
  const taken = takenIds();
  const els = item.make(draft.era, x, y, (prefix) => makeId(prefix, taken));
  draft.room.elements.push(...els);
  sel = draft.room.elements.length - els.length;
  placing = null;
  banner.classList.remove('on');
  tab = 'item';
  changed();
  toast(`${item.label(draft.era)} posé en ${x}, ${y}`);
}

function startPlacing(item: PaletteItem): void {
  placing = item;
  banner.innerHTML = '';
  banner.append(el('span', '', `Touche le niveau pour poser : ${item.label(draft.era)}`));
  banner.append(
    btn('Annuler', '', () => {
      placing = null;
      banner.classList.remove('on');
      renderSheet();
    }),
  );
  banner.classList.add('on');
  renderSheet();
}

// ————————————————————————————————————— Barre du haut

function renderTop(): void {
  top.innerHTML = '';
  top.append(btn('‹ Jeu', 'btn small', () => (location.href = './index.html')));
  const t = el('div', 'title', `${ERAS.find((e) => e.id === draft.era)?.name} · ${draft.room.label || draft.room.id}`);
  top.append(t);
  const u = btn('↶', 'btn small', doUndo);
  u.disabled = !undo.length;
  const r = btn('↷', 'btn small', doRedo);
  r.disabled = !redo.length;
  top.append(u, r, btn('▶ Tester', 'btn small', testRoom), btn('Exporter', 'btn small primary', copyExport));
  gridBtn.textContent = grid ? `▦ ${grid}` : '▦ off';
  gridBtn.classList.toggle('off', !grid);
}

/** Joue la salle dans le vrai jeu (le brouillon est déjà sauvegardé). */
function testRoom(): void {
  save();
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

/** Bouton flottant de la grille : un toucher passe au pas suivant. */
const gridBtn = btn('', 'ed-grid', () => setGrid(GRID_STEPS[(GRID_STEPS.indexOf(grid) + 1) % GRID_STEPS.length]!));
stage.append(gridBtn);

/** Copie dans le presse-papiers : l'API moderne, sinon la sélection + « copier » (WebView iOS). */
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

async function copyExport(): Promise<void> {
  const text = exportDraft(draft);
  const ok = await copyText(text);
  const modal = el('div', 'ed-modal');
  const card = el('div', 'card');
  const n = draft.room.elements.length;
  const title = el('h2', '', ok ? 'Salle copiée !' : 'Exporter la salle');
  card.append(title);
  card.append(el('p', 'ed-note', `Toute la salle : ${n} élément${n > 1 ? 's' : ''}, sorties et énigmes.`));
  const note = el('p', 'ed-note', ok ? 'Le code est dans le presse-papiers : colle-le dans la conversation.' : 'Touche « Copier », puis colle le code dans la conversation.');
  card.append(note);
  const ta = el('textarea');
  ta.value = text;
  card.append(ta);
  const row = el('div', 'ed-row');
  row.append(
    btn('Copier', 'btn small primary', async () => {
      if (await copyText(text, ta)) {
        title.textContent = 'Salle copiée !';
        note.textContent = 'Le code est dans le presse-papiers : colle-le dans la conversation.';
        toast('Copié !');
      } else {
        note.textContent = 'La copie est bloquée : le texte est sélectionné, utilise « Copier » du menu iOS.';
      }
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
    const b = btn(label, tab === id ? 'on' : '', () => {
      if (tab === id) sheet.classList.toggle('small');
      else sheet.classList.remove('small');
      tab = id;
      renderSheet();
    });
    tabs.append(b);
  };
  tabBtn('add', 'Ajouter');
  tabBtn('item', 'Élément');
  tabBtn('list', `Liste (${draft.room.elements.length})${roomProblems(draft.room).length ? ' ⚠' : ''}`);
  tabBtn('room', 'Salle');
  sheet.append(tabs);
  const body = el('div', 'body');
  sheet.append(body);
  if (tab === 'add') renderPalette(body);
  else if (tab === 'item') renderInspector(body);
  else if (tab === 'list') renderList(body);
  else renderRoom(body);
}

function renderPalette(body: HTMLElement): void {
  const era = draft.era;
  body.append(el('p', 'ed-note', 'Choisis un bloc, puis touche le niveau à l’endroit voulu.'));
  for (const c of CATEGORIES) {
    const items = PALETTE.filter((p) => p.cat === c.id && (showAllEras || isNative(p, era)));
    if (!items.length) continue;
    const box = el('div', 'ed-cat');
    box.append(el('h3', '', c.name));
    const row = el('div', 'items');
    for (const it of items) {
      const cls = `ed-item${isNative(it, era) ? '' : ' other'}${placing === it ? ' on' : ''}`;
      row.append(btn(it.label(era), cls, () => startPlacing(it)));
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
  draft.room.elements[sel] = next;
  changed();
}

function renderInspector(body: HTMLElement): void {
  const cur = sel !== null ? draft.room.elements[sel] : undefined;
  if (!cur || sel === null) {
    body.append(el('p', 'ed-note', 'Touche un élément du niveau pour le sélectionner, puis fais-le glisser. Les poignées blanches déplacent un sommet, la bleue change la taille.'));
    return;
  }
  const index = sel;
  body.append(el('div', 'ed-head', describe(cur)));
  const fields = el('div', 'ed-fields');
  const rec = cur as unknown as Record<string, unknown>;
  for (const [key, val] of Object.entries(rec)) {
    if (key === 'type') continue;
    fields.append(el('label', '', key));
    let input: HTMLInputElement | HTMLSelectElement;
    const apply = (v: unknown) => {
      const next = { ...rec, [key]: v } as unknown as ElementDef;
      setSelected(next);
    };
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
      const copy = structuredClone(cur) as unknown as Record<string, unknown>;
      const nudge = (k: string, d: number) => typeof copy[k] === 'number' && (copy[k] = (copy[k] as number) + d);
      nudge('x', 20);
      nudge('y', 20);
      nudge('x1', 20);
      nudge('x2', 20);
      nudge('y1', 20);
      nudge('y2', 20);
      for (const k of ['points', 'path']) if (Array.isArray(copy[k])) copy[k] = (copy[k] as number[]).map((v) => v + 20);
      if (typeof copy.id === 'string') copy.id = makeId(String(copy.id).replace(/-\d+$/, ''), takenIds());
      draft.room.elements.push(copy as unknown as ElementDef);
      sel = draft.room.elements.length - 1;
      changed();
    }),
  );
  row.append(
    btn('Supprimer', 'btn small', () => {
      checkpoint();
      draft.room.elements.splice(index, 1);
      sel = null;
      changed();
    }),
  );
  if (cur.type === 'wall' || cur.type === 'coins') {
    row.append(
      btn('+ sommet', 'btn small', () => {
        const p = [...(cur.type === 'wall' ? cur.points : cur.path)];
        const n = p.length;
        p.push(p[n - 2]! + 30, p[n - 1]!);
        setSelected(cur.type === 'wall' ? { ...cur, points: p } : { ...cur, path: p });
      }),
    );
    const pts = cur.type === 'wall' ? cur.points : cur.path;
    if (pts.length > 4)
      row.append(
        btn('− sommet', 'btn small', () => {
          const p = pts.slice(0, -2);
          setSelected(cur.type === 'wall' ? { ...cur, points: p } : { ...cur, path: p });
        }),
      );
  }
  body.append(row);

  // Édition libre : tous les champs, y compris les options absentes.
  body.append(el('p', 'ed-note', 'Code de l’élément (pour ajouter une option, ex. « period: 3 ») :'));
  const ta = el('textarea');
  ta.value = elementLine(cur);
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
function roomReport(): HTMLElement {
  const els = draft.room.elements;
  let coins = 0;
  let jars = 0;
  for (const e of els) {
    if (e.type === 'coins') coins += e.n;
    else if (e.type === 'gear') coins += e.coins ?? 0;
    else if (e.type === 'jar') {
      jars++;
      coins += e.coins ?? 0;
    }
  }
  const items = countedItems(els).length;
  const box = el('div', 'ed-report');
  box.append(el('div', '', `Objets : <b>${items} / ${MAX_ITEMS}</b> · Pièces : <b>${coins}</b> · Paniers : <b>${jars}</b>`));
  const problems = roomProblems(draft.room).map((p) => p.replace(/^salle [^:]+ : /, ''));
  if (problems.length) {
    box.classList.add('warn');
    for (const p of problems) box.append(el('div', '', `⚠ ${p}`));
  } else box.append(el('div', 'ok', '✓ Placement conforme aux règles du jeu'));
  box.append(el('div', 'ed-note', 'Par niveau : exactement 1 panier et 25 à 40 pièces au total (panier et engrenages compris).'));
  return box;
}

function renderList(body: HTMLElement): void {
  if (!draft.room.elements.length) {
    body.append(el('p', 'ed-note', 'La salle est vide.'));
    return;
  }
  body.append(roomReport());
  const n = draft.room.elements.length;
  body.append(btn(`Exporter toute la salle (${n} élément${n > 1 ? 's' : ''})`, 'btn primary ed-export', copyExport));
  const list = el('div', 'ed-list');
  draft.room.elements.forEach((e, i) => {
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
  body.append(list);
}

/** Change d'ère : les cibles prennent leur équivalent de la nouvelle ère. */
function setEra(era: Era): void {
  if (era === draft.era) return;
  checkpoint();
  const from = TARGET_VARIANTS[draft.era];
  const to = TARGET_VARIANTS[era];
  draft.room.elements = draft.room.elements.map((e) => {
    if (e.type !== 'target') return e;
    const i = from.indexOf(e.variant);
    return i >= 0 ? { ...e, variant: to[Math.min(i, to.length - 1)]! } : e;
  });
  draft.era = era;
  draft.ambience = AMBIENCES[era][0]!;
  renderer.setTheme(themeOf(era));
  renderer.reset();
  changed();
}

function select<T extends string>(options: [T, string][], value: T, onChange: (v: T) => void): HTMLSelectElement {
  const s = el('select');
  for (const [v, label] of options) s.append(new Option(label, v, false, v === value));
  s.addEventListener('change', () => onChange(s.value as T));
  return s;
}

function renderRoom(body: HTMLElement): void {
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
  row(
    'Ambiance',
    select(
      AMBIENCES[draft.era].map((a) => [a, a]),
      draft.ambience,
      (v) => {
        checkpoint();
        draft.ambience = v;
        renderer.invalidate();
        changed();
      },
    ),
  );
  row(
    'Entrée (bas)',
    select<'left' | 'right' | 'none'>(
      [
        ['left', 'À gauche'],
        ['right', 'À droite'],
        ['none', 'Aucune (salle de départ)'],
      ],
      draft.entry ?? 'none',
      (v) => {
        checkpoint();
        draft.entry = v === 'none' ? null : v;
        changed();
      },
    ),
  );
  row(
    'Sortie (haut)',
    select<'left' | 'right' | 'none'>(
      [
        ['left', 'À gauche'],
        ['right', 'À droite'],
        ['none', 'Aucune'],
      ],
      draft.room.exit?.side ?? 'none',
      (v) => {
        checkpoint();
        draft.room.exit = v === 'none' ? undefined : { ...draft.room.exit, side: v };
        changed();
      },
    ),
  );
  const req = el('input');
  req.value = draft.room.exit?.requires ?? '';
  req.placeholder = 'énigme qui ouvre la sortie';
  req.addEventListener('change', () => {
    if (!draft.room.exit) return;
    checkpoint();
    draft.room.exit = { side: draft.room.exit.side, ...(req.value ? { requires: req.value } : {}) };
    changed();
  });
  row('Sortie fermée par', req);
  const label = el('input');
  label.value = draft.room.label;
  label.addEventListener('change', () => {
    checkpoint();
    draft.room.label = label.value;
    changed();
  });
  row('Nom', label);
  const id = el('input');
  id.value = draft.room.id;
  id.addEventListener('change', () => {
    checkpoint();
    draft.room.id = id.value;
    changed();
  });
  row('Identifiant', id);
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

  body.append(el('p', 'ed-note', 'Énigmes de la section (portes, sorties fermées) :'));
  const pz = el('textarea');
  pz.value = draft.puzzles.length ? `[\n${draft.puzzles.map((p) => `  ${elementLine(p as unknown as ElementDef)},`).join('\n')}\n]` : '[]';
  body.append(pz);
  body.append(
    btn('Appliquer les énigmes', 'btn small', () => {
      try {
        const v = importText(pz.value).elements as unknown as PuzzleDef[];
        checkpoint();
        draft.puzzles = v ?? [];
        changed();
      } catch (err) {
        toast(`Énigmes illisibles : ${err instanceof Error ? err.message : err}`);
      }
    }),
  );

  // Charger une salle du jeu.
  body.append(el('h3', 'ed-head', 'Charger une salle'));
  const rooms: { key: string; label: string; load: () => void }[] = [];
  const world = WORLDS.find((w) => w.id === draft.era);
  for (const lvl of world?.levels ?? []) {
    if (!lvl.load) continue;
    const def = lvl.load();
    const flat = def.sections.flatMap((s) => s.rooms.map((r) => ({ s, r })));
    flat.forEach(({ s, r }, i) => {
      rooms.push({
        key: `${lvl.id}/${s.id}/${r.id}`,
        label: `${lvl.number}. ${lvl.name} — ${s.name} — ${r.label || r.id}`,
        load: () => {
          checkpoint();
          draft = {
            era: draft.era,
            ambience: s.ambience ?? AMBIENCES[draft.era][0]!,
            entry: flat[i - 1]?.r.exit?.side ?? null,
            room: structuredClone(r),
            puzzles: structuredClone(s.puzzles ?? []),
            source: `${lvl.id} › section ${s.id} › salle ${r.id}`,
          };
          sel = null;
          changed();
          toast(`Salle chargée : ${r.label || r.id}`);
        },
      });
    });
  }
  const pick = el('select');
  pick.append(new Option('— choisir —', ''));
  for (const r of rooms) pick.append(new Option(r.label, r.key));
  pick.addEventListener('change', () => rooms.find((r) => r.key === pick.value)?.load());
  body.append(pick);

  const actions = el('div', 'ed-row');
  actions.append(
    btn('Nouvelle salle vide', 'btn small', () => {
      checkpoint();
      draft = emptyDraft(draft.era);
      sel = null;
      changed();
    }),
  );
  actions.append(btn('Importer du code', 'btn small', importDialog));
  body.append(actions);
}

function importDialog(): void {
  const modal = el('div', 'ed-modal');
  const card = el('div', 'card');
  card.append(el('h2', '', 'Importer'));
  card.append(el('p', 'ed-note', 'Colle une salle exportée, un objet salle ou une liste d’éléments.'));
  const ta = el('textarea');
  card.append(ta);
  const row = el('div', 'ed-row');
  row.append(
    btn('Importer', 'btn small primary', () => {
      try {
        const res = importText(ta.value);
        checkpoint();
        if (res.room) {
          draft.room = {
            id: res.room.id ?? draft.room.id,
            label: res.room.label ?? draft.room.label,
            exit: res.room.exit,
            spawn: res.room.spawn,
            elements: res.elements ?? [],
          };
        } else if (res.elements) draft.room.elements = res.elements;
        if (res.puzzles) draft.puzzles = res.puzzles;
        sel = null;
        modal.remove();
        changed();
        toast('Salle importée');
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
    draft.room.elements.splice(sel, 1);
    sel = null;
    changed();
  } else if ((e.metaKey || e.ctrlKey) && e.key === 'z') (e.shiftKey ? doRedo : doUndo)();
  else if (e.key === 'Escape') {
    placing = null;
    banner.classList.remove('on');
    sel = null;
    renderSheet();
  }
});

void document.fonts?.load('20px "Lilita One"').then(() => renderer.invalidate());
renderTop();
renderSheet();
resize();
rebuild();
requestAnimationFrame(frame);
