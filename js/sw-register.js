import { VERSION } from './version.js';

// Versjonen i URL-en gjør at en ny version.js gir en ny service worker.
export async function registerServiceWorker() {
  if (!('serviceWorker' in navigator)) return;

  const banner = document.getElementById('update-banner');
  const button = document.getElementById('update-button');
  let userAcceptedUpdate = false;

  const registration = await navigator.serviceWorker.register(`sw.js?v=${VERSION}`, { scope: './' });

  function showBanner(worker) {
    banner.hidden = false;
    button.onclick = () => {
      userAcceptedUpdate = true;
      worker.postMessage({ type: 'SKIP_WAITING' });
    };
  }

  if (registration.waiting && navigator.serviceWorker.controller) {
    showBanner(registration.waiting);
  }

  registration.addEventListener('updatefound', () => {
    const worker = registration.installing;
    worker?.addEventListener('statechange', () => {
      if (worker.state === 'installed' && navigator.serviceWorker.controller) {
        showBanner(worker);
      }
    });
  });

  navigator.serviceWorker.addEventListener('controllerchange', () => {
    if (userAcceptedUpdate) location.reload();
  });

  // iOS sjekker sjelden etter oppdateringer i installerte apper.
  document.addEventListener('visibilitychange', () => {
    if (document.visibilityState === 'visible') registration.update().catch(() => {});
  });
}
