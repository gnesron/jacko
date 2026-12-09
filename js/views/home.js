import { getActiveSession, getLastFinishedSession, getSessionSets, startSession } from '../session-store.js';
import { summarizeSession } from '../session-summary.js';
import { formatDate, formatDuration, formatNumber } from '../format.js';
import { escapeHtml } from '../html.js';
import { navigate } from '../router.js';

async function renderLastSession() {
  const last = await getLastFinishedSession();
  if (!last) return '<p class="muted">Ingen økter ennå.</p>';
  const summary = summarizeSession(last, await getSessionSets(last.id));
  return `
    <div class="card">
      <div><strong>${escapeHtml(last.name)}</strong> · <span class="capitalize">${formatDate(last.startedAt)}</span></div>
      <div class="muted">
        ${formatDuration(summary.durationMs)} · ${summary.setCount} sett · ${formatNumber(summary.volumeKg, 1)} kg
      </div>
    </div>
  `;
}

export async function render(root) {
  const active = await getActiveSession();
  root.innerHTML = `
    <h1>JACKO</h1>
    ${active
      ? '<a class="button button-primary" href="#/session">Fortsett økt</a>'
      : '<button type="button" class="button button-primary" id="start">Start tom økt</button>'}
    <h2>Maler</h2>
    <p class="muted">Ingen maler ennå.</p>
    <h2>Siste økt</h2>
    ${await renderLastSession()}
  `;
  root.querySelector('#start')?.addEventListener('click', async (event) => {
    event.target.disabled = true;
    await startSession();
    navigate('#/session');
  });
}
