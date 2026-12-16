import { createCardioExercise } from '../exercise-store.js';
import { ACTIVITIES } from '../cardio-plan.js';
import { navigate } from '../router.js';

export function render(root) {
  root.innerHTML = `
    <div class="page-header">
      <h1>Ny øvelse</h1>
      <a class="button" href="#/cardio/exercises">Avbryt</a>
    </div>
    <form class="form" novalidate>
      <label class="field">
        <span>Navn</span>
        <input name="name" type="text" required autocomplete="off" autocapitalize="sentences"
               enterkeyhint="next" placeholder="For eksempel 4×4 løping">
      </label>
      <fieldset class="field">
        <legend>Aktivitet</legend>
        <div class="segmented">
          ${Object.entries(ACTIVITIES).map(([value, { label }], i) => `
            <label><input type="radio" name="activity" value="${value}" ${i === 0 ? 'checked' : ''}><span>${label}</span></label>
          `).join('')}
        </div>
      </fieldset>
      <label class="field">
        <span>Minutter per drag</span>
        <input name="workMinutes" type="text" inputmode="decimal" value="4" enterkeyhint="next">
      </label>
      <label class="field">
        <span>Minutter pause</span>
        <input name="restMinutes" type="text" inputmode="decimal" value="2" enterkeyhint="done">
      </label>
      <p class="muted small">Antall drag velger du når du logger. En rolig tur er ett langt drag med 0 min pause.</p>
      <p class="form-error" role="alert" hidden></p>
      <button type="submit" class="button button-primary">Lagre</button>
    </form>
  `;

  const form = root.querySelector('form');
  const errorEl = root.querySelector('.form-error');
  form.addEventListener('submit', async (event) => {
    event.preventDefault();
    const data = Object.fromEntries(new FormData(form));
    const submit = form.querySelector('[type="submit"]');
    submit.disabled = true;
    try {
      await createCardioExercise(data);
      navigate('#/cardio/exercises');
    } catch (error) {
      errorEl.textContent = error.message;
      errorEl.hidden = false;
      submit.disabled = false;
    }
  });
}
