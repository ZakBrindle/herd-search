import { Capacitor } from '@capacitor/core';

export const isNativeApp = Capacitor.isNativePlatform();

const WEBSITE = 'https://www.herd-search.com';

/** Address for the API and for links people share. Inside the Android app the page itself is served from https://localhost. */
export const PUBLIC_ORIGIN = isNativeApp ? WEBSITE : window.location.origin;

export const PLAY_STORE_URL = 'https://play.google.com/store/apps/details?id=com.herdsearch.app';

/** Set by VITE_SUPPORT_EMAIL; vite.config.ts refuses to build without it. */
export const SUPPORT_EMAIL: string = import.meta.env.VITE_SUPPORT_EMAIL || '';
