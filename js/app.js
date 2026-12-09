import { installErrorLog, logError } from './errorlog.js';
import { createRouter } from './router.js';
import { registerServiceWorker } from './sw-register.js';
import * as home from './views/home.js';
import * as session from './views/session.js';
import * as finish from './views/finish.js';
import * as history from './views/history.js';
import * as exercises from './views/exercises.js';
import * as exerciseDetail from './views/exercise-detail.js';
import * as settings from './views/settings.js';

installErrorLog();

const routes = [
  { pattern: '#/', view: home, tab: 'home' },
  { pattern: '#/session', view: session, tab: null },
  { pattern: '#/session/finish', view: finish, tab: null },
  { pattern: '#/history', view: history, tab: 'history' },
  { pattern: '#/exercises', view: exercises, tab: 'exercises' },
  { pattern: '#/exercises/:id', view: exerciseDetail, tab: 'exercises' },
  { pattern: '#/settings', view: settings, tab: 'settings' },
];

const viewRoot = document.getElementById('view');

function showRoute(route, params) {
  for (const link of document.querySelectorAll('.tabbar a')) {
    if (link.dataset.tab === route.tab) link.setAttribute('aria-current', 'page');
    else link.removeAttribute('aria-current');
  }
  window.scrollTo(0, 0);
  try {
    route.view.render(viewRoot, params);
  } catch (error) {
    logError(error);
    viewRoot.innerHTML = '<h1>Noe gikk galt</h1><p class="muted">Se Innstillinger → Feillogg.</p>';
  }
}

createRouter(routes, showRoute).start();

navigator.storage?.persist?.().catch(logError);
registerServiceWorker().catch(logError);
