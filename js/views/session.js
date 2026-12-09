import {
  getActiveSession, startSession, getSessionSets, addSet, saveSet, deleteSet,
  removeExerciseFromSession, discardSession,
} from '../session-store.js';
import { listExercises } from '../exercise-store.js';
import { groupByExercise, setLabels } from '../session-summary.js';
import { formatDuration, formatInputNumber, parseDecimal, parseReps } from '../format.js';
import { escapeHtml } from '../html.js';
import { enableSwipeToDelete } from '../swipe.js';

function renderSetRow(set, label, exercise) {
  const isBodyweight = exercise?.type === 'bodyweight_reps';
  return `
    <div class="swipe" data-set="${set.id}">
      <button type="button" class="swipe-delete" data-action="delete-set" tabindex="-1">Slett</button>
      <div class="set-row ${set.completedAt ? 'done' : ''} ${set.isWarmup ? 'warmup' : ''}">
        <button type="button" class="set-num" data-action="toggle-warmup"
                aria-label="Sett ${label}, trykk for å veksle oppvarming">${label}</button>
        <span class="prev muted">–</span>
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

function renderCard(group, exercise) {
  const labels = setLabels(group.sets);
  return `
    <section class="card exercise-card" data-exercise="${group.exerciseId}">
      <header class="exercise-card-header">
        <h2>${escapeHtml(exercise?.name ?? 'Ukjent øvelse')}</h2>
        <button type="button" class="button-quiet" data-action="remove-exercise">Fjern</button>
      </header>
      <div class="set-row set-head muted" aria-hidden="true">
        <span>Sett</span><span>Forrige</span><span>kg</span><span>Reps</span><span>✓</span>
      </div>
      ${group.sets.map((set, i) => renderSetRow(set, labels[i], exercise)).join('')}
      <button type="button" class="button add-set" data-action="add-set">+ Sett</button>
    </section>
  `;
}

export async function render(root) {
  const session = await getActiveSession();
  if (!session) {
    root.innerHTML = `
      <h1>Ingen aktiv økt</h1>
      <button type="button" class="button button-primary" id="start">Start tom økt</button>
    `;
    root.querySelector('#start').addEventListener('click', async () => {
      await startSession();
      location.hash = '#/session';
    });
    return undefined;
  }

  const exercises = new Map((await listExercises({ includeArchived: true })).map((e) => [e.id, e]));
  let sets = await getSessionSets(session.id);

  root.innerHTML = `
    <div class="page-header">
      <div>
        <h1 class="session-title">${escapeHtml(session.name)}</h1>
        <div class="muted elapsed"></div>
      </div>
      <a class="button button-accent" href="#/session/finish">Fullfør</a>
    </div>
    <div class="cards"></div>
    <a class="button wide" href="#/session/add">+ Øvelse</a>
    <button type="button" class="button-quiet danger wide" id="discard">Forkast økt</button>
  `;

  const cardsEl = root.querySelector('.cards');
  const elapsedEl = root.querySelector('.elapsed');

  const setsFor = (exerciseId) => sets.filter((set) => set.exerciseId === exerciseId);
  const findSet = (id) => sets.find((set) => set.id === id);

  function renderCards() {
    const groups = groupByExercise(sets);
    cardsEl.innerHTML = groups.length
      ? groups.map((group) => renderCard(group, exercises.get(group.exerciseId))).join('')
      : '<p class="muted">Legg til en øvelse for å begynne.</p>';
  }

  async function reload() {
    sets = await getSessionSets(session.id);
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

    set.completedAt = set.completedAt ? null : new Date().toISOString();
    row.classList.toggle('done', Boolean(set.completedAt));
    row.querySelector('.check').setAttribute('aria-pressed', String(Boolean(set.completedAt)));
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
    saveSet(set);
  });

  cardsEl.addEventListener('focusin', (event) => {
    if (event.target.matches('[data-field]')) event.target.select();
  });

  root.querySelector('#discard').addEventListener('click', async () => {
    if (!confirm('Forkaste hele økta? Alle sett i den blir slettet.')) return;
    await discardSession(session);
    location.hash = '#/';
  });

  const disableSwipe = enableSwipeToDelete(cardsEl);
  renderCards();

  const tick = () => { elapsedEl.textContent = formatDuration(Date.now() - new Date(session.startedAt)); };
  tick();
  const timer = setInterval(tick, 1000);

  return () => {
    clearInterval(timer);
    disableSwipe();
  };
}
