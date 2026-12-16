import { installErrorLog, logError } from './errorlog.js';
import { createRouter, navigate } from './router.js';
import { registerServiceWorker } from './sw-register.js';
import { createActiveStrip } from './active-strip.js';
import * as home from './views/home.js';
import * as cardioHome from './views/cardio-home.js';
import * as cardioExercises from './views/cardio-exercises.js';
import * as cardioExerciseNew from './views/cardio-exercise-new.js';
import * as cardioExerciseDetail from './views/cardio-exercise-detail.js';
import * as session from './views/session.js';
import * as sessionAdd from './views/session-add.js';
import * as finish from './views/finish.js';
import * as history from './views/history.js';
import * as historySession from './views/history-session.js';
import * as exercises from './views/exercises.js';
import * as exerciseNew from './views/exercise-new.js';
import * as exerciseDetail from './views/exercise-detail.js';
import * as settings from './views/settings.js';
import * as template from './views/template.js';
import * as templateAdd from './views/template-add.js';

installErrorLog();

// Knip-zoom blokkeres her fordi iOS Safari ignorerer user-scalable=no.
document.addEventListener('gesturestart', (event) => event.preventDefault());

// Interne lenker bytter skjerm med location.replace, så det ikke bygges historikk å sveipe tilbake i.
document.addEventListener('click', (event) => {
  const link = event.target.closest('a[href^="#"]');
  if (!link || event.defaultPrevented || event.metaKey || event.ctrlKey) return;
  event.preventDefault();
  navigate(link.getAttribute('href'));
});

const routes = [
  { pattern: '#/', view: home, tab: 'home' },
  { pattern: '#/cardio', view: cardioHome, tab: 'cardio-home' },
  { pattern: '#/cardio/exercises', view: cardioExercises, tab: 'cardio-exercises' },
  { pattern: '#/cardio/exercises/new', view: cardioExerciseNew, tab: 'cardio-exercises' },
  { pattern: '#/cardio/exercises/:id', view: cardioExerciseDetail, tab: 'cardio-exercises' },
  { pattern: '#/session', view: session, tab: null, sessionScreen: true },
  { pattern: '#/session/add', view: sessionAdd, tab: null, sessionScreen: true },
  { pattern: '#/session/finish', view: finish, tab: null, sessionScreen: true },
  { pattern: '#/history', view: history, tab: 'history' },
  { pattern: '#/history/:id', view: historySession, tab: 'history' },
  { pattern: '#/history/:id/add', view: sessionAdd, tab: 'history' },
  { pattern: '#/exercises', view: exercises, tab: 'exercises' },
  { pattern: '#/exercises/new', view: exerciseNew, tab: 'exercises' },
  { pattern: '#/exercises/:id', view: exerciseDetail, tab: 'exercises' },
  { pattern: '#/settings', view: settings, tab: 'settings' },
  { pattern: '#/templates/:id', view: template, tab: 'home' },
  { pattern: '#/templates/:id/add', view: templateAdd, tab: 'home' },
];

const viewRoot = document.getElementById('view');
const refreshActiveStrip = createActiveStrip(document.getElementById('active-strip'));
let currentRender = 0;
let cleanupView = null;

// Visningen tegnes i et løst element og settes inn bare hvis brukeren ikke har navigert videre i mellomtiden.
// render() kan returnere en opprydder (f.eks. for tidtakere) som kalles når skjermen forlates.
async function showRoute(route, params) {
  const renderId = ++currentRender;
  for (const link of document.querySelectorAll('.tabbar a')) {
    if (link.dataset.tab === route.tab) link.setAttribute('aria-current', 'page');
    else link.removeAttribute('aria-current');
  }
  refreshActiveStrip(Boolean(route.sessionScreen)).catch(logError);

  const container = document.createElement('div');
  let cleanup = null;
  try {
    cleanup = await route.view.render(container, params);
  } catch (error) {
    logError(error);
    container.innerHTML = '<h1>Noe gikk galt</h1><p class="muted">Se Innstillinger → Feillogg.</p>';
  }
  if (renderId !== currentRender) {
    if (typeof cleanup === 'function') cleanup();
    return;
  }
  if (cleanupView) cleanupView();
  cleanupView = typeof cleanup === 'function' ? cleanup : null;
  viewRoot.replaceChildren(container);
  window.scrollTo(0, 0);
}

createRouter(routes, showRoute).start();

navigator.storage?.persist?.().catch(logError);
registerServiceWorker().catch(logError);
