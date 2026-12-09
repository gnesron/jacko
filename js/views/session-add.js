import { listExercises } from '../exercise-store.js';
import { getActiveSession, getSessionSets, addExerciseToSession } from '../session-store.js';
import { renderExerciseList } from './exercises.js';
import { navigate } from '../router.js';

export async function render(root) {
  const session = await getActiveSession();
  if (!session) {
    navigate('#/session');
    return;
  }
  const inSession = new Set((await getSessionSets(session.id)).map((set) => set.exerciseId));
  const exercises = (await listExercises()).filter((exercise) => !inSession.has(exercise.id));

  root.innerHTML = `
    <div class="page-header">
      <h1>Legg til øvelse</h1>
      <a class="button" href="#/session">Avbryt</a>
    </div>
    <input type="search" class="search" placeholder="Søk" aria-label="Søk i øvelser"
           autocomplete="off" autocorrect="off" spellcheck="false" enterkeyhint="search">
    <div class="exercise-list"></div>
    <a class="button wide" href="#/exercises/new?return=session">+ Ny øvelse</a>
  `;

  const search = root.querySelector('.search');
  const listEl = root.querySelector('.exercise-list');
  const options = {
    hrefFor: (exercise) => `#/session/add/${encodeURIComponent(exercise.id)}`,
    newHref: '#/exercises/new?return=session',
    emptyText: inSession.size ? 'Alle øvelsene er allerede i økta.' : 'Ingen øvelser ennå.',
  };
  search.addEventListener('input', () => renderExerciseList(listEl, exercises, search.value, options));
  renderExerciseList(listEl, exercises, '', options);

  listEl.addEventListener('click', async (event) => {
    const link = event.target.closest('a[href^="#/session/add/"]');
    if (!link) return;
    event.preventDefault();
    const exerciseId = decodeURIComponent(link.getAttribute('href').split('/').pop());
    await addExerciseToSession(session, exerciseId);
    navigate('#/session');
  });
}
