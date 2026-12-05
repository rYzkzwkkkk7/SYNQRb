import type { CapacitorConfig } from '@capacitor/cli';

const config: CapacitorConfig = {
  appId: 'ru.synqr.app',
  appName: 'SYNQR',
  webDir: 'dist',
  server: {
    url: 'https://synqr.ru',
    cleartext: false,
    androidScheme: 'https',
  },
  android: {
    allowMixedContent: false,
  },
};

export default config;
