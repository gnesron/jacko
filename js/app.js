import { installErrorLog, logError } from './errorlog.js';
import { createRouter } from './router.js';
import { registerServiceWorker } from './sw-register.js';
import * as home from './views/home.js';
import * as session from './views/session.js';
import * as finish from './views/finish.js';
import * as history from './views/history.js';
import * as exercises from './views/exercises.js';
import * as exerciseNew from './views/exercise-new.js';
import * as exerciseDetail from './views/exercise-detail.js';
import * as settings from './views/settings.js';

installErrorLog();

const routes = [
  { pattern: '#/', view: home, tab: 'home' },
  { pattern: '#/session', view: session, tab: null },
  { pattern: '#/session/finish', view: finish, tab: null },
  { pattern: '#/history', view: history, tab: 'history' },
  { pattern: '#/exercises', view: exercises, tab: 'exercises' },
  { pattern: '#/exercises/new', view: exerciseNew, tab: 'exercises' },
  { pattern: '#/exercises/:id', view: exerciseDetail, tab: 'exercises' },
  { pattern: '#/settings', view: settings, tab: 'settings' },
];

const viewRoot = document.getElementById('view');
let currentRender = 0;

// Visningen tegnes i et løst element og settes inn bare hvis brukeren ikke har navigert videre i mellomtiden.
async function showRoute(route, params) {
  const renderId = ++currentRender;
  for (const link of document.querySelectorAll('.tabbar a')) {
    if (link.dataset.tab === route.tab) link.setAttribute('aria-current', 'page');
    else link.removeAttribute('aria-current');
  }
  const container = document.createElement('div');
  try {
    await route.view.render(container, params);
  } catch (error) {
    logError(error);
    container.innerHTML = '<h1>Noe gikk galt</h1><p class="muted">Se Innstillinger → Feillogg.</p>';
  }
  if (renderId !== currentRender) return;
  viewRoot.replaceChildren(container);
  window.scrollTo(0, 0);
}

createRouter(routes, showRoute).start();

navigator.storage?.persist?.().catch(logError);
registerServiceWorker().catch(logError);
