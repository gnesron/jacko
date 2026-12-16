import { getActiveSession, getLastFinishedSession, getSessionSets, startSession } from '../session-store.js';
import { listTemplates, startSessionFromTemplate, createEmptyTemplate } from '../template-store.js';
import { listExercises } from '../exercise-store.js';
import { summarizeSession } from '../session-summary.js';
import { formatDate, formatNumber } from '../format.js';
import { escapeHtml } from '../html.js';
import { navigate } from '../router.js';
import { bicepsIcon } from '../icons.js';

async function renderLastSession() {
  const last = await getLastFinishedSession('strength');
  if (!last) return '<p class="muted">Ingen økter ennå.</p>';
  const summary = summarizeSession(last, await getSessionSets(last.id));
  return `
    <a class="card history-item" href="#/history/${encodeURIComponent(last.id)}">
      <div><strong>${escapeHtml(last.name)}</strong> · <span class="capitalize">${formatDate(last.startedAt)}</span></div>
      <div class="muted">${summary.setCount} sett · ${formatNumber(summary.volumeKg, 1)} kg</div>
    </a>
  `;
}

function renderTemplate(template, exercisesById) {
  const names = template.exercises
    .map((item) => exercisesById.get(item.exerciseId)?.name)
    .filter(Boolean);
  const setCount = template.exercises.reduce((sum, item) => sum + item.sets, 0);
  return `
    <div class="card template-card">
      <button type="button" class="template-start" data-template="${template.id}">
        <strong>${escapeHtml(template.name)}</strong>
        <span class="muted">${names.length ? escapeHtml(names.join(', ')) : 'Ingen øvelser'}</span>
        <span class="muted">${setCount} sett</span>
      </button>
      <a class="button-quiet template-edit" href="#/templates/${encodeURIComponent(template.id)}">Rediger</a>
    </div>
  `;
}

export async function render(root) {
  const [active, templates, exercises] = await Promise.all([
    getActiveSession(), listTemplates(), listExercises({ includeArchived: true }),
  ]);
  const exercisesById = new Map(exercises.map((e) => [e.id, e]));

  root.innerHTML = `
    <h1 class="home-logo" aria-label="JACKO styrke">${bicepsIcon('home-logo-icon')}</h1>
    ${active
      ? '<a class="button button-primary" href="#/session">Fortsett økt</a>'
      : '<button type="button" class="button button-primary" id="start">Start tom økt</button>'}
    <div class="section-header">
      <h2>Maler</h2>
      <button type="button" class="icon-button" id="new-template" aria-label="Ny mal">+</button>
    </div>
    ${templates.length
      ? templates.map((template) => renderTemplate(template, exercisesById)).join('')
      : '<p class="muted">Ingen maler ennå. Trykk + for å lage en, eller lagre en økt som mal når du fullfører den.</p>'}
    <h2>Siste økt</h2>
    ${await renderLastSession()}
  `;

  root.querySelector('#start')?.addEventListener('click', async (event) => {
    event.target.disabled = true;
    await startSession();
    navigate('#/session');
  });

  root.querySelector('#new-template').addEventListener('click', async (event) => {
    event.target.disabled = true;
    const template = await createEmptyTemplate();
    navigate(`#/templates/${encodeURIComponent(template.id)}?new=1`);
  });

  root.addEventListener('click', async (event) => {
    const button = event.target.closest('.template-start');
    if (!button) return;
    if (active) {
      if (confirm('En økt pågår allerede. Vil du gå til den?')) navigate('#/session');
      return;
    }
    button.disabled = true;
    const template = templates.find((t) => t.id === button.dataset.template);
    await startSessionFromTemplate(template, exercisesById);
    navigate('#/session');
  });
}
