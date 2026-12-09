import { getAll, get, put, remove } from './db.js';
import { getActiveSession, startSession, addExerciseToSession } from './session-store.js';
import { groupByExercise } from './session-summary.js';
import { isWorkingSet } from './progress.js';

export async function listTemplates() {
  const templates = await getAll('templates');
  return templates.sort((a, b) => a.name.localeCompare(b.name, 'nb'));
}

export function getTemplate(id) {
  return get('templates', id);
}

export function saveTemplate(template) {
  return put('templates', template);
}

export function deleteTemplate(id) {
  return remove('templates', id);
}

/** Malens øvelser i øktas rekkefølge, med antall arbeidssett som planlagt antall. */
export function templateExercisesFromSets(sets) {
  return groupByExercise(sets.filter(isWorkingSet))
    .map((group) => ({ exerciseId: group.exerciseId, sets: group.sets.length }));
}

export async function createEmptyTemplate() {
  const template = { id: crypto.randomUUID(), name: 'Ny mal', exercises: [] };
  await saveTemplate(template);
  return template;
}

export const DEFAULT_TEMPLATE_SETS = 3;

export async function addExerciseToTemplate(templateId, exerciseId) {
  const template = await getTemplate(templateId);
  if (template.exercises.some((item) => item.exerciseId === exerciseId)) return template;
  const updated = { ...template, exercises: [...template.exercises, { exerciseId, sets: DEFAULT_TEMPLATE_SETS }] };
  await saveTemplate(updated);
  return updated;
}

export async function createTemplateFromSession(name, sets) {
  const cleanName = name.trim().replace(/\s+/g, ' ');
  if (!cleanName) throw new Error('Malen må ha et navn.');
  const template = { id: crypto.randomUUID(), name: cleanName, exercises: templateExercisesFromSets(sets) };
  await saveTemplate(template);
  return template;
}

export async function updateTemplateFromSession(template, sets) {
  const updated = { ...template, exercises: templateExercisesFromSets(sets) };
  await saveTemplate(updated);
  return updated;
}

export async function startSessionFromTemplate(template, exercisesById) {
  if (await getActiveSession()) throw new Error('En økt pågår allerede.');
  const session = await startSession({ name: template.name, templateId: template.id });
  for (const { exerciseId, sets } of template.exercises) {
    if (exercisesById.has(exerciseId)) await addExerciseToSession(session, exerciseId, sets);
  }
  return session;
}
