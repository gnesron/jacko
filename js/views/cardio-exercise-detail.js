import { getExercise, canDeleteExercise, deleteExercise, setArchived } from '../exercise-store.js';
import { getExerciseHistory, getSessionsById } from '../session-store.js';
import { cardioTimeline, cardioRecords } from '../progress.js';
import { ACTIVITIES, describePlan } from '../cardio-plan.js';
import { getHrSettings } from '../hr-settings.js';
import { lineChart } from '../chart.js';
import { formatDate, formatDistance, formatNumber, formatSpeed } from '../format.js';
import { escapeHtml } from '../html.js';
import { navigate } from '../router.js';

const shortDate = new Intl.DateTimeFormat('nb-NO', { day: 'numeric', month: 'short', year: 'numeric' });

const pointsFor = (timeline, key) => timeline
  .filter((point) => point[key] != null)
  .map((point) => ({ date: point.date, value: point[key] }));

function recordRow(label, record, format) {
  if (!record) return '';
  return `
    <a class="record" href="#/history/${encodeURIComponent(record.sessionId)}">
      <span>${label}</span>
      <span><strong>${format(record.value)}</strong> <span class="muted">${shortDate.format(new Date(record.date))}</span></span>
    </a>
  `;
}

function renderSessions(history, sessionsById) {
  const bySession = new Map();
  for (const drag of history) {
    const session = sessionsById.get(drag.sessionId);
    if (!drag.completedAt || !session?.finishedAt) continue;
    if (!bySession.has(session.id)) bySession.set(session.id, { session, drags: [] });
    bySession.get(session.id).drags.push(drag);
  }
  return [...bySession.values()]
    .sort((a, b) => b.session.startedAt.localeCompare(a.session.startedAt))
    .map(({ session, drags }) => `
      <a class="card past-session" href="#/history/${encodeURIComponent(session.id)}">
        <div class="capitalize">${formatDate(session.startedAt)}</div>
        <div class="past-sets">
          ${drags.sort((a, b) => a.setIndex - b.setIndex).map((drag) => `
            <span>${drag.setIndex}: ${formatNumber(drag.speedKmh, 1)} km/t${drag.avgHr ? ` · ${drag.avgHr}` : ''}</span>
          `).join('')}
        </div>
      </a>
    `).join('');
}

export async function render(root, params) {
  const exercise = await getExercise(params.id);
  if (!exercise || exercise.category !== 'cardio') {
    root.innerHTML = '<h1>Fant ikke øvelsen</h1><a class="button" href="#/cardio/exercises">Til øvelser</a>';
    return;
  }
  const [history, sessionsById, hr, deletable] = await Promise.all([
    getExerciseHistory(exercise.id), getSessionsById(), getHrSettings(), canDeleteExercise(exercise.id),
  ]);
  const timeline = cardioTimeline(history, sessionsById, hr);
  const records = cardioRecords(history, sessionsById, hr);
  const ref = hr.referenceHr;
  const chart = lineChart([
    { label: `Beste fart ved ${ref}`, className: 'series-a', points: pointsFor(timeline, 'bestSpeedAtRef') },
    { label: `Snitt fart ved ${ref}`, className: 'series-b', points: pointsFor(timeline, 'avgSpeedAtRef') },
    { label: 'Distanse i drag', className: 'series-c', axis: 'right', points: pointsFor(timeline, 'distanceKm') },
  ]);
  const selfHref = `#/cardio/exercises/${encodeURIComponent(exercise.id)}`;

  root.innerHTML = `
    <div class="page-header">
      <a class="button" href="#/cardio/exercises">‹ Øvelser</a>
    </div>
    <h1>${escapeHtml(exercise.name)}</h1>
    <p class="muted">${ACTIVITIES[exercise.activity] ?? ''} · ${describePlan(exercise)}${exercise.archived ? ' · Arkivert' : ''}</p>
    ${timeline.length ? `
      <div class="card">${chart}</div>
      <p class="muted small">Fart ved ${ref} er farten du ville hatt med puls ${ref}. Drag uten puls er ikke med i den.</p>
      <h2>Rekorder</h2>
      <div class="card records">
        ${recordRow(`Beste fart ved ${ref}`, records.speedAtRef, formatSpeed)}
        ${recordRow('Raskeste drag', records.speed, formatSpeed)}
        ${recordRow('Lengste distanse', records.distance, formatDistance)}
      </div>
      <h2>Tidligere økter</h2>
      ${renderSessions(history, sessionsById)}
    ` : '<p class="muted">Ingen historikk ennå.</p>'}
    ${deletable
      ? '<button type="button" class="button button-danger wide" id="delete-exercise">Slett øvelse</button>'
      : `<button type="button" class="button wide" id="archive-exercise">${exercise.archived ? 'Gjenopprett øvelse' : 'Arkiver øvelse'}</button>`}
  `;

  root.querySelector('#delete-exercise')?.addEventListener('click', async () => {
    if (!confirm(`Slette «${exercise.name}»?`)) return;
    await deleteExercise(exercise.id);
    navigate('#/cardio/exercises');
  });
  root.querySelector('#archive-exercise')?.addEventListener('click', async () => {
    if (!exercise.archived && !confirm(`Arkivere «${exercise.name}»? Den skjules fra lista, men historikken beholdes.`)) return;
    await setArchived(exercise, !exercise.archived);
    navigate(selfHref);
  });
}
