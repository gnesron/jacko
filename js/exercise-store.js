import { getAll, get, put } from './db.js';

export const EXERCISE_TYPES = {
  weight_reps: 'Vekt og reps',
  bodyweight_reps: 'Kroppsvekt',
};

export const MUSCLE_GROUPS = [
  'Bryst', 'Rygg', 'Skuldre', 'Biceps', 'Triceps', 'Underarmer',
  'Lår forside', 'Lår bakside', 'Sete', 'Legger', 'Mage', 'Helkropp', 'Annet',
];

export function normalizeName(name) {
  return name.trim().replace(/\s+/g, ' ');
}

function sameName(a, b) {
  return a.localeCompare(b, 'nb', { sensitivity: 'accent' }) === 0;
}

export async function listExercises({ includeArchived = false } = {}) {
  const all = await getAll('exercises');
  return all
    .filter((exercise) => includeArchived || !exercise.archived)
    .sort((a, b) => a.name.localeCompare(b.name, 'nb'));
}

export function getExercise(id) {
  return get('exercises', id);
}

export async function createExercise({ name, type, muscleGroup }) {
  const cleanName = normalizeName(name);
  if (!cleanName) throw new Error('Øvelsen må ha et navn.');
  if (!EXERCISE_TYPES[type]) throw new Error(`Ukjent øvelsestype: ${type}`);

  const existing = await getAll('exercises');
  if (existing.some((exercise) => sameName(exercise.name, cleanName))) {
    throw new Error(`Det finnes allerede en øvelse som heter «${cleanName}».`);
  }

  const exercise = {
    id: crypto.randomUUID(),
    name: cleanName,
    type,
    muscleGroup: muscleGroup || null,
    archived: false,
    createdAt: new Date().toISOString(),
  };
  await put('exercises', exercise);
  return exercise;
}
