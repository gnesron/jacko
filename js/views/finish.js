import {
  getActiveSession, getSessionSets, finishSession, discardSession, getSessionsById, getExerciseHistory,
} from '../session-store.js';
import { listExercises } from '../exercise-store.js';
import { getTemplate, createTemplateFromSession, updateTemplateFromSession } from '../template-store.js';
import { summarizeSession } from '../session-summary.js';
import { sessionPRs } from '../progress.js';
import { formatDuration, formatNumber } from '../format.js';
import { escapeHtml } from '../html.js';
import { navigate } from '../router.js';
import { renderCardioFinish } from './cardio-finish.js';

function describePR(pr) {
  switch (pr.kind) {
    case 'weight': return `Tyngste vekt: ${formatNumber(pr.value)} kg`;
    case 'e1rm': return `Beste e1RM: ${formatNumber(pr.value, 1)} kg`;
    case 'repsAtWeight': return `Flest reps på ${formatNumber(pr.weightKg)} kg: ${pr.value}`;
    case 'reps': return `Flest reps: ${pr.value}`;
    case 'volume': return `Mest volum: ${formatNumber(pr.value, 1)} kg`;
    default: return pr.kind;
  }
}

async function findSessionPRs(session, sets) {
  const exercises = new Map((await listExercises({ includeArchived: true })).map((e) => [e.id, e]));
  const sessionsById = await getSessionsById();
  const exerciseIds = [...new Set(sets.map((set) => set.exerciseId))];
  const result = [];
  for (const exerciseId of exerciseIds) {
    const exercise = exercises.get(exerciseId);
    const history = await getExerciseHistory(exerciseId);
    const prs = sessionPRs(history, sessionsById, session, exercise?.type);
    if (prs.length) result.push({ name: exercise?.name ?? 'Ukjent øvelse', prs });
  }
  return result;
}

export async function render(root) {
  const session = await getActiveSession();
  if (!session) {
    navigate('#/');
    return;
  }
  if (session.category === 'cardio') {
    await renderCardioFinish(root, session);
    return;
  }
  const sets = await getSessionSets(session.id);
  const summary = summarizeSession(session, sets);
  const prsByExercise = await findSessionPRs(session, sets);
  const template = session.templateId ? await getTemplate(session.templateId) : null;

  root.innerHTML = `
    <div class="page-header">
      <h1>Fullfør økt</h1>
      <a class="button" href="#/session">Tilbake</a>
    </div>
    <div class="stats">
      <div class="card stat"><span class="muted">Varighet</span><strong>${formatDuration(summary.durationMs)}</strong></div>
      <div class="card stat"><span class="muted">Sett</span><strong>${summary.setCount}</strong></div>
      <div class="card stat"><span class="muted">Øvelser</span><strong>${summary.exerciseCount}</strong></div>
      <div class="card stat"><span class="muted">Volum</span><strong>${formatNumber(summary.volumeKg, 1)} kg</strong></div>
    </div>
    ${prsByExercise.length ? `
      <h2>Nye PR-er</h2>
      <div class="card pr-list">
        ${prsByExercise.map(({ name, prs }) => `
          <div class="pr-group">
            <strong>${escapeHtml(name)}</strong>
            <ul>${prs.map((pr) => `<li>${describePR(pr)}</li>`).join('')}</ul>
          </div>
        `).join('')}
      </div>
    ` : ''}
    ${summary.uncompletedCount ? `<p class="muted">${summary.uncompletedCount} sett er ikke huket av og blir fjernet.</p>` : ''}
    ${summary.setCount ? `
      <div class="card template-option">
        <label class="checkbox">
          <input type="checkbox" id="save-template">
          <span>${template ? `Oppdater malen «${escapeHtml(template.name)}» med denne økta` : 'Lagre som mal'}</span>
        </label>
        ${template ? '' : `
          <input type="text" id="template-name" placeholder="Navn, f.eks. Overkropp" autocomplete="off"
                 autocapitalize="sentences" enterkeyhint="done" aria-label="Navn på malen" hidden>
        `}
        <p class="form-error" role="alert" hidden></p>
      </div>
    ` : ''}
    ${summary.setCount
      ? '<button type="button" class="button button-primary" id="finish">Fullfør økt</button>'
      : `<p class="muted">Ingen sett er huket av.</p>
         <button type="button" class="button button-danger wide" id="discard">Forkast økt</button>`}
  `;

  const saveTemplate = root.querySelector('#save-template');
  const templateName = root.querySelector('#template-name');
  saveTemplate?.addEventListener('change', () => {
    if (!templateName) return;
    templateName.hidden = !saveTemplate.checked;
    if (saveTemplate.checked) templateName.focus();
  });

  root.querySelector('#finish')?.addEventListener('click', async (event) => {
    const errorEl = root.querySelector('.template-option .form-error');
    if (saveTemplate?.checked && templateName && !templateName.value.trim()) {
      errorEl.textContent = 'Gi malen et navn.';
      errorEl.hidden = false;
      templateName.focus();
      return;
    }
    event.target.disabled = true;
    if (saveTemplate?.checked) {
      if (template) await updateTemplateFromSession(template, sets);
      else await createTemplateFromSession(templateName.value, sets);
    }
    await finishSession(session);
    navigate('#/');
  });
  root.querySelector('#discard')?.addEventListener('click', async () => {
    if (!confirm('Forkaste hele økta?')) return;
    await discardSession(session);
    navigate('#/');
  });
}
