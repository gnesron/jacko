import { getActiveSession, startSession, discardSession } from '../session-store.js';
import { mountSessionEditor } from '../session-editor.js';
import { mountCardioEditor } from '../cardio-editor.js';
import { formatDuration } from '../format.js';
import { escapeHtml } from '../html.js';
import { navigate } from '../router.js';

export async function render(root) {
  const session = await getActiveSession();
  if (!session) {
    root.innerHTML = `
      <h1>Ingen aktiv økt</h1>
      <button type="button" class="button button-primary" id="start">Start tom økt</button>
    `;
    root.querySelector('#start').addEventListener('click', async () => {
      await startSession();
      navigate('#/session');
    });
    return undefined;
  }

  const isCardio = session.category === 'cardio';
  root.innerHTML = `
    <div class="page-header">
      <div>
        <h1 class="session-title">${escapeHtml(session.name)}</h1>
        <div class="muted elapsed"></div>
      </div>
      <a class="button button-accent" href="#/session/finish">Fullfør</a>
    </div>
    <div class="cards"></div>
    ${isCardio ? '' : '<a class="button wide" href="#/session/add">+ Øvelse</a>'}
    <button type="button" class="button-quiet danger wide" id="discard">Forkast økt</button>
  `;

  const mount = isCardio ? mountCardioEditor : mountSessionEditor;
  const cleanupEditor = await mount(root.querySelector('.cards'), session);

  root.querySelector('#discard').addEventListener('click', async () => {
    if (!confirm(`Forkaste hele økta? Alle ${isCardio ? 'drag' : 'sett'} i den blir slettet.`)) return;
    await discardSession(session);
    navigate(isCardio ? '#/cardio' : '#/');
  });

  const elapsedEl = root.querySelector('.elapsed');
  const tick = () => { elapsedEl.textContent = formatDuration(Date.now() - new Date(session.startedAt)); };
  tick();
  const timer = setInterval(tick, 1000);

  return () => {
    clearInterval(timer);
    cleanupEditor();
  };
}
