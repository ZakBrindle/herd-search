import { Geolocation } from '@capacitor/geolocation';
import { isIosApp } from './platform';

const PERMISSION_DENIED = 1, POSITION_UNAVAILABLE = 2;

/**
 * Inside an iPhone app the page's own location request asks a second time, as "localhost". This sends the same request
 * to the phone instead, so people see one question, with our reason for asking. Nothing changes on Android or the web.
 */
if (isIosApp) {
    const getCurrentPosition: Navigator['geolocation']['getCurrentPosition'] = (onFound, onError, options) => {
        Geolocation.getCurrentPosition(options)
            .then((position) => onFound(position as unknown as GeolocationPosition))
            .catch(async (err: Error) => {
                const allowed = await Geolocation.checkPermissions().then((p) => p.location === 'granted', () => false);
                onError?.({
                    code: allowed ? POSITION_UNAVAILABLE : PERMISSION_DENIED,
                    message: err.message,
                } as GeolocationPositionError);
            });
    };
    Object.defineProperty(navigator, 'geolocation', { configurable: true, value: { getCurrentPosition } });
}
