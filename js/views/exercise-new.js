import { createExercise, EXERCISE_TYPES, MUSCLE_GROUPS } from '../exercise-store.js';
import { escapeHtml } from '../html.js';

export function render(root, params) {
  root.innerHTML = `
    <div class="page-header">
      <a class="button" href="#/exercises">Avbryt</a>
    </div>
    <h1>Ny øvelse</h1>
    <form class="form" novalidate>
      <label class="field">
        <span>Navn</span>
        <input name="name" type="text" required autocomplete="off" autocapitalize="sentences"
               enterkeyhint="done" value="${escapeHtml(params.name ?? '')}">
      </label>
      <fieldset class="field">
        <legend>Type</legend>
        <div class="segmented">
          ${Object.entries(EXERCISE_TYPES).map(([value, label], i) => `
            <label><input type="radio" name="type" value="${value}" ${i === 0 ? 'checked' : ''}><span>${label}</span></label>
          `).join('')}
        </div>
      </fieldset>
      <label class="field">
        <span>Muskelgruppe</span>
        <select name="muscleGroup">
          <option value="">Ingen</option>
          ${MUSCLE_GROUPS.map((group) => `<option>${group}</option>`).join('')}
        </select>
      </label>
      <p class="form-error" role="alert" hidden></p>
      <button type="submit" class="button button-primary">Lagre</button>
    </form>
  `;

  const form = root.querySelector('form');
  const errorEl = root.querySelector('.form-error');
  form.addEventListener('submit', async (event) => {
    event.preventDefault();
    const data = new FormData(form);
    const submit = form.querySelector('[type="submit"]');
    submit.disabled = true;
    try {
      await createExercise({
        name: data.get('name'),
        type: data.get('type'),
        muscleGroup: data.get('muscleGroup'),
      });
      location.hash = '#/exercises';
    } catch (error) {
      errorEl.textContent = error.message;
      errorEl.hidden = false;
      submit.disabled = false;
    }
  });
}
