import { listExercises } from '../exercise-store.js';
import { groupByActivity, describePlan } from '../cardio-plan.js';
import { escapeHtml } from '../html.js';

const href = (exercise) => `#/cardio/exercises/${encodeURIComponent(exercise.id)}`;

function renderItem(exercise) {
  return `
    <li><a href="${href(exercise)}">
      <span>${escapeHtml(exercise.name)}</span>
      <span class="muted">${describePlan(exercise)}</span>
    </a></li>
  `;
}

export async function render(root) {
  const all = await listExercises({ includeArchived: true, category: 'cardio' });
  const groups = groupByActivity(all.filter((exercise) => !exercise.archived));
  const archived = all.filter((exercise) => exercise.archived);
  root.innerHTML = `
    <div class="page-header">
      <h1>Kondisjonsøvelser</h1>
      <a class="button" href="#/cardio/exercises/new">Ny øvelse</a>
    </div>
    ${groups.length
      ? groups.map((group) => `
        <h2>${group.label}</h2>
        <ul class="list">${group.exercises.map(renderItem).join('')}</ul>
      `).join('')
      : '<p class="muted">Ingen kondisjonsøvelser ennå. Lag for eksempel «4×4 løping» eller «Rolig tur» med «Ny øvelse».</p>'}
    ${archived.length ? `
      <details class="archived">
        <summary>Arkiverte øvelser (${archived.length})</summary>
        <ul class="list">${archived.map(renderItem).join('')}</ul>
      </details>
    ` : ''}
  `;
}
