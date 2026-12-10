/**
 * Écrans DOM : choix de l'ère, menu d'une ère (niveaux), fiche de niveau avec choix
 * du mode et du chevalier, chevaliers, pause, plus de boulets, temps écoulé,
 * célébration de fin de niveau.
 */
import { KNIGHTS, knightById } from '../data/knights';
import type { LevelEntry, WorldDef } from '../data/types';
import { bossOf, bouletIdsOf, WORLDS } from '../data/worlds';
import { applyEra, eraLook } from './eras';
import type { Progress, RecordFlags } from '../game/progress';
import { CHRONO_FREE_BONUS, chronoLimit } from '../game/session';
import type { CompletionBreakdown, GameMode } from '../game/session';
import { characterFor } from '../data/boulets';
import { bouletIcon, bouletPortrait } from '../render/boulet';
import { PRIZE, SPECIAL_SKINS, STAR_KINDS, STAR_LABEL, TALENTS } from '../data/rewards';
import { drawBoostIcon, formatTime } from '../render/hud';
import { BOOSTS } from '../data/shop';
import type { BoostId } from '../data/shop';
import { levelCoinTotal } from '../data/coins';
import type { CoinReport } from '../game/progress';

const iconCache = new Map<string, string>();
/** Pictogramme d'un boost en image (boutique, fiches). */
function boostIcon(id: BoostId, size = 40): string {
  const key = `${id}/${size}`;
  const hit = iconCache.get(key);
  if (hit) return hit;
  const c = document.createElement('canvas');
  c.width = c.height = size * 2;
  const g = c.getContext('2d');
  if (!g) return '';
  g.scale(2, 2);
  drawBoostIcon(g, id, size / 2, size / 2, size * 0.42);
  const url = c.toDataURL();
  iconCache.set(key, url);
  return url;
}

/** Une boost proposé sur l'écran de défaite. */
export interface BoostOffer {
  count: number;
  use: () => void;
}

export interface MenuActions {
  play(level: LevelEntry, world: WorldDef, mode: GameMode): void;
  toggleMute(): void;
  isWorldUnlocked(worldId: string): boolean;
  isUnlocked(levelId: string): boolean;
  isChronoUnlocked(levelId: string): boolean;
}

/** Modes de jeu proposés dans la fiche d'un niveau. */
const MODES: { id: GameMode; name: string; icon: string }[] = [
  { id: 'classic', name: 'Classique', icon: '🏛️' },
  { id: 'chrono', name: 'Chrono', icon: '⏱️' },
];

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
    this.root.scrollTop = 0;
  }

  /** Habille l'interface (fiches, pause, célébration) aux couleurs d'une ère. */
  setEra(worldId: string | null): void {
    applyEra(this.root, worldId);
  }

  // ————————————————————————————————————— Écran des ères
  /** Accueil : une carte illustrée par ère, grisée tant qu'elle est verrouillée. */
  home(actions: MenuActions): void {
    this.clear();
    applyEra(this.root, null);
    this.root.className = 'screen menu home';

    const head = el('header', 'menu-head');
    head.innerHTML = `
      <img class="logo-boulet" src="${bouletIcon(40, 'happy')}" alt="">
      <div><h1>LES BOULETS</h1><p class="tag">Libérez-les à travers les âges !</p></div>`;
    head.append(this.muteButton(actions));
    this.root.append(head);

    let freedTotal = 0;
    let bouletTotal = 0;
    for (const w of WORLDS) {
      const st = this.progress.worldStatus(w);
      freedTotal += st.freed;
      bouletTotal += st.total;
    }
    const stats = el(
      'div',
      'stats',
      `<span class="big"><img src="${bouletIcon(16)}" alt=""> <b>${freedTotal}</b> / ${bouletTotal} boulets libérés</span>
       <span>🛡️ ${this.progress.data.knights.length} / ${KNIGHTS.length} chevaliers</span>
       <span class="star-count">★ <b>${this.progress.totalStars()}</b> / ${this.progress.maxStars()}</span>`,
    );
    stats.append(this.walletButton(actions));
    this.root.append(stats);
    this.root.append(el('p', 'section-title', 'Choisissez une ère'));

    const list = el('div', 'eras');
    let focus: HTMLElement | null = null;
    WORLDS.forEach((world, i) => {
      const open = actions.isWorldUnlocked(world.id);
      const st = this.progress.worldStatus(world);
      const look = eraLook(world.id);
      const card = el('button', `era-card ${open ? '' : 'locked'} ${st.levelsPlayable ? '' : 'soon'}`);
      card.style.setProperty('--card-scene', look.scene);
      card.style.setProperty('--card-band', look.band);
      card.style.setProperty('--card-frame', look.vars.frame);
      card.style.setProperty('--card-title', look.vars.title);
      card.style.setProperty('--card-shadow', look.vars.titleShadow);
      let body: string;
      if (open && st.levelsPlayable) {
        const pct = st.total ? Math.round((st.freed / st.total) * 100) : 0;
        body = `
          <div class="era-progress"><i style="width:${pct}%"></i></div>
          <div class="era-meta">
            <span><img src="${bouletIcon(14)}" alt=""> ${st.freed} / ${st.total}</span>
            <span>${st.levelsDone} / ${st.levelsPlayable} niveaux</span>
            <span>${st.bossBeaten ? '☠ Boss vaincu' : '☠ Boss à vaincre'}</span>
          </div>`;
      } else if (open) {
        body = `<div class="era-lock soon">🚧 En construction : bientôt jouable</div>`;
      } else {
        const prev = WORLDS[i - 1]!;
        const ps = this.progress.worldStatus(prev);
        const boss = bossOf(prev);
        body = `
          <div class="era-lock">
            <b>🔒 Pour ouvrir cette ère :</b>
            <span class="${ps.bossBeaten ? 'ok' : ''}">${ps.bossBeaten ? '✓' : '☠'} Vaincre ${lowerArticle(boss?.name ?? 'le boss')}</span>
            ${
              ps.total
                ? `<span class="${ps.freed >= ps.quota ? 'ok' : ''}">${ps.freed >= ps.quota ? '✓' : '◯'} Secourir ${ps.quota} boulets (${Math.min(ps.freed, ps.quota)} / ${ps.quota})</span>`
                : '<span>◯ Secourir la moitié de ses boulets</span>'
            }
            <small>dans l’ère ${prev.name}</small>
          </div>`;
      }
      card.innerHTML = `
        <div class="era-art"></div>
        <div class="era-band"></div>
        <div class="era-body">
          <p class="era-kicker">Ère ${world.number} · ${world.era}</p>
          <h2>${world.name}</h2>
          ${body}
        </div>`;
      if (open) {
        card.addEventListener('click', () => this.era(world, actions));
        if (st.levelsPlayable && (!focus || st.levelsDone < st.levelsPlayable)) focus = focus ?? card;
      } else card.setAttribute('aria-disabled', 'true');
      list.append(card);
    });
    this.root.append(list);
    this.root.append(this.footer(actions));
    const target = focus as HTMLElement | null;
    if (target) requestAnimationFrame(() => target.scrollIntoView({ block: 'nearest' }));
  }

  // ————————————————————————————————————— Menu d'une ère
  /** Les niveaux d'une ère, dans son décor, avec l'avancement vers l'ère suivante. */
  era(world: WorldDef, actions: MenuActions): void {
    this.clear();
    applyEra(this.root, world.id);
    this.root.className = `screen menu era-screen era-${world.id}`;
    const st = this.progress.worldStatus(world);
    const next = WORLDS[WORLDS.indexOf(world) + 1];

    const top = el('header', 'era-top');
    top.append(button('‹ Ères', 'small back', () => this.home(actions)));
    top.append(el('span', 'era-top-title', `Ère ${world.number}`));
    top.append(this.walletButton(actions));
    top.append(this.muteButton(actions));
    this.root.append(top);

    const hero = el('div', 'era-hero');
    hero.innerHTML = `
      <div class="era-art"></div>
      <div class="era-hero-text"><p class="era-kicker">${world.era}</p><h1>${world.name}</h1></div>`;
    this.root.append(hero);

    if (!st.levelsPlayable) this.root.append(el('p', 'era-soon', '🚧 Cette ère est en construction : ses niveaux arrivent bientôt.'));
    // Avancement vers l'ère suivante : jauge de boulets avec le seuil, et le boss.
    if (st.levelsPlayable) {
      const pct = st.total ? (st.freed / st.total) * 100 : 0;
      const mark = st.total ? (st.quota / st.total) * 100 : 50;
      const goal = el('div', 'era-goal');
      goal.innerHTML = `
        <div class="goal-row"><span><img src="${bouletIcon(16)}" alt=""> <b>${st.freed}</b> / ${st.total} boulets secourus</span>
        <span class="${st.bossBeaten ? 'ok' : ''}">${st.bossBeaten ? '✓ Boss vaincu' : '☠ Boss à vaincre'}</span></div>
        <div class="goal-bar"><i style="width:${pct}%"></i><em style="left:${mark}%"></em></div>
        ${this.eraPrizeLine(world, st.freed, st.total)}
        <p class="goal-hint">${
          !next
            ? 'Dernière ère : libérez-les tous !'
            : st.bossBeaten && st.freed >= st.quota
              ? `✓ Ère suivante ouverte : <b>${next.name}</b>`
              : `Pour ouvrir <b>${next.name}</b> : vaincre le boss et secourir <b>${st.quota}</b> boulets.`
        }</p>`;
      this.root.append(goal);
    }

    const path = el('div', 'path');
    let focus: HTMLElement | null = null;
    for (const lvl of world.levels) {
      const rec = this.progress.record(lvl.id);
      const chrono = this.progress.chronoBest(lvl.id);
      const unlocked = !!lvl.load && actions.isUnlocked(lvl.id);
      const node = el('button', `node ${unlocked ? '' : 'locked'} ${lvl.isBoss ? 'boss' : ''} ${rec?.completed ? 'done' : ''}`);
      const status = !lvl.load
        ? 'En construction'
        : unlocked
          ? rec?.completed
            ? 'Terminé'
            : 'À jouer'
          : lvl.isBoss
            ? '🔒 Terminez les 4 niveaux pour l’affronter'
            : '🔒 Terminez le niveau précédent';
      node.innerHTML = `
        <div class="num">${lvl.isBoss ? '☠' : lvl.number}</div>
        <div class="info">
          <div class="name">${lvl.name}</div>
          <div class="sub">${lvl.load && unlocked ? `${this.starsMini(lvl.id)} ` : ''}${status}${rec ? ` · ${fmt(rec.bestScore)} pts` : ''}${chrono !== undefined ? ` <span class="chrono-mini">⏱ ${formatTime(chrono)}</span>` : ''}</div>
          ${lvl.introduces && unlocked && !rec?.completed ? `<div class="new">${lvl.introduces}</div>` : ''}
          ${this.portraitRow(lvl, 30)}
        </div>
        ${unlocked ? '<span class="go">▶</span>' : ''}`;
      if (unlocked) node.addEventListener('click', () => this.levelDetail(lvl, world, actions));
      if (unlocked && !rec?.completed && !focus) focus = node;
      path.append(node);
    }
    this.root.append(path);
    this.root.append(this.footer(actions));
    const target = focus as HTMLElement | null;
    if (target) requestAnimationFrame(() => target.scrollIntoView({ block: 'center' }));
  }

  /** Les 4 étoiles d'un niveau, en petit. */
  private starsMini(levelId: string): string {
    const st = this.progress.stars(levelId);
    return `<span class="stars-mini" title="${STAR_KINDS.map((k) => `${st[k] ? '★' : '☆'} ${STAR_LABEL[k]}`).join(' · ')}">${STAR_KINDS.map((k) => `<i class="${st[k] ? 'on' : ''}">★</i>`).join('')}</span>`;
  }

  /** Les 4 objectifs étoilés d'un niveau, avec leur prime. */
  private starGoals(levelId: string): string {
    const st = this.progress.stars(levelId);
    const next = TALENTS.find((t) => t.stars > this.progress.totalStars());
    return `<p class="kicker">Étoiles</p><div class="star-goals">${STAR_KINDS.map(
      (k) => `<div class="sg ${st[k] ? 'on' : ''}"><i>★</i><span>${STAR_LABEL[k]}</span><em>${st[k] ? '✓' : `<i class="coin"></i>+${PRIZE[k]}`}</em></div>`,
    ).join('')}</div>${next ? `<p class="hint small">★ ${this.progress.totalStars()} / ${next.stars} pour le talent <b>${next.name}</b> : ${next.description}</p>` : ''}`;
  }

  /** Récompense d'une ère entièrement libérée. */
  private eraPrizeLine(world: WorldDef, freed: number, total: number): string {
    const skin = SPECIAL_SKINS.find((k) => k.era === world.id);
    if (!skin || !total) return '';
    const done = freed >= total;
    return `<p class="goal-prize ${done ? 'ok' : ''}"><img src="${bouletPortrait(26, skin.look, { silhouette: !done, mood: 'happy' })}" alt=""> ${
      done ? `✓ Collection complète : <b>${skin.name}</b> débloqué !` : `Libérez-les <b>tous</b> : apparence <b>${skin.name}</b> + <i class="coin"></i>${PRIZE.era}`
    }</p>`;
  }

  // ————————————————————————————————————— Talents et apparences
  talents(): void {
    const modal = this.modal();
    const card = modal.querySelector('.card')!;
    const stars = this.progress.totalStars();
    card.innerHTML = `<h2>Talents</h2>
      <p class="shop-wallet">★ <b>${stars}</b> / ${this.progress.maxStars()} étoiles</p>
      <p class="hint">Chaque niveau a 4 étoiles : le terminer, libérer <b>tous</b> ses boulets, réussir un <b>Perfect</b> et le mode <b>Chrono</b>. Les étoiles débloquent des talents permanents, et chaque exploit rapporte des pièces une fois.</p>`;
    const list = el('div', 'talent-list');
    for (const t of TALENTS) {
      const on = stars >= t.stars;
      const item = el('div', `talent ${on ? 'on' : 'locked'}`);
      item.innerHTML = `<span class="ti">${on ? t.icon : '🔒'}</span><div><b>${t.name}</b><p>${t.description}</p></div><span class="tstars">★ ${t.stars}</span>`;
      list.append(item);
    }
    card.append(list);
    const act = el('div', 'actions');
    act.append(button('Fermer', 'ghost', () => modal.remove()));
    card.append(act);
  }

  skins(): void {
    const modal = this.modal('skins');
    const card = modal.querySelector('.card')!;
    const render = () => {
      const all = this.progress.skins();
      const active = this.progress.activeSkin()?.id ?? null;
      const owned = all.filter((k) => k.owned).length;
      card.innerHTML = `<h2>Apparences</h2>
        <p class="hint">Chaque boulet libéré peut devenir <b>votre</b> boulet. Libérez toute une ère pour son apparence dorée. (${owned} / ${all.length})</p>`;
      const grid = el('div', 'skin-grid');
      const classic = button(
        `<img src="${bouletIcon(44, 'happy')}" alt=""><span>Classique</span>`,
        `skin ${active === null ? 'on' : ''}`,
        () => {
          this.progress.setSkin(null);
          render();
        },
      );
      grid.append(classic);
      for (const k of all) {
        const special = SPECIAL_SKINS.some((s) => s.id === k.skin.id);
        const b = button(
          `<img src="${bouletPortrait(44, k.skin.look, { silhouette: !k.owned, mood: k.owned ? 'happy' : 'idle' })}" alt=""><span>${k.owned ? k.skin.name : '???'}</span>`,
          `skin ${active === k.skin.id ? 'on' : ''} ${k.owned ? '' : 'locked'} ${special ? 'special' : ''}`,
          () => {
            if (!k.owned) {
              b.querySelector('span')!.textContent = k.skin.how;
              return;
            }
            this.progress.setSkin(k.skin.id);
            render();
          },
        );
        grid.append(b);
      }
      card.append(grid);
      const act = el('div', 'actions');
      act.append(button('Fermer', 'ghost', () => modal.remove()));
      card.append(act);
    };
    render();
  }

  /** Porte-monnaie (ouvre la boutique). */
  private walletButton(_actions: MenuActions): HTMLButtonElement {
    return button(`<i class="coin"></i><b>${fmt(this.progress.coins)}</b>`, 'wallet', () => this.shop());
  }

  private refreshWallets(): void {
    for (const b of this.root.querySelectorAll('.wallet b')) b.textContent = fmt(this.progress.coins);
  }

  // ————————————————————————————————————— Boutique
  /** Boutique : les boosts s'achètent avec les pièces ramassées dans les niveaux. */
  shop(onClose?: () => void): void {
    const modal = this.modal('shop');
    const card = modal.querySelector('.card')!;
    const render = () => {
      card.innerHTML = `
        <h2>Boutique</h2>
        <p class="shop-wallet"><i class="coin big"></i><b>${fmt(this.progress.coins)}</b> pièces</p>
        <p class="hint">Ramassez les pièces des niveaux (et brisez les jarres !). Chaque boost s’utilise <b>une fois par niveau</b> au plus, avec les boutons à droite de l’écran.</p>`;
      const list = el('div', 'shop-list');
      for (const b of BOOSTS) {
        const n = this.progress.boostCount(b.id);
        const can = this.progress.coins >= b.price;
        const item = el('div', 'shop-item');
        item.innerHTML = `
          <img src="${boostIcon(b.id, 44)}" alt="">
          <div class="si-text"><b>${b.name}</b><p>${b.description}</p>
          <span class="stock ${n ? 'some' : ''}">En stock : ${n}</span>${b.inGame ? '' : ' <span class="stock">· proposé quand on a perdu tous ses boulets</span>'}</div>`;
        const buy = button(`<i class="coin"></i>${b.price}`, `buy ${can ? 'primary' : 'locked'}`, () => {
          if (!this.progress.buy(b.id)) {
            buy.classList.add('shake');
            window.setTimeout(() => buy.classList.remove('shake'), 400);
            return;
          }
          render();
          this.refreshWallets();
        });
        item.append(buy);
        list.append(item);
      }
      card.append(list);
      const act = el('div', 'actions');
      act.append(
        button('Fermer', 'ghost', () => {
          modal.remove();
          onClose?.();
        }),
      );
      card.append(act);
    };
    render();
  }

  private muteButton(actions: MenuActions): HTMLButtonElement {
    const mute = button(this.progress.data.muted ? '🔇' : '🔊', 'icon', () => {
      actions.toggleMute();
      mute.innerHTML = this.progress.data.muted ? '🔇' : '🔊';
    });
    return mute;
  }

  private footer(actions: MenuActions): HTMLElement {
    const foot = el('footer', 'menu-foot');
    const row = el('div', 'foot-row');
    row.append(button('★ Talents', 'talent-btn', () => this.talents()));
    row.append(button('🎨 Apparences', '', () => this.skins()));
    row.append(button('🛡️ Chevaliers', '', () => this.knights(actions)));
    row.append(button('<i class="coin"></i> Boutique', 'shop-btn', () => this.shop()));
    foot.append(row);
    const cloud = { on: '☁️ Progression sauvegardée sur votre compte', syncing: '☁️ Synchronisation de la progression…', off: '💾 Progression sauvegardée sur cet appareil' }[this.progress.cloud];
    foot.append(el('p', `save-state ${this.progress.cloud}`, cloud));
    foot.append(el('p', 'help', 'Mobile : touche à gauche / à droite · bouton SECOUSSE<br>Clavier : ← / → (ou A / L), Espace = secousse ou relancer, Échap = pause'));
    return foot;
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

  private levelDetail(lvl: LevelEntry, world: WorldDef, actions: MenuActions, gameMode: GameMode = 'classic'): void {
    const rec = this.progress.record(lvl.id);
    const chronoOpen = actions.isChronoUnlocked(lvl.id);
    if (!chronoOpen) gameMode = 'classic';
    const def = lvl.load?.();
    const limit = def ? chronoLimit(def) : 0;
    const best = this.progress.chronoBest(lvl.id);
    const modal = this.modal();
    const card = modal.querySelector('.card')!;
    card.innerHTML = `
      <p class="kicker">Ère ${world.number} · Niveau ${lvl.number}${lvl.isBoss ? ' · BOSS' : ''}</p>
      <h2>${lvl.name}</h2>
      ${lvl.introduces ? `<p class="hint">Au programme : <b>${lvl.introduces}</b></p>` : ''}
      <div class="records">
        <div><span>Meilleur score</span><b>${rec ? fmt(rec.bestScore) : '—'}</b></div>
        <div><span>Meilleur temps</span><b>${rec?.bestTime != null ? formatTime(rec.bestTime) : '—'}</b></div>
        <div><span>Boulets</span><b>${rec ? `${rec.bestBoulets} / ${rec.totalBoulets}` : '?'}</b></div>
        <div><span>Perfect</span><b>${rec?.perfect ? '★' : '☆'}</b></div>
        <div><span>Pièces</span><b><i class="coin"></i> ${this.progress.coinBest(lvl.id)} / ${def ? levelCoinTotal(def) : '?'}</b></div>
      </div>
      ${this.starGoals(lvl.id)}
      ${this.bouletGallery(lvl)}`;
    // Boosts emportés (tous ceux en stock), et accès à la boutique.
    const owned = BOOSTS.filter((b) => this.progress.boostCount(b.id) > 0);
    const bag = el('div', 'boost-bag');
    bag.innerHTML = `<p class="kicker">Boosts emportés</p><div class="bag-row">${
      owned.length
        ? owned.map((b) => `<span class="bag-item" title="${b.name}"><img src="${boostIcon(b.id, 30)}" alt=""><em>${this.progress.boostCount(b.id)}</em></span>`).join('')
        : '<span class="bag-empty">Aucun boost en stock.</span>'
    }</div>`;
    bag.append(
      button(`<i class="coin"></i> Boutique (${fmt(this.progress.coins)})`, 'small shop-btn', () =>
        this.shop(() => this.levelDetail(lvl, world, actions, gameMode)),
      ),
    );
    card.append(bag);
    // Choix du mode.
    const modes = el('div', 'mode-pick');
    modes.innerHTML = '<p class="kicker">Mode de jeu</p>';
    const mrow = el('div', 'mode-row');
    for (const m of MODES) {
      const locked = m.id === 'chrono' && !chronoOpen;
      const b = button(
        `<span class="mi">${locked ? '🔒' : m.icon}</span><span>${m.name}</span>`,
        `mode-opt ${gameMode === m.id ? 'on' : ''} ${locked ? 'locked' : ''}`,
        () => {
          if (!locked) this.levelDetail(lvl, world, actions, m.id);
        },
      );
      mrow.append(b);
    }
    modes.append(mrow);
    const desc =
      gameMode === 'chrono'
        ? `Atteignez le portail en moins de <b>${formatTime(limit)}</b>. Chaque boulet libéré rend <b>${CHRONO_FREE_BONUS} s</b>. Record : <b>${best !== undefined ? formatTime(best) : '—'}</b>`
        : chronoOpen
          ? 'Le niveau à votre rythme : 3 boulets, et un de plus par boulet libéré.'
          : 'Le niveau à votre rythme. Terminez-le pour débloquer le <b>mode Chrono</b>.';
    modes.append(el('p', 'hint', desc));
    card.append(modes);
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
          this.levelDetail(lvl, world, actions, gameMode);
        },
      );
      row.append(b);
    }
    pick.append(row);
    if (!knights.length) pick.append(el('p', 'hint', 'Battez un boss pour libérer votre premier chevalier boulet.'));
    card.append(pick);
    const act = el('div', 'actions');
    act.append(button('Retour', 'ghost', () => modal.remove()));
    act.append(button(gameMode === 'chrono' ? 'JOUER ⏱' : 'JOUER', 'primary', () => actions.play(lvl, world, gameMode)));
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

  gameOver(
    checkpointLabel: string,
    onCheckpoint: () => void,
    onRestart: () => void,
    onQuit: () => void,
    extra: { extraBall: BoostOffer | null; freeCheckpoint: BoostOffer | null; coins: number } = {
      extraBall: null,
      freeCheckpoint: null,
      coins: 0,
    },
  ): void {
    this.clear();
    const modal = this.modal('dim danger');
    const card = modal.querySelector('.card')!;
    card.innerHTML = `
      <img class="sad" src="${bouletIcon(48, 'scared')}" alt="">
      <h2>Plus de boulets !</h2>
      ${extra.coins ? `<p class="coins-kept"><i class="coin"></i> ${extra.coins} pièces ramassées : elles sont à vous.</p>` : ''}
      <p class="hint">Reprendre au <b>${checkpointLabel}</b> coûte <b>15 % du score</b> et remet le <b>combo à zéro</b>.</p>`;
    const act = el('div', 'actions column');
    if (extra.extraBall) {
      const o = extra.extraBall;
      act.append(button(`<img class="bi" src="${boostIcon('extraBall', 26)}" alt=""> Boulet de renfort : continuer ici (${o.count})`, 'primary boost-offer', o.use));
    }
    if (extra.freeCheckpoint) {
      const o = extra.freeCheckpoint;
      act.append(
        button(`<img class="bi" src="${boostIcon('freeCheckpoint', 26)}" alt=""> Reprise gratuite au ${checkpointLabel} (${o.count})`, 'primary boost-offer', o.use),
      );
    }
    act.append(button(`Reprendre au ${checkpointLabel}`, 'primary', onCheckpoint));
    act.append(button('Recommencer le niveau', '', onRestart));
    act.append(button('Sélection des niveaux', 'ghost', onQuit));
    card.append(act);
  }

  timeUp(freed: number, total: number, onRestart: () => void, onClassic: () => void, onQuit: () => void): void {
    this.clear();
    const modal = this.modal('dim danger');
    const card = modal.querySelector('.card')!;
    card.innerHTML = `
      <img class="sad" src="${bouletIcon(48, 'scared')}" alt="">
      <h2>Temps écoulé !</h2>
      <p class="hint">Le portail s’est refermé. Boulets libérés : <b>${freed} / ${total}</b>.</p>`;
    const act = el('div', 'actions column');
    act.append(button('Réessayer ⏱', 'primary', onRestart));
    act.append(button('Jouer en mode Classique', '', onClassic));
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
    /** Mode chrono : temps restant et meilleur temps. */
    chrono: { left: number; best: number } | null;
    /** Pièces de la partie : ramassées, bonus, total du niveau, nouveau solde. */
    coins: (CoinReport & { total: number; wallet: number }) | null;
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
      <h1 class="done-title">${opts.chrono ? 'CHRONO RÉUSSI !' : 'NIVEAU TERMINÉ !'}</h1>
      ${opts.chrono ? `<p class="chrono-line">⏱ ${formatTime(opts.time)} · ${formatTime(opts.chrono.left)} d’avance ${opts.flags.newChrono ? '<span class="rec">RECORD</span>' : `· record ${formatTime(opts.chrono.best)}`}</p>` : ''}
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
      ${
        opts.coins
          ? `<p class="coin-line"><i class="coin"></i> <b>${opts.coins.collected} / ${opts.coins.total}</b> pièces ${opts.coins.newBest ? '<span class="rec">RECORD</span>' : ''}${
              opts.coins.bonus ? ` <span class="rec">TOUTES ! +${opts.coins.bonus}</span>` : ''
            } <small>· porte-monnaie : ${fmt(opts.coins.wallet)}</small></p>`
          : ''
      }
      <table class="tally">
        <tr><td>Score</td><td data-v="${b.base}">0</td></tr>
        <tr><td>Bonus temps (${formatTime(opts.time)}) ${opts.flags.newTime ? '<span class="rec">RECORD</span>' : ''}</td><td data-v="${b.timeBonus}">0</td></tr>
        <tr><td>Bonus boulets</td><td data-v="${b.bouletBonus}">0</td></tr>
        ${b.perfectBonus ? `<tr class="pf"><td>PERFECT !</td><td data-v="${b.perfectBonus}">0</td></tr>` : ''}
        <tr class="total"><td>TOTAL ${opts.flags.newScore ? '<span class="rec">NOUVEAU RECORD</span>' : ''}</td><td data-v="${b.total}">0</td></tr>
      </table>
      ${opts.flags.perfect ? '<div class="perfect-badge">★ PERFECT ★</div>' : ''}
      ${this.rewardBlock(opts.levelId, opts.flags)}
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

  /** Étoiles du niveau, primes versées, talents et apparences débloqués. */
  private rewardBlock(levelId: string, f: RecordFlags): string {
    const prizes = f.rewards.reduce((n, r) => n + r.coins, 0) + f.treasure;
    const lines = [
      ...f.rewards.map((r) => `<li><span>${r.label}</span><b><i class="coin"></i>+${r.coins}</b></li>`),
      ...(f.treasure ? [`<li><span>Trésor de fin</span><b><i class="coin"></i>+${f.treasure}</b></li>`] : []),
    ];
    return `<div class="reward-block">
      <p class="stars-big">${this.starsMini(levelId)} <small>★ ${this.progress.totalStars()} / ${this.progress.maxStars()}</small></p>
      ${lines.length ? `<ul class="prizes">${lines.join('')}</ul><p class="prize-total">Primes : <b><i class="coin"></i>+${prizes}</b></p>` : ''}
      ${f.newTalents.map((t) => `<div class="talent-unlock"><span>${t.icon}</span><div><b>Nouveau talent : ${t.name}</b><p>${t.description}</p></div></div>`).join('')}
      ${
        f.newSkins.length
          ? `<div class="skin-unlock"><b>Nouvelles apparences :</b> ${f.newSkins
              .map((k) => `<img title="${k.name}" src="${bouletPortrait(34, k.look, { mood: 'happy' })}" alt="">`)
              .join('')}<p>À choisir dans « Apparences ».</p></div>`
          : ''
      }
    </div>`;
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

/** « Le Serpent de Jade » → « le Serpent de Jade » (au milieu d'une phrase). */
function lowerArticle(name: string): string {
  return name.replace(/^(Le|La|Les|L’|L')(?=[\s’'])/, (m) => m.toLowerCase());
}
