// Ren logikk for kondisjonsdrag: distanse og snitt for en økt. Ingen DOM eller database.
import { isWorkingSet, dragDistanceKm } from './progress.js';
import { formatDistance, formatNumber, formatSpeed } from './format.js';

export { dragDistanceKm };

/**
 * Snittfart er total distanse delt på total dragtid, så lange drag teller mer.
 * Snittpuls vektes også med dragtid, og bare drag med puls tas med.
 */
export function summarizeCardio(session, sets) {
  const drags = sets.filter(isWorkingSet);
  const seconds = drags.reduce((sum, set) => sum + (set.durationSec ?? 0), 0);
  const distanceKm = drags.reduce((sum, set) => sum + dragDistanceKm(set), 0);
  const withHr = drags.filter((set) => set.avgHr && set.durationSec);
  const hrSeconds = withHr.reduce((sum, set) => sum + set.durationSec, 0);
  return {
    dragCount: drags.length,
    distanceKm,
    avgSpeedKmh: seconds ? distanceKm / (seconds / 3600) : null,
    avgHr: hrSeconds ? withHr.reduce((sum, set) => sum + set.avgHr * set.durationSec, 0) / hrSeconds : null,
    uncompletedCount: sets.filter((set) => !set.completedAt).length,
  };
}

/** Grenser for innskrevne verdier, så en tastefeil som 1330 km/t ikke lagres. */
export const SPEED_RANGE = [1, 50];
export const HR_RANGE = [30, 250];

export const inRange = (value, [min, max]) => value != null && value >= min && value <= max;

/** «4 drag · 3,6 km · 13,4 km/t · puls 168», uten deler som mangler. */
export function describeCardioSummary(summary) {
  return [
    `${summary.dragCount} drag`,
    formatDistance(summary.distanceKm),
    summary.avgSpeedKmh ? formatSpeed(summary.avgSpeedKmh) : null,
    summary.avgHr ? `puls ${formatNumber(summary.avgHr, 0)}` : null,
  ].filter(Boolean).join(' · ');
}

/** Tekst for en PR fra cardioSessionPRs, til oppsummeringen. */
export function describeCardioPR(pr, hr) {
  switch (pr.kind) {
    case 'speedAtRef': return `Beste fart ved ${hr.referenceHr}: ${formatSpeed(pr.value)}`;
    case 'speed': return `Raskeste drag: ${formatSpeed(pr.value)}`;
    case 'distance': return `Lengste distanse: ${formatDistance(pr.value)}`;
    default: return pr.kind;
  }
}
