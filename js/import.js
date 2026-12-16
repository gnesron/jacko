// Ren logikk for import av en eksportfil: validering og hva som skal skrives. Ingen DOM eller database.
import { SCHEMA_VERSION } from './migrations.js';
import { upgradeData, CATEGORIES } from './upgrade.js';

export const DATA_STORES = ['exercises', 'sessions', 'sets', 'templates'];
const EXERCISE_TYPES = ['weight_reps', 'bodyweight_reps', 'time', 'run'];

export class ImportError extends Error {}

function check(condition, message) {
  if (!condition) throw new ImportError(message);
}

/**
 * Kaster ImportError med en forklaring hvis fila ikke er en gyldig JACKO-eksport.
 * Returnerer data løftet til appens schemaVersion, slik databasemigreringen ville gjort.
 */
export function validateBackup(backup) {
  check(backup && typeof backup === 'object', 'Fila er ikke en JACKO-backup.');
  check(backup.app === 'jacko', 'Fila er ikke en JACKO-backup.');
  check(Number.isInteger(backup.schemaVersion) && backup.schemaVersion >= 1, 'Fila mangler gyldig schemaVersion.');
  check(backup.schemaVersion <= SCHEMA_VERSION, 'Fila er laget av en nyere versjon av appen. Oppdater appen først.');
  check(backup.data && typeof backup.data === 'object', 'Fila mangler data.');

  for (const store of [...DATA_STORES, 'meta']) {
    check(Array.isArray(backup.data[store] ?? []), `«${store}» i fila er ikke en liste.`);
  }
  const raw = Object.fromEntries([...DATA_STORES, 'meta'].map((store) => [store, backup.data[store] ?? []]));

  for (const store of DATA_STORES) {
    for (const record of raw[store]) {
      check(record && typeof record.id === 'string' && record.id, `En rad i «${store}» mangler id.`);
    }
  }
  const data = upgradeData(raw, backup.schemaVersion, SCHEMA_VERSION);

  for (const exercise of data.exercises) {
    check(typeof exercise.name === 'string' && exercise.name.trim(), 'En øvelse mangler navn.');
    check(EXERCISE_TYPES.includes(exercise.type), `Ukjent øvelsestype: ${exercise.type}`);
    check(CATEGORIES.includes(exercise.category), `Ukjent kategori: ${exercise.category}`);
  }
  for (const session of data.sessions) {
    check(typeof session.startedAt === 'string', 'En økt mangler starttid.');
    check(CATEGORIES.includes(session.category), `Ukjent kategori: ${session.category}`);
  }
  for (const set of data.sets) {
    check(typeof set.sessionId === 'string' && typeof set.exerciseId === 'string', 'Et sett mangler økt eller øvelse.');
  }
  for (const template of data.templates) {
    check(Array.isArray(template.exercises), 'En mal mangler øvelsesliste.');
  }
  for (const row of data.meta) {
    check(row && typeof row.key === 'string', 'En rad i «meta» mangler key.');
  }
  return data;
}

export function countRecords(data) {
  return Object.fromEntries(DATA_STORES.map((store) => [store, data[store].length]));
}

/** Erstatt: alt i fila skrives, og schemaVersion i meta beholdes fra appen. */
export function planReplace(data) {
  return {
    ...Object.fromEntries(DATA_STORES.map((store) => [store, data[store]])),
    meta: data.meta.filter((row) => row.key !== 'schemaVersion'),
  };
}

const sameName = (a, b) => a.localeCompare(b, 'nb', { sensitivity: 'accent' }) === 0;

/**
 * Slå sammen: bare det som ikke finnes fra før legges til, og ingenting lokalt endres.
 * - Øvelser med samme id eller samme navn regnes som samme øvelse; settene pekes om til den lokale.
 * - Økter med samme id hoppes over sammen med settene sine.
 * - En uferdig økt i fila hoppes over hvis det allerede finnes en aktiv økt (bare én kan være aktiv).
 * - Maler med samme id eller navn hoppes over.
 */
export function planMerge(existing, data) {
  const exerciseIdMap = new Map();
  const exercises = [];
  for (const exercise of data.exercises) {
    const match = existing.exercises.find((local) => local.id === exercise.id)
      ?? existing.exercises.find((local) => sameName(local.name, exercise.name))
      ?? exercises.find((added) => sameName(added.name, exercise.name));
    if (match) {
      exerciseIdMap.set(exercise.id, match.id);
    } else {
      exerciseIdMap.set(exercise.id, exercise.id);
      exercises.push(exercise);
    }
  }
  const mapExercise = (id) => exerciseIdMap.get(id) ?? id;

  const localSessionIds = new Set(existing.sessions.map((session) => session.id));
  let hasActive = existing.sessions.some((session) => !session.finishedAt);
  const sessions = [];
  for (const session of data.sessions) {
    if (localSessionIds.has(session.id)) continue;
    if (!session.finishedAt) {
      if (hasActive) continue;
      hasActive = true;
    }
    sessions.push(session);
  }

  const addedSessionIds = new Set(sessions.map((session) => session.id));
  const localSetIds = new Set(existing.sets.map((set) => set.id));
  const sets = data.sets
    .filter((set) => addedSessionIds.has(set.sessionId) && !localSetIds.has(set.id))
    .map((set) => ({ ...set, exerciseId: mapExercise(set.exerciseId) }));

  const templates = data.templates
    .filter((template) => !existing.templates.some((local) => local.id === template.id || sameName(local.name, template.name)))
    .map((template) => ({
      ...template,
      exercises: template.exercises.map((item) => ({ ...item, exerciseId: mapExercise(item.exerciseId) })),
    }));

  return { exercises, sessions, sets, templates, meta: [] };
}
