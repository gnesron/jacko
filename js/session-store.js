import { getAll, get, getAllFromIndex, put, transaction } from './db.js';
import { previousSessionSets } from './progress.js';

// Sett som ikke er huket av lagres med completedAt: null. Null er ikke en gyldig
// IndexedDB-nøkkel, så de havner aldri i indeksen [exerciseId, completedAt].

export async function getActiveSession() {
  const sessions = await getAll('sessions');
  return sessions.find((session) => !session.finishedAt) ?? null;
}

export async function getLastFinishedSession(category) {
  const sessions = await getAll('sessions');
  return sessions
    .filter((session) => session.finishedAt && session.category === category)
    .sort((a, b) => b.startedAt.localeCompare(a.startedAt))[0] ?? null;
}

export async function listFinishedSessions() {
  const sessions = await getAll('sessions');
  return sessions
    .filter((session) => session.finishedAt)
    .sort((a, b) => b.startedAt.localeCompare(a.startedAt));
}

export function getAllSets() {
  return getAll('sets');
}

// Sett som ikke er huket av når man forlater en fullført økt i historikken, forkastes som ved fullføring.
export async function removeUncompletedSets(session) {
  const sets = await getSessionSets(session.id);
  const uncompleted = sets.filter((set) => !set.completedAt);
  if (!uncompleted.length) return;
  await transaction('sets', 'readwrite', (tx) => {
    uncompleted.forEach((set) => tx.objectStore('sets').delete(set.id));
  });
}

export function getSession(id) {
  return get('sessions', id);
}

export async function startSession({ name = 'Økt', templateId = null } = {}) {
  const active = await getActiveSession();
  if (active) return active;
  const session = {
    id: crypto.randomUUID(),
    templateId,
    category: 'strength',
    name,
    startedAt: new Date().toISOString(),
    finishedAt: null,
    notes: null,
  };
  await put('sessions', session);
  return session;
}

export async function getSessionSets(sessionId) {
  const sets = await getAllFromIndex('sets', 'sessionId', sessionId);
  return sets.sort((a, b) => a.order - b.order || a.setIndex - b.setIndex);
}

function newSet(sessionId, exerciseId, order, setIndex, from = {}) {
  return {
    id: crypto.randomUUID(),
    sessionId,
    exerciseId,
    order,
    setIndex,
    weightKg: from.weightKg ?? null,
    reps: from.reps ?? null,
    isWarmup: false,
    completedAt: null,
  };
}

export async function getSessionsById() {
  return new Map((await getAll('sessions')).map((session) => [session.id, session]));
}

export function getExerciseHistory(exerciseId) {
  return getAllFromIndex('sets', 'exerciseId', exerciseId);
}

// Øvelsen får like mange sett som forrige gang (eller plannedSets fra en mal),
// forhåndsutfylt med forrige økts verdier. Ekstra planlagte sett kopierer forrige økts siste sett.
export async function addExerciseToSession(session, exerciseId, plannedSets = null) {
  const [sessionSets, history, sessionsById] = await Promise.all([
    getSessionSets(session.id), getExerciseHistory(exerciseId), getSessionsById(),
  ]);
  const order = sessionSets.reduce((max, set) => Math.max(max, set.order), 0) + 1;
  const previous = previousSessionSets(history, sessionsById, session);
  const count = plannedSets ?? Math.max(previous.length, 1);
  const sets = Array.from({ length: count }, (_, i) => (
    newSet(session.id, exerciseId, order, i + 1, previous[i] ?? previous[previous.length - 1])
  ));
  await transaction('sets', 'readwrite', (tx) => {
    sets.forEach((set) => tx.objectStore('sets').put(set));
  });
  return sets;
}

function newDrag(sessionId, exerciseId, setIndex, from) {
  return {
    id: crypto.randomUUID(),
    sessionId,
    exerciseId,
    order: 1,
    setIndex,
    weightKg: null,
    reps: null,
    speedKmh: from.speedKmh ?? null,
    avgHr: from.avgHr ?? null,
    durationSec: from.durationSec ?? null,
    isWarmup: false,
    completedAt: null,
  };
}

/**
 * En kondisjonsøkt får like mange drag som forrige gang øvelsen ble gjort (første gang ett),
 * forhåndsutfylt med fart og puls derfra. Dragtiden kommer alltid fra øvelsen.
 */
export async function startCardioSession(exercise) {
  if (await getActiveSession()) throw new Error('En økt pågår allerede.');
  const session = {
    id: crypto.randomUUID(),
    templateId: null,
    category: 'cardio',
    name: exercise.name,
    startedAt: new Date().toISOString(),
    finishedAt: null,
    notes: null,
  };
  const [history, sessionsById] = await Promise.all([getExerciseHistory(exercise.id), getSessionsById()]);
  const previous = previousSessionSets(history, sessionsById, session);
  const durationSec = Math.round(exercise.workMinutes * 60);
  const drags = Array.from({ length: Math.max(previous.length, 1) }, (_, i) => (
    newDrag(session.id, exercise.id, i + 1, { ...(previous[i] ?? previous[previous.length - 1]), durationSec })
  ));
  await transaction(['sessions', 'sets'], 'readwrite', (tx) => {
    tx.objectStore('sessions').put(session);
    drags.forEach((drag) => tx.objectStore('sets').put(drag));
  });
  return session;
}

// Nytt drag kopierer fart, puls og varighet fra det siste draget.
export async function addDrag(drags) {
  const last = drags[drags.length - 1];
  const drag = newDrag(last.sessionId, last.exerciseId, last.setIndex + 1, last);
  await put('sets', drag);
  return drag;
}

// Nytt sett kopierer verdiene fra det siste settet på øvelsen.
export async function addSet(exerciseSets) {
  const last = exerciseSets[exerciseSets.length - 1];
  const set = newSet(last.sessionId, last.exerciseId, last.order, last.setIndex + 1, last);
  await put('sets', set);
  return set;
}

export function saveSet(set) {
  return put('sets', set);
}

export function deleteSet(set, exerciseSets) {
  const remaining = exerciseSets.filter((other) => other.id !== set.id);
  remaining.forEach((other, i) => { other.setIndex = i + 1; });
  return transaction('sets', 'readwrite', (tx) => {
    const store = tx.objectStore('sets');
    store.delete(set.id);
    remaining.forEach((other) => store.put(other));
  }).then(() => remaining);
}

export function removeExerciseFromSession(exerciseSets) {
  return transaction('sets', 'readwrite', (tx) => {
    const store = tx.objectStore('sets');
    exerciseSets.forEach((set) => store.delete(set.id));
  });
}

// Sett som ikke er huket av, forkastes når økta fullføres.
export async function finishSession(session) {
  const sets = await getSessionSets(session.id);
  const finished = { ...session, finishedAt: new Date().toISOString() };
  await transaction(['sessions', 'sets'], 'readwrite', (tx) => {
    const setStore = tx.objectStore('sets');
    sets.filter((set) => !set.completedAt).forEach((set) => setStore.delete(set.id));
    tx.objectStore('sessions').put(finished);
  });
  return finished;
}

export async function discardSession(session) {
  const sets = await getSessionSets(session.id);
  await transaction(['sessions', 'sets'], 'readwrite', (tx) => {
    const setStore = tx.objectStore('sets');
    sets.forEach((set) => setStore.delete(set.id));
    tx.objectStore('sessions').delete(session.id);
  });
}
