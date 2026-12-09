/**
 * Écrans DOM : sélection des niveaux (par monde), fiche de niveau avec choix
 * du chevalier, chevaliers, pause, jauge vide, célébration de fin de niveau.
 */
import { KNIGHTS, knightById } from '../data/knights';
import type { LevelEntry, WorldDef } from '../data/types';
import { WORLDS } from '../data/worlds';
import type { Progress, RecordFlags } from '../game/progress';
import type { CompletionBreakdown } from '../game/session';
import { bouletIcon } from '../render/boulet';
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
  private worldIndex = 0;

  constructor(
    private root: HTMLElement,
    private progress: Progress,
  ) {}

  clear(): void {
    this.root.innerHTML = '';
    this.root.className = '';
  }

  // ————————————————————————————————————— Sélection des niveaux
  levelSelect(actions: MenuActions): void {
    this.clear();
    this.root.className = 'screen menu';
    const world = WORLDS[this.worldIndex]!;
    this.root.style.setProperty('--accent', world.theme.accent);
    this.root.style.setProperty('--sky', world.theme.sky);
    this.root.style.setProperty('--stone', world.theme.stoneDark);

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

    const freedTotal = Object.values(this.progress.data.levels).reduce((n, r) => n + r.bestBoulets, 0);
    const stats = el(
      'div',
      'stats',
      `<span><img src="${bouletIcon(14)}" alt=""> ${freedTotal} boulets libérés</span>
       <span>🛡️ ${this.progress.data.knights.length} / ${KNIGHTS.length} chevaliers</span>`,
    );
    this.root.append(stats);

    // Mondes.
    const tabs = el('nav', 'worlds');
    WORLDS.forEach((w, i) => {
      const playable = w.levels.some((l) => l.load);
      const t = button(`<b>${w.number}</b><span>${w.name}</span>`, `world ${i === this.worldIndex ? 'on' : ''} ${playable ? '' : 'soon'}`, () => {
        this.worldIndex = i;
        this.levelSelect(actions);
      });
      t.style.setProperty('--wc', w.theme.accent);
      tabs.append(t);
    });
    this.root.append(tabs);

    const title = el('div', 'world-title', `<h2>${world.name}</h2><p>${world.era}</p>`);
    this.root.append(title);

    const path = el('div', 'path');
    world.levels.forEach((lvl, i) => {
      const rec = this.progress.record(lvl.id);
      const unlocked = !!lvl.load && actions.isUnlocked(lvl.id);
      const node = el('button', `node ${unlocked ? '' : 'locked'} ${lvl.isBoss ? 'boss' : ''} ${rec?.completed ? 'done' : ''}`);
      node.style.setProperty('--offset', `${Math.sin(i * 1.6) * 10}%`);
      const status = !lvl.load ? 'En construction' : unlocked ? (rec?.completed ? 'Terminé' : (lvl.introduces ? 'Nouveauté :' : 'À jouer')) : 'Verrouillé';
      node.innerHTML = `
        <div class="num">${lvl.isBoss ? '☠' : lvl.number}</div>
        <div class="info">
          <div class="name">${lvl.name}</div>
          <div class="sub">${status}${rec ? ` · ${fmt(rec.bestScore)} pts` : ''}</div>
          ${lvl.introduces && unlocked && !rec?.completed ? `<div class="new">${lvl.introduces}</div>` : ''}
          ${rec ? `<div class="sub">${bouletsRow(rec.bestBoulets, rec.totalBoulets)} ${rec.perfect ? '<span class="perfect-mini">PERFECT</span>' : ''}</div>` : ''}
        </div>`;
      if (unlocked) node.addEventListener('click', () => this.levelDetail(lvl, world, actions));
      path.append(node);
    });
    this.root.append(path);

    const foot = el('footer', 'menu-foot');
    foot.append(button('🛡️ Chevaliers', '', () => this.knights(actions)));
    const help = el('p', 'help', 'Mobile : touche à gauche / à droite · bouton SECOUSSE<br>Clavier : ← / → (ou A / L), Espace = secousse, Échap = pause');
    foot.append(help);
    this.root.append(foot);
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
      </div>`;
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
      <div class="boulets-row">${Array.from({ length: opts.totalBoulets }, (_, i) =>
        `<img class="${i < opts.boulets ? 'got' : 'miss'}" style="animation-delay:${0.6 + i * 0.25}s" src="${bouletIcon(36, i < opts.boulets ? 'happy' : 'captive', undefined, i >= opts.boulets)}" alt="">`,
      ).join('')}</div>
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

function bouletsRow(n: number, total: number): string {
  return `<span class="mini-boulets">${Array.from({ length: total }, (_, i) => `<img src="${bouletIcon(10, 'happy', undefined, i >= n)}" alt="">`).join('')}</span>`;
}
