import { getExercise, canDeleteExercise, deleteExercise, setArchived } from '../exercise-store.js';
import { ACTIVITIES, describePlan } from '../cardio-plan.js';
import { escapeHtml } from '../html.js';
import { navigate } from '../router.js';

export async function render(root, params) {
  const exercise = await getExercise(params.id);
  if (!exercise || exercise.category !== 'cardio') {
    root.innerHTML = '<h1>Fant ikke øvelsen</h1><a class="button" href="#/cardio/exercises">Til øvelser</a>';
    return;
  }
  const deletable = await canDeleteExercise(exercise.id);
  const selfHref = `#/cardio/exercises/${encodeURIComponent(exercise.id)}`;

  root.innerHTML = `
    <div class="page-header">
      <a class="button" href="#/cardio/exercises">‹ Øvelser</a>
    </div>
    <h1>${escapeHtml(exercise.name)}</h1>
    <p class="muted">${ACTIVITIES[exercise.activity] ?? ''} · ${describePlan(exercise)}${exercise.archived ? ' · Arkivert' : ''}</p>
    <p class="muted">Ingen historikk ennå.</p>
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
