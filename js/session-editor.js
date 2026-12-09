import {
  getSessionSets, addSet, saveSet, deleteSet, removeExerciseFromSession, getSessionsById, getExerciseHistory,
} from './session-store.js';
import {
  previousSessionSets, matchPrevious, compareSet, isGoodStatus, priorSets, setPRs,
} from './progress.js';
import { listExercises } from './exercise-store.js';
import { groupByExercise, setLabels } from './session-summary.js';
import { formatInputNumber, formatNumber, parseDecimal, parseReps } from './format.js';
import { escapeHtml } from './html.js';
import { enableSwipeToDelete } from './swipe.js';

function formatPrevious(previous, isBodyweight) {
  if (!previous) return '–';
  return isBodyweight ? `${previous.reps} reps` : `${formatNumber(previous.weightKg)} × ${previous.reps}`;
}

function renderSetRow(set, label, exercise, previous) {
  const isBodyweight = exercise?.type === 'bodyweight_reps';
  return `
    <div class="swipe" data-set="${set.id}">
      <button type="button" class="swipe-delete" data-action="delete-set" tabindex="-1">Slett</button>
      <div class="set-row ${set.isWarmup ? 'warmup' : ''}">
        <button type="button" class="set-num" data-action="toggle-warmup"
                aria-label="Sett ${label}, trykk for å veksle oppvarming">${label}<span class="pr-badge" hidden>PR</span></button>
        <span class="prev"><span class="trend" aria-hidden="true"></span>${formatPrevious(previous, isBodyweight)}</span>
        ${isBodyweight
          ? '<span class="bw muted">KV</span>'
          : `<input data-field="weightKg" inputmode="decimal" enterkeyhint="next" autocomplete="off"
                    aria-label="Kilo" value="${formatInputNumber(set.weightKg)}">`}
        <input data-field="reps" inputmode="numeric" pattern="[0-9]*" enterkeyhint="done" autocomplete="off"
               aria-label="Repetisjoner" value="${formatInputNumber(set.reps)}">
        <button type="button" class="check" data-action="toggle-done"
                aria-pressed="${Boolean(set.completedAt)}" aria-label="Huk av sett">✓</button>
      </div>
    </div>
  `;
}

function renderCard(group, exercise, previousSets) {
  const labels = setLabels(group.sets);
  const matches = matchPrevious(group.sets, previousSets);
  return `
    <section class="card exercise-card" data-exercise="${group.exerciseId}">
      <header class="exercise-card-header">
        <h2>${escapeHtml(exercise?.name ?? 'Ukjent øvelse')}</h2>
        <button type="button" class="button-quiet" data-action="remove-exercise">Fjern</button>
      </header>
      <div class="set-row set-head muted" aria-hidden="true">
        <span>Sett</span><span>Forrige</span><span>kg</span><span>Reps</span><span>✓</span>
      </div>
      ${group.sets.map((set, i) => renderSetRow(set, labels[i], exercise, matches[i])).join('')}
      <button type="button" class="button add-set" data-action="add-set">+ Sett</button>
    </section>
  `;
}

/**
 * Tegner øvelseskortene for en økt i cardsEl og håndterer all redigering av sett.
 * Brukes både for den aktive økta og for fullførte økter i historikken.
 * Returnerer en opprydder.
 */
export async function mountSessionEditor(cardsEl, session) {
  const exercises = new Map((await listExercises({ includeArchived: true })).map((e) => [e.id, e]));
  let sets = await getSessionSets(session.id);
  const sessionsById = await getSessionsById();

  // Historikk fra andre økter endres ikke mens skjermen er åpen, så den hentes én gang per øvelse.
  const otherHistory = new Map();
  async function loadHistory() {
    const ids = [...new Set(sets.map((set) => set.exerciseId))].filter((id) => !otherHistory.has(id));
    await Promise.all(ids.map(async (id) => {
      const history = (await getExerciseHistory(id)).filter((set) => set.sessionId !== session.id);
      otherHistory.set(id, { history, previous: previousSessionSets(history, sessionsById, session) });
    }));
  }
  await loadHistory();

  // Sett som hukes av i en gammel økt får øktas sluttid, så rekkefølgen i historikken stemmer.
  const completedAtNow = () => session.finishedAt ?? new Date().toISOString();

  const setsFor = (exerciseId) => sets.filter((set) => set.exerciseId === exerciseId);
  const findSet = (id) => sets.find((set) => set.id === id);

  function renderCards() {
    const groups = groupByExercise(sets);
    cardsEl.innerHTML = groups.length
      ? groups.map((group) => renderCard(group, exercises.get(group.exerciseId), otherHistory.get(group.exerciseId).previous)).join('')
      : '<p class="muted">Legg til en øvelse for å begynne.</p>';
    updateStatuses();
  }

  // Oppdaterer farger og merker uten å tegne feltene på nytt, så fokus og tastatur blir stående.
  function updateStatuses() {
    for (const group of groupByExercise(sets)) {
      const type = exercises.get(group.exerciseId)?.type;
      const { history, previous } = otherHistory.get(group.exerciseId);
      const allSets = [...history, ...group.sets];
      const matches = matchPrevious(group.sets, previous);

      group.sets.forEach((set, i) => {
        const swipeEl = cardsEl.querySelector(`.swipe[data-set="${set.id}"]`);
        if (!swipeEl) return;
        const done = Boolean(set.completedAt);
        const status = done && !set.isWarmup ? compareSet(set, matches[i], type) : 'none';
        const prs = done ? setPRs(set, priorSets(set, allSets, sessionsById, session), type) : [];
        const row = swipeEl.querySelector('.set-row');
        row.classList.toggle('done', done);
        row.classList.toggle('good', isGoodStatus(status));
        row.classList.toggle('bad', status === 'worse');
        row.querySelector('.check').setAttribute('aria-pressed', String(done));
        row.querySelector('.trend').textContent = { better: '▲', tradeoff_up: '▲', worse: '▼' }[status] ?? '';
        row.querySelector('.pr-badge').hidden = !prs.length;
      });
    }
  }

  async function reload() {
    sets = await getSessionSets(session.id);
    await loadHistory();
    renderCards();
  }

  function readInputs(row, set) {
    const weightInput = row.querySelector('[data-field="weightKg"]');
    if (weightInput) set.weightKg = parseDecimal(weightInput.value);
    set.reps = parseReps(row.querySelector('[data-field="reps"]').value);
  }

  function markInvalid(input) {
    input.classList.add('invalid');
    setTimeout(() => input.classList.remove('invalid'), 1200);
  }

  async function toggleDone(swipeEl) {
    const set = findSet(swipeEl.dataset.set);
    const row = swipeEl.querySelector('.set-row');
    readInputs(row, set);

    if (!set.completedAt) {
      const exercise = exercises.get(set.exerciseId);
      const missing = [];
      if (exercise?.type !== 'bodyweight_reps' && set.weightKg == null) missing.push(row.querySelector('[data-field="weightKg"]'));
      if (!set.reps) missing.push(row.querySelector('[data-field="reps"]'));
      if (missing.length) {
        missing.forEach(markInvalid);
        return;
      }
      document.activeElement?.blur();
    }

    set.completedAt = set.completedAt ? null : completedAtNow();
    updateStatuses();
    await saveSet(set);
  }

  cardsEl.addEventListener('click', async (event) => {
    const button = event.target.closest('[data-action]');
    if (!button) return;
    const swipeEl = button.closest('.swipe');
    const card = button.closest('.exercise-card');

    switch (button.dataset.action) {
      case 'toggle-done':
        await toggleDone(swipeEl);
        break;
      case 'toggle-warmup': {
        const set = findSet(swipeEl.dataset.set);
        set.isWarmup = !set.isWarmup;
        await saveSet(set);
        renderCards();
        break;
      }
      case 'add-set':
        await addSet(setsFor(card.dataset.exercise));
        await reload();
        break;
      case 'delete-set':
        await deleteSet(findSet(swipeEl.dataset.set), setsFor(card.dataset.exercise));
        await reload();
        break;
      case 'remove-exercise': {
        const name = exercises.get(card.dataset.exercise)?.name ?? 'øvelsen';
        if (!confirm(`Fjerne ${name} fra økta?`)) return;
        await removeExerciseFromSession(setsFor(card.dataset.exercise));
        await reload();
        break;
      }
      default:
    }
  });

  // Lagres ved hver endring, så ingenting går tapt om appen lukkes midt i et sett.
  cardsEl.addEventListener('input', (event) => {
    const input = event.target.closest('[data-field]');
    if (!input) return;
    const swipeEl = input.closest('.swipe');
    const set = findSet(swipeEl.dataset.set);
    readInputs(swipeEl.querySelector('.set-row'), set);
    updateStatuses();
    saveSet(set);
  });

  cardsEl.addEventListener('focusin', (event) => {
    if (event.target.matches('[data-field]')) event.target.select();
  });

  const disableSwipe = enableSwipeToDelete(cardsEl);
  renderCards();
  return disableSwipe;
}
