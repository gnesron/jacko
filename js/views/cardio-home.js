import { getActiveSession, startCardioSession } from '../session-store.js';
import { listExercises } from '../exercise-store.js';
import { groupByActivity, describePlan } from '../cardio-plan.js';
import { escapeHtml } from '../html.js';
import { navigate } from '../router.js';
import { shoeIcon } from '../icons.js';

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
