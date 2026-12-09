import { getExercise, EXERCISE_TYPES } from '../exercise-store.js';
import { escapeHtml } from '../html.js';

export async function render(root, params) {
  const exercise = await getExercise(params.id);
  if (!exercise) {
    root.innerHTML = '<h1>Fant ikke øvelsen</h1><a class="button" href="#/exercises">Til øvelser</a>';
    return;
  }
  root.innerHTML = `
    <div class="page-header">
      <a class="button" href="#/exercises">‹ Øvelser</a>
    </div>
    <h1>${escapeHtml(exercise.name)}</h1>
    <p class="muted">${EXERCISE_TYPES[exercise.type] ?? ''}${exercise.muscleGroup ? ` · ${escapeHtml(exercise.muscleGroup)}` : ''}</p>
    <p class="muted">Ingen historikk ennå.</p>
  `;
}
