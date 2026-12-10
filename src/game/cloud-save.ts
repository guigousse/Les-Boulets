/**
 * Sauvegarde en ligne, quand le jeu tourne dans une page publiée sur claude.ai :
 * la progression est recopiée dans un document privé du joueur (base de
 * l'artifact), puis fusionnée au chargement. Hors de claude.ai, ou sans
 * compte, le jeu garde simplement la sauvegarde locale.
 */
import type { Progress, SaveData } from './progress';

interface DocSnap {
  exists: boolean;
  data(): { json?: string } | undefined;
  metadata?: { fromCache?: boolean };
}
interface DocRef {
  get(): Promise<DocSnap>;
  set(value: unknown): Promise<void>;
}
interface Db {
  collection(path: string): { doc(id: string): DocRef };
}
interface UserApi {
  id(): Promise<string | null>;
}
interface Host {
  use(name: string): Promise<unknown>;
}

function timeout<T>(p: Promise<T>, ms: number): Promise<T | null> {
  return new Promise((resolve) => {
    const t = setTimeout(() => resolve(null), ms);
    p.then(
      (v) => {
        clearTimeout(t);
        resolve(v);
      },
      () => {
        clearTimeout(t);
        resolve(null);
      },
    );
  });
}

/** L'hôte claude.ai peut s'installer un peu après le chargement du script. */
async function findHost(): Promise<Host | null> {
  for (let i = 0; i < 25; i++) {
    const host = (window as unknown as { claude?: Host }).claude;
    if (host && typeof host.use === 'function') return host;
    await new Promise((r) => setTimeout(r, 200));
  }
  return null;
}

/** Branche la sauvegarde en ligne ; `refresh` redessine le menu après une fusion. */
export async function connectCloudSave(progress: Progress, refresh: () => void): Promise<void> {
  const host = await findHost();
  if (!host) return;
  progress.cloud = 'syncing';
  refresh();
  const [db, user] = (await Promise.all([timeout(host.use('db'), 70000), timeout(host.use('user'), 70000)])) as [Db | null, UserApi | null];
  const id = user ? await timeout(user.id(), 10000) : null;
  if (!db || !id) {
    progress.cloud = 'off';
    refresh();
    return;
  }
  const ref = db.collection(`data/users/${id}`).doc('save');

  // Lecture d'abord : on n'écrit jamais avant de savoir ce qui est déjà stocké.
  const snap = await timeout(ref.get(), 10000);
  if (!snap) {
    progress.cloud = 'off';
    refresh();
    return;
  }
  if (snap.exists) {
    try {
      const raw = snap.data()?.json;
      if (raw && progress.merge(JSON.parse(raw) as SaveData)) progress.claimRewards();
    } catch {
      // Copie illisible : la sauvegarde locale fait foi, elle sera réécrite.
    }
  }

  // Écritures : une à la fois, seulement quand la sauvegarde change.
  let last = snap.exists ? (snap.data()?.json ?? '') : '';
  let writing = false;
  let again = false;
  const push = async (): Promise<void> => {
    const json = JSON.stringify(progress.data);
    if (json === last) return;
    if (writing) {
      again = true;
      return;
    }
    writing = true;
    try {
      await ref.set({ json, at: Date.now() });
      last = json;
    } catch {
      // Écriture refusée ou hors ligne : on réessaiera au prochain enregistrement.
    }
    writing = false;
    if (again) {
      again = false;
      void push();
    }
  };
  progress.onSave = () => void push();
  progress.cloud = 'on';
  // Ne publie la copie fusionnée que si la lecture venait bien du serveur.
  if (!snap.metadata?.fromCache) void push();
  refresh();
}
