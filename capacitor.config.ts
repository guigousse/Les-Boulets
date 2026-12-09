import type { CapacitorConfig } from '@capacitor/cli';

/**
 * App iOS (TestFlight) : le jeu web compilé (dist/) est embarqué tel quel
 * dans une WebView plein écran.
 */
const config: CapacitorConfig = {
  appId: 'com.guigousse.lesboulets',
  appName: 'Les Boulets',
  webDir: 'dist',
  backgroundColor: '#120d0a',
  ios: {
    // Le jeu gère lui-même les zones sûres (encoche, barre d'accueil).
    contentInset: 'never',
    // Pas de rebond de la page : seul le menu défile, à l'intérieur.
    scrollEnabled: false,
    backgroundColor: '#120d0a',
  },
};

export default config;
