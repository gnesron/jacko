const VERSION = new URL(self.location).searchParams.get('v') || 'dev';
const CACHE_NAME = `treningslogg-v${VERSION}`;

const APP_FILES = [
  './',
  'index.html',
  'manifest.json',
  'css/app.css',
  'js/app.js',
  'js/version.js',
  'js/router.js',
  'js/errorlog.js',
  'js/sw-register.js',
  'js/db.js',
  'js/migrations.js',
  'js/upgrade.js',
  'js/html.js',
  'js/exercise-store.js',
  'js/session-store.js',
  'js/session-editor.js',
  'js/session-links.js',
  'js/template-store.js',
  'js/session-summary.js',
  'js/progress.js',
  'js/format.js',
  'js/backup.js',
  'js/import.js',
  'js/chart.js',
  'js/swipe.js',
  'js/active-strip.js',
  'js/views/home.js',
  'js/views/cardio-home.js',
  'js/views/cardio-exercises.js',
  'js/views/cardio-exercise-new.js',
  'js/views/cardio-exercise-detail.js',
  'js/cardio-plan.js',
  'js/hr-settings.js',
  'js/icons.js',
  'js/cardio-summary.js',
  'js/cardio-editor.js',
  'js/views/cardio-finish.js',
  'js/views/session.js',
  'js/views/session-add.js',
  'js/views/finish.js',
  'js/views/history.js',
  'js/views/history-session.js',
  'js/views/exercises.js',
  'js/views/exercise-new.js',
  'js/views/exercise-detail.js',
  'js/views/settings.js',
  'js/views/template.js',
  'js/views/template-add.js',
  'fonts/jolly-lodger-latin.woff2',
  'icons/icon-180.png',
  'icons/icon-192.png',
  'icons/icon-512.png',
];

self.addEventListener('install', (event) => {
  event.waitUntil(
    caches.open(CACHE_NAME).then((cache) =>
      // cache: 'reload' hindrer at HTTP-cachen gir oss gamle filer.
      cache.addAll(APP_FILES.map((file) => new Request(file, { cache: 'reload' }))),
    ),
  );
});

self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches.keys()
      .then((keys) => Promise.all(keys.filter((key) => key !== CACHE_NAME).map((key) => caches.delete(key))))
      .then(() => self.clients.claim()),
  );
});

self.addEventListener('message', (event) => {
  if (event.data?.type === 'SKIP_WAITING') self.skipWaiting();
});

self.addEventListener('fetch', (event) => {
  const { request } = event;
  if (request.method !== 'GET' || new URL(request.url).origin !== self.location.origin) return;

  event.respondWith((async () => {
    const cache = await caches.open(CACHE_NAME);
    // version.js hentes fra nettet først, ellers ville appen aldri oppdaget en ny versjon.
    if (new URL(request.url).pathname.endsWith('/js/version.js')) {
      try {
        return await fetch(request, { cache: 'no-store' });
      } catch {
        return (await cache.match(request, { ignoreSearch: true })) || Response.error();
      }
    }
    if (request.mode === 'navigate') {
      const shell = await cache.match('index.html');
      if (shell) return shell;
    }
    const cached = await cache.match(request, { ignoreSearch: true });
    return cached || fetch(request);
  })());
});
