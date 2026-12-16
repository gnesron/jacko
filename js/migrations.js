import { withCategory } from './upgrade.js';

export const DB_NAME = 'treningslogg';

function updateAll(store, upgrade) {
  store.openCursor().onsuccess = (event) => {
    const cursor = event.target.result;
    if (!cursor) return;
    const upgraded = upgrade(cursor.value);
    if (upgraded !== cursor.value) cursor.update(upgraded);
    cursor.continue();
  };
}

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

  // Kondisjon: alt som finnes fra før, er styrke. Ingen nye stores eller indekser.
  function v2(db, tx) {
    updateAll(tx.objectStore('exercises'), withCategory);
    updateAll(tx.objectStore('sessions'), withCategory);
  },
];

export const SCHEMA_VERSION = migrations.length;

export function runMigrations(db, tx, oldVersion) {
  for (let version = oldVersion; version < SCHEMA_VERSION; version++) {
    migrations[version](db, tx);
  }
  tx.objectStore('meta').put({ key: 'schemaVersion', value: SCHEMA_VERSION });
}
