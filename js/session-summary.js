export function isWorkingSet(set) {
  return Boolean(set.completedAt) && !set.isWarmup;
}

export function summarizeSession(session, sets, now = new Date()) {
  const working = sets.filter(isWorkingSet);
  const end = session.finishedAt ? new Date(session.finishedAt) : now;
  return {
    durationMs: end - new Date(session.startedAt),
    setCount: working.length,
    exerciseCount: new Set(working.map((set) => set.exerciseId)).size,
    volumeKg: working.reduce((sum, set) => sum + (set.weightKg ?? 0) * (set.reps ?? 0), 0),
    uncompletedCount: sets.filter((set) => !set.completedAt).length,
  };
}

// Oppvarmingssett vises som «O», arbeidssettene nummereres 1, 2, 3 … uten dem.
export function setLabels(exerciseSets) {
  let working = 0;
  return exerciseSets.map((set) => (set.isWarmup ? 'O' : String(++working)));
}

export function groupByExercise(sets) {
  const groups = new Map();
  for (const set of sets) {
    if (!groups.has(set.exerciseId)) groups.set(set.exerciseId, []);
    groups.get(set.exerciseId).push(set);
  }
  return [...groups.entries()].map(([exerciseId, exerciseSets]) => ({ exerciseId, sets: exerciseSets }));
}
