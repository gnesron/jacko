import {
  getSessionSets, finishSession, discardSession, getExerciseHistory, getSessionsById,
} from '../session-store.js';
import { summarizeCardio, describeCardioPR } from '../cardio-summary.js';
import { cardioSessionPRs } from '../progress.js';
import { getHrSettings } from '../hr-settings.js';
import { formatDistance, formatNumber, formatPace, formatSpeed } from '../format.js';
import { navigate } from '../router.js';

const stat = (label, value, detail = '') => `
  <div class="card stat"><span class="muted">${label}</span><strong>${value}</strong>${detail ? `<span class="muted">${detail}</span>` : ''}</div>
`;

// Kalles fra finish.js når den aktive økta er en kondisjonsøkt.
export async function renderCardioFinish(root, session) {
  const sets = await getSessionSets(session.id);
  const summary = summarizeCardio(session, sets);
  const exerciseId = sets[0]?.exerciseId;
  const [history, sessionsById, hr] = await Promise.all([
    exerciseId ? getExerciseHistory(exerciseId) : [], getSessionsById(), getHrSettings(),
  ]);
  const prs = cardioSessionPRs(history, sessionsById, session, hr);

  root.innerHTML = `
    <div class="page-header">
      <h1>Fullfør økt</h1>
      <a class="button" href="#/session">Tilbake</a>
    </div>
    <div class="stats">
      ${stat('Drag', summary.dragCount)}
      ${stat('Distanse i drag', formatDistance(summary.distanceKm))}
      ${stat('Snittfart', summary.avgSpeedKmh ? formatSpeed(summary.avgSpeedKmh) : '–',
        summary.avgSpeedKmh ? formatPace(summary.avgSpeedKmh) : '')}
      ${stat('Snittpuls', summary.avgHr ? formatNumber(summary.avgHr, 0) : '–')}
    </div>
    ${prs.length ? `
      <h2>Nye PR-er</h2>
      <div class="card pr-list"><ul>${prs.map((pr) => `<li>${describeCardioPR(pr, hr)}</li>`).join('')}</ul></div>
    ` : ''}
    ${summary.uncompletedCount ? `<p class="muted">${summary.uncompletedCount} drag er ikke huket av og blir fjernet.</p>` : ''}
    ${summary.dragCount
      ? '<button type="button" class="button button-primary" id="finish">Fullfør økt</button>'
      : `<p class="muted">Ingen drag er huket av.</p>
         <button type="button" class="button button-danger wide" id="discard">Forkast økt</button>`}
  `;

  root.querySelector('#finish')?.addEventListener('click', async (event) => {
    event.target.disabled = true;
    await finishSession(session);
    navigate('#/cardio');
  });
  root.querySelector('#discard')?.addEventListener('click', async () => {
    if (!confirm('Forkaste hele økta?')) return;
    await discardSession(session);
    navigate('#/cardio');
  });
}
