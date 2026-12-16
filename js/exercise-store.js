import { getAll, get, put, remove, countFromIndex } from './db.js';
import { parsePlan, ACTIVITIES } from './cardio-plan.js';

export const EXERCISE_TYPES = {
  weight_reps: 'Vekt og reps',
  bodyweight_reps: 'Kroppsvekt',
};

export function normalizeName(name) {
  return name.trim().replace(/\s+/g, ' ');
}

function sameName(a, b) {
  return a.localeCompare(b, 'nb', { sensitivity: 'accent' }) === 0;
}

export function matchesQuery(exercise, query) {
  const q = query.trim().toLocaleLowerCase('nb');
  return !q || exercise.name.toLocaleLowerCase('nb').includes(q);
}

// Uten category gis alle øvelser; det trengs når id-er fra gamle sett skal slås opp.
export async function listExercises({ includeArchived = false, category = null } = {}) {
  const all = await getAll('exercises');
  return all
    .filter((exercise) => includeArchived || !exercise.archived)
    .filter((exercise) => !category || exercise.category === category)
    .sort((a, b) => a.name.localeCompare(b.name, 'nb'));
}

export function getExercise(id) {
  return get('exercises', id);
}

// Navn er unike på tvers av styrke og kondisjon, så import kan slå sammen øvelser etter navn.
async function assertUniqueName(cleanName) {
  const existing = await getAll('exercises');
  if (existing.some((exercise) => sameName(exercise.name, cleanName))) {
    throw new Error(`Det finnes allerede en øvelse som heter «${cleanName}».`);
  }
}

export async function createExercise({ name, type }) {
  const cleanName = normalizeName(name ?? '');
  if (!cleanName) throw new Error('Øvelsen må ha et navn.');
  if (!EXERCISE_TYPES[type]) throw new Error(`Ukjent øvelsestype: ${type}`);

  await assertUniqueName(cleanName);
  const exercise = {
    id: crypto.randomUUID(),
    name: cleanName,
    type,
    category: 'strength',
    muscleGroup: null,
    archived: false,
    createdAt: new Date().toISOString(),
  };
  await put('exercises', exercise);
  return exercise;
}

/** fields er tekst fra skjemaet; parsePlan kaster PlanError med en forklaring. */
export async function createCardioExercise({ name, activity = 'running', ...fields }) {
  const cleanName = normalizeName(name ?? '');
  if (!cleanName) throw new Error('Øvelsen må ha et navn.');
  if (!ACTIVITIES[activity]) throw new Error(`Ukjent aktivitet: ${activity}`);
  const plan = parsePlan(fields);
  await assertUniqueName(cleanName);
  const exercise = {
    id: crypto.randomUUID(),
    name: cleanName,
    type: 'run',
    category: 'cardio',
    activity,
    ...plan,
    muscleGroup: null,
    archived: false,
    createdAt: new Date().toISOString(),
  };
  await put('exercises', exercise);
  return exercise;
}

// Også sett i en pågående økt teller, slik at en øvelse i bruk ikke kan slettes.
export async function canDeleteExercise(id) {
  return (await countFromIndex('sets', 'exerciseId', id)) === 0;
}

export async function deleteExercise(id) {
  if (!(await canDeleteExercise(id))) {
    throw new Error('Øvelsen har registrerte sett og kan ikke slettes.');
  }
  await remove('exercises', id);
}

export function setArchived(exercise, archived) {
  return put('exercises', { ...exercise, archived });
}
