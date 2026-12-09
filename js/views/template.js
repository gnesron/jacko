import { getTemplate, saveTemplate, deleteTemplate, startSessionFromTemplate } from '../template-store.js';
import { listExercises } from '../exercise-store.js';
import { getActiveSession } from '../session-store.js';
import { escapeHtml } from '../html.js';
import { navigate } from '../router.js';

const MAX_SETS = 20;

export async function render(root, params) {
  let template = await getTemplate(params.id);
  if (!template) {
    root.innerHTML = '<h1>Fant ikke malen</h1><a class="button" href="#/">Til Hjem</a>';
    return;
  }
  const exercisesById = new Map((await listExercises({ includeArchived: true })).map((e) => [e.id, e]));

  root.innerHTML = `
    <div class="page-header">
      <a class="button" href="#/">‹ Hjem</a>
    </div>
    <label class="field">
      <span>Navn på malen</span>
      <input name="name" type="text" autocomplete="off" autocapitalize="sentences" enterkeyhint="done"
             value="${escapeHtml(template.name)}">
    </label>
    <h2>Øvelser</h2>
    <div class="card template-exercises"></div>
    <a class="button wide add-template-exercise" href="#/templates/${encodeURIComponent(template.id)}/add">+ Øvelse</a>
    <button type="button" class="button button-primary wide" id="start">Start økt</button>
    <button type="button" class="button-quiet danger wide" id="delete">Slett mal</button>
  `;

  const listEl = root.querySelector('.template-exercises');
  function renderExercises() {
    listEl.innerHTML = template.exercises.length
      ? template.exercises.map((item, i) => `
        <div class="template-row" data-index="${i}">
          <span>${escapeHtml(exercisesById.get(item.exerciseId)?.name ?? 'Slettet øvelse')}</span>
          <div class="stepper">
            <button type="button" data-action="fewer" aria-label="Færre sett" ${item.sets <= 1 ? 'disabled' : ''}>−</button>
            <span>${item.sets} sett</span>
            <button type="button" data-action="more" aria-label="Flere sett" ${item.sets >= MAX_SETS ? 'disabled' : ''}>+</button>
          </div>
          <button type="button" class="button-quiet danger" data-action="remove" aria-label="Fjern øvelsen">Fjern</button>
        </div>
      `).join('')
      : '<p class="muted" style="margin:0">Malen har ingen øvelser.</p>';
  }
  renderExercises();

  async function update(changes) {
    template = { ...template, ...changes };
    await saveTemplate(template);
    renderExercises();
  }

  listEl.addEventListener('click', async (event) => {
    const button = event.target.closest('[data-action]');
    if (!button) return;
    const index = Number(button.closest('.template-row').dataset.index);
    const exercises = template.exercises.map((item) => ({ ...item }));
    if (button.dataset.action === 'fewer') exercises[index].sets -= 1;
    if (button.dataset.action === 'more') exercises[index].sets += 1;
    if (button.dataset.action === 'remove') exercises.splice(index, 1);
    await update({ exercises });
  });

  const nameInput = root.querySelector('[name="name"]');
  nameInput.addEventListener('change', async () => {
    const name = nameInput.value.trim().replace(/\s+/g, ' ');
    if (!name) {
      nameInput.value = template.name;
      return;
    }
    await update({ name });
  });

  // En ny mal har standardnavnet merket, så det kan skrives over med en gang.
  if (params.new) nameInput.addEventListener('focus', () => nameInput.select(), { once: true });

  root.querySelector('#start').addEventListener('click', async (event) => {
    if (!template.exercises.length) {
      alert('Legg til minst én øvelse først.');
      return;
    }
    if (await getActiveSession()) {
      if (confirm('En økt pågår allerede. Vil du gå til den?')) navigate('#/session');
      return;
    }
    event.target.disabled = true;
    await startSessionFromTemplate(template, exercisesById);
    navigate('#/session');
  });

  root.querySelector('#delete').addEventListener('click', async () => {
    if (!confirm(`Slette malen «${template.name}»? Øktene du har logget beholdes.`)) return;
    await deleteTemplate(template.id);
    navigate('#/');
  });
}
