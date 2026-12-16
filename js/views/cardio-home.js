import { getActiveSession, getLastFinishedSession, getSessionSets, startCardioSession } from '../session-store.js';
import { listExercises } from '../exercise-store.js';
import { groupByActivity, describePlan } from '../cardio-plan.js';
import { summarizeCardio, describeCardioSummary } from '../cardio-summary.js';
import { formatDate } from '../format.js';
import { escapeHtml } from '../html.js';
import { navigate } from '../router.js';
import { shoeIcon } from '../icons.js';

async function renderLastSession() {
  const last = await getLastFinishedSession('cardio');
  if (!last) return '<p class="muted">Ingen kondisjonsøkter ennå.</p>';
  const summary = summarizeCardio(last, await getSessionSets(last.id));
  return `
    <a class="card history-item" href="#/history/${encodeURIComponent(last.id)}">
      <div><strong>${escapeHtml(last.name)}</strong> · <span class="capitalize">${formatDate(last.startedAt)}</span></div>
      <div class="muted">${describeCardioSummary(summary)}</div>
    </a>
  `;
}

function renderExercise(exercise) {
  return `
    <div class="card template-card">
      <button type="button" class="template-start" data-exercise="${exercise.id}">
        <strong>${escapeHtml(exercise.name)}</strong>
        <span class="muted">${describePlan(exercise)}</span>
      </button>
      <button type="button" class="cardio-start" data-exercise="${exercise.id}">Start</button>
    </div>
  `;
}

export async function render(root) {
  const [active, exercises] = await Promise.all([getActiveSession(), listExercises({ category: 'cardio' })]);
  const groups = groupByActivity(exercises);

  root.innerHTML = `
    <h1 class="home-logo" aria-label="JACKO kondisjon">${shoeIcon('home-logo-icon')}</h1>
    ${active ? '<a class="button button-primary" href="#/session">Fortsett økt</a>' : ''}
    ${groups.length
      ? groups.map((group) => `<h2>${group.label}</h2>${group.exercises.map(renderExercise).join('')}`).join('')
      : `<p class="muted">Ingen kondisjonsøvelser ennå.</p>
         <a class="button wide" href="#/cardio/exercises/new">Ny kondisjonsøvelse</a>`}
    <h2>Siste kondisjonsøkt</h2>
    ${await renderLastSession()}
  `;

  root.addEventListener('click', async (event) => {
    const button = event.target.closest('[data-exercise]');
    if (!button) return;
    if (active) {
      if (confirm('En økt pågår allerede. Vil du gå til den?')) navigate('#/session');
      return;
    }
    root.querySelectorAll('[data-exercise]').forEach((b) => { b.disabled = true; });
    await startCardioSession(exercises.find((exercise) => exercise.id === button.dataset.exercise));
    navigate('#/session');
  });
}
