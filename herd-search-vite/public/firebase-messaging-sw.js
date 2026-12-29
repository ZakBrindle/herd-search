/* global importScripts, firebase, clients */
importScripts('https://www.gstatic.com/firebasejs/10.14.1/firebase-app-compat.js');
importScripts('https://www.gstatic.com/firebasejs/10.14.1/firebase-messaging-compat.js');

const firebaseConfig = {
    apiKey: "AIzaSyCHt8Z9MuDRK8KYkvcjfi4bvB8LVNZGqkk",
    authDomain: "herd-search-9a7c0.firebaseapp.com",
    projectId: "herd-search-9a7c0",
    storageBucket: "herd-search-9a7c0.appspot.com",
    messagingSenderId: "1071121982465",
    appId: "1:1071121982465:web:bca3e0808e0834e98e8c00",
};

firebase.initializeApp(firebaseConfig);
const messaging = firebase.messaging();

// Handle data-only background pushes without duplicating standard FCM notification payloads
messaging.onBackgroundMessage((payload) => {
    if (payload.notification) {
        // FCM automatically renders payloads that contain a `notification` block in the background
        return;
    }

    const title = payload.data?.title || 'Herd Search';
    const options = {
        body: payload.data?.body || '',
        icon: '/logo-main.png',
        badge: '/logo-main.png',
        tag: payload.data?.tag || payload.data?.type || 'herd-search',
        data: {
            url: payload.data?.url || '/',
            type: payload.data?.type || 'general',
        },
    };

    self.registration.showNotification(title, options);
});

// Focus existing installed PWA window or open target URL when a notification is tapped
self.addEventListener('notificationclick', (event) => {
    event.notification.close();
    const targetUrl =
        event.notification?.data?.FCM_MSG?.data?.url ||
        event.notification?.data?.url ||
        '/';

    event.waitUntil(
        clients.matchAll({ type: 'window', includeUncontrolled: true }).then((windowClients) => {
            for (const client of windowClients) {
                if ('focus' in client) {
                    client.focus();
                    if ('navigate' in client && targetUrl && targetUrl !== '/') {
                        client.navigate(targetUrl).catch(() => {});
                    }
                    return;
                }
            }
            if (clients.openWindow) {
                return clients.openWindow(targetUrl);
            }
        })
    );
});
