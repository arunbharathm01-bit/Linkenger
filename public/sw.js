// Minimal service worker so the app qualifies as installable. It does not
// cache responses; Firebase and the Vite build handle asset versioning.
self.addEventListener('install', () => self.skipWaiting());
self.addEventListener('activate', (event) => event.waitUntil(self.clients.claim()));
self.addEventListener('fetch', () => {});
