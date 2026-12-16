// Ren sammenligningslogikk uten DOM og database, slik at den kan testes med node --test.

export const MAX_E1RM_REPS = 12;

// Vekter som 82.5 kan få flyttallsstøy etter regning; sammenlign på gram.
const round = (value) => Math.round(value * 1000);

export function isWorkingSet(set) {
  return Boolean(set.completedAt) && !set.isWarmup;
}

// Epley. Brukes bare for 1–12 reps.
export function e1rm(weightKg, reps) {
  if (weightKg == null || !reps || reps > MAX_E1RM_REPS) return null;
  return weightKg * (1 + reps / 30);
}

function compareNumbers(a, b) {
  return Math.sign(round(a) - round(b));
}

/**
 * Status for et sett mot samme settnummer i forrige økt:
 * better, same, tradeoff_up (bytte med høyere e1RM), tradeoff, worse eller none.
 */
export function compareSet(current, previous, type = 'weight_reps') {
  if (!previous || current.reps == null) return 'none';

  if (type === 'bodyweight_reps') {
    return ['worse', 'same', 'better'][compareNumbers(current.reps, previous.reps) + 1];
  }
  if (current.weightKg == null || previous.weightKg == null) return 'none';

  const dw = compareNumbers(current.weightKg, previous.weightKg);
  const dr = compareNumbers(current.reps, previous.reps);
  if (dw === 0 && dr === 0) return 'same';
  if (dw >= 0 && dr >= 0) return 'better';
  if (dw <= 0 && dr <= 0) return 'worse';

  const now = e1rm(current.weightKg, current.reps);
  const before = e1rm(previous.weightKg, previous.reps);
  if (now == null || before == null) return 'tradeoff';
  return compareNumbers(now, before) > 0 ? 'tradeoff_up' : 'tradeoff';
}

export function isGoodStatus(status) {
  return status === 'better' || status === 'tradeoff_up';
}

const bySetIndex = (a, b) => a.setIndex - b.setIndex;

/**
 * Arbeidssettene fra den siste fullførte økta før `session` som har minst ett arbeidssett på øvelsen.
 * historySets er alle sett for øvelsen, sessionsById alle økter.
 */
export function previousSessionSets(historySets, sessionsById, session) {
  const candidates = historySets.filter((set) => {
    const other = sessionsById.get(set.sessionId);
    return isWorkingSet(set)
      && set.sessionId !== session.id
      && other?.finishedAt
      && other.startedAt < session.startedAt;
  });
  if (!candidates.length) return [];

  const latestSessionId = candidates.reduce((latest, set) => {
    const a = sessionsById.get(set.sessionId).startedAt;
    const b = sessionsById.get(latest).startedAt;
    return a > b ? set.sessionId : latest;
  }, candidates[0].sessionId);

  return candidates.filter((set) => set.sessionId === latestSessionId).sort(bySetIndex);
}

/**
 * For hvert sett i øvelsens sett i én økt: settet med samme arbeidssettnummer i forrige økt, eller null.
 * Oppvarmingssett får alltid null og teller ikke med i nummereringen.
 */
export function matchPrevious(exerciseSets, previousSets) {
  let working = 0;
  return exerciseSets.map((set) => (set.isWarmup ? null : previousSets[working++] ?? null));
}

/** Avhukede arbeidssett som kom før `set`: fra tidligere fullførte økter og tidligere i samme økt. */
export function priorSets(set, historySets, sessionsById, session) {
  return historySets.filter((other) => {
    if (other.id === set.id || !isWorkingSet(other)) return false;
    if (other.sessionId === session.id) return other.setIndex < set.setIndex;
    const otherSession = sessionsById.get(other.sessionId);
    return Boolean(otherSession?.finishedAt) && otherSession.startedAt < session.startedAt;
  });
}

const maxOf = (values) => values.reduce((max, value) => (value != null && (max == null || value > max) ? value : max), null);

/**
 * PR-er for ett sett mot alle tidligere sett. Første gang øvelsen gjøres gir ingen PR.
 * Returnerer en liste med { kind, value }, der kind er weight, e1rm, repsAtWeight eller reps.
 */
export function setPRs(set, prior, type = 'weight_reps') {
  if (!isWorkingSet(set) || !prior.length || set.reps == null) return [];

  if (type === 'bodyweight_reps') {
    const best = maxOf(prior.map((p) => p.reps));
    return best == null || set.reps > best ? [{ kind: 'reps', value: set.reps }] : [];
  }
  if (set.weightKg == null) return [];

  const prs = [];
  const heaviest = maxOf(prior.map((p) => p.weightKg));
  if (heaviest == null || compareNumbers(set.weightKg, heaviest) > 0) {
    prs.push({ kind: 'weight', value: set.weightKg });
  }

  const estimate = e1rm(set.weightKg, set.reps);
  const bestEstimate = maxOf(prior.map((p) => e1rm(p.weightKg, p.reps)));
  if (estimate != null && (bestEstimate == null || compareNumbers(estimate, bestEstimate) > 0)) {
    prs.push({ kind: 'e1rm', value: estimate });
  }

  const atSameWeight = prior.filter((p) => p.weightKg != null && compareNumbers(p.weightKg, set.weightKg) === 0);
  if (atSameWeight.length && set.reps > maxOf(atSameWeight.map((p) => p.reps))) {
    prs.push({ kind: 'repsAtWeight', value: set.reps, weightKg: set.weightKg });
  }
  return prs;
}

function average(values) {
  const present = values.filter((value) => value != null);
  return present.length ? present.reduce((sum, value) => sum + value, 0) / present.length : null;
}

export function setVolume(set) {
  return (set.weightKg ?? 0) * (set.reps ?? 0);
}

/** Volum-PR for øvelsen i `session` mot alle tidligere fullførte økter. Bare for vektøvelser. */
export function sessionVolumePR(historySets, sessionsById, session, type = 'weight_reps') {
  if (type !== 'weight_reps') return null;
  const volumes = new Map();
  for (const set of historySets) {
    if (!isWorkingSet(set)) continue;
    const other = sessionsById.get(set.sessionId);
    const counts = set.sessionId === session.id
      || (other?.finishedAt && other.startedAt < session.startedAt);
    if (counts) volumes.set(set.sessionId, (volumes.get(set.sessionId) ?? 0) + setVolume(set));
  }
  const current = volumes.get(session.id);
  volumes.delete(session.id);
  if (!current || !volumes.size) return null;
  return compareNumbers(current, maxOf([...volumes.values()])) > 0 ? { kind: 'volume', value: current } : null;
}

/** Beste PR per type for en øvelse i en økt, til oppsummeringen. */
export function sessionPRs(historySets, sessionsById, session, type = 'weight_reps') {
  const sessionSets = historySets.filter((set) => set.sessionId === session.id);
  const best = new Map();
  for (const set of sessionSets) {
    const prior = priorSets(set, historySets, sessionsById, session);
    for (const pr of setPRs(set, prior, type)) {
      const key = pr.kind === 'repsAtWeight' ? `${pr.kind}:${round(pr.weightKg)}` : pr.kind;
      if (!best.has(key) || pr.value > best.get(key).value) best.set(key, pr);
    }
  }
  const volume = sessionVolumePR(historySets, sessionsById, session, type);
  return [...best.values(), ...(volume ? [volume] : [])];
}

/**
 * Ett punkt per fullført økt der øvelsen har arbeidssett, eldste først:
 * { sessionId, date, topWeight, bestE1rm, avgE1rm, maxReps, volume }.
 * avgE1rm er snittet av settene som har e1RM (1–12 reps).
 */
export function exerciseTimeline(historySets, sessionsById) {
  const bySession = new Map();
  for (const set of historySets) {
    const session = sessionsById.get(set.sessionId);
    if (!isWorkingSet(set) || !session?.finishedAt) continue;
    if (!bySession.has(session.id)) bySession.set(session.id, { session, sets: [] });
    bySession.get(session.id).sets.push(set);
  }
  return [...bySession.values()]
    .sort((a, b) => a.session.startedAt.localeCompare(b.session.startedAt))
    .map(({ session, sets }) => ({
      sessionId: session.id,
      date: session.startedAt,
      topWeight: maxOf(sets.map((set) => set.weightKg)),
      bestE1rm: maxOf(sets.map((set) => e1rm(set.weightKg, set.reps))),
      avgE1rm: average(sets.map((set) => e1rm(set.weightKg, set.reps))),
      maxReps: maxOf(sets.map((set) => set.reps)),
      volume: sets.reduce((sum, set) => sum + setVolume(set), 0),
    }));
}

// Første økt som nådde toppverdien, slik at rekorden peker på når den ble satt.
function bestPoint(timeline, key) {
  return timeline.reduce((best, point) => (
    point[key] != null && (!best || compareNumbers(point[key], best.value) > 0)
      ? { value: point[key], date: point.date, sessionId: point.sessionId }
      : best
  ), null);
}

/**
 * Gjeldende rekorder for en øvelse. For kroppsvekt bare flest reps.
 * repsAtWeight er flest reps per vekt, tyngste vekt først.
 */
export function personalRecords(historySets, sessionsById, type = 'weight_reps') {
  const timeline = exerciseTimeline(historySets, sessionsById);
  if (type === 'bodyweight_reps') return { reps: bestPoint(timeline, 'maxReps') };

  const repsByWeight = new Map();
  for (const set of historySets) {
    if (!isWorkingSet(set) || set.weightKg == null || !sessionsById.get(set.sessionId)?.finishedAt) continue;
    const key = round(set.weightKg);
    if (!repsByWeight.has(key) || set.reps > repsByWeight.get(key).reps) {
      repsByWeight.set(key, { weightKg: set.weightKg, reps: set.reps });
    }
  }
  return {
    weight: bestPoint(timeline, 'topWeight'),
    e1rm: bestPoint(timeline, 'bestE1rm'),
    volume: bestPoint(timeline, 'volume'),
    repsAtWeight: [...repsByWeight.values()].sort((a, b) => b.weightKg - a.weightKg),
  };
}

// ---- Kondisjon ----
// Løping måles i fart (km/t), sykling og ski i watt. Hver drag har bare feltet for sin målemåte.

export const DEFAULT_HR = { restingHr: 60, referenceHr: 170 };

/** Distansen i et drag lagres ikke, den regnes ut som fart × varighet. */
export function dragDistanceKm(set) {
  if (!set.speedKmh || !set.durationSec) return 0;
  return set.speedKmh * (set.durationSec / 3600);
}

/** Arbeid i kJ: watt × sekunder / 1000. */
export function dragWorkKj(set) {
  if (!set.watts || !set.durationSec) return 0;
  return (set.watts * set.durationSec) / 1000;
}

// precision: fart sammenlignes på tiendels km/t og watt på hele watt, slik de vises.
// total er distanse for fart og arbeid for watt: det som summeres per økt.
export const METRICS = {
  speed: { field: 'speedKmh', precision: 10, total: dragDistanceKm },
  watt: { field: 'watts', precision: 1, total: dragWorkKj },
};

export const dragValue = (set, metric = 'speed') => set?.[METRICS[metric].field] ?? null;

const compareValues = (a, b, metric) => {
  const { precision } = METRICS[metric];
  return Math.sign(Math.round(a * precision) - Math.round(b * precision));
};

/**
 * Verdi ved referansepuls: v · (HRref − HRhvile) / (HRsnitt − HRhvile), for fart eller watt.
 * null uten puls, eller når snittpulsen ikke er over hvilepulsen.
 */
export function valueAtReference(set, { restingHr, referenceHr } = DEFAULT_HR, metric = 'speed') {
  const value = dragValue(set, metric);
  if (!value || !set.avgHr || set.avgHr <= restingHr) return null;
  return value * ((referenceHr - restingHr) / (set.avgHr - restingHr));
}

/**
 * Status for et drag mot samme drag forrige gang: better, same, worse eller none.
 * Har begge puls, sammenlignes verdien ved referansepuls; ellers verdien alene.
 */
export function compareDrag(current, previous, hr = DEFAULT_HR, metric = 'speed') {
  const value = dragValue(current, metric);
  const before = dragValue(previous, metric);
  if (!value || !before) return 'none';
  const nowRef = valueAtReference(current, hr, metric);
  const beforeRef = valueAtReference(previous, hr, metric);
  const [a, b] = nowRef != null && beforeRef != null ? [nowRef, beforeRef] : [value, before];
  return ['worse', 'same', 'better'][compareValues(a, b, metric) + 1];
}

/**
 * PR-er for ett drag mot alle tidligere drag: atRef (beste verdi ved referansepuls) og top (raskeste
 * eller sterkeste drag). Første gang øvelsen gjøres gir ingen PR, som for styrke.
 */
export function dragPRs(drag, prior, hr = DEFAULT_HR, metric = 'speed') {
  const value = dragValue(drag, metric);
  if (!isWorkingSet(drag) || !prior.length || !value) return [];
  const prs = [];
  const atRef = valueAtReference(drag, hr, metric);
  const bestAtRef = maxOf(prior.map((p) => valueAtReference(p, hr, metric)));
  if (atRef != null && (bestAtRef == null || compareValues(atRef, bestAtRef, metric) > 0)) {
    prs.push({ kind: 'atRef', value: atRef });
  }
  const top = maxOf(prior.map((p) => dragValue(p, metric)));
  if (top == null || compareValues(value, top, metric) > 0) {
    prs.push({ kind: 'top', value });
  }
  return prs;
}

/** PR for distanse eller arbeid i `session` mot alle tidligere fullførte økter. */
export function sessionTotalPR(historySets, sessionsById, session, metric = 'speed') {
  const totals = new Map();
  for (const set of historySets) {
    if (!isWorkingSet(set)) continue;
    const other = sessionsById.get(set.sessionId);
    const counts = set.sessionId === session.id
      || (other?.finishedAt && other.startedAt < session.startedAt);
    if (counts) totals.set(set.sessionId, (totals.get(set.sessionId) ?? 0) + METRICS[metric].total(set));
  }
  const current = totals.get(session.id);
  totals.delete(session.id);
  if (!current || !totals.size) return null;
  return round(current) > round(maxOf([...totals.values()])) ? { kind: 'total', value: current } : null;
}

/** Beste PR per type for en kondisjonsøvelse i en økt, til oppsummeringen. */
export function cardioSessionPRs(historySets, sessionsById, session, hr = DEFAULT_HR, metric = 'speed') {
  const best = new Map();
  for (const drag of historySets.filter((set) => set.sessionId === session.id)) {
    for (const pr of dragPRs(drag, priorSets(drag, historySets, sessionsById, session), hr, metric)) {
      if (!best.has(pr.kind) || pr.value > best.get(pr.kind).value) best.set(pr.kind, pr);
    }
  }
  const total = sessionTotalPR(historySets, sessionsById, session, metric);
  return [...best.values(), ...(total ? [total] : [])];
}

/**
 * Ett punkt per fullført kondisjonsøkt, eldste først:
 * { sessionId, date, bestAtRef, avgAtRef, top, total }. total er distanse (km) eller arbeid (kJ).
 */
export function cardioTimeline(historySets, sessionsById, hr = DEFAULT_HR, metric = 'speed') {
  const bySession = new Map();
  for (const set of historySets) {
    const session = sessionsById.get(set.sessionId);
    if (!isWorkingSet(set) || !session?.finishedAt) continue;
    if (!bySession.has(session.id)) bySession.set(session.id, { session, sets: [] });
    bySession.get(session.id).sets.push(set);
  }
  return [...bySession.values()]
    .sort((a, b) => a.session.startedAt.localeCompare(b.session.startedAt))
    .map(({ session, sets }) => {
      const atRef = sets.map((set) => valueAtReference(set, hr, metric));
      return {
        sessionId: session.id,
        date: session.startedAt,
        bestAtRef: maxOf(atRef),
        avgAtRef: average(atRef),
        top: maxOf(sets.map((set) => dragValue(set, metric))),
        total: sets.reduce((sum, set) => sum + METRICS[metric].total(set), 0),
      };
    });
}

/** Gjeldende rekorder for en kondisjonsøvelse. */
export function cardioRecords(historySets, sessionsById, hr = DEFAULT_HR, metric = 'speed') {
  const timeline = cardioTimeline(historySets, sessionsById, hr, metric);
  return {
    atRef: bestPoint(timeline, 'bestAtRef'),
    top: bestPoint(timeline, 'top'),
    total: bestPoint(timeline, 'total'),
  };
}
