/**
 * Écrans DOM : sélection des niveaux (par monde), fiche de niveau avec choix
 * du chevalier, chevaliers, pause, jauge vide, célébration de fin de niveau.
 */
import { KNIGHTS, knightById } from '../data/knights';
import type { LevelEntry, WorldDef } from '../data/types';
import { WORLDS } from '../data/worlds';
import type { Progress, RecordFlags } from '../game/progress';
import type { CompletionBreakdown } from '../game/session';
import { characterFor, levelBouletIds } from '../data/boulets';
import type { LevelDef } from '../data/types';
import { bouletIcon, bouletPortrait } from '../render/boulet';
import { formatTime } from '../render/hud';

export interface MenuActions {
  play(level: LevelEntry, world: WorldDef): void;
  toggleMute(): void;
  isUnlocked(levelId: string): boolean;
}

const fmt = (n: number): string => Math.round(n).toLocaleString('fr-FR');

function el<K extends keyof HTMLElementTagNameMap>(tag: K, cls = '', html = ''): HTMLElementTagNameMap[K] {
  const e = document.createElement(tag);
  if (cls) e.className = cls;
  if (html) e.innerHTML = html;
  return e;
}

function button(label: string, cls: string, onClick: () => void): HTMLButtonElement {
  const b = el('button', `btn ${cls}`, label);
  b.addEventListener('click', (e) => {
    e.stopPropagation();
    onClick();
  });
  return b;
}

export class Screens {
  constructor(
    private root: HTMLElement,
    private progress: Progress,
  ) {}

  clear(): void {
    this.root.innerHTML = '';
    this.root.className = '';
  }

  // ————————————————————————————————————— Sélection des niveaux
  /** Une seule page qui défile verticalement : tous les mondes, l'un sous l'autre. */
  levelSelect(actions: MenuActions): void {
    this.clear();
    this.root.className = 'screen menu';

    const head = el('header', 'menu-head');
    head.innerHTML = `
      <img class="logo-boulet" src="${bouletIcon(40, 'happy')}" alt="">
      <div><h1>LES BOULETS</h1><p class="tag">Libérez-les à travers les âges !</p></div>`;
    const mute = button(this.progress.data.muted ? '🔇' : '🔊', 'icon', () => {
      actions.toggleMute();
      mute.innerHTML = this.progress.data.muted ? '🔇' : '🔊';
    });
    head.append(mute);
    this.root.append(head);

    let freedTotal = 0;
    let bouletTotal = 0;
    for (const w of WORLDS)
      for (const l of w.levels) {
        const ids = bouletIdsOf(l);
        bouletTotal += ids.length;
        const got = this.progress.freedBoulets(l.id);
        freedTotal += ids.filter((id) => got.has(id)).length;
      }
    this.root.append(
      el(
        'div',
        'stats',
        `<span class="big"><img src="${bouletIcon(16)}" alt=""> <b>${freedTotal}</b> / ${bouletTotal} boulets libérés</span>
         <span>🛡️ ${this.progress.data.knights.length} / ${KNIGHTS.length} chevaliers</span>`,
      ),
    );

    let focus: HTMLElement | null = null;
    for (const world of WORLDS) {
      const sec = el('section', 'world-sec');
      sec.style.setProperty('--accent', world.theme.accent);
      const playable = world.levels.some((l) => l.load);
      sec.append(el('div', `world-title ${playable ? '' : 'soon'}`, `<p class="kicker">Monde ${world.number}</p><h2>${world.name}</h2><p>${world.era}</p>`));
      const path = el('div', 'path');
      for (const lvl of world.levels) {
        const rec = this.progress.record(lvl.id);
        const unlocked = !!lvl.load && actions.isUnlocked(lvl.id);
        const node = el('button', `node ${unlocked ? '' : 'locked'} ${lvl.isBoss ? 'boss' : ''} ${rec?.completed ? 'done' : ''}`);
        const status = !lvl.load
          ? 'En construction'
          : unlocked
            ? rec?.completed
              ? 'Terminé'
              : lvl.introduces
                ? 'Nouveauté :'
                : 'À jouer'
            : lvl.isBoss
              ? '🔒 Terminez les 4 niveaux pour l’affronter'
              : '🔒 Verrouillé';
        node.innerHTML = `
          <div class="num">${lvl.isBoss ? '☠' : lvl.number}</div>
          <div class="info">
            <div class="name">${lvl.name}</div>
            <div class="sub">${status}${rec ? ` · ${fmt(rec.bestScore)} pts` : ''}${rec?.perfect ? ' <span class="perfect-mini">PERFECT</span>' : ''}</div>
            ${lvl.introduces && unlocked && !rec?.completed ? `<div class="new">${lvl.introduces}</div>` : ''}
            ${this.portraitRow(lvl, 30)}
          </div>`;
        if (unlocked) node.addEventListener('click', () => this.levelDetail(lvl, world, actions));
        if (unlocked && !rec?.completed && !focus) focus = node;
        path.append(node);
      }
      sec.append(path);
      this.root.append(sec);
    }

    const foot = el('footer', 'menu-foot');
    foot.append(button('🛡️ Chevaliers', '', () => this.knights(actions)));
    const cloud = { on: '☁️ Progression sauvegardée sur votre compte', syncing: '☁️ Synchronisation de la progression…', off: '💾 Progression sauvegardée sur cet appareil' }[this.progress.cloud];
    foot.append(el('p', `save-state ${this.progress.cloud}`, cloud));
    const help = el('p', 'help', 'Mobile : touche à gauche / à droite · bouton SECOUSSE<br>Clavier : ← / → (ou A / L), Espace = secousse, Échap = pause');
    foot.append(help);
    this.root.append(foot);
    const target = focus;
    if (target) requestAnimationFrame(() => target.scrollIntoView({ block: 'center' }));
  }

  /** Rangée des boulets d'un niveau : en couleur si libérés, en silhouette sinon. */
  private portraitRow(lvl: LevelEntry, size: number): string {
    const ids = bouletIdsOf(lvl);
    if (!ids.length) return '';
    const got = this.progress.freedBoulets(lvl.id);
    return `<div class="portraits">${ids
      .map((id) => {
        const c = characterFor(lvl.id, id);
        const ok = got.has(id);
        return `<img class="${ok ? 'got' : 'miss'}" title="${ok ? c.name : '???'}" src="${bouletPortrait(size, c.look, { silhouette: !ok, mood: ok ? 'happy' : 'idle' })}" alt="">`;
      })
      .join('')}</div>`;
  }

  private bouletGallery(lvl: LevelEntry): string {
    const ids = bouletIdsOf(lvl);
    if (!ids.length) return '';
    const got = this.progress.freedBoulets(lvl.id);
    return `<p class="kicker">Boulets à libérer</p><div class="gallery">${ids
      .map((id) => {
        const c = characterFor(lvl.id, id);
        const ok = got.has(id);
        return `<figure class="${ok ? 'got' : 'miss'}"><img src="${bouletPortrait(44, c.look, { silhouette: !ok, mood: ok ? 'happy' : 'idle' })}" alt=""><figcaption>${ok ? c.name : '???'}</figcaption></figure>`;
      })
      .join('')}</div>`;
  }

  private levelDetail(lvl: LevelEntry, world: WorldDef, actions: MenuActions): void {
    const rec = this.progress.record(lvl.id);
    const modal = this.modal();
    const card = modal.querySelector('.card')!;
    card.innerHTML = `
      <p class="kicker">Monde ${world.number} · Niveau ${lvl.number}${lvl.isBoss ? ' · BOSS' : ''}</p>
      <h2>${lvl.name}</h2>
      ${lvl.introduces ? `<p class="hint">Au programme : <b>${lvl.introduces}</b></p>` : ''}
      <div class="records">
        <div><span>Meilleur score</span><b>${rec ? fmt(rec.bestScore) : '—'}</b></div>
        <div><span>Meilleur temps</span><b>${rec?.bestTime != null ? formatTime(rec.bestTime) : '—'}</b></div>
        <div><span>Boulets</span><b>${rec ? `${rec.bestBoulets} / ${rec.totalBoulets}` : '?'}</b></div>
        <div><span>Perfect</span><b>${rec?.perfect ? '★' : '☆'}</b></div>
      </div>
      ${this.bouletGallery(lvl)}`;
    const knights = this.progress.data.knights;
    const pick = el('div', 'knight-pick');
    pick.innerHTML = '<p class="kicker">Chevalier compagnon</p>';
    const row = el('div', 'knight-row');
    const options: (string | null)[] = [null, ...knights];
    for (const id of options) {
      const k = knightById(id);
      const on = this.progress.data.activeKnight === id;
      const b = button(
        k ? `<img src="${bouletIcon(26, 'happy', k.color)}" alt=""><span>${k.name.replace('Chevalier ', '')}</span>` : '<span class="none">∅</span><span>Aucun</span>',
        `knight-opt ${on ? 'on' : ''}`,
        () => {
          this.progress.setActiveKnight(id);
          this.levelDetail(lvl, world, actions);
        },
      );
      row.append(b);
    }
    pick.append(row);
    if (!knights.length) pick.append(el('p', 'hint', 'Battez un boss pour libérer votre premier chevalier boulet.'));
    card.append(pick);
    const act = el('div', 'actions');
    act.append(button('Retour', 'ghost', () => modal.remove()));
    act.append(button('JOUER', 'primary', () => actions.play(lvl, world)));
    card.append(act);
  }

  knights(actions: MenuActions): void {
    const modal = this.modal();
    const card = modal.querySelector('.card')!;
    card.innerHTML = '<h2>Chevaliers boulets</h2><p class="hint">Libérés après chaque boss, ils vous accompagnent pour de bon.</p>';
    const list = el('div', 'knight-list');
    for (const k of KNIGHTS) {
      const owned = this.progress.data.knights.includes(k.id);
      const item = el('div', `knight ${owned ? '' : 'locked'}`);
      item.innerHTML = `
        <img src="${bouletIcon(34, owned ? 'happy' : 'idle', k.color, !owned)}" alt="">
        <div><b>${owned ? k.name : '???'}</b><p>${owned ? k.description : 'Prisonnier d’un boss d’un âge lointain.'}</p></div>`;
      if (owned) {
        const on = this.progress.data.activeKnight === k.id;
        item.append(
          button(on ? 'Actif' : 'Choisir', on ? 'primary small' : 'small', () => {
            this.progress.setActiveKnight(on ? null : k.id);
            modal.remove();
            this.knights(actions);
          }),
        );
      }
      list.append(item);
    }
    card.append(list);
    const act = el('div', 'actions');
    act.append(button('Fermer', 'ghost', () => modal.remove()));
    card.append(act);
  }

  // ————————————————————————————————————— En jeu
  pause(onResume: () => void, onRestart: () => void, onQuit: () => void): void {
    this.clear();
    const modal = this.modal('dim');
    const card = modal.querySelector('.card')!;
    card.innerHTML = '<h2>Pause</h2>';
    const act = el('div', 'actions column');
    act.append(button('Reprendre', 'primary', onResume));
    act.append(button('Recommencer le niveau', '', onRestart));
    act.append(button('Sélection des niveaux', 'ghost', onQuit));
    card.append(act);
  }

  gameOver(checkpointLabel: string, onCheckpoint: () => void, onRestart: () => void, onQuit: () => void): void {
    this.clear();
    const modal = this.modal('dim danger');
    const card = modal.querySelector('.card')!;
    card.innerHTML = `
      <img class="sad" src="${bouletIcon(48, 'scared')}" alt="">
      <h2>Jauge de vie vide !</h2>
      <p class="hint">Reprendre au <b>${checkpointLabel}</b> coûte <b>15 % du score</b> et remet le <b>combo à zéro</b>.</p>`;
    const act = el('div', 'actions column');
    act.append(button(`Reprendre au ${checkpointLabel}`, 'primary', onCheckpoint));
    act.append(button('Recommencer le niveau', '', onRestart));
    act.append(button('Sélection des niveaux', 'ghost', onQuit));
    card.append(act);
  }

  celebration(opts: {
    levelName: string;
    levelId: string;
    bouletIds: string[];
    freedIds: ReadonlySet<string>;
    breakdown: CompletionBreakdown;
    time: number;
    boulets: number;
    totalBoulets: number;
    flags: RecordFlags;
    knights: string[];
    onContinue: () => void;
    onReplay: () => void;
    tick: () => void;
  }): void {
    this.clear();
    this.root.className = 'screen celebrate';
    const confetti = el('div', 'confetti');
    for (let i = 0; i < 48; i++) {
      const c = el('i');
      c.style.left = `${Math.random() * 100}%`;
      c.style.animationDelay = `${Math.random() * 1.5}s`;
      c.style.animationDuration = `${2.2 + Math.random() * 2}s`;
      c.style.background = ['#ffd45c', '#ff7a2a', '#7dff8a', '#5fc6e8', '#ff4d6d', '#fff6c8'][i % 6]!;
      confetti.append(c);
    }
    this.root.append(confetti);

    const card = el('div', 'celebrate-card');
    const b = opts.breakdown;
    card.innerHTML = `
      <p class="kicker">${opts.levelName}</p>
      <h1 class="done-title">NIVEAU TERMINÉ !</h1>
      <div class="boulets-row">${opts.bouletIds
        .map((id, i) => {
          const c = characterFor(opts.levelId, id);
          const ok = opts.freedIds.has(id);
          const isNew = opts.flags.newBouletIds.includes(id);
          return `<figure class="${ok ? 'got' : 'miss'}" style="animation-delay:${0.6 + i * 0.25}s">
            ${isNew ? '<span class="tag-new">NOUVEAU</span>' : ''}
            <img src="${bouletPortrait(56, c.look, { silhouette: !ok, mood: ok ? 'happy' : 'captive' })}" alt="">
            <figcaption>${ok ? c.name : '???'}</figcaption></figure>`;
        })
        .join('')}</div>
      <p class="count">${opts.boulets} / ${opts.totalBoulets} boulets libérés ${opts.flags.newBoulets ? '<span class="rec">RECORD</span>' : ''}</p>
      <table class="tally">
        <tr><td>Score</td><td data-v="${b.base}">0</td></tr>
        <tr><td>Bonus temps (${formatTime(opts.time)}) ${opts.flags.newTime ? '<span class="rec">RECORD</span>' : ''}</td><td data-v="${b.timeBonus}">0</td></tr>
        <tr><td>Bonus boulets</td><td data-v="${b.bouletBonus}">0</td></tr>
        ${b.perfectBonus ? `<tr class="pf"><td>PERFECT !</td><td data-v="${b.perfectBonus}">0</td></tr>` : ''}
        <tr class="total"><td>TOTAL ${opts.flags.newScore ? '<span class="rec">NOUVEAU RECORD</span>' : ''}</td><td data-v="${b.total}">0</td></tr>
      </table>
      ${opts.flags.perfect ? '<div class="perfect-badge">★ PERFECT ★</div>' : ''}
      ${opts.knights
        .map((id) => {
          const k = knightById(id);
          return k
            ? `<div class="knight-unlock"><img src="${bouletIcon(44, 'happy', k.color)}" alt=""><div><b>${k.name} rejoint l’aventure !</b><p>${k.description}</p></div></div>`
            : '';
        })
        .join('')}`;
    const act = el('div', 'actions');
    act.append(button('Rejouer', '', opts.onReplay));
    act.append(button('Continuer', 'primary', opts.onContinue));
    card.append(act);
    this.root.append(card);

    // Défilement des chiffres, ligne après ligne.
    const cells = [...card.querySelectorAll<HTMLTableCellElement>('td[data-v]')];
    let delay = 700;
    for (const cell of cells) {
      const target = Number(cell.dataset.v);
      const start = delay;
      window.setTimeout(() => {
        const t0 = performance.now();
        const dur = 650;
        const step = () => {
          const k = Math.min(1, (performance.now() - t0) / dur);
          cell.textContent = fmt(target * (1 - Math.pow(1 - k, 3)));
          if (k < 1) {
            opts.tick();
            requestAnimationFrame(step);
          } else cell.classList.add('pop');
        };
        step();
      }, start);
      delay += 550;
    }
  }

  private modal(cls = ''): HTMLElement {
    this.root.querySelector('.modal')?.remove();
    const m = el('div', `modal ${cls}`);
    const card = el('div', 'card');
    m.append(card);
    m.addEventListener('pointerdown', (e) => e.stopPropagation());
    this.root.append(m);
    return m;
  }
}

const idsCache = new Map<string, string[]>();
/** Identifiants des boulets d'un niveau jouable (vide pour un niveau à venir). */
function bouletIdsOf(lvl: LevelEntry): string[] {
  const hit = idsCache.get(lvl.id);
  if (hit) return hit;
  const def: LevelDef | undefined = lvl.load?.();
  const ids = def ? levelBouletIds(def) : [];
  idsCache.set(lvl.id, ids);
  return ids;
}
