import { createCardioExercise } from '../exercise-store.js';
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
      <label class="field">
        <span>Antall drag</span>
        <input name="intervals" type="text" inputmode="numeric" value="4" enterkeyhint="next">
      </label>
      <label class="field">
        <span>Minutter per drag</span>
        <input name="workMinutes" type="text" inputmode="decimal" value="4" enterkeyhint="next">
      </label>
      <label class="field" id="rest-field">
        <span>Minutter pause</span>
        <input name="restMinutes" type="text" inputmode="decimal" value="2" enterkeyhint="done">
      </label>
      <p class="muted small">En rolig tur er 1 drag uten pause.</p>
      <p class="form-error" role="alert" hidden></p>
      <button type="submit" class="button button-primary">Lagre</button>
    </form>
  `;

  const form = root.querySelector('form');
  const errorEl = root.querySelector('.form-error');
  const restField = root.querySelector('#rest-field');
  const intervals = form.elements.intervals;
  // Pausen gir ingen mening med ett drag.
  const updateRest = () => { restField.hidden = intervals.value.trim() === '1'; };
  intervals.addEventListener('input', updateRest);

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
