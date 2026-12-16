import {
  getSessionSets, addDrag, saveSet, deleteSet, getSessionsById, getExerciseHistory,
} from './session-store.js';
import {
  previousSessionSets, matchPrevious, compareDrag, dragPRs, priorSets, dragValue, METRICS,
} from './progress.js';
import { getHrSettings } from './hr-settings.js';
import { getExercise } from './exercise-store.js';
import { describePlan, activityMetric } from './cardio-plan.js';
import { inRange, HR_RANGE, METRIC_TEXT } from './cardio-summary.js';
import { formatInputNumber, formatPace, parseReps } from './format.js';
import { enableSwipeToDelete } from './swipe.js';

function formatPrevious(previous, metric) {
  const value = dragValue(previous, metric);
  if (!value) return '–';
  const short = METRIC_TEXT[metric].short(value);
  return previous.avgHr ? `${short} · ${previous.avgHr}` : short;
}

// Tempo finnes bare for fart; watt-drag har ingenting under feltet.
const paceText = (drag, metric) => (metric === 'speed' && drag.speedKmh ? formatPace(drag.speedKmh) : '');

function renderRow(drag, previous, deletable, metric) {
  const text = METRIC_TEXT[metric];
  const field = METRICS[metric].field;
  return `
    <div class="swipe ${deletable ? '' : 'no-swipe'}" data-set="${drag.id}">
      <button type="button" class="swipe-delete" data-action="delete-set" tabindex="-1">Slett</button>
      <div class="set-row ${drag.completedAt ? 'done' : ''}">
        <span class="set-num">${drag.setIndex}<span class="pr-badge" hidden>PR</span></span>
        <span class="prev"><span class="trend" aria-hidden="true"></span>${formatPrevious(previous, metric)}</span>
        <input data-field="${field}" data-value inputmode="${text.inputMode}" enterkeyhint="next" autocomplete="off"
               aria-label="${text.inputLabel}" value="${formatInputNumber(drag[field])}">
        <input data-field="avgHr" inputmode="numeric" pattern="[0-9]*" enterkeyhint="done" autocomplete="off"
               aria-label="Snittpuls" value="${formatInputNumber(drag.avgHr)}">
        <button type="button" class="check" data-action="toggle-done"
                aria-pressed="${Boolean(drag.completedAt)}" aria-label="Huk av drag">✓</button>
        <span class="drag-pace">${paceText(drag, metric)}</span>
      </div>
    </div>
  `;
}

/**
 * Tegner dragene i en kondisjonsøkt i cardsEl og håndterer all redigering.
 * Brukes både for den aktive økta og for fullførte økter i historikken. Returnerer en opprydder.
 */
export async function mountCardioEditor(cardsEl, session) {
  let drags = await getSessionSets(session.id);
  const exerciseId = drags[0]?.exerciseId;
  if (!exerciseId) {
    cardsEl.innerHTML = '<p class="muted">Økta har ingen drag.</p>';
    return () => {};
  }
  const [exercise, history, sessionsById, hr] = await Promise.all([
    getExercise(exerciseId), getExerciseHistory(exerciseId), getSessionsById(), getHrSettings(),
  ]);
  const metric = activityMetric(exercise?.activity);
  const text = METRIC_TEXT[metric];
  const field = METRICS[metric].field;
  const otherHistory = history.filter((set) => set.sessionId !== session.id);
  const previous = previousSessionSets(otherHistory, sessionsById, session);

  // Drag som hukes av i en gammel økt får øktas sluttid, så rekkefølgen i historikken stemmer.
  const completedAtNow = () => session.finishedAt ?? new Date().toISOString();
  const findDrag = (id) => drags.find((drag) => drag.id === id);

  function render() {
    const matches = matchPrevious(drags, previous);
    cardsEl.innerHTML = `
      <section class="card exercise-card">
        <header class="exercise-card-header">
          <p class="plan-line">${exercise ? describePlan(exercise) : ''}</p>
        </header>
        <div class="set-row set-head muted" aria-hidden="true">
          <span>Drag</span><span>Forrige</span><span>${text.column}</span><span>Puls</span><span>✓</span>
        </div>
        ${drags.map((drag, i) => renderRow(drag, matches[i], drags.length > 1, metric)).join('')}
        <button type="button" class="button add-set" data-action="add-drag">+ Drag</button>
      </section>
    `;
    updateStatuses();
  }

  // Oppdaterer farger og merker uten å tegne feltene på nytt, så fokus og tastatur blir stående.
  function updateStatuses() {
    const matches = matchPrevious(drags, previous);
    const allDrags = [...otherHistory, ...drags];
    drags.forEach((drag, i) => {
      const row = cardsEl.querySelector(`.swipe[data-set="${drag.id}"] .set-row`);
      if (!row) return;
      const done = Boolean(drag.completedAt);
      const status = done ? compareDrag(drag, matches[i], hr, metric) : 'none';
      const prs = done ? dragPRs(drag, priorSets(drag, allDrags, sessionsById, session), hr, metric) : [];
      row.classList.toggle('done', done);
      row.classList.toggle('good', status === 'better');
      row.classList.toggle('bad', status === 'worse');
      row.querySelector('.check').setAttribute('aria-pressed', String(done));
      row.querySelector('.trend').textContent = { better: '▲', worse: '▼' }[status] ?? '';
      row.querySelector('.pr-badge').hidden = !prs.length;
    });
  }

  async function reload() {
    drags = await getSessionSets(session.id);
    render();
  }

  function readInputs(row, drag) {
    drag[field] = text.parse(row.querySelector('[data-value]').value);
    drag.avgHr = parseReps(row.querySelector('[data-field="avgHr"]').value);
  }

  function markInvalid(input) {
    input.classList.add('invalid');
    setTimeout(() => input.classList.remove('invalid'), 1200);
  }

  async function toggleDone(swipeEl) {
    const drag = findDrag(swipeEl.dataset.set);
    const row = swipeEl.querySelector('.set-row');
    readInputs(row, drag);

    if (!drag.completedAt) {
      const valueInput = row.querySelector('[data-value]');
      const hrInput = row.querySelector('[data-field="avgHr"]');
      // Puls kan mangle, men det som er skrevet inn må være et rimelig tall.
      const invalid = [];
      if (!inRange(drag[field], text.range)) invalid.push(valueInput);
      if (hrInput.value.trim() && !inRange(drag.avgHr, HR_RANGE)) invalid.push(hrInput);
      if (invalid.length) {
        invalid.forEach(markInvalid);
        return;
      }
      document.activeElement?.blur();
    }

    drag.completedAt = drag.completedAt ? null : completedAtNow();
    updateStatuses();
    await saveSet(drag);
  }

  cardsEl.addEventListener('click', async (event) => {
    const button = event.target.closest('[data-action]');
    if (!button) return;
    const swipeEl = button.closest('.swipe');

    switch (button.dataset.action) {
      case 'toggle-done':
        await toggleDone(swipeEl);
        break;
      case 'add-drag':
        await addDrag(drags);
        await reload();
        break;
      case 'delete-set':
        if (drags.length < 2) return;
        await deleteSet(findDrag(swipeEl.dataset.set), drags);
        await reload();
        break;
      default:
    }
  });

  // Lagres ved hver endring, så ingenting går tapt om appen lukkes midt i økta.
  cardsEl.addEventListener('input', (event) => {
    const input = event.target.closest('[data-field]');
    if (!input) return;
    const swipeEl = input.closest('.swipe');
    const drag = findDrag(swipeEl.dataset.set);
    readInputs(swipeEl.querySelector('.set-row'), drag);
    swipeEl.querySelector('.drag-pace').textContent = paceText(drag, metric);
    updateStatuses();
    saveSet(drag);
  });

  cardsEl.addEventListener('focusin', (event) => {
    if (event.target.matches('[data-field]')) event.target.select();
  });

  const disableSwipe = enableSwipeToDelete(cardsEl);
  render();
  return disableSwipe;
}
