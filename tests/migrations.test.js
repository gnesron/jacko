import { test } from 'node:test';
import assert from 'node:assert/strict';
import { migrations, runMigrations, SCHEMA_VERSION } from '../js/migrations.js';
import { upgradeData } from '../js/upgrade.js';

const settle = () => new Promise((resolve) => setTimeout(resolve, 0));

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
        // Som IndexedDB: onsuccess kalles asynkront, én gang per rad og til slutt med null.
        openCursor() {
          const request = {};
          const keys = [...this.rows.keys()];
          const step = (i) => queueMicrotask(() => {
            const key = keys[i];
            const cursor = i < keys.length ? {
              value: this.rows.get(key),
              update: (value) => this.rows.set(key, value),
              continue: () => step(i + 1),
            } : null;
            request.onsuccess({ target: { result: cursor } });
          });
          step(0);
          return request;
        },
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

test('migrering fra v1 til v2 setter kategori styrke og beholder alt annet', async () => {
  const { db, tx } = fakeDb();
  runMigrations(db, tx, 0);
  await settle();
  const bench = { id: 'e1', name: 'Benk', type: 'weight_reps', muscleGroup: null, archived: false, createdAt: '2026-01-01T00:00:00Z' };
  const session = { id: 's1', templateId: null, name: 'Økt', startedAt: '2026-01-01T10:00:00Z', finishedAt: '2026-01-01T11:00:00Z', notes: null };
  const set = { id: 'x1', sessionId: 's1', exerciseId: 'e1', order: 1, setIndex: 1, weightKg: 80, reps: 8, isWarmup: false, completedAt: '2026-01-01T10:10:00Z' };
  const template = { id: 't1', name: 'Push', exercises: [{ exerciseId: 'e1', sets: 3 }] };
  // Rader slik de så ut i v1, uten kategori.
  db.stores.get('exercises').put(bench);
  db.stores.get('sessions').put(session);
  db.stores.get('sets').put(set);
  db.stores.get('templates').put(template);
  db.stores.get('meta').put({ key: 'schemaVersion', value: 1 });
  db.stores.get('meta').put({ key: 'lastBackupAt', value: 'x' });

  runMigrations(db, tx, 1);
  await settle();

  assert.deepEqual(db.stores.get('exercises').rows.get('e1'), { ...bench, category: 'strength' });
  assert.deepEqual(db.stores.get('sessions').rows.get('s1'), { ...session, category: 'strength' });
  assert.deepEqual(db.stores.get('sets').rows.get('x1'), set);
  assert.deepEqual(db.stores.get('templates').rows.get('t1'), template);
  assert.equal(db.stores.get('meta').rows.get('lastBackupAt').value, 'x');
  assert.equal(db.stores.get('meta').rows.get('schemaVersion').value, 2);
});

test('migrering til v2 overskriver ikke en kategori som allerede finnes', async () => {
  const { db, tx } = fakeDb();
  runMigrations(db, tx, 0);
  db.stores.get('exercises').put({ id: 'run', name: '4×4', type: 'run', category: 'cardio' });
  runMigrations(db, tx, 1);
  await settle();
  assert.equal(db.stores.get('exercises').rows.get('run').category, 'cardio');
});

test('upgradeData løfter v1-data og lar v2-data være', () => {
  const v1 = { exercises: [{ id: 'e1' }], sessions: [{ id: 's1' }], sets: [{ id: 'x1' }], templates: [], meta: [] };
  const up = upgradeData(v1, 1, 2);
  assert.equal(up.exercises[0].category, 'strength');
  assert.equal(up.sessions[0].category, 'strength');
  assert.deepEqual(up.sets, v1.sets);
  assert.equal(v1.exercises[0].category, undefined, 'originalen endres ikke');
  assert.equal(upgradeData(v1, 2, 2), v1);
});
