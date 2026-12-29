import type { CapacitorConfig } from '@capacitor/cli';

const config: CapacitorConfig = {
    appId: 'com.herdsearch.app',
    appName: 'Herd Search',
    webDir: 'dist',
    backgroundColor: '#0a0a0a',
    plugins: {
        SystemBars: { style: 'DARK' },
        FirebaseAuthentication: { skipNativeAuth: true, providers: ['google.com'] },
    },
};

export default config;
