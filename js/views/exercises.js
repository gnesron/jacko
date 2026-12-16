import { listExercises, matchesQuery } from '../exercise-store.js';
import { escapeHtml } from '../html.js';

export function renderExerciseList(listEl, exercises, query, { hrefFor, newHref, emptyText }) {
  const hits = exercises.filter((exercise) => matchesQuery(exercise, query));
  const name = query.trim();
  const createHref = `${newHref}${name ? `${newHref.includes('?') ? '&' : '?'}name=${encodeURIComponent(name)}` : ''}`;

  if (!exercises.length) {
    listEl.innerHTML = `<p class="muted">${emptyText}</p>`;
    return;
  }
  if (!hits.length) {
    listEl.innerHTML = `
      <p class="muted">Ingen treff.</p>
      <a class="button list-create" href="${createHref}">+ Lag «${escapeHtml(name)}»</a>
    `;
    return;
  }
  listEl.innerHTML = `
    <ul class="list">
      ${hits.map((exercise) => `
        <li><a href="${hrefFor(exercise)}">${escapeHtml(exercise.name)}</a></li>
      `).join('')}
    </ul>
  `;
}

export async function render(root) {
  const all = await listExercises({ includeArchived: true, category: 'strength' });
  const exercises = all.filter((exercise) => !exercise.archived);
  const archived = all.filter((exercise) => exercise.archived);
  root.innerHTML = `
    <div class="page-header">
      <h1>Styrkeøvelser</h1>
      <a class="button" href="#/exercises/new">Ny øvelse</a>
    </div>
    <input type="search" class="search" placeholder="Søk" aria-label="Søk i øvelser"
           autocomplete="off" autocorrect="off" spellcheck="false" enterkeyhint="search">
    <div class="exercise-list"></div>
    ${archived.length ? `
      <details class="archived">
        <summary>Arkiverte øvelser (${archived.length})</summary>
        <ul class="list">
          ${archived.map((exercise) => `
            <li><a href="#/exercises/${encodeURIComponent(exercise.id)}">${escapeHtml(exercise.name)}</a></li>
          `).join('')}
        </ul>
      </details>
    ` : ''}
  `;
  const search = root.querySelector('.search');
  const listEl = root.querySelector('.exercise-list');
  const options = {
    hrefFor: (exercise) => `#/exercises/${encodeURIComponent(exercise.id)}`,
    newHref: '#/exercises/new',
    emptyText: 'Ingen øvelser ennå. Lag din første med «Ny øvelse».',
  };
  search.addEventListener('input', () => renderExerciseList(listEl, exercises, search.value, options));
  renderExerciseList(listEl, exercises, '', options);
}
