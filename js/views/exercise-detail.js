import {
  getExercise, canDeleteExercise, deleteExercise, setArchived, EXERCISE_TYPES,
} from '../exercise-store.js';
import { getExerciseHistory, getSessionsById } from '../session-store.js';
import { exerciseTimeline, personalRecords } from '../progress.js';
import { setLabels } from '../session-summary.js';
import { lineChart } from '../chart.js';
import { formatDate, formatNumber } from '../format.js';
import { escapeHtml } from '../html.js';
import { navigate } from '../router.js';

const pointsFor = (timeline, key) => timeline
  .filter((point) => point[key] != null)
  .map((point) => ({ date: point.date, value: point[key] }));

const shortDate = new Intl.DateTimeFormat('nb-NO', { day: 'numeric', month: 'short', year: 'numeric' });

function recordRow(label, record, format) {
  if (!record) return '';
  return `
    <a class="record" href="#/history/${encodeURIComponent(record.sessionId)}">
      <span>${label}</span>
      <span><strong>${format(record.value)}</strong> <span class="muted">${shortDate.format(new Date(record.date))}</span></span>
    </a>
  `;
}

function renderRecords(records, isBodyweight) {
  if (isBodyweight) {
    return records.reps ? `<div class="card records">${recordRow('Flest reps', records.reps, (v) => v)}</div>` : '';
  }
  if (!records.weight) return '';
  const kg = (v) => `${formatNumber(v, 1)} kg`;
  return `
    <div class="card records">
      ${recordRow('Tyngste vekt', records.weight, kg)}
      ${recordRow('Beste e1RM', records.e1rm, kg)}
      ${recordRow('Mest volum i én økt', records.volume, kg)}
    </div>
    ${records.repsAtWeight.length ? `
      <h3>Flest reps per vekt</h3>
      <div class="card reps-table">
        ${records.repsAtWeight.map((r) => `<span>${formatNumber(r.weightKg)} kg</span><strong>${r.reps}</strong>`).join('')}
      </div>
    ` : ''}
  `;
}

function renderSessions(history, sessionsById, isBodyweight) {
  const bySession = new Map();
  for (const set of history) {
    const session = sessionsById.get(set.sessionId);
    if (!set.completedAt || !session?.finishedAt) continue;
    if (!bySession.has(session.id)) bySession.set(session.id, { session, sets: [] });
    bySession.get(session.id).sets.push(set);
  }
  const groups = [...bySession.values()].sort((a, b) => b.session.startedAt.localeCompare(a.session.startedAt));
  return groups.map(({ session, sets }) => {
    sets.sort((a, b) => a.setIndex - b.setIndex);
    const labels = setLabels(sets);
    return `
      <a class="card past-session" href="#/history/${encodeURIComponent(session.id)}">
        <div class="capitalize">${formatDate(session.startedAt)}</div>
        <div class="past-sets">
          ${sets.map((set, i) => `
            <span class="${set.isWarmup ? 'muted' : ''}">${labels[i]}: ${isBodyweight ? `${set.reps} reps` : `${formatNumber(set.weightKg)} × ${set.reps}`}</span>
          `).join('')}
        </div>
      </a>
    `;
  }).join('');
}

export async function render(root, params) {
  const exercise = await getExercise(params.id);
  if (!exercise) {
    root.innerHTML = '<h1>Fant ikke øvelsen</h1><a class="button" href="#/exercises">Til øvelser</a>';
    return;
  }
  const [history, sessionsById, deletable] = await Promise.all([
    getExerciseHistory(exercise.id), getSessionsById(), canDeleteExercise(exercise.id),
  ]);
  const isBodyweight = exercise.type === 'bodyweight_reps';
  const timeline = exerciseTimeline(history, sessionsById);
  const records = personalRecords(history, sessionsById, exercise.type);

  const chart = isBodyweight
    ? lineChart([{ label: 'Flest reps', className: 'series-a', points: timeline.map((p) => ({ date: p.date, value: p.maxReps })) }])
    : lineChart([
      { label: 'Beste e1RM', className: 'series-a', points: pointsFor(timeline, 'bestE1rm') },
      { label: 'Snitt e1RM', className: 'series-b', points: pointsFor(timeline, 'avgE1rm') },
      { label: 'Volum', className: 'series-c', axis: 'right', points: pointsFor(timeline, 'volume') },
    ]);

  root.innerHTML = `
    <div class="page-header">
      <a class="button" href="#/exercises">‹ Øvelser</a>
    </div>
    <h1>${escapeHtml(exercise.name)}</h1>
    <p class="muted">${EXERCISE_TYPES[exercise.type] ?? ''}${exercise.archived ? ' · Arkivert' : ''}</p>
    ${timeline.length ? `
      <div class="card">${chart}</div>
      <h2>Rekorder</h2>
      ${renderRecords(records, isBodyweight)}
      <h2>Tidligere økter</h2>
      ${renderSessions(history, sessionsById, isBodyweight)}
    ` : '<p class="muted">Ingen historikk ennå.</p>'}
    ${deletable
      ? '<button type="button" class="button button-danger wide" id="delete-exercise">Slett øvelse</button>'
      : `<button type="button" class="button wide" id="archive-exercise">${exercise.archived ? 'Gjenopprett øvelse' : 'Arkiver øvelse'}</button>`}
  `;

  root.querySelector('#delete-exercise')?.addEventListener('click', async () => {
    if (!confirm(`Slette «${exercise.name}»?`)) return;
    await deleteExercise(exercise.id);
    navigate('#/exercises');
  });
  root.querySelector('#archive-exercise')?.addEventListener('click', async () => {
    if (!exercise.archived && !confirm(`Arkivere «${exercise.name}»? Den skjules fra lista og velgeren, men historikken beholdes.`)) return;
    await setArchived(exercise, !exercise.archived);
    navigate(`#/exercises/${encodeURIComponent(exercise.id)}`);
  });
}
