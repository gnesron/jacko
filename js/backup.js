import { getAll, get, put, transaction } from './db.js';
import { SCHEMA_VERSION } from './migrations.js';
import { validateBackup, planReplace, planMerge, DATA_STORES } from './import.js';

const STORES = ['exercises', 'sessions', 'sets', 'templates', 'meta'];

export async function buildExport() {
  const data = {};
  for (const store of STORES) data[store] = await getAll(store);
  return {
    app: 'jacko',
    schemaVersion: SCHEMA_VERSION,
    exportedAt: new Date().toISOString(),
    data,
  };
}

export async function getLastBackupAt() {
  return (await get('meta', 'lastBackupAt'))?.value ?? null;
}

function download(file) {
  const url = URL.createObjectURL(file);
  const link = Object.assign(document.createElement('a'), { href: url, download: file.name });
  document.body.append(link);
  link.click();
  link.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

// På iPhone gir delingsarket «Arkiver i Filer»; ellers lastes fila ned.
export async function exportBackup() {
  const backup = await buildExport();
  const date = backup.exportedAt.slice(0, 10);
  const file = new File([JSON.stringify(backup, null, 2)], `jacko-backup-${date}.json`, { type: 'application/json' });

  let shared = false;
  if (navigator.canShare?.({ files: [file] })) {
    try {
      // Uten title: iOS lager ellers en ekstra tekstfil med tittelen.
      await navigator.share({ files: [file] });
      shared = true;
    } catch (error) {
      if (error.name === 'AbortError') return false;
      // NotAllowedError kan komme hvis trykket regnes som for lenge siden; da lastes fila ned i stedet.
      if (error.name !== 'NotAllowedError') throw error;
    }
  }
  if (!shared) download(file);
  await put('meta', { key: 'lastBackupAt', value: backup.exportedAt });
  return true;
}

export async function readBackupFile(file) {
  let parsed;
  try {
    parsed = JSON.parse(await file.text());
  } catch {
    throw new Error('Fila er ikke gyldig JSON.');
  }
  return { exportedAt: parsed?.exportedAt ?? null, data: validateBackup(parsed) };
}

async function loadExisting() {
  const existing = {};
  for (const store of DATA_STORES) existing[store] = await getAll(store);
  return existing;
}

/**
 * mode 'replace' tømmer alle data og skriver inn fila; 'merge' legger bare til det som er nytt.
 * Alt skjer i én transaksjon, så en feil underveis etterlater dataene urørt.
 * Returnerer antall rader som ble skrevet per tabell.
 */
export async function importBackup(data, mode) {
  const plan = mode === 'replace' ? planReplace(data) : planMerge(await loadExisting(), data);
  await transaction([...DATA_STORES, 'meta'], 'readwrite', (tx) => {
    if (mode === 'replace') {
      DATA_STORES.forEach((store) => tx.objectStore(store).clear());
      const meta = tx.objectStore('meta');
      plan.meta.forEach((row) => meta.put(row));
    }
    DATA_STORES.forEach((store) => plan[store].forEach((record) => tx.objectStore(store).put(record)));
  });
  return Object.fromEntries(DATA_STORES.map((store) => [store, plan[store].length]));
}
