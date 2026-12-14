/**
 * Écrans DOM : lancement (logo) posé sur le panorama de l'aventure (Repaire et ères, portails),
 * liste des niveaux d'une ère et fiche de niveau (feuille du bas), boutique, vestiaire, talents, réglages,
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
const BOOST_SHORT: Partial<Record<BoostId, string>> = { shield: 'Bouclier', magnet: 'Aimant', cannon: 'Canon', extraBall: 'Renfort' };
/** Une phrase par boost, pour la boutique. */
const BOOST_PITCH: Record<BoostId, string> = {
  shield: 'Sauve le boulet une fois.',
  magnet: 'Attire les pièces toute la partie.',
  cannon: 'Récupère le boulet : visez, tirez.',
  extraBall: 'Une bille de plus quand tout est perdu.',
};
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
  /** Lancement : le logo du jeu posé sur la salle où l'on reprend l'aventure. */
  home(actions: MenuActions): void {
    this.adventure(actions, { home: true });
  }

  /**
   * Le panorama de l'aventure : le Repaire puis les cinq ères, qu'on fait
   * défiler du doigt ; toucher un portail ouvre la liste des niveaux de l'ère.
   * `home` : le logo du jeu le recouvre (lancement) ; `world` : le lieu de départ ;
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
    // En haut : les réglages à gauche, les pièces (et la boutique) à droite.
    const top = el('header', 'adv-top');
    const gear = button(icon('gear'), 'adv-round', () => this.settings(actions));
    gear.setAttribute('aria-label', 'Réglages');
    top.append(gear, this.walletButton(actions));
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

    // Le lancement : le logo du jeu sur la salle ; un toucher et on y est.
    const veil = el('div', 'splash');
    veil.innerHTML = `<h1 class="logo" aria-label="Les Boulets"><span class="les">Les</span><span class="bou">B<img src="${bouletIcon(160, 'happy')}" alt="">ulets</span><small>La vengeance du Rasé</small></h1><p class="tap">Touchez pour jouer</p>`;
    veil.addEventListener('click', () => showHome(false));

    const showHome = (on: boolean) => {
      veil.classList.toggle('gone', !on);
      this.root.classList.toggle('splashing', on);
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
    const { body, close } = this.bottomSheet();
    body.append(this.sheetHead('Réglages', 'Comment jouer', close));
    body.append(
      el(
        'div',
        'sh-text',
        `<p><b>Flippers</b> : touchez la moitié gauche ou droite de l’écran.</p>
        <p><b>Secousse</b> : le bouton du bas bouscule la table quand le boulet est coincé.</p>
        <p><b>But</b> : monter de salle en salle jusqu’au portail en libérant les boulets en cage. Chaque boulet libéré donne une bille de plus.</p>
        <p><b>Étoiles</b> : 5 par niveau. Elles débloquent des talents et rapportent des pièces.</p>
        <p><b>Chevaliers</b> : chaque boss en libère un, qui vous accompagne avec son pouvoir.</p>`,
      ),
    );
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
    const { body, close } = this.bottomSheet();
    const stars = this.progress.totalStars();
    const next = TALENTS.find((t) => t.stars > stars);
    const prev = [...TALENTS].reverse().find((t) => t.stars <= stars)?.stars ?? 0;
    const pct = next ? ((stars - prev) / (next.stars - prev)) * 100 : 100;
    body.append(this.sheetHead(`<i class="star">★</i> ${stars} / ${this.progress.plannedStars()} étoiles`, 'Talents', close));
    if (next) body.append(el('div', 'sh-goal', `<span>Encore <b>${next.stars - stars} ★</b> pour <b>${next.name}</b></span><span class="bar"><i style="width:${pct}%"></i></span>`));
    const list = el('div', 'sh-list');
    for (const t of TALENTS) {
      const on = stars >= t.stars;
      list.append(el('div', `sh-item ${on ? 'on' : 'locked'}`, `<span class="ic">${icon(on ? t.icon : 'lock')}</span><div><b>${t.name}</b><p>${t.description}</p></div><span class="tag">★ ${t.stars}</span>`));
    }
    const star = skinById('cosmic');
    if (star) {
      const on = stars >= this.progress.plannedStars();
      list.append(
        el(
          'div',
          `sh-item ${on ? 'on' : 'locked'}`,
          `<span class="ic"><img src="${bouletPortrait(32, star.look, { silhouette: !on, mood: 'happy' })}" alt=""></span><div><b>${star.name}</b><p>L’apparence ultime.</p></div><span class="tag">★ ${this.progress.plannedStars()}</span>`,
        ),
      );
    }
    body.append(list);
  }

  // ————————————————————————————————————— Vestiaire
  /** Vestiaire : l'apparence du boulet et le chevalier compagnon (les achats se font à la boutique). */
  wardrobe(actions: MenuActions, tab: 'skin' | 'knight' = 'skin', onClose?: () => void): void {
    const { body, close } = this.bottomSheet(onClose);
    const render = (t: 'skin' | 'knight') => {
      body.innerHTML = '';
      body.append(this.sheetHead('Le Repaire', 'Vestiaire', close));
      body.append(this.tabs([['skin', 'Apparence'], ['knight', 'Chevalier']], t, render));
      body.append(t === 'skin' ? this.skinPicker(() => render('skin')) : this.knightPicker(() => render('knight')));
    };
    render(tab);
  }

  /** Onglets d'une feuille. */
  private tabs<T extends string>(items: [T, string][], on: T, pick: (t: T) => void): HTMLElement {
    const row = el('div', 'sh-tabs');
    for (const [id, label] of items) row.append(button(label, `sh-tab ${id === on ? 'on' : ''}`, () => id !== on && pick(id)));
    return row;
  }

  private skinPicker(refresh: () => void): HTMLElement {
    const wrap = el('div', 'skin-wrap');
    const all = this.progress.skins();
    const active = this.progress.activeSkin()?.id ?? null;
    const grid = el('div', 'skin-grid');
    grid.append(
      button(`<img src="${bouletIcon(52, 'happy')}" alt=""><span>Classique</span>`, `sh-skin ${active === null ? 'on' : ''}`, () => {
        this.progress.setSkin(null);
        refresh();
      }),
    );
    // Les apparences gagnées (étoiles, chevaliers) et celles achetées ; les trophées à venir, en silhouette.
    for (const k of all.filter((x) => x.owned || x.skin.source.kind !== 'shop')) grid.append(this.skinButton(k, active, refresh));
    wrap.append(grid);
    const forSale = all.filter((x) => !x.owned && x.skin.source.kind === 'shop').length;
    if (forSale) wrap.append(button(`<i class="coin"></i> ${forSale} apparence${forSale > 1 ? 's' : ''} à la boutique ›`, 'sh-link', () => this.shop(refresh, 'skins')));
    return wrap;
  }

  private skinButton(k: ReturnType<Progress['skins']>[number], active: string | null, refresh: () => void): HTMLButtonElement {
    const b = button(
      `<img src="${bouletPortrait(52, k.skin.look, { silhouette: !k.owned, mood: k.owned ? 'happy' : 'idle' })}" alt=""><span>${k.owned ? k.skin.name : '???'}</span>`,
      `sh-skin ${active === k.skin.id ? 'on' : ''} ${k.owned ? '' : 'locked'}`,
      () => {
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
        `Les boulets libérés les entraînent : <span class="troop"><img src="${bouletIcon(18, 'happy')}" alt=""> <b>${troop}</b> disponible${troop > 1 ? 's' : ''}</span>`,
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

  /** Porte-monnaie : le solde, et « + » qui ouvre la boutique. */
  private walletButton(_actions: MenuActions): HTMLButtonElement {
    const b = button(`<i class="coin"></i><b>${fmt(this.progress.coins)}</b><span class="plus">+</span>`, 'adv-wallet wallet', () => this.shop());
    b.setAttribute('aria-label', 'Boutique');
    return b;
  }

  private refreshWallets(): void {
    for (const b of this.root.querySelectorAll('.wallet b')) b.textContent = fmt(this.progress.coins);
  }

  // ————————————————————————————————————— Boutique
  /** Boutique : les boosts et les apparences rares, payés avec les pièces ramassées dans les niveaux. */
  shop(onClose?: () => void, tab: 'boosts' | 'skins' = 'boosts'): void {
    const { body, close } = this.bottomSheet(onClose);
    const discount = this.progress.hasTalent('discount');
    const deny = (b: HTMLElement) => {
      b.classList.add('shake');
      window.setTimeout(() => b.classList.remove('shake'), 400);
    };
    const render = (t: 'boosts' | 'skins') => {
      body.innerHTML = '';
      body.append(this.sheetHead(`<i class="coin"></i> <span class="wallet"><b>${fmt(this.progress.coins)}</b></span> pièces${discount ? ' · −20 %' : ''}`, 'Boutique', close));
      body.append(this.tabs([['boosts', 'Boosts'], ['skins', 'Apparences']], t, render));
      const grid = el('div', 'shop-grid');
      if (t === 'boosts') {
        for (const b of BOOSTS) {
          const n = this.progress.boostCount(b.id);
          const price = this.progress.price(b.id);
          const item = el('div', 'shop-card', `${n ? `<span class="own">×${n}</span>` : ''}<img src="${boostIcon(b.id, 40)}" alt=""><b>${BOOST_SHORT[b.id] ?? b.name}</b><p>${BOOST_PITCH[b.id]}</p>`);
          const buy = button(`<i class="coin"></i>${price}`, `sh-buy ${this.progress.coins >= price ? '' : 'poor'}`, () => {
            if (!this.progress.buy(b.id)) return deny(buy);
            this.refreshWallets();
            render(t);
          });
          item.append(buy);
          grid.append(item);
        }
        body.append(grid, el('p', 'sh-note', 'Un boost sert une fois par niveau. Le renfort est proposé quand tout est perdu.'));
        return;
      }
      for (const k of this.progress.skins().filter((x) => x.skin.source.kind === 'shop')) {
        const item = el('div', 'shop-card', `<img class="sk" src="${bouletPortrait(56, k.skin.look, { mood: 'happy' })}" alt=""><b>${k.skin.name}</b>`);
        if (k.owned) {
          const on = this.progress.activeSkin()?.id === k.skin.id;
          item.append(
            button(on ? 'Porté' : 'Porter', `sh-buy owned ${on ? 'on' : ''}`, () => {
              this.progress.setSkin(k.skin.id);
              render(t);
            }),
          );
        } else {
          const price = this.progress.skinPrice(k.skin.id);
          const buy = button(`<i class="coin"></i>${fmt(price)}`, `sh-buy ${this.progress.coins >= price ? '' : 'poor'}`, () => {
            if (!this.progress.buySkin(k.skin.id)) return deny(buy);
            this.refreshWallets();
            render(t);
          });
          item.append(buy);
        }
        grid.append(item);
      }
      body.append(grid);
    };
    render(tab);
  }

  /** Réglages : musique, effets sonores, vibrations ; comment jouer. */
  settings(actions: MenuActions): void {
    const { body, close } = this.bottomSheet();
    const render = () => {
      body.innerHTML = '';
      body.append(this.sheetHead('Les Boulets', 'Réglages', close));
      const list = el('div', 'sh-list');
      const row = (ic: Parameters<typeof icon>[0], label: string, on: boolean, flip: () => void) => {
        const r = button(`<span class="ic">${icon(ic)}</span><b>${label}</b><i class="switch ${on ? 'on' : ''}"><b></b></i>`, `sh-row ${on ? 'on' : ''}`, () => {
          flip();
          actions.applySettings();
          render();
        });
        r.setAttribute('role', 'switch');
        r.setAttribute('aria-checked', String(on));
        list.append(r);
      };
      const p = this.progress;
      row('note', 'Musique', !p.musicOff, () => p.setPref('musicOff', !p.musicOff));
      row('sound', 'Effets sonores', !p.data.muted, () => p.setPref('muted', !p.data.muted));
      row('vibrate', 'Vibrations', !p.data.hapticsOff, () => p.setPref('hapticsOff', !p.data.hapticsOff));
      list.append(button(`<span class="ic">${icon('book')}</span><b>Comment jouer</b><span class="more">›</span>`, 'sh-row', () => this.help()));
      // L'éditeur de niveaux ne sert qu'au développement.
      if (import.meta.env.DEV) list.append(button(`<span class="ic">${icon('build')}</span><b>Éditeur de niveaux</b><span class="more">›</span>`, 'sh-row', () => (location.href = './editor.html')));
      body.append(list);
      const cloud = { on: 'Progression sauvegardée sur votre compte', syncing: 'Synchronisation de la progression…', off: 'Progression sauvegardée sur cet appareil' }[this.progress.cloud];
      body.append(el('p', `sh-note ${this.progress.cloud}`, `${icon(this.progress.cloud === 'off' ? 'disk' : 'cloud')} ${cloud}`));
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
