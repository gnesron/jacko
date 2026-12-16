// Ren logikk for kondisjonsøvelser: validering og tekst for øktformatet. Ingen DOM eller database.
import { parseDecimal, parseReps, formatNumber } from './format.js';

export const ACTIVITIES = { running: 'Løping' };

export class PlanError extends Error {}

/**
 * Leser antall drag, minutter drag og minutter pause fra skjemafelt (tekst med komma eller punktum).
 * Med ett drag finnes ingen pause, så den settes til 0.
 */
export function parsePlan({ intervals, workMinutes, restMinutes }) {
  const count = parseReps(intervals);
  if (count == null || count < 1 || count > 50) throw new PlanError('Antall drag må være et helt tall fra 1 til 50.');
  const work = parseDecimal(workMinutes);
  if (work == null || work <= 0 || work > 600) throw new PlanError('Minutter drag må være et tall over 0.');
  const restText = String(restMinutes ?? '').trim();
  const rest = count === 1 || restText === '' ? 0 : parseDecimal(restText);
  if (rest == null || rest > 600) throw new PlanError('Minutter pause må være 0 eller mer.');
  return { intervals: count, workMinutes: work, restMinutes: rest };
}

/** «4 × 4 min · 2 min pause», eller «1 × 30 min» for en rolig tur. */
export function describePlan({ intervals, workMinutes, restMinutes }) {
  const work = `${intervals} × ${formatNumber(workMinutes)} min`;
  return restMinutes ? `${work} · ${formatNumber(restMinutes)} min pause` : work;
}

/** Øvelsene gruppert etter aktivitet i fast rekkefølge, med navn sortert innen gruppen. */
export function groupByActivity(exercises) {
  return Object.entries(ACTIVITIES)
    .map(([activity, label]) => ({
      activity,
      label,
      exercises: exercises
        .filter((exercise) => exercise.activity === activity)
        .sort((a, b) => a.name.localeCompare(b.name, 'nb')),
    }))
    .filter((group) => group.exercises.length);
}
