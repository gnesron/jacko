import { getExercise, canDeleteExercise, deleteExercise, EXERCISE_TYPES } from '../exercise-store.js';
import { escapeHtml } from '../html.js';
import { navigate } from '../router.js';

export async function render(root, params) {
  const exercise = await getExercise(params.id);
  if (!exercise) {
    root.innerHTML = '<h1>Fant ikke øvelsen</h1><a class="button" href="#/exercises">Til øvelser</a>';
    return;
  }
  const deletable = await canDeleteExercise(exercise.id);

  root.innerHTML = `
    <div class="page-header">
      <a class="button" href="#/exercises">‹ Øvelser</a>
    </div>
    <h1>${escapeHtml(exercise.name)}</h1>
    <p class="muted">${EXERCISE_TYPES[exercise.type] ?? ''}</p>
    <p class="muted">Ingen historikk ennå.</p>
    ${deletable ? '<button type="button" class="button button-danger" id="delete-exercise">Slett øvelse</button>' : ''}
  `;

  root.querySelector('#delete-exercise')?.addEventListener('click', async () => {
    if (!confirm(`Slette «${exercise.name}»?`)) return;
    await deleteExercise(exercise.id);
    navigate('#/exercises');
  });
}
