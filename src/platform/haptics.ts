/**
 * Retour haptique. Sur iPhone, `navigator.vibrate` n'existe pas : on passe par
 * le moteur Taptic via le greffon Capacitor ; dans un navigateur Android on
 * retombe sur la vibration web. La durée demandée choisit l'intensité.
 */
import { Capacitor } from '@capacitor/core';
import { Haptics, ImpactStyle, NotificationType } from '@capacitor/haptics';

const native = Capacitor.isNativePlatform();
let last = 0;
/** Instants (ms) des impacts de la secousse. */
const RUMBLE_STEPS = [0, 55, 110, 170, 240, 320, 410];

export const haptics = {
  enabled: true,

  /** Impact bref : ≤ 12 ms léger, ≤ 40 ms moyen, au-delà fort. */
  pulse(ms: number): void {
    if (!this.enabled) return;
    const now = performance.now();
    // Le moteur sature si on l'appelle à chaque contact : un impact toutes les 35 ms au plus.
    if (now - last < 35) return;
    last = now;
    if (native) {
      const style = ms <= 12 ? ImpactStyle.Light : ms <= 40 ? ImpactStyle.Medium : ImpactStyle.Heavy;
      void Haptics.impact({ style }).catch(() => {});
    } else {
      navigator.vibrate?.(ms);
    }
  },

  /**
   * Secousse : vibration forte, longue et saccadée (une rafale d'impacts
   * lourds sur ~0,4 s, de plus en plus espacés).
   */
  rumble(): void {
    if (!this.enabled) return;
    last = performance.now() + RUMBLE_STEPS[RUMBLE_STEPS.length - 1]!;
    if (native) {
      for (const at of RUMBLE_STEPS) {
        window.setTimeout(() => void Haptics.impact({ style: ImpactStyle.Heavy }).catch(() => {}), at);
      }
    } else {
      navigator.vibrate?.([70, 30, 70, 40, 60, 50, 90]);
    }
  },

  /** Évènement marquant (niveau gagné, balle perdue). */
  notify(kind: 'success' | 'warning' | 'error'): void {
    if (!this.enabled) return;
    if (native) {
      const type =
        kind === 'success' ? NotificationType.Success : kind === 'warning' ? NotificationType.Warning : NotificationType.Error;
      void Haptics.notification({ type }).catch(() => {});
    } else {
      navigator.vibrate?.(kind === 'success' ? [20, 60, 20] : 60);
    }
  },
};
