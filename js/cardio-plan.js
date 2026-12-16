// Ren logikk for kondisjonsøvelser: validering og tekst for øktformatet. Ingen DOM eller database.
// Antall drag hører til økta, ikke øvelsen. Eldre øvelser kan ha feltet intervals; det overses.
import { parseDecimal, formatNumber } from './format.js';

// Rekkefølgen her styrer både velgeren i «Ny øvelse» og gruppene i listene.
// En ny aktivitet er én linje. metric er 'speed' (km/t) eller 'watt', se METRICS i progress.js.
export const ACTIVITIES = {
  running: { label: 'Løping', metric: 'speed' },
  cycling: { label: 'Sykling', metric: 'watt' },
  skiing: { label: 'Ski', metric: 'watt' },
};

export const activityLabel = (activity) => ACTIVITIES[activity]?.label ?? '';
export const activityMetric = (activity) => ACTIVITIES[activity]?.metric ?? 'speed';

export class PlanError extends Error {}

/** Leser minutter drag og minutter pause fra skjemafelt (tekst med komma eller punktum). Tom pause er 0. */
export function parsePlan({ workMinutes, restMinutes }) {
  const work = parseDecimal(workMinutes);
  if (work == null || work <= 0 || work > 600) throw new PlanError('Minutter drag må være et tall over 0.');
  const restText = String(restMinutes ?? '').trim();
  const rest = restText === '' ? 0 : parseDecimal(restText);
  if (rest == null || rest > 600) throw new PlanError('Minutter pause må være 0 eller mer.');
  return { workMinutes: work, restMinutes: rest };
}

/** «4 min drag · 2 min pause», eller «45 min» for en rolig tur uten pause. */
export function describePlan({ workMinutes, restMinutes }) {
  const work = formatNumber(workMinutes);
  return restMinutes ? `${work} min drag · ${formatNumber(restMinutes)} min pause` : `${work} min`;
}

/** Øvelsene gruppert etter aktivitet i fast rekkefølge, med navn sortert innen gruppen. */
export function groupByActivity(exercises) {
  return Object.entries(ACTIVITIES)
    .map(([activity, { label }]) => ({
      activity,
      label,
      exercises: exercises
        .filter((exercise) => exercise.activity === activity)
        .sort((a, b) => a.name.localeCompare(b.name, 'nb')),
    }))
    .filter((group) => group.exercises.length);
}
