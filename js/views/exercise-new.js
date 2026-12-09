import { createExercise, EXERCISE_TYPES } from '../exercise-store.js';
import { getSession, addExerciseToSession } from '../session-store.js';
import { addExerciseToTemplate } from '../template-store.js';
import { sessionHref, addExerciseHref } from '../session-links.js';
import { escapeHtml } from '../html.js';
import { navigate } from '../router.js';

// Med ?addTo=<øktId> eller ?addToTemplate=<malId> legges den nye øvelsen rett inn der.
export async function render(root, params) {
  const session = params.addTo ? await getSession(params.addTo) : null;
  const templateId = params.addToTemplate ?? null;
  const templateHref = templateId ? `#/templates/${encodeURIComponent(templateId)}` : null;
  let backHref = '#/exercises';
  if (session) backHref = addExerciseHref(session);
  else if (templateId) backHref = `${templateHref}/add`;

  root.innerHTML = `
    <div class="page-header">
      <h1>Ny øvelse</h1>
      <a class="button" href="${backHref}">Avbryt</a>
    </div>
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
      const exercise = await createExercise({ name: data.get('name'), type: data.get('type') });
      if (session) {
        await addExerciseToSession(session, exercise.id);
        navigate(sessionHref(session));
      } else if (templateId) {
        await addExerciseToTemplate(templateId, exercise.id);
        navigate(templateHref);
      } else {
        navigate('#/exercises');
      }
    } catch (error) {
      errorEl.textContent = error.message;
      errorEl.hidden = false;
      submit.disabled = false;
    }
  });
}
