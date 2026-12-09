import { DB_NAME, SCHEMA_VERSION, runMigrations } from './migrations.js';

let dbPromise = null;

function promisify(request) {
  return new Promise((resolve, reject) => {
    request.onsuccess = () => resolve(request.result);
    request.onerror = () => reject(request.error);
  });
}

export function openDb() {
  if (dbPromise) return dbPromise;
  dbPromise = new Promise((resolve, reject) => {
    const request = indexedDB.open(DB_NAME, SCHEMA_VERSION);
    request.onupgradeneeded = (event) => {
      runMigrations(request.result, request.transaction, event.oldVersion);
    };
    request.onsuccess = () => {
      const db = request.result;
      // En nyere versjon av appen i en annen fane vil oppgradere: slipp databasen.
      db.onversionchange = () => { db.close(); dbPromise = null; };
      resolve(db);
    };
    request.onerror = () => { dbPromise = null; reject(request.error); };
    request.onblocked = () => reject(new Error('Databasen er låst av en annen fane. Lukk andre faner med appen.'));
  });
  return dbPromise;
}

async function withStore(storeName, mode, action) {
  const db = await openDb();
  const tx = db.transaction(storeName, mode);
  const done = new Promise((resolve, reject) => {
    tx.oncomplete = resolve;
    tx.onerror = () => reject(tx.error);
    tx.onabort = () => reject(tx.error || new Error('Transaksjonen ble avbrutt'));
  });
  const result = await promisify(action(tx.objectStore(storeName)));
  await done;
  return result;
}

export function getAll(storeName) {
  return withStore(storeName, 'readonly', (store) => store.getAll());
}

export function get(storeName, key) {
  return withStore(storeName, 'readonly', (store) => store.get(key));
}

export function put(storeName, value) {
  return withStore(storeName, 'readwrite', (store) => store.put(value));
}
