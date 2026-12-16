// Ren logikk for kondisjonsdrag: snitt for en økt og tekstene for fart og watt. Ingen DOM eller database.
import { isWorkingSet, dragDistanceKm, dragValue, METRICS } from './progress.js';
import {
  formatDistance, formatNumber, formatSpeed, formatWatts, formatWork, parseDecimal, parseReps,
} from './format.js';

export { dragDistanceKm };

/** Det som skiller fart og watt i skjermbildene. */
export const METRIC_TEXT = {
  speed: {
    column: 'km/t',
    inputLabel: 'Fart i km/t',
    inputMode: 'decimal',
    parse: parseDecimal,
    range: [1, 50],
    format: formatSpeed,
    short: (value) => formatNumber(value, 1),
    atRef: (ref) => `fart ved ${ref}`,
    avg: 'Snittfart',
    top: 'Raskeste drag',
    total: 'Distanse i drag',
    totalRecord: 'Lengste distanse',
    formatTotal: formatDistance,
  },
  watt: {
    column: 'Watt',
    inputLabel: 'Watt',
    inputMode: 'numeric',
    parse: parseReps,
    range: [20, 2000],
    format: formatWatts,
    short: (value) => formatNumber(value, 0),
    atRef: (ref) => `watt ved ${ref}`,
    avg: 'Snittwatt',
    top: 'Høyeste watt',
    total: 'Arbeid',
    totalRecord: 'Mest arbeid',
    formatTotal: formatWork,
  },
};

export const capitalize = (text) => text.charAt(0).toUpperCase() + text.slice(1);

/**
 * Snittet vektes med dragtid, så lange drag teller mer: for fart blir det total distanse delt på
 * total dragtid. Snittpuls vektes også med dragtid, og bare drag med puls tas med.
 */
export function summarizeCardio(session, sets, metric = 'speed') {
  const drags = sets.filter(isWorkingSet);
  const weighted = (valueOf) => {
    const counted = drags.filter((set) => valueOf(set) && set.durationSec);
    const seconds = counted.reduce((sum, set) => sum + set.durationSec, 0);
    return seconds ? counted.reduce((sum, set) => sum + valueOf(set) * set.durationSec, 0) / seconds : null;
  };
  return {
    dragCount: drags.length,
    total: drags.reduce((sum, set) => sum + METRICS[metric].total(set), 0),
    avg: weighted((set) => dragValue(set, metric)),
    avgHr: weighted((set) => set.avgHr),
    uncompletedCount: sets.filter((set) => !set.completedAt).length,
  };
}

export const HR_RANGE = [30, 250];

export const inRange = (value, [min, max]) => value != null && value >= min && value <= max;

/** «4 drag · 3,6 km · 13,4 km/t · puls 168», uten deler som mangler. */
export function describeCardioSummary(summary, metric = 'speed') {
  const text = METRIC_TEXT[metric];
  return [
    `${summary.dragCount} drag`,
    text.formatTotal(summary.total),
    summary.avg ? text.format(summary.avg) : null,
    summary.avgHr ? `puls ${formatNumber(summary.avgHr, 0)}` : null,
  ].filter(Boolean).join(' · ');
}

/** Tekst for en PR fra cardioSessionPRs, til oppsummeringen. */
export function describeCardioPR(pr, hr, metric = 'speed') {
  const text = METRIC_TEXT[metric];
  switch (pr.kind) {
    case 'atRef': return `Beste ${text.atRef(hr.referenceHr)}: ${text.format(pr.value)}`;
    case 'top': return `${text.top}: ${text.format(pr.value)}`;
    case 'total': return `${text.totalRecord}: ${text.formatTotal(pr.value)}`;
    default: return pr.kind;
  }
}
