import { DB_NAME, SCHEMA_VERSION, runMigrations } from './migrations.js';

let dbPromise = null;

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

// fn får transaksjonen og må gjøre alle forespørsler synkront; ingen await inni.
export async function transaction(storeNames, mode, fn) {
  const db = await openDb();
  const tx = db.transaction(storeNames, mode);
  const done = new Promise((resolve, reject) => {
    tx.oncomplete = resolve;
    tx.onerror = () => reject(tx.error);
    tx.onabort = () => reject(tx.error || new Error('Transaksjonen ble avbrutt'));
  });
  const result = fn(tx);
  await done;
  return result;
}

async function withStore(storeName, mode, action) {
  let request;
  await transaction(storeName, mode, (tx) => { request = action(tx.objectStore(storeName)); });
  return request.result;
}

export function getAll(storeName) {
  return withStore(storeName, 'readonly', (store) => store.getAll());
}

export function getAllFromIndex(storeName, indexName, query) {
  return withStore(storeName, 'readonly', (store) => store.index(indexName).getAll(query));
}

export function countFromIndex(storeName, indexName, query) {
  return withStore(storeName, 'readonly', (store) => store.index(indexName).count(query));
}

export function get(storeName, key) {
  return withStore(storeName, 'readonly', (store) => store.get(key));
}

export function put(storeName, value) {
  return withStore(storeName, 'readwrite', (store) => store.put(value));
}

export function remove(storeName, key) {
  return withStore(storeName, 'readwrite', (store) => store.delete(key));
}
