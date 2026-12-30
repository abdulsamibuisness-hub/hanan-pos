import type { CapacitorConfig } from '@capacitor/cli'

const config: CapacitorConfig = {
  appId: 'com.hanancrockery.pos',
  appName: 'Hanan POS',
  webDir: 'dist',
  server: {
    url: 'https://hanan-pos-405037770064.asia-east1.run.app',
    errorPath: 'offline.html',
    androidScheme: 'https',
    cleartext: true,
  },
  android: {
    allowMixedContent: true,
  },
  plugins: {
    FirebaseAuthentication: {
      skipNativeAuth: true,
      providers: ['google.com'],
    },
  },
}

export default config
