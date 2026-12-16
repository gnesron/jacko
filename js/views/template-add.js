import { listExercises } from '../exercise-store.js';
import { getTemplate, addExerciseToTemplate } from '../template-store.js';
import { renderExerciseList } from './exercises.js';
import { navigate } from '../router.js';

export async function render(root, params) {
  const template = await getTemplate(params.id);
  if (!template) {
    navigate('#/');
    return;
  }
  const back = `#/templates/${encodeURIComponent(template.id)}`;
  const newHref = `#/exercises/new?addToTemplate=${encodeURIComponent(template.id)}`;
  const inTemplate = new Set(template.exercises.map((item) => item.exerciseId));
  const exercises = (await listExercises({ category: 'strength' })).filter((exercise) => !inTemplate.has(exercise.id));

  root.innerHTML = `
    <div class="page-header">
      <h1>Legg til øvelse</h1>
      <a class="button" href="${back}">Avbryt</a>
    </div>
    <input type="search" class="search" placeholder="Søk" aria-label="Søk i øvelser"
           autocomplete="off" autocorrect="off" spellcheck="false" enterkeyhint="search">
    <div class="exercise-list"></div>
    <a class="button wide" href="${newHref}">+ Ny øvelse</a>
  `;

  const search = root.querySelector('.search');
  const listEl = root.querySelector('.exercise-list');
  const options = {
    hrefFor: (exercise) => `#pick/${encodeURIComponent(exercise.id)}`,
    newHref,
    emptyText: inTemplate.size ? 'Alle øvelsene er allerede i malen.' : 'Ingen øvelser ennå.',
  };
  search.addEventListener('input', () => renderExerciseList(listEl, exercises, search.value, options));
  renderExerciseList(listEl, exercises, '', options);

  listEl.addEventListener('click', async (event) => {
    const link = event.target.closest('a[href^="#pick/"]');
    if (!link) return;
    event.preventDefault();
    await addExerciseToTemplate(template.id, decodeURIComponent(link.getAttribute('href').slice('#pick/'.length)));
    navigate(back);
  });
}
