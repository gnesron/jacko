import { getSession, discardSession, removeUncompletedSets } from '../session-store.js';
import { mountSessionEditor } from '../session-editor.js';
import { mountCardioEditor } from '../cardio-editor.js';
import { sessionHref, addExerciseHref } from '../session-links.js';
import { formatDate, formatDuration } from '../format.js';
import { escapeHtml } from '../html.js';
import { navigate } from '../router.js';
import { logError } from '../errorlog.js';

export async function render(root, params) {
  const session = await getSession(params.id);
  if (!session?.finishedAt) {
    root.innerHTML = '<h1>Fant ikke økta</h1><a class="button" href="#/history">Til historikk</a>';
    return undefined;
  }
  const time = new Intl.DateTimeFormat('nb-NO', { hour: '2-digit', minute: '2-digit' }).format(new Date(session.startedAt));

  root.innerHTML = `
    <div class="page-header">
      <a class="button" href="#/history">‹ Historikk</a>
    </div>
    <h1 class="session-title">${escapeHtml(session.name)}</h1>
    <p class="muted"><span class="capitalize">${formatDate(session.startedAt)}</span> kl. ${time}
      · ${formatDuration(new Date(session.finishedAt) - new Date(session.startedAt))}</p>
    <div class="cards"></div>
    ${session.category === 'cardio' ? '' : `<a class="button wide" href="${addExerciseHref(session)}">+ Øvelse</a>`}
    <button type="button" class="button-quiet danger wide" id="delete-session">Slett økt</button>
  `;

  const mount = session.category === 'cardio' ? mountCardioEditor : mountSessionEditor;
  const cleanupEditor = await mount(root.querySelector('.cards'), session);

  root.querySelector('#delete-session').addEventListener('click', async () => {
    if (!confirm('Slette hele økta? Alle sett i den blir slettet, og det kan ikke angres.')) return;
    await discardSession(session);
    navigate('#/history');
  });

  return () => {
    cleanupEditor();
    // Opprydderen kjøres etter at neste skjerm er valgt; bli værende i økta (f.eks. velgeren) beholder settene.
    if (!location.hash.startsWith(sessionHref(session))) removeUncompletedSets(session).catch(logError);
  };
}
