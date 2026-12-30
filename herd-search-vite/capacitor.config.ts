import type { CapacitorConfig } from '@capacitor/cli';

const config: CapacitorConfig = {
    appId: 'com.herdsearch.app',
    appName: 'Herd Search',
    webDir: 'dist',
    backgroundColor: '#0a0a0a',
    android: {
        // Everything except @capacitor/geolocation, which only the iPhone app needs (see src/utils/iosLocation.ts)
        includePlugins: ['@capacitor-firebase/authentication', '@capacitor-firebase/messaging', '@capacitor/app', '@capgo/native-purchases'],
    },
    plugins: {
        SystemBars: { style: 'DARK' },
        FirebaseAuthentication: { skipNativeAuth: true, providers: ['google.com', 'apple.com'] },
        // iPhone only: alerts that arrive while the app is open are shown by the app itself, as on Android
        FirebaseMessaging: { presentationOptions: [] },
        // A purchase is only finished once our server has granted it, or a paid plan could be lost
        NativePurchases: { autoFinishTransactions: false },
    },
    experimental: {
        ios: {
            spm: {
                swiftToolsVersion: '6.1',
                // Leaves out the Facebook login code that the plugin adds by default
                packageTraits: { '@capacitor-firebase/authentication': ['Google'] },
                packageOptions: {
                    '@capacitor-firebase/authentication': { symlink: true },
                    '@capacitor-firebase/messaging': { symlink: true },
                },
            },
        },
    },
};

export default config;
