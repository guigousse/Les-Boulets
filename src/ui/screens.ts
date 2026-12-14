/**
 * Écrans DOM : accueil (Jouer, Magasin, Options, Vestiaire) posé sur le
 * panorama de l'aventure (Repaire et ères, portails), liste des niveaux d'une ère, fiche de niveau (étoiles, mode, équipement),
 * pause, plus de boulets, temps écoulé, célébration de fin de niveau.
 */
import { KNIGHTS, knightById } from '../data/knights';
import type { LevelDef, LevelEntry, WorldDef } from '../data/types';
import { bossOf, bouletIdsOf, WORLDS } from '../data/worlds';
import { applyEra } from './eras';
import { Panorama } from './panorama';
import type { PanoramaPlace } from './panorama';
import type { Progress, RecordFlags } from '../game/progress';
import { timeGoal } from '../game/session';
import type { CompletionBreakdown } from '../game/session';
import { characterFor } from '../data/boulets';
import { bouletIcon, bouletPortrait } from '../render/boulet';
import { medalScores, medalTimes, skinById, SKINS, STAR_KINDS, STAR_LABEL, TALENTS } from '../data/rewards';

/** Classe CSS de la médaille de l'étoile « temps ». */
const MEDAL_CLASS = ['', 'bronze', 'silver', 'gold'] as const;
/** Nom court des boosts à emporter, sous leur pictogramme. */
const BOOST_SHORT: Partial<Record<BoostId, string>> = { shield: 'Bouclier', magnet: 'Aimant', cannon: 'Canon' };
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
  // Les boutons du nouveau système (cta, repères, feuilles) n'ont pas l'habillage bois de .btn.
  const b = el('button', /^(adv-|lv-|sh-|lc-)/.test(cls) ? cls : `btn ${cls}`, label);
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

  /** Panorama de l'aventure affiché (ses écouteurs sont retirés à la sortie). */
  private pano: Panorama | null = null;

  clear(): void {
    this.pano?.destroy();
    this.pano = null;
    this.root.innerHTML = '';
    delete this.root.dataset.place;
    this.root.className = '';
    this.root.scrollTop = 0;
  }

  /** Habille l'interface (fiches, pause, célébration) aux couleurs d'une ère. */
  setEra(worldId: string | null): void {
    applyEra(this.root, worldId);
  }

  // ————————————————————————————————————— Accueil et panorama de l'aventure
  /** Accueil : le titre et quatre boutons empilés, posés sur le panorama des ères. */
  home(actions: MenuActions): void {
    this.adventure(actions, { home: true });
  }

  /**
   * Le panorama de l'aventure : le Repaire puis les cinq ères, qu'on fait
   * défiler du doigt ; toucher un portail ouvre la liste des niveaux de l'ère.
   * `home` : l'écran d'accueil le recouvre ; `world` : le lieu de départ ;
   * `sheet` : la liste des niveaux de cette ère est déjà ouverte.
   */
  adventure(actions: MenuActions, opts: { home?: boolean; world?: WorldDef; sheet?: boolean } = {}): void {
    this.clear();
    applyEra(this.root, null);
    this.root.className = 'screen adventure';

    const places: PanoramaPlace[] = [
      { id: 'repaire', name: `<small>Le Repaire</small><b>Chez le boulet</b>` },
      ...WORLDS.map((w) => ({ id: w.id, open: actions.isWorldUnlocked(w.id), name: `<small>Ère ${w.number} · ${w.era}</small><b>${w.name}</b>` })),
    ];
    const startWorld = opts.world ?? this.nextLevel(actions)?.world ?? WORLDS[0]!;
    const start = WORLDS.indexOf(startWorld) + 1;

    // Par-dessus les salles : en haut, le retour et les pièces ; le nom du lieu est écrit sur la salle
    // elle-même (panorama). En bas, le panneau du lieu : une seule grande action (jouer le niveau
    // suivant), deux repères (les étoiles de l'ère, ce qu'il manque pour la suivante), la navigation.
    const hud = el('div', 'adv-hud');
    const top = el('header', 'adv-top');
    const back = button('‹', 'icon round back', () => showHome(true));
    back.setAttribute('aria-label', 'Accueil');
    top.append(back, this.walletButton(actions));
    const panel = el('section', 'adv-panel');
    const main = el('div', 'adv-main');
    const info = el('div', 'adv-info');
    const nav = el('nav', 'adv-nav');
    const prev = button('‹', 'icon round', () => pano.goTo(pano.index - 1));
    prev.setAttribute('aria-label', 'Lieu précédent');
    const nextBtn = button('›', 'icon round', () => pano.goTo(pano.index + 1));
    nextBtn.setAttribute('aria-label', 'Lieu suivant');
    const dots = el('div', 'adv-dots');
    places.forEach((p, i) => {
      const d = el('i', p.id === 'repaire' ? 'home' : '');
      d.addEventListener('click', () => pano.goTo(i));
      dots.append(d);
    });
    nav.append(prev, dots, nextBtn);
    panel.append(main, info, nav);
    hud.append(top, panel);

    const showPlace = (i: number) => {
      const p = places[i]!;
      const world = WORLDS[i - 1];
      applyEra(this.root, world?.id ?? null);
      this.root.dataset.place = p.id;
      dots.querySelectorAll('i').forEach((d, k) => d.classList.toggle('on', k === i));
      prev.disabled = i === 0;
      nextBtn.disabled = i === places.length - 1;
      main.innerHTML = '';
      info.innerHTML = '';
      panel.classList.remove('locked');
      if (!world) {
        main.classList.add('duo');
        main.append(
          button(`${icon('palette')}<span>Vestiaire</span>`, 'adv-cta', () => this.wardrobe(actions, 'skin', () => pano.refreshBoulet())),
          button(`${icon('book')}<span>Talents</span>`, 'adv-cta', () => this.talents()),
        );
        info.append(
          this.chip('Étoiles', `<i class="star">★</i> ${this.progress.totalStars()} <small>/ ${this.progress.plannedStars()}</small>`, this.progress.totalStars() / Math.max(1, this.progress.plannedStars())),
          this.chip('Chevaliers', `${icon('shield')} ${this.progress.data.knights.length} <small>/ ${KNIGHTS.length}</small>`, this.progress.data.knights.length / KNIGHTS.length),
        );
        return;
      }
      main.classList.remove('duo');
      const st = this.progress.worldStatus(world);
      if (!actions.isWorldUnlocked(world.id)) {
        panel.classList.add('locked');
        main.append(button(`${icon('lock')}<span><b>Portail fermé</b></span>`, 'adv-cta off', () => pano.enter()));
        info.innerHTML = this.eraLock(world);
        return;
      }
      if (!st.levelsPlayable) {
        main.append(button(`${icon('build')}<span><b>Bientôt</b><small>Cette ère est en construction</small></span>`, 'adv-cta off', () => undefined));
        return;
      }
      // Action principale : le prochain niveau de l'ère, directement ; tout est fini : choisir un niveau.
      const next = world.levels.find((l) => l.load && actions.isUnlocked(l.id) && !this.progress.record(l.id)?.completed);
      const cta = next
        ? button(
            `<i class="play">${icon('play')}</i><span><b>Jouer</b><small>${next.isBoss ? 'Boss' : `Niveau ${next.number}`} · ${next.name}</small></span>`,
            'adv-cta go',
            () => pano.plunge(() => actions.play(next, world)),
          )
        : button(`<i class="play">${icon('play')}</i><span><b>Rejouer</b><small>Choisir un niveau</small></span>`, 'adv-cta go', () => pano.enter());
      main.append(cta);
      const ws = this.worldStars(world);
      const levels = this.chip('Niveaux', `<i class="star">★</i> ${ws.got} <small>/ ${ws.max}</small>`, ws.got / Math.max(1, ws.max), () => pano.enter());
      // Ce qu'il manque pour ouvrir l'ère suivante (ou, si elle l'est déjà, les boulets de celle-ci).
      const after = WORLDS[WORLDS.indexOf(world) + 1];
      const toOpen = !!after && !actions.isWorldUnlocked(after.id);
      const boss = `<span class="boss ${st.bossBeaten ? 'ok' : ''}" title="${st.bossBeaten ? 'Boss vaincu' : 'Boss à vaincre'}">${icon('skull')}</span>`;
      const goal = toOpen
        ? this.chip(`Pour ouvrir l’ère ${after.number}`, `<img src="${bouletIcon(22)}" alt=""> ${Math.min(st.freed, st.quota)} <small>/ ${st.quota}</small>${boss}`, Math.min(1, st.freed / Math.max(1, st.quota)))
        : this.chip('Boulets libérés', `<img src="${bouletIcon(22)}" alt=""> ${st.freed} <small>/ ${st.total}</small>${boss}`, st.freed / Math.max(1, st.total));
      info.append(levels, goal);
    };

    const pano = new Panorama(
      places,
      {
        boulet: () => {
          const skin = this.progress.activeSkin();
          return skin ? bouletPortrait(128, skin.look, { mood: 'happy' }) : bouletIcon(128, 'happy');
        },
        onPlace: showPlace,
        onPortal: (i) => {
          const world = WORLDS[i - 1]!;
          if (!places[i]!.open) {
            panel.classList.remove('nudge');
            void panel.offsetWidth;
            panel.classList.add('nudge');
            return;
          }
          openSheet(world);
        },
        onWardrobe: () => this.wardrobe(actions, 'skin', () => pano.refreshBoulet()),
        onLibrary: () => this.talents(),
      },
      start,
    );
    this.pano = pano;

    const openSheet = (world: WorldDef) => {
      hud.classList.add('hidden');
      this.root.classList.add('sheet-open');
      this.eraSheet(world, actions, () => {
        hud.classList.remove('hidden');
        this.root.classList.remove('sheet-open');
        pano.returnBall();
      });
    };

    // L'accueil : titre et boutons empilés, le panorama en fond.
    const veil = el('div', 'home-veil');
    veil.innerHTML = `<h1 class="game-title"><span>Pinball Adventure</span><small>La vengeance du Rasé</small></h1>`;
    const stack = el('div', 'home-stack');
    stack.append(
      button(`${icon('play')} Jouer`, 'primary big', () => showHome(false)),
      button(`<i class="coin"></i> Magasin`, 'big', () => this.shop()),
      button(`${icon('gear')} Options`, 'big', () => this.settings(actions)),
      button(`${icon('palette')} Vestiaire`, 'big', () => this.wardrobe(actions, 'skin', () => pano.refreshBoulet())),
    );
    veil.append(stack);

    const showHome = (on: boolean) => {
      veil.classList.toggle('gone', !on);
      hud.classList.toggle('hidden', on);
      pano.setInteractive(!on);
    };

    this.root.append(pano.el, hud, veil);
    showPlace(start);
    showHome(!!opts.home);
    if (opts.sheet && opts.world && places[start]!.open) openSheet(opts.world);
  }

  /** Repère du panneau d'un lieu : légende, valeur, barre d'avancement ; touchable s'il mène quelque part. */
  private chip(label: string, value: string, ratio: number, onClick?: () => void): HTMLElement {
    const c = onClick ? button('', 'adv-chip link', onClick) : el('div', 'adv-chip');
    c.innerHTML = `<span class="k">${label}</span><span class="v">${value}</span><span class="bar"><i style="width:${Math.round(Math.min(1, ratio) * 100)}%"></i></span>${onClick ? '<span class="more">›</span>' : ''}`;
    return c;
  }

  /** Ce qu'il faut pour ouvrir le portail d'une ère. */
  private eraLock(world: WorldDef): string {
    const prev = WORLDS[WORLDS.indexOf(world) - 1]!;
    const ps = this.progress.worldStatus(prev);
    const boss = bossOf(prev);
    const okFreed = ps.total > 0 && ps.freed >= ps.quota;
    return `<div class="adv-lock">
        <p>Pour ouvrir ce portail, dans l’ère <b>${prev.name}</b> :</p>
        <div class="adv-req ${ps.bossBeaten ? 'ok' : ''}">${ps.bossBeaten ? icon('check') : icon('skull')}<span>Vaincre ${lowerArticle(boss?.name ?? 'le boss')}</span></div>
        <div class="adv-req ${okFreed ? 'ok' : ''}">${okFreed ? icon('check') : `<img src="${bouletIcon(22)}" alt="">`}<span>Secourir ${ps.total ? ps.quota : 'la moitié des'} boulets${ps.total ? ` <em>${Math.min(ps.freed, ps.quota)} / ${ps.quota}</em>` : ''}</span></div>
      </div>`;
  }

  /**
   * Les niveaux d'une ère, dans une feuille qui monte du bas (la salle reste visible au-dessus) :
   * une ligne par niveau ; toucher un niveau ouvre sa fiche dans la même feuille.
   */
  private eraSheet(world: WorldDef, actions: MenuActions, onClose: () => void, level?: LevelEntry): void {
    this.root.querySelector('.bsheet')?.remove();
    const { sheet, body, close } = this.bottomSheet(onClose);
    sheet.classList.add('era-sheet');
    applyEra(sheet, world.id);

    const showList = () => {
      const ws = this.worldStars(world);
      body.innerHTML = '';
      body.append(this.sheetHead(`Ère ${world.number} · <i class="star">★</i> ${ws.got} / ${ws.max}`, world.name, close));
      const list = el('div', 'lv-list');
      const next = world.levels.find((l) => l.load && actions.isUnlocked(l.id) && !this.progress.record(l.id)?.completed);
      for (const lvl of world.levels) {
        const rec = this.progress.record(lvl.id);
        const done = !!rec?.completed;
        const open = !!lvl.load && actions.isUnlocked(lvl.id);
        const isNext = lvl === next;
        const row = el('button', `lv-row ${done ? 'done' : ''} ${isNext ? 'next' : ''} ${open ? '' : 'lock'} ${lvl.isBoss ? 'boss' : ''}`);
        const sub = !lvl.load
          ? 'En construction'
          : !open
            ? lvl.isBoss
              ? 'Terminez les 4 niveaux'
              : 'Terminez le niveau précédent'
            : isNext
              ? 'Niveau suivant'
              : done
                ? `Record ${fmt(rec.bestScore)}`
                : 'À jouer';
        const side = !open ? `<span class="lk">${icon('lock')}</span>` : isNext ? '' : this.starsRow(lvl.id);
        row.innerHTML = `<span class="n">${lvl.isBoss ? icon('skull') : lvl.number}</span><span class="t"><b>${lvl.name}</b><small>${sub}</small></span>${side}`;
        if (isNext) {
          const go = button(icon('play'), 'lv-go', () => actions.play(lvl, world));
          go.setAttribute('aria-label', `Jouer ${lvl.name}`);
          row.append(go);
        }
        if (open) row.addEventListener('click', () => showLevel(lvl));
        else row.disabled = true;
        list.append(row);
      }
      body.append(list);
      this.swap(body);
    };

    const showLevel = (lvl: LevelEntry) => {
      body.innerHTML = '';
      const head = this.sheetHead(lvl.isBoss ? `Boss · ${world.name}` : `Niveau ${lvl.number} · ${world.name}`, lvl.name, close);
      const back = button('‹', 'sh-back', showList);
      back.setAttribute('aria-label', 'Tous les niveaux');
      head.prepend(back);
      body.append(head);
      this.levelCard(body, lvl, world, actions, () => showLevel(lvl));
      this.swap(body);
    };

    if (level) showLevel(level);
    else showList();
  }

  /** Feuille du bas : un fond qui ferme au toucher, la feuille, sa poignée. */
  private bottomSheet(onClose?: () => void): { sheet: HTMLElement; body: HTMLElement; close: () => void } {
    const sheet = el('div', 'bsheet');
    const scrim = el('div', 'bs-scrim');
    const card = el('div', 'bs-card');
    const body = el('div', 'bs-body');
    card.append(el('i', 'bs-handle'), body);
    sheet.append(scrim, card);
    let closed = false;
    const close = () => {
      if (closed) return;
      closed = true;
      sheet.classList.add('closing');
      window.setTimeout(() => sheet.remove(), 260);
      onClose?.();
    };
    scrim.addEventListener('click', close);
    // Glisser la poignée vers le bas ferme la feuille.
    let y0: number | null = null;
    card.addEventListener('pointerdown', (e) => {
      if (card.scrollTop <= 0 && (e.target as HTMLElement).closest('.bs-handle, .sh')) y0 = e.clientY;
    });
    card.addEventListener('pointermove', (e) => {
      if (y0 === null) return;
      const dy = Math.max(0, e.clientY - y0);
      card.style.transform = `translateY(${dy}px)`;
    });
    const release = (e: PointerEvent) => {
      if (y0 === null) return;
      const dy = e.clientY - y0;
      y0 = null;
      card.style.transform = '';
      if (dy > 80) close();
    };
    card.addEventListener('pointerup', release);
    card.addEventListener('pointercancel', release);
    sheet.addEventListener('pointerdown', (e) => e.stopPropagation());
    this.root.append(sheet);
    return { sheet, body, close };
  }

  /** En-tête d'une feuille : sur-titre, titre, ✕. */
  private sheetHead(kicker: string, title: string, close: () => void): HTMLElement {
    const head = el('header', 'sh');
    head.append(el('div', 'sh-t', `<small>${kicker}</small><h2>${title}</h2>`));
    const x = button('✕', 'sh-x', close);
    x.setAttribute('aria-label', 'Fermer');
    head.append(x);
    return head;
  }

  /** Le contenu d'une feuille change : il entre en glissant. */
  private swap(body: HTMLElement): void {
    body.classList.remove('in');
    void body.offsetWidth;
    body.classList.add('in');
    body.parentElement?.scrollTo({ top: 0 });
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

  /** Les étoiles gagnées d'un niveau, toutes dorées (listes). */
  private starsRow(levelId: string): string {
    const n = this.progress.starCount(levelId);
    return `<span class="lv-stars" aria-label="${n} étoiles sur ${STAR_KINDS.length}">${STAR_KINDS.map((_, k) => `<i class="${k < n ? 'on' : ''}">★</i>`).join('')}</span>`;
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
      card.innerHTML = '<h2>Options</h2>';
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
      tools.append(
        button(`${icon('book')} Comment jouer`, 'small', () => this.help()),
        button('Éditeur de niveaux', 'small', () => (location.href = './editor.html')),
      );
      card.append(tools);
      const cloud = { on: icon('cloud') + ' Progression sauvegardée sur votre compte', syncing: icon('cloud') + ' Synchronisation de la progression…', off: icon('disk') + ' Progression sauvegardée sur cet appareil' }[this.progress.cloud];
      card.append(el('p', `hint small save-state ${this.progress.cloud}`, cloud));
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
   * Fiche d'un niveau : ses boulets, ses 5 étoiles (une ligne lisible chacune, avec le record),
   * l'équipement à emporter (nommé), et JOUER.
   */
  private levelCard(card: HTMLElement, lvl: LevelEntry, world: WorldDef, actions: MenuActions, refresh: () => void): void {
    const rec = this.progress.record(lvl.id);
    const def = lvl.load?.();
    const limit = def ? timeGoal(def) : 0;
    const st = this.progress.stars(lvl.id);
    const ids = bouletIdsOf(lvl);
    const got = this.progress.freedBoulets(lvl.id);
    const freed = ids.filter((id) => got.has(id)).length;
    const bronzeTime = medalTimes(limit)[2];
    const bronzeScore = medalScores(lvl.scoreGoal ?? 0)[2];
    const medal = (m: number) => (m ? `<i class="md ${MEDAL_CLASS[m]}" title="Médaille ${['', 'de bronze', 'd’argent', 'd’or'][m]}"></i>` : '');
    const right: Partial<Record<StarKind, string>> = {
      boulets: ids.length ? `<b>${freed}</b> / ${ids.length}` : '',
      score: rec ? `${medal(this.progress.scoreMedal(lvl.id))}record <b>${fmt(rec.bestScore)}</b>` : '',
      time: rec?.bestTime != null ? `${medal(this.progress.timeMedal(lvl.id))}record <b>${formatTime(rec.bestTime)}</b>` : '',
    };
    const goals: Record<StarKind, string> = {
      clear: 'Atteindre le portail',
      boulets: ids.length > 1 ? `Libérer les ${ids.length} boulets` : 'Libérer le boulet',
      score: `Score de ${fmt(bronzeScore)}`,
      perfect: 'Sans perdre de vie',
      time: `En moins de ${formatTime(bronzeTime, false)}`,
    };
    const portraits = ids.length ? `<div class="lc-who">${this.portraitRow(lvl, 40)}<span>${freed} / ${ids.length} libéré${freed > 1 ? 's' : ''}</span></div>` : '';
    card.insertAdjacentHTML(
      'beforeend',
      `${portraits}<ul class="lc-goals">${STAR_KINDS.map(
        (k) => `<li class="${st[k] ? 'on' : ''}"><i class="star">★</i><span>${goals[k]}</span>${right[k] ? `<em>${right[k]}</em>` : ''}</li>`,
      ).join('')}</ul>`,
    );

    // Équipement, une fois débloqué : le compagnon (dès un chevalier délivré), les boosts (après les premiers niveaux).
    const kit = el('div', 'lc-kit');
    const knight = knightById(this.progress.data.activeKnight);
    if (this.progress.data.knights.length) {
      kit.append(
        button(
          `${knight ? `<img src="${bouletIcon(34, 'happy', knight.color)}" alt="">` : '<span class="none-k">∅</span>'}<span>${knight ? knight.name : 'Seul'}</span>`,
          `lc-opt knight ${knight ? 'on' : ''}`,
          () => this.wardrobe(actions, 'knight', refresh),
        ),
      );
    }
    const owned = BOOSTS.some((b) => b.loadout && this.progress.boostCount(b.id) > 0);
    if (owned || this.completedCount() >= 3) {
      const loadout = this.progress.loadout();
      for (const b of BOOSTS.filter((x) => x.loadout)) {
        const count = this.progress.boostCount(b.id);
        const on = loadout.includes(b.id);
        kit.append(
          button(
            `<img src="${boostIcon(b.id, 34)}" alt=""><span>${BOOST_SHORT[b.id] ?? b.name} <em>${count ? `×${count}` : '+'}</em></span>`,
            `lc-opt ${on ? 'on' : ''} ${count ? '' : 'empty'}`,
            () => {
              if (!count) this.shop(refresh);
              else {
                this.progress.toggleLoadout(b.id);
                refresh();
              }
            },
          ),
        );
      }
    }
    if (kit.childElementCount) card.append(el('p', 'lc-label', 'Emporter'), kit);
    card.append(button('JOUER', 'lc-play', () => actions.play(lvl, world)));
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
