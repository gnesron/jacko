export const DB_NAME = 'treningslogg';

// Indeks i lista + 1 er schemaVersion. Legg bare til nye migreringer bakerst, endre aldri gamle.
export const migrations = [
  function v1(db) {
    const exercises = db.createObjectStore('exercises', { keyPath: 'id' });
    exercises.createIndex('name', 'name');

    const sessions = db.createObjectStore('sessions', { keyPath: 'id' });
    sessions.createIndex('startedAt', 'startedAt');

    const sets = db.createObjectStore('sets', { keyPath: 'id' });
    sets.createIndex('sessionId', 'sessionId');
    sets.createIndex('exerciseId', 'exerciseId');
    sets.createIndex('exerciseId_completedAt', ['exerciseId', 'completedAt']);

    db.createObjectStore('templates', { keyPath: 'id' });
    db.createObjectStore('meta', { keyPath: 'key' });
  },
];

export const SCHEMA_VERSION = migrations.length;

export function runMigrations(db, tx, oldVersion) {
  for (let version = oldVersion; version < SCHEMA_VERSION; version++) {
    migrations[version](db, tx);
  }
  tx.objectStore('meta').put({ key: 'schemaVersion', value: SCHEMA_VERSION });
}
