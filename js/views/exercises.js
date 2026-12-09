import { listExercises } from '../exercise-store.js';
import { escapeHtml } from '../html.js';

function matches(exercise, query) {
  const q = query.trim().toLocaleLowerCase('nb');
  if (!q) return true;
  return `${exercise.name} ${exercise.muscleGroup ?? ''}`.toLocaleLowerCase('nb').includes(q);
}

function renderList(listEl, exercises, query) {
  const hits = exercises.filter((exercise) => matches(exercise, query));
  const newHref = `#/exercises/new${query.trim() ? `?name=${encodeURIComponent(query.trim())}` : ''}`;

  if (!exercises.length) {
    listEl.innerHTML = '<p class="muted">Ingen øvelser ennå. Lag din første med «Ny øvelse».</p>';
    return;
  }
  if (!hits.length) {
    listEl.innerHTML = `
      <p class="muted">Ingen treff.</p>
      <a class="button list-create" href="${newHref}">+ Lag «${escapeHtml(query.trim())}»</a>
    `;
    return;
  }
  listEl.innerHTML = `
    <ul class="list">
      ${hits.map((exercise) => `
        <li>
          <a href="#/exercises/${encodeURIComponent(exercise.id)}">
            <span>${escapeHtml(exercise.name)}</span>
            <span class="muted">${escapeHtml(exercise.muscleGroup ?? '')}</span>
          </a>
        </li>
      `).join('')}
    </ul>
  `;
}

export async function render(root) {
  const exercises = await listExercises();
  root.innerHTML = `
    <div class="page-header">
      <h1>Øvelser</h1>
      <a class="button" href="#/exercises/new">Ny øvelse</a>
    </div>
    <input type="search" class="search" placeholder="Søk" aria-label="Søk i øvelser"
           autocomplete="off" autocorrect="off" spellcheck="false" enterkeyhint="search">
    <div class="exercise-list"></div>
  `;
  const search = root.querySelector('.search');
  const listEl = root.querySelector('.exercise-list');
  search.addEventListener('input', () => renderList(listEl, exercises, search.value));
  renderList(listEl, exercises, '');
}
