import type { CapacitorConfig } from '@capacitor/cli';

const config: CapacitorConfig = {
  appId: 'app.mesacamilla.tv',
  appName: 'La Mesa Camilla',
  webDir: 'dist',
  backgroundColor: '#3B2A20',
  plugins: {
    SystemBars: { hidden: true, style: 'DARK', initialViewportFitValueHint: 'cover' },
  },
};

export default config;
