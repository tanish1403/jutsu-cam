import type { CapacitorConfig } from '@capacitor/cli';

const config: CapacitorConfig = {
  appId: 'com.jutsucam.app',
  appName: 'Jutsu Cam',
  webDir: 'dist',
  android: { allowMixedContent: false },
};

export default config;
