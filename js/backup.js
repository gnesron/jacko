import { getAll, get, put } from './db.js';
import { SCHEMA_VERSION } from './migrations.js';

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
