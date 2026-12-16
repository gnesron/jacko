import { listExercises } from '../exercise-store.js';
import { getActiveSession, getSession, getSessionSets, addExerciseToSession } from '../session-store.js';
import { sessionHref } from '../session-links.js';
import { renderExerciseList } from './exercises.js';
import { navigate } from '../router.js';

// Uten params.id gjelder velgeren den aktive økta, ellers en fullført økt i historikken.
export async function render(root, params) {
  const session = params.id ? await getSession(params.id) : await getActiveSession();
  if (!session) {
    navigate(params.id ? '#/history' : '#/session');
    return;
  }
  const back = sessionHref(session);
  const newHref = `#/exercises/new?addTo=${encodeURIComponent(session.id)}`;
  const inSession = new Set((await getSessionSets(session.id)).map((set) => set.exerciseId));
  const exercises = (await listExercises({ category: 'strength' })).filter((exercise) => !inSession.has(exercise.id));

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
    emptyText: inSession.size ? 'Alle øvelsene er allerede i økta.' : 'Ingen øvelser ennå.',
  };
  search.addEventListener('input', () => renderExerciseList(listEl, exercises, search.value, options));
  renderExerciseList(listEl, exercises, '', options);

  listEl.addEventListener('click', async (event) => {
    const link = event.target.closest('a[href^="#pick/"]');
    if (!link) return;
    event.preventDefault();
    const exerciseId = decodeURIComponent(link.getAttribute('href').slice('#pick/'.length));
    await addExerciseToSession(session, exerciseId);
    navigate(back);
  });
}
