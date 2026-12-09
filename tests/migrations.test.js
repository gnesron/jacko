import { test } from 'node:test';
import assert from 'node:assert/strict';
import { migrations, runMigrations, SCHEMA_VERSION } from '../js/migrations.js';

// Minimal etterligning av IDBDatabase/IDBTransaction som husker hva som ble opprettet.
function fakeDb() {
  const stores = new Map();
  const db = {
    stores,
    createObjectStore(name, options) {
      if (stores.has(name)) throw new Error(`Store finnes allerede: ${name}`);
      const store = {
        options,
        indexes: new Map(),
        rows: new Map(),
        createIndex(indexName, keyPath) { this.indexes.set(indexName, keyPath); },
        put(value) { this.rows.set(value[options.keyPath], value); },
      };
      stores.set(name, store);
      return store;
    },
  };
  const tx = { objectStore: (name) => stores.get(name) };
  return { db, tx };
}

test('schemaVersion er lik antall migreringer og starter på 1', () => {
  assert.equal(SCHEMA_VERSION, migrations.length);
  assert.ok(SCHEMA_VERSION >= 1);
});

test('migrering fra 0 lager alle stores og indekser fra specen', () => {
  const { db, tx } = fakeDb();
  runMigrations(db, tx, 0);

  assert.deepEqual([...db.stores.keys()].sort(), ['exercises', 'meta', 'sessions', 'sets', 'templates']);
  assert.deepEqual(db.stores.get('exercises').indexes.get('name'), 'name');
  assert.deepEqual(db.stores.get('sessions').indexes.get('startedAt'), 'startedAt');

  const sets = db.stores.get('sets').indexes;
  assert.equal(sets.get('sessionId'), 'sessionId');
  assert.equal(sets.get('exerciseId'), 'exerciseId');
  assert.deepEqual(sets.get('exerciseId_completedAt'), ['exerciseId', 'completedAt']);

  assert.equal(db.stores.get('meta').options.keyPath, 'key');
  for (const name of ['exercises', 'sessions', 'sets', 'templates']) {
    assert.equal(db.stores.get(name).options.keyPath, 'id');
  }
});

test('migrering lagrer schemaVersion i meta', () => {
  const { db, tx } = fakeDb();
  runMigrations(db, tx, 0);
  assert.deepEqual(db.stores.get('meta').rows.get('schemaVersion'), { key: 'schemaVersion', value: SCHEMA_VERSION });
});

test('migrering fra nåværende versjon kjører ingen migreringer på nytt', () => {
  const { db, tx } = fakeDb();
  runMigrations(db, tx, 0);
  assert.doesNotThrow(() => runMigrations(db, tx, SCHEMA_VERSION));
});
