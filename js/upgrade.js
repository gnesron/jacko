// Rene funksjoner som løfter rader fra eldre schemaVersion. Brukes både av databasemigreringen og av import.

export const CATEGORIES = ['strength', 'cardio'];

// Alt fra før v2 er styrke. Har raden allerede en kategori, beholdes den.
export function withCategory(record) {
  return record.category ? record : { ...record, category: 'strength' };
}

const upgrades = {
  2(data) {
    return {
      ...data,
      exercises: data.exercises.map(withCategory),
      sessions: data.sessions.map(withCategory),
    };
  },
};

/** Løfter data fra en eksportfil med schemaVersion fromVersion opp til toVersion. */
export function upgradeData(data, fromVersion, toVersion) {
  let upgraded = data;
  for (let version = fromVersion + 1; version <= toVersion; version++) {
    upgraded = upgrades[version]?.(upgraded) ?? upgraded;
  }
  return upgraded;
}
