import { getActiveSession, getSessionSets, finishSession, discardSession } from '../session-store.js';
import { summarizeSession } from '../session-summary.js';
import { formatDuration, formatNumber } from '../format.js';

export async function render(root) {
  const session = await getActiveSession();
  if (!session) {
    location.replace('#/');
    return;
  }
  const summary = summarizeSession(session, await getSessionSets(session.id));

  root.innerHTML = `
    <div class="page-header">
      <h1>Fullfør økt</h1>
      <a class="button" href="#/session">Tilbake</a>
    </div>
    <div class="stats">
      <div class="card stat"><span class="muted">Varighet</span><strong>${formatDuration(summary.durationMs)}</strong></div>
      <div class="card stat"><span class="muted">Sett</span><strong>${summary.setCount}</strong></div>
      <div class="card stat"><span class="muted">Øvelser</span><strong>${summary.exerciseCount}</strong></div>
      <div class="card stat"><span class="muted">Volum</span><strong>${formatNumber(summary.volumeKg, 1)} kg</strong></div>
    </div>
    ${summary.uncompletedCount ? `<p class="muted">${summary.uncompletedCount} sett er ikke huket av og blir fjernet.</p>` : ''}
    ${summary.setCount
      ? '<button type="button" class="button button-primary" id="finish">Fullfør økt</button>'
      : `<p class="muted">Ingen sett er huket av.</p>
         <button type="button" class="button button-danger wide" id="discard">Forkast økt</button>`}
  `;

  root.querySelector('#finish')?.addEventListener('click', async (event) => {
    event.target.disabled = true;
    await finishSession(session);
    location.hash = '#/';
  });
  root.querySelector('#discard')?.addEventListener('click', async () => {
    if (!confirm('Forkaste hele økta?')) return;
    await discardSession(session);
    location.hash = '#/';
  });
}
