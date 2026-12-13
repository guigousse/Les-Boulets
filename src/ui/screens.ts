/**
 * Écrans DOM : menu principal (JOUER, Boutique, Vestiaire, Talents), choix de
 * l'ère, menu d'une ère (niveaux), fiche de niveau (étoiles, mode, équipement),
 * pause, plus de boulets, temps écoulé, célébration de fin de niveau.
 */
import { KNIGHTS, knightById } from '../data/knights';
import type { LevelDef, LevelEntry, WorldDef } from '../data/types';
import { bossOf, bouletIdsOf, WORLDS } from '../data/worlds';
import { applyEra, eraLook } from './eras';
import { CAP, ERA_STORY, FOOT, GATE, mapLayout, paintLevelScene, pathSvg, SLOT, starAngle } from './adventure';
import type { Progress, RecordFlags } from '../game/progress';
import { timeGoal } from '../game/session';
import type { CompletionBreakdown } from '../game/session';
import { characterFor } from '../data/boulets';
import { bouletIcon, bouletPortrait } from '../render/boulet';
import { MEDAL_NAME, MEDAL_PRIZE, medalScores, medalTimes, PRIZE, skinById, SKINS, STAR_KINDS, STAR_LABEL, TALENTS } from '../data/rewards';

/** Classe CSS de la médaille de l'étoile « temps ». */
const MEDAL_CLASS = ['', 'bronze', 'silver', 'gold'] as const;
/** Couleur du prochain palier à viser (après aucune, bronze, argent). */
const NEXT_CLASS = ['t-bronze', 't-silver', 't-gold'] as const;
import type { StarKind } from '../data/rewards';
import { drawBoostIcon, formatTime } from '../render/hud';
import { icon } from './icons';
import { BOOSTS } from '../data/shop';
import type { BoostId } from '../data/shop';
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
  /** Prix si le stock est vide (achat immédiat). */
  price?: number;
  use: () => void;
}

export interface MenuActions {
  play(level: LevelEntry, world: WorldDef): void;
  /** Les réglages ont changé : à répercuter sur le son et les vibrations. */
  applySettings(): void;
  isWorldUnlocked(worldId: string): boolean;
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
    this.root.scrollTop = 0;
  }

  /** Habille l'interface (fiches, pause, célébration) aux couleurs d'une ère. */
  setEra(worldId: string | null): void {
    applyEra(this.root, worldId);
  }

  // ————————————————————————————————————— Menu principal
  /**
   * Menu principal : le boulet du joueur, ses étoiles, un grand bouton JOUER
   * (choix de l'ère), et trois tuiles : Boutique, Vestiaire, Talents.
   */
  home(actions: MenuActions): void {
    this.clear();
    applyEra(this.root, null);
    this.root.className = 'screen menu main-menu';

    // Fond : les cinq ères défilent lentement, comme un voyage dans le temps.
    const strip = el('div', 'time-strip');
    const track = el('div', 'time-track');
    for (let k = 0; k < 2; k++)
      for (const w of WORLDS) {
        const i = document.createElement('i');
        i.style.backgroundImage = eraLook(w.id).scene;
        track.append(i);
      }
    strip.append(track);
    this.root.append(strip, el('div', 'menu-dust'));

    const top = el('header', 'main-top');
    top.append(this.walletButton(actions));
    top.append(button('?', 'icon round', () => this.help()));
    top.append(this.settingsButton(actions));
    this.root.append(top);

    const skin = this.progress.activeSkin();
    const hero = el('div', 'main-hero');
    hero.innerHTML = `
      <img class="main-boulet" src="${skin ? bouletPortrait(120, skin.look, { mood: 'happy' }) : bouletIcon(120, 'happy')}" alt="">
      <h1>LES BOULETS</h1>
      <p class="tag">Libérez-les à travers les âges !</p>`;
    this.root.append(hero);

    let freed = 0;
    let total = 0;
    for (const w of WORLDS) {
      const st = this.progress.worldStatus(w);
      freed += st.freed;
      total += st.total;
    }
    const stars = this.progress.totalStars();
    const done = this.completedCount();
    // Premier lancement : pas de compteurs à zéro ni de menus vides, juste JOUER.
    if (done) this.root.append(
      el(
        'div',
        'main-stats',
        `<span><i class="star">★</i> <b>${stars}</b> / ${this.progress.plannedStars()}</span>
         <span><img src="${bouletIcon(18)}" alt=""> <b>${freed}</b> / ${total}</span>
         <span>${icon('shield')} <b>${this.progress.data.knights.length}</b> / ${KNIGHTS.length}</span>`,
      ),
    );

    const next = this.nextLevel(actions);
    // Un seul tap pour reprendre là où on en était.
    const play = button(
      `<span class="pl">${done ? 'CONTINUER' : 'JOUER'}</span>${next ? `<small>${done ? `Ère ${next.world.number} · ` : ''}${next.level.name}</small>` : ''}`,
      'primary play-btn',
      () => (next ? actions.play(next.level, next.world) : this.map(actions)),
    );
    this.root.append(play);
    this.root.append(button('Carte de l’aventure', 'ghost map-btn', () => this.map(actions)));
    if (!done) return;

    const talent = TALENTS.find((t) => t.stars > stars);
    const tiles = el('div', 'main-tiles');
    tiles.append(
      button(
        `<span class="ti-ic"><i class="coin big"></i></span><b>Boutique</b><small class="wallet"><b>${fmt(this.progress.coins)}</b> pièces</small>`,
        'tile',
        () => this.shop(),
      ),
      button(
        `<span class="ti-ic"><img src="${skin ? bouletPortrait(44, skin.look, { mood: 'happy' }) : bouletIcon(44, 'happy')}" alt=""></span><b>Vestiaire</b><small>${this.progress.skins().filter((k) => k.owned).length + 1} apparences</small>`,
        'tile',
        () => this.wardrobe(actions),
      ),
      button(
        `<span class="ti-ic star">★</span><b>Talents</b><small>${talent ? `${stars} / ${talent.stars} ★` : 'Tous !'}</small>`,
        'tile',
        () => this.talents(),
      ),
    );
    this.root.append(tiles);

    const cloud = { on: icon('cloud') + ' Progression sauvegardée sur votre compte', syncing: icon('cloud') + ' Synchronisation de la progression…', off: icon('disk') + ' Progression sauvegardée sur cet appareil' }[this.progress.cloud];
    this.root.append(el('p', `save-state ${this.progress.cloud}`, cloud));
  }

  /** « Secrets : 1 / 2 » (rien si le niveau n'en cache pas). */
  private secretLine(levelId: string, def: LevelDef | undefined): string {
    if (!def) return '';
    const ids = def.sections.flatMap((sec) =>
      sec.rooms.flatMap((r) => r.elements.flatMap((e) => (e.type === 'target' && e.variant === 'secret' ? [e.id] : []))),
    );
    if (!ids.length) return '';
    const got = this.progress.secretsFound(levelId);
    const n = ids.filter((id) => got.has(id)).length;
    return `<p class="secrets ${n === ids.length ? 'all' : ''}">${icon('keyhole')} Secrets : <b>${n}</b> / ${ids.length}</p>`;
  }

  /** Nombre de niveaux terminés, toutes ères confondues. */
  private completedCount(): number {
    let n = 0;
    for (const w of WORLDS) for (const l of w.levels) if (this.progress.record(l.id)?.completed) n++;
    return n;
  }

  /** Prochain niveau à jouer (le premier ouvert et pas encore terminé). */
  private nextLevel(actions: MenuActions): { world: WorldDef; level: LevelEntry } | undefined {
    for (const world of WORLDS)
      for (const level of world.levels)
        if (level.load && actions.isUnlocked(level.id) && !this.progress.record(level.id)?.completed) return { world, level };
    return undefined;
  }

  /** Comment jouer. */
  help(): void {
    const modal = this.modal();
    const card = modal.querySelector('.card')!;
    card.innerHTML = `<h2>Comment jouer</h2>
      <div class="help-list">
        <p><b>Flippers</b> : touchez la moitié gauche ou droite de l’écran (clavier ← / →, ou A / L).</p>
        <p><b>SECOUSSE</b> : le bouton du bas (Espace) bouscule la table quand le boulet est coincé.</p>
        <p><b>But</b> : grimper de salle en salle jusqu’au portail en libérant les boulets en cage. Chaque boulet libéré vous donne une bille de plus.</p>
        <p><b>Étoiles</b> : 5 par niveau (terminé, tous les boulets, score, sans perdre de vie, temps). Elles débloquent des <b>talents</b> et rapportent des pièces.</p>
        <p><b>Pièces</b> : ramassez-les (et brisez les jarres) pour acheter des boosts à la boutique.</p>
        <p><b>Vestiaire</b> : chaque boss libère un chevalier, compagnon et armure exclusive ; d’autres apparences rares s’achètent en boutique. Les boulets libérés <b>entraînent</b> vos chevaliers (3 niveaux de pouvoir).</p>
      </div>`;
    const act = el('div', 'actions');
    act.append(button('Compris', 'primary', () => modal.remove()));
    card.append(act);
  }

  // ————————————————————————————————————— Carte de l'aventure
  /** Ancien choix des ères : la carte de l'aventure, ouverte sur l'ère en cours. */
  eras(actions: MenuActions): void {
    this.map(actions);
  }

  /** Ancien menu d'une ère : la carte, centrée sur cette ère. */
  era(world: WorldDef, actions: MenuActions): void {
    this.map(actions, world.id);
  }

  /**
   * Carte de l'aventure : un chemin qui remonte le temps, de la jungle aztèque
   * jusqu'aux étoiles. Chaque niveau est un cercle entouré de ses 5 étoiles,
   * posé sur le tableau de son lieu ; une faille temporelle ouvre chaque ère et
   * raconte la suite de l'histoire. Toucher un cercle ouvre la fiche du niveau.
   * `focus` : une ère ou un niveau à montrer (sinon, le prochain niveau à jouer).
   */
  map(actions: MenuActions, focus?: string): void {
    this.clear();
    this.root.className = 'screen menu adventure';
    const layout = mapLayout(WORLDS);
    const next = this.nextLevel(actions);

    const top = el('header', 'adv-top');
    top.append(button('‹ Menu', 'small back', () => this.home(actions)));
    const title = el('div', 'adv-title');
    top.append(title);
    top.append(this.walletButton(actions));
    this.root.append(top);

    const track = el('div', 'adv-track');
    track.style.height = `${layout.height}px`;

    // Décor : un chapitre par ère (sa couleur), puis le tableau de chaque niveau.
    for (const era of layout.eras) {
      const ch = el('div', `adv-era ${actions.isWorldUnlocked(era.world.id) ? '' : 'locked'}`);
      ch.style.top = `${era.top}px`;
      ch.style.height = `${era.bottom - era.top}px`;
      ch.style.background = eraLook(era.world.id).vars.bg;
      track.append(ch);
    }
    const scenes: { canvas: HTMLCanvasElement; lvl: LevelEntry }[] = [];
    for (const n of layout.nodes) {
      const canvas = document.createElement('canvas');
      canvas.className = `adv-scene ${actions.isWorldUnlocked(n.world.id) ? '' : 'locked'}`;
      canvas.style.top = `${n.y - SLOT / 2 - 50}px`;
      canvas.style.height = `${SLOT + 100}px`;
      track.append(canvas);
      if (n.lvl.load) scenes.push({ canvas, lvl: n.lvl });
    }

    // Les failles temporelles, avec le récit de chaque ère.
    layout.eras.forEach((era, i) => track.append(this.eraGate(era.world, era.gateY, i, actions)));

    // Fin du voyage, tout en haut.
    const allBeaten = WORLDS.every((w) => this.progress.worldStatus(w).bossBeaten);
    const cap = el('div', `adv-cap ${allBeaten ? 'won' : ''}`);
    cap.style.top = `${CAP / 2}px`;
    cap.innerHTML = allBeaten
      ? `<b>Fin du voyage</b><span>Tous les âges sont libérés. Les boulets rentrent à la maison !</span>`
      : `<b>Au bout du temps…</b><span>La maison des boulets. Libérez-les tous pour les y ramener.</span>`;
    track.append(cap);

    track.insertAdjacentHTML('beforeend', pathSvg(layout, (lvl) => !!this.progress.record(lvl.id)?.completed));

    // Les niveaux.
    const nodeEls = new Map<string, HTMLElement>();
    for (const n of layout.nodes) {
      const node = this.mapNode(n.lvl, n.world, actions, next?.level.id === n.lvl.id);
      node.style.left = `${n.x}%`;
      node.style.top = `${n.y}px`;
      nodeEls.set(n.lvl.id, node);
      track.append(node);
    }
    this.root.append(track);

    // Les tableaux ne sont peints qu'à l'approche (25 scènes, c'est trop d'un coup).
    const paint = (c: HTMLCanvasElement) => {
      const s = scenes.find((x) => x.canvas === c);
      if (s && !c.dataset.painted) {
        c.dataset.painted = '1';
        paintLevelScene(c, s.lvl);
      }
    };
    if ('IntersectionObserver' in window) {
      const io = new IntersectionObserver(
        (entries) => {
          for (const e of entries)
            if (e.isIntersecting) {
              paint(e.target as HTMLCanvasElement);
              io.unobserve(e.target);
            }
        },
        { root: this.root, rootMargin: '700px 0px' },
      );
      for (const s of scenes) io.observe(s.canvas);
    } else for (const s of scenes) paint(s.canvas);

    // L'ère au centre de l'écran donne ses couleurs et son nom au bandeau.
    let shown = '';
    const sync = () => {
      const mid = this.root.scrollTop - track.offsetTop + this.root.clientHeight / 2;
      const era = layout.eras.find((e) => mid >= e.top && mid < e.bottom) ?? (mid < layout.eras.at(-1)!.top ? layout.eras.at(-1)! : layout.eras[0]!);
      if (era.world.id === shown) return;
      shown = era.world.id;
      applyEra(this.root, shown);
      const ws = this.worldStars(era.world);
      title.innerHTML = `<small>Ère ${era.world.number} · ${era.world.era}</small><b>${era.world.name}</b><span><i class="star">★</i> ${ws.got} / ${ws.max}</span>`;
    };
    let ticking = false;
    this.root.addEventListener('scroll', () => {
      if (ticking) return;
      ticking = true;
      requestAnimationFrame(() => {
        ticking = false;
        sync();
      });
    });

    // On ouvre sur le niveau demandé, l'ère demandée, ou le prochain niveau à jouer.
    const era = focus ? layout.eras.find((e) => e.world.id === focus) : undefined;
    const target = (focus && nodeEls.get(focus)) || (era ? undefined : next && nodeEls.get(next.level.id));
    const y = target ? parseFloat(target.style.top) : era ? (era.top + era.bottom) / 2 : layout.height - FOOT - GATE;
    this.root.scrollTop = Math.max(0, track.offsetTop + y - this.root.clientHeight / 2);
    sync();
  }

  /** Un niveau sur la carte : cercle, étoiles en arc, nom et boulets captifs. */
  private mapNode(lvl: LevelEntry, world: WorldDef, actions: MenuActions, current: boolean): HTMLElement {
    const rec = this.progress.record(lvl.id);
    const unlocked = !!lvl.load && actions.isUnlocked(lvl.id);
    const node = el('div', `adv-node ${lvl.isBoss ? 'boss' : ''} ${unlocked ? '' : 'locked'} ${rec?.completed ? 'done' : ''} ${current ? 'current' : ''}`);
    const st = this.progress.stars(lvl.id);
    const medal: Partial<Record<StarKind, string>> = {
      time: MEDAL_CLASS[this.progress.timeMedal(lvl.id)],
      score: MEDAL_CLASS[this.progress.scoreMedal(lvl.id)],
    };
    const starsHtml = STAR_KINDS.map((k, i) => {
      const a = (starAngle(i, STAR_KINDS.length) * Math.PI) / 180;
      return `<i class="${st[k] ? `on ${medal[k] ?? ''}` : ''}" style="--sx:${Math.cos(a).toFixed(3)};--sy:${Math.sin(a).toFixed(3)}" title="${STAR_LABEL[k]}">★</i>`;
    }).join('');
    const skin = this.progress.activeSkin();
    const face = lvl.isBoss ? icon('skull') : `<span>${lvl.number}</span>`;
    node.innerHTML = `
      ${unlocked || rec ? `<div class="adv-stars">${starsHtml}</div>` : ''}
      <button class="adv-dot" aria-label="${lvl.name}">${unlocked ? face : icon('lock')}</button>
      ${current ? `<img class="adv-me" src="${skin ? bouletPortrait(46, skin.look, { mood: 'happy' }) : bouletIcon(46, 'happy')}" alt="">` : ''}
      <div class="adv-label">
        <b>${lvl.isBoss ? 'Boss · ' : ''}${lvl.name}</b>
        ${!lvl.load ? '<small>En construction</small>' : unlocked && lvl.introduces && !rec?.completed ? `<small class="new">${lvl.introduces}</small>` : ''}
        ${unlocked ? this.portraitRow(lvl, 20) : ''}
      </div>`;
    node.querySelector('.adv-dot')!.addEventListener('click', (e) => {
      e.stopPropagation();
      if (unlocked) return this.levelDetail(lvl, world, actions);
      // Verrouillé : il tremble et dit pourquoi.
      node.classList.remove('nope');
      void node.offsetWidth;
      node.classList.add('nope');
      node.querySelector('.adv-why')?.remove();
      const why = !lvl.load
        ? 'Bientôt jouable'
        : !actions.isWorldUnlocked(world.id)
          ? 'Ère verrouillée'
          : lvl.isBoss
            ? 'Terminez les 4 niveaux'
            : 'Terminez le niveau précédent';
      const tip = el('span', 'adv-why', `${icon('lock')} ${why}`);
      node.append(tip);
      setTimeout(() => tip.remove(), 1800);
    });
    return node;
  }

  /** Faille temporelle à l'entrée d'une ère : son récit, son avancement, ou ce qu'il faut pour l'ouvrir. */
  private eraGate(world: WorldDef, y: number, i: number, actions: MenuActions): HTMLElement {
    const open = actions.isWorldUnlocked(world.id);
    const st = this.progress.worldStatus(world);
    const look = eraLook(world.id);
    const gate = el('section', `adv-gate ${open ? '' : 'locked'}`);
    gate.style.top = `${y}px`;
    gate.style.setProperty('--scene', look.scene);
    gate.style.setProperty('--g-frame', look.vars.frame);
    gate.style.setProperty('--g-title', look.vars.title);
    gate.style.setProperty('--g-shadow', look.vars.titleShadow);
    let body: string;
    if (open) {
      const ws = this.worldStars(world);
      const pct = st.total ? Math.round((st.freed / st.total) * 100) : 0;
      body = `<p class="story">${ERA_STORY[world.id] ?? ''}</p>
        <div class="era-progress"><i style="width:${pct}%"></i></div>
        <div class="gate-meta">
          <span><img src="${bouletIcon(14)}" alt=""> ${st.freed} / ${st.total}</span>
          <span><i class="star">★</i> ${ws.got} / ${ws.max}</span>
          <span class="${st.bossBeaten ? 'ok' : ''}">${icon(st.bossBeaten ? 'check' : 'skull')} ${st.bossBeaten ? 'Boss vaincu' : 'Boss à vaincre'}</span>
        </div>
        ${this.eraPrizeLine(world, st.freed, st.total)}`;
    } else {
      const prev = WORLDS[i - 1]!;
      const ps = this.progress.worldStatus(prev);
      const boss = bossOf(prev);
      body = `<p class="story">${ERA_STORY[world.id] ?? ''}</p>
        <div class="era-lock">
          <b>${icon('lock')} Pour ouvrir cette faille :</b>
          <span class="${ps.bossBeaten ? 'ok' : ''}">${ps.bossBeaten ? icon('check') : icon('skull')} Vaincre ${lowerArticle(boss?.name ?? 'le boss')}</span>
          <span class="${ps.freed >= ps.quota ? 'ok' : ''}">${ps.freed >= ps.quota ? '✓' : '◯'} Secourir ${ps.quota} boulets (${Math.min(ps.freed, ps.quota)} / ${ps.quota})</span>
        </div>`;
    }
    gate.innerHTML = `
      <div class="rift" aria-hidden="true"></div>
      <div class="gate-card">
        <div class="gate-art"></div>
        <p class="era-kicker">Ère ${world.number} · ${world.era}</p>
        <h2>${world.name}</h2>
        ${body}
      </div>`;
    return gate;
  }

  private worldStars(world: WorldDef): { got: number; max: number } {
    let got = 0;
    let max = 0;
    for (const l of world.levels) {
      if (!l.load) continue;
      got += this.progress.starCount(l.id);
      max += STAR_KINDS.length;
    }
    return { got, max };
  }

  /** Les 5 étoiles d'un niveau, en petit. */
  private starsMini(levelId: string, fresh: readonly StarKind[] = []): string {
    const st = this.progress.stars(levelId);
    const medal: Partial<Record<StarKind, string>> = {
      time: MEDAL_CLASS[this.progress.timeMedal(levelId)],
      score: MEDAL_CLASS[this.progress.scoreMedal(levelId)],
    };
    return `<span class="stars-mini" title="${STAR_KINDS.map((k) => `${st[k] ? '★' : '☆'} ${STAR_LABEL[k]}`).join(' · ')}">${STAR_KINDS.map((k) => `<i class="${st[k] ? `on ${medal[k] ?? ''}${fresh.includes(k) ? ' new' : ''}` : ''}">★</i>`).join('')}</span>`;
  }

  /** Récompense d'une ère entièrement libérée. */
  private eraPrizeLine(world: WorldDef, freed: number, total: number): string {
    if (!total) return '';
    const done = freed >= total;
    return `<p class="goal-prize ${done ? 'ok' : ''}"><img src="${bouletPortrait(26, characterFor(`${world.id}-1`, 'b1').look, { silhouette: !done, mood: 'happy' })}" alt=""><span>${
      done ? '✓ Tous libérés : prime d’ère encaissée !' : `Libérez-les <b>tous</b> : <i class="coin"></i> ${PRIZE.era}`
    }</span></p>`;
  }

  // ————————————————————————————————————— Talents
  talents(): void {
    const modal = this.modal();
    const card = modal.querySelector('.card')!;
    const stars = this.progress.totalStars();
    const next = TALENTS.find((t) => t.stars > stars);
    const prev = [...TALENTS].reverse().find((t) => t.stars <= stars)?.stars ?? 0;
    const pct = next ? ((stars - prev) / (next.stars - prev)) * 100 : 100;
    card.innerHTML = `<h2>Talents</h2>
      <p class="shop-wallet"><i class="star">★</i> <b>${stars}</b> / ${this.progress.plannedStars()}</p>
      ${next ? `<div class="goal-bar talent-bar"><i style="width:${pct}%"></i></div><p class="hint small">Encore <b>${next.stars - stars} ★</b> pour <b>${next.name}</b>.</p>` : ''}
      <p class="hint small">5 étoiles par niveau : le terminer, libérer <b>tous</b> ses boulets, battre son <b>score</b>, le terminer <b>sans perdre de vie</b> et <b>dans le temps</b>. Chaque étoile rapporte aussi des pièces, une fois.</p>`;
    const list = el('div', 'talent-list');
    for (const t of TALENTS) {
      const on = stars >= t.stars;
      const item = el('div', `talent ${on ? 'on' : 'locked'}`);
      item.innerHTML = `<span class="ti">${icon(on ? t.icon : 'lock')}</span><div><b>${t.name}</b><p>${t.description}</p></div><span class="tstars">★ ${t.stars}</span>`;
      list.append(item);
    }
    const star = skinById('cosmic');
    if (star) {
      const on = stars >= this.progress.plannedStars();
      const item = el('div', `talent ${on ? 'on' : 'locked'}`);
      item.innerHTML = `<span class="ti"><img src="${bouletPortrait(32, star.look, { silhouette: !on, mood: 'happy' })}" alt=""></span><div><b>${star.name}</b><p>L’apparence ultime.</p></div><span class="tstars">★ ${this.progress.plannedStars()}</span>`;
      list.append(item);
    }
    card.append(list);
    const act = el('div', 'actions');
    act.append(button('Fermer', 'ghost', () => modal.remove()));
    card.append(act);
  }

  // ————————————————————————————————————— Vestiaire
  /** Vestiaire : l'apparence du boulet et le chevalier compagnon. */
  wardrobe(actions: MenuActions, tab: 'skin' | 'knight' = 'skin', onClose?: () => void): void {
    const modal = this.modal('wardrobe');
    const card = modal.querySelector('.card')!;
    const close = () => {
      modal.remove();
      if (onClose) onClose();
      else if (this.root.classList.contains('main-menu')) this.home(actions);
    };
    const render = (t: 'skin' | 'knight') => {
      card.innerHTML = '<h2>Vestiaire</h2>';
      const tabs = el('div', 'seg');
      tabs.append(
        button(`${icon('palette')} Apparence`, t === 'skin' ? 'on' : '', () => render('skin')),
        button(`${icon('shield')} Chevalier`, t === 'knight' ? 'on' : '', () => render('knight')),
      );
      card.append(tabs);
      if (t === 'skin') card.append(this.skinPicker(() => render('skin')));
      else card.append(this.knightPicker(() => render('knight')));
      const act = el('div', 'actions');
      act.append(button('Fermer', 'ghost', close));
      card.append(act);
    };
    render(tab);
  }

  private skinPicker(refresh: () => void): HTMLElement {
    const wrap = el('div', 'skin-wrap');
    const all = this.progress.skins();
    const active = this.progress.activeSkin()?.id ?? null;
    wrap.append(el('p', 'hint small', 'Des apparences rares : l’armure de chaque chevalier libéré, et quelques boulets précieux à la boutique.'));
    const first = el('div', 'skin-grid');
    first.append(
      button(`<img src="${bouletIcon(44, 'happy')}" alt=""><span>Classique</span>`, `skin ${active === null ? 'on' : ''}`, () => {
        this.progress.setSkin(null);
        refresh();
      }),
    );
    for (const k of all.filter((x) => x.skin.source.kind === 'stars')) first.append(this.skinButton(k, active, refresh));
    wrap.append(first);
    const group = (title: string, items: typeof all) => {
      const owned = items.filter((k) => k.owned).length;
      wrap.append(el('p', 'kicker skin-head', `${title} · ${owned} / ${items.length}`));
      const grid = el('div', 'skin-grid');
      for (const k of items) grid.append(this.skinButton(k, active, refresh));
      wrap.append(grid);
    };
    group('Armures des chevaliers', all.filter((k) => k.skin.source.kind === 'knight'));
    group('Boutique', all.filter((k) => k.skin.source.kind === 'shop'));
    return wrap;
  }

  private skinButton(k: ReturnType<Progress['skins']>[number], active: string | null, refresh: () => void): HTMLButtonElement {
    const src = k.skin.source;
    const forSale = !k.owned && src.kind === 'shop';
    const price = forSale ? this.progress.skinPrice(k.skin.id) : 0;
    // À vendre : on montre l'apparence (vitrine) ; trophée : en silhouette jusqu'au boss.
    const shown = k.owned || forSale;
    const label = k.owned ? k.skin.name : forSale ? `<i class="coin"></i>${fmt(price)}` : '???';
    const b = button(
      `<img src="${bouletPortrait(44, k.skin.look, { silhouette: !shown, mood: shown ? 'happy' : 'idle' })}" alt=""><span>${label}</span>${forSale ? `<small>${k.skin.name}</small>` : ''}`,
      `skin special ${active === k.skin.id ? 'on' : ''} ${k.owned ? '' : forSale ? 'for-sale' : 'locked'}`,
      () => {
        if (forSale) {
          if (!this.progress.buySkin(k.skin.id)) {
            b.classList.add('shake');
            window.setTimeout(() => b.classList.remove('shake'), 400);
            return;
          }
          this.refreshWallets();
          refresh();
          return;
        }
        if (!k.owned) {
          b.querySelector('span')!.textContent = k.skin.how;
          return;
        }
        this.progress.setSkin(k.skin.id);
        refresh();
      },
    );
    return b;
  }

  private knightPicker(refresh: () => void): HTMLElement {
    const wrap = el('div', 'knight-list');
    const troop = this.progress.troop;
    wrap.append(
      el(
        'p',
        'hint small',
        `Libérés après chaque boss, ils vous accompagnent avec leur pouvoir. Les boulets que vous libérez les <b>entraînent</b> : <span class="troop"><img src="${bouletIcon(18, 'happy')}" alt=""> <b>${troop}</b> disponible${troop > 1 ? 's' : ''}</span>`,
      ),
    );
    const none = el('div', `knight ${this.progress.data.activeKnight === null ? 'on' : ''}`);
    none.innerHTML = '<span class="none-k">∅</span><div><b>Aucun compagnon</b><p>Le boulet joue seul.</p></div>';
    if (this.progress.data.activeKnight !== null)
      none.append(
        button('Choisir', 'small', () => {
          this.progress.setActiveKnight(null);
          refresh();
        }),
      );
    wrap.append(none);
    for (const k of KNIGHTS) {
      const owned = this.progress.data.knights.includes(k.id);
      const on = this.progress.data.activeKnight === k.id;
      const lvl = this.progress.knightLevel(k.id);
      const cost = this.progress.trainCost(k.id);
      const armor = SKINS.find((x) => x.source.kind === 'knight' && x.source.knight === k.id);
      const item = el('div', `knight ${owned ? '' : 'locked'} ${on ? 'on' : ''}`);
      const pips = `<span class="k-level">${[1, 2, 3].map((n) => `<i class="${n <= lvl ? 'on' : ''}"></i>`).join('')}</span>`;
      item.innerHTML = `
        <img src="${armor ? bouletPortrait(34, armor.look, { silhouette: !owned, mood: owned ? 'happy' : 'idle' }) : bouletIcon(34, owned ? 'happy' : 'idle', k.color, !owned)}" alt="">
        <div><b>${owned ? k.name : '???'}</b>${owned ? pips : ''}<p>${owned ? `${k.description}<br><em>Niveau ${lvl} : ${k.levels[lvl - 1]}</em>${cost !== null ? `<br><small>Niveau ${lvl + 1} : ${k.levels[lvl]}</small>` : ''}` : 'Prisonnier d’un boss d’un âge lointain.'}</p></div>`;
      if (owned) {
        const side = el('div', 'k-actions');
        side.append(
          button(on ? 'Actif' : 'Choisir', on ? 'primary small' : 'small', () => {
            this.progress.setActiveKnight(k.id);
            refresh();
          }),
        );
        if (cost !== null) {
          const can = troop >= cost;
          const train = button(`Niv. ${lvl + 1} · <img src="${bouletIcon(14, 'happy')}" alt="">${cost}`, `small train ${can ? '' : 'locked'}`, () => {
            if (!this.progress.trainKnight(k.id)) {
              train.classList.add('shake');
              window.setTimeout(() => train.classList.remove('shake'), 400);
              return;
            }
            refresh();
          });
          train.setAttribute('aria-label', `Entraîner au niveau ${lvl + 1} pour ${cost} boulets libérés`);
          side.append(train);
        } else side.append(el('span', 'k-max', 'Niveau max'));
        item.append(side);
      }
      wrap.append(item);
    }
    return wrap;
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
    const discount = this.progress.hasTalent('discount');
    const render = () => {
      card.innerHTML = `
        <h2>Boutique</h2>
        <p class="shop-wallet"><i class="coin big"></i><b>${fmt(this.progress.coins)}</b> pièces</p>
        <p class="hint small">Ramassez les pièces des niveaux (et brisez les jarres !). Chaque boost sert <b>une fois par niveau</b> au plus, avec les boutons à droite de l’écran.${discount ? ' <b>Ristourne : −20 %</b>.' : ''}</p>`;
      const list = el('div', 'shop-list');
      for (const b of BOOSTS) {
        const n = this.progress.boostCount(b.id);
        const price = this.progress.price(b.id);
        const can = this.progress.coins >= price;
        const item = el('div', 'shop-item');
        item.innerHTML = `
          <img src="${boostIcon(b.id, 44)}" alt="">
          <div class="si-text"><b>${b.name}</b><p>${b.description}</p>
          <span class="stock ${n ? 'some' : ''}">En stock : ${n}</span>${b.loadout ? ' <span class="stock">· à choisir avant le niveau</span>' : ' <span class="stock">· proposé quand on a perdu tous ses boulets</span>'}</div>`;
        const buy = button(`<i class="coin"></i>${price}`, `buy ${can ? 'primary' : 'locked'}`, () => {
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

  private settingsButton(actions: MenuActions): HTMLButtonElement {
    const b = button(icon('gear'), 'icon round', () => this.settings(actions));
    b.setAttribute('aria-label', 'Réglages');
    return b;
  }

  /** Réglages : musique, effets sonores, vibrations. */
  settings(actions: MenuActions): void {
    const modal = this.modal();
    const card = modal.querySelector('.card')!;
    const render = () => {
      card.innerHTML = '<h2>Réglages</h2>';
      const list = el('div', 'settings');
      const row = (ic: Parameters<typeof icon>[0], label: string, on: boolean, flip: () => void) => {
        const r = button(
          `${icon(ic)}<span>${label}</span><i class="switch ${on ? 'on' : ''}"><b></b></i>`,
          `setting ${on ? 'on' : ''}`,
          () => {
            flip();
            actions.applySettings();
            render();
          },
        );
        r.setAttribute('role', 'switch');
        r.setAttribute('aria-checked', String(on));
        list.append(r);
      };
      const p = this.progress;
      row('note', 'Musique', !p.musicOff, () => p.setPref('musicOff', !p.musicOff));
      row('sound', 'Effets sonores', !p.data.muted, () => p.setPref('muted', !p.data.muted));
      row('vibrate', 'Vibrations', !p.data.hapticsOff, () => p.setPref('hapticsOff', !p.data.hapticsOff));
      card.append(list);
      const tools = el('div', 'actions');
      tools.append(button('Éditeur de niveaux', 'small', () => (location.href = './editor.html')));
      card.append(tools);
      card.append(el('p', 'hint small credits', 'Les Boulets · conception, code, musique et sons générés en direct.'));
      const act = el('div', 'actions');
      act.append(button('Fermer', 'ghost', () => modal.remove()));
      card.append(act);
    };
    render();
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

  // ————————————————————————————————————— Fiche d'un niveau
  /**
   * Fiche d'un niveau : ses 5 étoiles (objectif et prime), ses boulets,
   * l'équipement (compagnon et boosts à emporter), et JOUER.
   */
  private levelDetail(lvl: LevelEntry, world: WorldDef, actions: MenuActions): void {
    const rec = this.progress.record(lvl.id);
    const def = lvl.load?.();
    const limit = def ? timeGoal(def) : 0;
    const st = this.progress.stars(lvl.id);
    const ids = bouletIdsOf(lvl);
    const got = this.progress.freedBoulets(lvl.id);
    const freed = ids.filter((id) => got.has(id)).length;
    const reopen = () => this.levelDetail(lvl, world, actions);
    const modal = this.modal('sheet');
    const card = modal.querySelector('.card')!;
    const medal = this.progress.timeMedal(lvl.id);
    const [gold, silver, bronze] = medalTimes(limit);
    const sMedal = this.progress.scoreMedal(lvl.id);
    const [sGold, sSilver, sBronze] = medalScores(lvl.scoreGoal ?? 0);
    const goals: Record<StarKind, string> = {
      clear: 'Atteindre le portail',
      boulets: `Libérer tous les boulets (${freed} / ${ids.length})`,
      // Un palier à la fois, comme le chrono.
      score: `${
        sMedal >= 3
          ? 'Score : <b class="t-gold">médaille d\'or</b>'
          : `Score de <b class="${NEXT_CLASS[sMedal as 0 | 1 | 2]}">${fmt([sBronze, sSilver, sGold][sMedal]!)}</b> <small>(${MEDAL_NAME[sMedal + 1]!.toLowerCase()})</small>`
      }${rec ? ` <small>· record ${fmt(rec.bestScore)}</small>` : ''}`,
      perfect: 'Terminer sans perdre de vie',
      // Un palier à la fois : bronze d'abord, puis argent, puis or.
      time: `${
        medal >= 3
          ? 'Chrono : <b class="t-gold">médaille d\'or</b>'
          : `Terminer en moins de <b class="${NEXT_CLASS[medal as 0 | 1 | 2]}">${formatTime([bronze, silver, gold][medal]!, false)}</b> <small>(${MEDAL_NAME[medal + 1]!.toLowerCase()})</small>`
      }${rec?.bestTime != null ? ` <small>· record ${formatTime(rec.bestTime)}</small>` : ''}`,
    };
    // Prime restante de l'étoile « temps » : les paliers pas encore atteints.
    const nextPrize = (m: number): number => (m >= 3 ? 0 : MEDAL_PRIZE[m + 1]!);
    const tiered: Partial<Record<StarKind, number>> = { time: medal, score: sMedal };
    card.innerHTML = `
      <p class="kicker">Ère ${world.number} · Niveau ${lvl.number}${lvl.isBoss ? ' · BOSS' : ''}</p>
      <h2>${lvl.name}</h2>
      ${lvl.introduces ? `<p class="intro">${lvl.introduces}</p>` : ''}
      ${this.portraitRow(lvl, 40)}
      ${this.secretLine(lvl.id, def)}
      <ul class="goals">${STAR_KINDS.map(
        (k) =>
          tiered[k] !== undefined
            ? `<li class="${tiered[k] ? `on ${MEDAL_CLASS[tiered[k]!]}` : ''}"><i class="star">★</i><span>${goals[k]}</span><em>${nextPrize(tiered[k]!) ? `<i class="coin"></i>${nextPrize(tiered[k]!)}` : '✓'}</em></li>`
            : `<li class="${st[k] ? 'on' : ''}"><i class="star">★</i><span>${goals[k]}</span><em>${st[k] ? '✓' : `<i class="coin"></i>${PRIZE[k]}`}</em></li>`,
      ).join('')}</ul>
      `;

    // Équipement : compagnon, et boosts à emporter (cochés ici, achetés à la boutique).
    const knight = knightById(this.progress.data.activeKnight);
    const kb = button(
      knight ? `<img src="${bouletIcon(30, 'happy', knight.color)}" alt=""><span><small>Compagnon</small>${knight.name.replace('Chevalier ', '')}</span>` : '<span class="none-k">∅</span><span><small>Compagnon</small>Aucun</span>',
      'equip-btn',
      () => this.wardrobe(actions, 'knight', () => reopen()),
    );
    // On ne montre le compagnon qu'une fois un chevalier délivré.
    if (this.progress.data.knights.length) card.append(kb);
    const kit = this.progress.loadout();
    const boosts = el('div', 'kit');
    boosts.innerHTML = '<p class="kicker">Boosts à emporter</p>';
    const row = el('div', 'kit-row');
    for (const b of BOOSTS.filter((x) => x.loadout)) {
      const n = this.progress.boostCount(b.id);
      const on = kit.includes(b.id);
      row.append(
        button(
          `<span class="kit-ic"><img src="${boostIcon(b.id, 34)}" alt=""><em>${n}</em></span><span>${({ shield: 'Bouclier', magnet: 'Aimant', cannon: 'Canon', extraBall: 'Renfort' } as Record<BoostId, string>)[b.id]}</span><i class="tick">${on ? '✓' : n ? '' : '+'}</i>`,
          `kit-opt ${on ? 'on' : ''} ${n ? '' : 'empty'}`,
          () => {
            if (!n) this.shop(() => reopen());
            else {
              this.progress.toggleLoadout(b.id);
              reopen();
            }
          },
        ),
      );
    }
    boosts.append(row);
    boosts.append(
      el(
        'p',
        'hint small',
        kit.length
          ? kit.map((id) => ({ shield: 'Bouclier : sauve le boulet une fois', magnet: 'Aimant : toute la partie', cannon: 'Canon : bouton en bas à droite', extraBall: '' })[id]).join(' · ')
          : 'Touchez un boost pour l’emporter. L’aimant est décompté au départ ; le bouclier et le canon seulement s’ils servent.',
      ),
    );
    // Les boosts arrivent après les premiers niveaux (ou dès qu'on en possède).
    const owned = BOOSTS.some((b) => b.loadout && this.progress.boostCount(b.id) > 0);
    if (owned || this.completedCount() >= 3) card.append(boosts);

    const act = el('div', 'actions');
    act.append(button('Retour', 'ghost', () => modal.remove()));
    act.append(button('JOUER', 'primary big-play', () => actions.play(lvl, world)));
    card.append(act);
  }

  // ————————————————————————————————————— En jeu
  pause(onResume: () => void, onRestart: () => void, onQuit: () => void, quitLabel = 'Sélection des niveaux'): void {
    this.clear();
    const modal = this.modal('dim');
    const card = modal.querySelector('.card')!;
    card.innerHTML = '<h2>Pause</h2>';
    const act = el('div', 'actions column');
    act.append(button('Reprendre', 'primary', onResume));
    act.append(button('Recommencer le niveau', '', onRestart));
    act.append(button(quitLabel, 'ghost', onQuit));
    card.append(act);
  }

  /** Fin d'un test lancé depuis l'éditeur : rejouer ou retourner éditer. */
  testEnd(title: string, detail: string, onReplay: () => void, onEditor: () => void): void {
    this.clear();
    const modal = this.modal('dim');
    const card = modal.querySelector('.card')!;
    card.innerHTML = `<h2>${title}</h2><p class="hint">${detail}</p>`;
    const act = el('div', 'actions column');
    act.append(button('Rejouer la salle', 'primary', onReplay));
    act.append(button('Retour à l’éditeur', '', onEditor));
    card.append(act);
  }

  gameOver(
    checkpointLabel: string,
    onCheckpoint: () => void,
    onRestart: () => void,
    onQuit: () => void,
    extra: { extraBall: BoostOffer | null; coins: number } = {
      extraBall: null,
      coins: 0,
    },
  ): void {
    this.clear();
    const modal = this.modal('dim danger');
    const card = modal.querySelector('.card')!;
    card.innerHTML = `
      <img class="sad" src="${bouletIcon(48, 'scared')}" alt="">
      <h2>Plus de vies !</h2>
      ${extra.coins ? `<p class="coins-kept"><i class="coin"></i> ${extra.coins} pièces ramassées : elles sont à vous.</p>` : ''}
      <p class="hint">${this.progress.hasTalent('secondWind') ? `Reprendre au <b>${checkpointLabel}</b> : score intact (Second souffle), combo remis à zéro.` : `Reprendre au <b>${checkpointLabel}</b> coûte <b>15 % du score</b> et remet le <b>combo à zéro</b>.`}</p>`;
    const act = el('div', 'actions column');
    if (extra.extraBall) {
      const o = extra.extraBall;
      const tag = o.price ? `<span class="price"><i class="coin"></i>${o.price}</span>` : `<span class="price">×${o.count}</span>`;
      act.append(button(`<img class="bi" src="${boostIcon('extraBall', 26)}" alt=""><span>Boulet de renfort<small>${o.price ? 'acheter et continuer ici' : 'continuer ici'}</small></span>${tag}`, 'primary boost-offer', o.use));
    }
    act.append(button(`Reprendre au ${checkpointLabel}`, 'primary', onCheckpoint));
    act.append(button('Recommencer le niveau', '', onRestart));
    act.append(button('Sélection des niveaux', 'ghost', onQuit));
    card.append(act);
  }

  /**
   * Célébration de fin de niveau, sur une seule page qui se déroule seule :
   * 1. le score, 2. les boulets libérés, 3. les pièces récoltées (primes une
   * à une, puis pluie de pièces vers la bourse), 4. niveau suivant,
   * recommencer et menu.
   */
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
    /** Pièces de la partie : ramassées, bonus, total du niveau, nouveau solde. */
    coins: (CoinReport & { total: number; wallet: number }) | null;
    /** Niveau suivant (null s'il n'y en a pas d'ouvert). */
    onNext: (() => void) | null;
    onReplay: () => void;
    onHome: () => void;
    tick: () => void;
    /** Solde du porte-monnaie, primes de cette partie comprises. */
    wallet: number;
    /** Sons de la cagnotte : ligne de prime, pièce qui tombe (0 → 1), fin du jackpot. */
    coinLine: (i: number) => void;
    jackpotCoin: (k: number) => void;
    jackpotEnd: () => void;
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

    const f = opts.flags;
    const b = opts.breakdown;
    // Pièces gagnées : ramassées, puis chaque prime.
    const gains = [
      ...(opts.coins?.collected ? [{ label: 'Pièces ramassées', coins: opts.coins.collected }] : []),
      ...(opts.coins?.bonus ? [{ label: 'Toutes les pièces', coins: opts.coins.bonus }] : []),
      // Le nom du niveau est déjà en titre : inutile de le répéter.
      ...f.rewards.map((r) => ({ label: r.label.replace(` · ${opts.levelName}`, ''), coins: r.coins })),
      ...(f.treasure ? [{ label: 'Trésor de fin', coins: f.treasure }] : []),
    ];
    const gainTotal = gains.reduce((n, g) => n + g.coins, 0);
    const freedCount = opts.bouletIds.filter((id) => opts.freedIds.has(id)).length;

    // Bourse en haut à droite (étapes 3 et 4) : elle part du solde d'avant la partie.
    const wallet = el('div', 'wallet-chip hidden');
    let walletShown = Math.max(0, opts.wallet - gainTotal);
    const setWallet = (v: number) => {
      walletShown = v;
      wallet.querySelector('b')!.textContent = fmt(v);
    };
    wallet.innerHTML = `<i class="coin"></i><b>${fmt(walletShown)}</b>`;
    this.root.append(wallet);

    const card = el('div', 'celebrate-card');
    this.root.append(card);
    // Chaque étape invalide les minuteries de la précédente.
    let token = 0;
    const later = (ms: number, fn: () => void) => {
      const my = token;
      window.setTimeout(() => {
        if (my === token && card.isConnected) fn();
      }, ms);
    };
    const live = (my: number) => my === token && card.isConnected;
    const countTo = (node: HTMLElement, from: number, to: number, dur: number, tick = false) => {
      const my = token;
      const t0 = performance.now();
      const step = () => {
        if (!live(my)) return;
        const k = Math.min(1, (performance.now() - t0) / dur);
        node.textContent = fmt(from + (to - from) * (1 - Math.pow(1 - k, 3)));
        if (k < 1) {
          if (tick) opts.tick();
          requestAnimationFrame(step);
        } else node.classList.add('pop');
      };
      step();
    };
    const bump = (node: Element | null) => {
      if (!node) return;
      node.classList.remove('bump');
      void (node as HTMLElement).offsetWidth;
      node.classList.add('bump');
    };
    // Les étapes s'ajoutent l'une sous l'autre, sur la même page, et
    // s'enchaînent d'elles-mêmes ; la page défile jusqu'à la dernière.
    const stage = (html: string): HTMLElement => {
      const sec = el('section', 'stage', html);
      card.append(sec);
      requestAnimationFrame(() => sec.scrollIntoView({ block: 'end', behavior: 'smooth' }));
      return sec;
    };
    // Un seul boulet (les captifs d'une ère se ressemblent tous) et le compte.
    const freedTally = () => {
      const id = opts.bouletIds.find((x) => opts.freedIds.has(x)) ?? opts.bouletIds[0] ?? '';
      const c = characterFor(opts.levelId, id);
      const ok = freedCount > 0;
      const fresh = f.newBouletIds.length > 0;
      return `<div class="freed-tally${fresh ? ' fresh' : ''}">
        <img src="${bouletPortrait(72, c.look, { silhouette: !ok, mood: ok ? 'happy' : 'captive' })}" alt="">
        <b>${freedCount}<span> / ${opts.totalBoulets}</span></b>
      </div>`;
    };

    // 1. Le score.
    const showScore = () => {
      const sec = stage(
        `<p class="kicker">${opts.levelName}</p>
        <h1 class="done-title">NIVEAU TERMINÉ !</h1>
        <table class="tally">
          <tr><td>Score</td><td data-v="${b.base}">0</td></tr>
          <tr><td>Bonus temps (${formatTime(opts.time)}) ${f.newTime ? '<span class="rec">RECORD</span>' : ''}</td><td data-v="${b.timeBonus}">0</td></tr>
          <tr><td>Bonus boulets</td><td data-v="${b.bouletBonus}">0</td></tr>
          ${b.perfectBonus ? `<tr class="pf"><td>SANS PERDRE DE VIE !</td><td data-v="${b.perfectBonus}">0</td></tr>` : ''}
          <tr class="total"><td>TOTAL ${f.newScore ? '<span class="rec">NOUVEAU RECORD</span>' : ''}</td><td data-v="${b.total}">0</td></tr>
        </table>
        ${f.perfect ? '<div class="perfect-badge">★ PERFECT ★</div>' : ''}
        <p class="stars-big late">${this.starsMini(opts.levelId, f.newStars)}</p>`,
      );
      const cells = [...sec.querySelectorAll<HTMLTableCellElement>('td[data-v]')];
      let delay = 500;
      for (const cell of cells) {
        later(delay, () => countTo(cell, 0, Number(cell.dataset.v), 650, true));
        delay += 550;
      }
      later(delay + 100, () => sec.querySelector('.stars-big')?.classList.add('show'));
      later(delay + 1100, showBoulets);
    };

    // 2. Les boulets délivrés.
    const showBoulets = () => {
      stage(
        `<h2 class="step-title">BOULETS LIBÉRÉS</h2>
        ${freedTally()}
        ${f.newBoulets ? '<p class="count"><span class="rec">RECORD</span></p>' : ''}
        ${f.newBouletIds.length ? `<p class="hint">${f.newBouletIds.length > 1 ? `${f.newBouletIds.length} nouveaux boulets rejoignent` : 'Un nouveau boulet rejoint'} votre collection !</p>` : ''}
        ${opts.knights
          .map((id) => {
            const k = knightById(id);
            return k
              ? `<div class="knight-unlock"><img src="${bouletIcon(44, 'happy', k.color)}" alt=""><div><b>${k.name} rejoint l’aventure !</b><p>${k.description}</p></div></div>`
              : '';
          })
          .join('')}`,
      );
      later(1500, showCoins);
    };

    // 3. Les pièces récoltées : primes une à une, puis pluie de pièces vers la bourse.
    let jackpotDone = gainTotal === 0;
    const showCoins = () => {
      wallet.classList.remove('hidden');
      const sec = stage(
        `<h2 class="step-title">PIÈCES RÉCOLTÉES</h2>
        ${
          gains.length
            ? `<div class="coin-gains"><ul class="prizes">${gains.map((g) => `<li><span>${g.label}</span><b><i class="coin"></i>+${g.coins}</b></li>`).join('')}</ul>
               <p class="prize-total">Total : <b><i class="coin"></i>+<span class="gain">0</span></b></p></div>`
            : '<p class="hint">Aucune pièce cette fois-ci.</p>'
        }`,
      );
      const lines = [...sec.querySelectorAll<HTMLLIElement>('.coin-gains li')];
      const gainEl = sec.querySelector<HTMLElement>('.gain');
      let shown = 0;
      let delay = 450;
      lines.forEach((li, i) => {
        later(delay, () => {
          li.classList.add('show');
          window.setTimeout(() => sec.scrollIntoView({ block: 'end', behavior: 'smooth' }), 260);
          opts.coinLine(i);
          const from = shown;
          shown += gains[i]!.coins;
          if (gainEl) {
            countTo(gainEl, from, shown, 320);
            bump(gainEl.parentElement);
          }
        });
        delay += 480;
      });
      if (!gainEl || jackpotDone) {
        later(delay + 300, showSummary);
        return;
      }
      later(delay + 300, () => {
        const from = gainEl.getBoundingClientRect();
        const to = wallet.querySelector('.coin')!.getBoundingClientRect();
        const n = Math.min(18, Math.max(6, Math.round(gainTotal / 6)));
        const start = walletShown;
        let landed = 0;
        for (let j = 0; j < n; j++) {
          const c = el('i', 'coin flying');
          const x0 = from.left + from.width / 2 + (Math.random() - 0.5) * 40;
          const y0 = from.top + from.height / 2 + (Math.random() - 0.5) * 16;
          c.style.left = `${x0}px`;
          c.style.top = `${y0}px`;
          this.root.append(c);
          window.setTimeout(() => {
            c.style.transform = `translate(${to.left + to.width / 2 - x0}px, ${to.top + to.height / 2 - y0}px) scale(.8)`;
          }, 30 + j * 70);
          c.addEventListener(
            'transitionend',
            () => {
              c.remove();
              if (jackpotDone || !wallet.isConnected) return;
              landed++;
              setWallet(start + Math.round((gainTotal * landed) / n));
              bump(wallet);
              opts.jackpotCoin(landed / n);
              if (landed === n) {
                jackpotDone = true;
                wallet.classList.add('done');
                opts.jackpotEnd();
                later(500, showSummary);
              }
            },
            { once: true },
          );
        }
      });
    };

    // 4. Pour finir : talents débloqués, et la suite.
    const showSummary = () => {
      const sec = stage(
        f.newTalents.map((t) => `<div class="talent-unlock"><span>${icon(t.icon)}</span><div><b>Nouveau talent : ${t.name}</b><p>${t.description}</p></div></div>`).join(''),
      );
      const act = el('div', 'actions end-actions');
      const home = button(icon('home'), 'icon round home', opts.onHome);
      home.setAttribute('aria-label', 'Menu principal');
      act.append(home);
      act.append(button('Recommencer', '', opts.onReplay));
      if (opts.onNext) act.append(button('Niveau suivant ▸', 'primary', opts.onNext));
      sec.append(act);
      requestAnimationFrame(() => sec.scrollIntoView({ block: 'end', behavior: 'smooth' }));
    };

    showScore();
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
