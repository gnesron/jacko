import { listFinishedSessions, getAllSets } from '../session-store.js';
import { listExercises } from '../exercise-store.js';
import { summarizeSession, groupByExercise } from '../session-summary.js';
import { summarizeCardio, describeCardioSummary } from '../cardio-summary.js';
import { activityMetric } from '../cardio-plan.js';
import { isWorkingSet } from '../progress.js';
import { formatDate, formatNumber } from '../format.js';
import { escapeHtml } from '../html.js';
import { bicepsIcon, shoeIcon } from '../icons.js';

const cardioLine = (session, sets, metric) => describeCardioSummary(summarizeCardio(session, sets, metric), metric);

const monthFormat = new Intl.DateTimeFormat('nb-NO', { month: 'long', year: 'numeric' });

export async function render(root) {
  const [sessions, allSets, exercises] = await Promise.all([
    listFinishedSessions(), getAllSets(), listExercises({ includeArchived: true }),
  ]);
  const exerciseNames = new Map(exercises.map((e) => [e.id, e.name]));
  const activities = new Map(exercises.map((e) => [e.id, e.activity]));
  const setsBySession = new Map();
  for (const set of allSets) {
    if (!setsBySession.has(set.sessionId)) setsBySession.set(set.sessionId, []);
    setsBySession.get(set.sessionId).push(set);
  }

  if (!sessions.length) {
    root.innerHTML = '<h1>Historikk</h1><p class="muted">Ingen fullførte økter ennå.</p>';
    return;
  }

  let currentMonth = null;
  const parts = [];
  for (const session of sessions) {
    const month = monthFormat.format(new Date(session.startedAt));
    if (month !== currentMonth) {
      currentMonth = month;
      parts.push(`<h2 class="capitalize">${month}</h2>`);
    }
    const sets = (setsBySession.get(session.id) ?? []).sort((a, b) => a.order - b.order || a.setIndex - b.setIndex);
    const isCardio = session.category === 'cardio';
    const summary = summarizeSession(session, sets);
    const line = isCardio
      ? cardioLine(session, sets, activityMetric(activities.get(sets[0]?.exerciseId)))
      : `${summary.setCount} sett · ${formatNumber(summary.volumeKg, 1)} kg`;
    const names = groupByExercise(sets.filter(isWorkingSet))
      .map((group) => exerciseNames.get(group.exerciseId) ?? 'Ukjent øvelse');
    parts.push(`
      <a class="card history-item" href="#/history/${encodeURIComponent(session.id)}">
        <div class="history-title">
          ${isCardio ? shoeIcon('session-icon', 'Kondisjon') : bicepsIcon('session-icon', 'Styrke')}
          <span><strong>${escapeHtml(session.name)}</strong> · <span class="capitalize">${formatDate(session.startedAt)}</span></span>
        </div>
        <div class="muted">${line}</div>
        ${names.length && !isCardio ? `<div class="history-exercises">${names.map(escapeHtml).join(', ')}</div>` : ''}
      </a>
    `);
  }
  root.innerHTML = `<h1>Historikk</h1>${parts.join('')}`;
}
