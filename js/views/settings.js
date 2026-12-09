import { VERSION } from '../version.js';
import { getErrors, clearErrors, logError } from '../errorlog.js';
import { exportBackup, getLastBackupAt } from '../backup.js';

function formatErrors(errors) {
  return errors.map((e) => `[${e.at}] ${e.message}`).join('\n\n');
}

function formatBackupDate(iso) {
  if (!iso) return 'Aldri eksportert';
  const date = new Intl.DateTimeFormat('nb-NO', { day: 'numeric', month: 'long', year: 'numeric', hour: '2-digit', minute: '2-digit' })
    .format(new Date(iso));
  return `Sist eksportert ${date}`;
}

export async function render(root) {
  const errors = getErrors();
  const lastBackupAt = await getLastBackupAt();
  root.innerHTML = `
    <h1>Innstillinger</h1>
    <h2>Backup</h2>
    <div class="card">
      <p style="margin:0 0 12px">Alle data ligger bare på denne telefonen. Eksporter jevnlig og lagre fila i Filer eller iCloud.</p>
      <button type="button" class="button button-primary" id="export">Eksporter data (JSON)</button>
      <p class="muted" id="last-backup" style="margin:8px 0 0">${formatBackupDate(lastBackupAt)}</p>
    </div>
    <h2>Om appen</h2>
    <div class="card">
      <div>Appversjon</div>
      <div class="muted">${VERSION}</div>
    </div>
    <h2>Feillogg</h2>
    <div class="card">
      ${errors.length
        ? '<div class="log" id="error-log"></div>'
        : '<p class="muted" style="margin:0">Ingen feil registrert.</p>'}
    </div>
    ${errors.length ? `
      <button type="button" id="copy-errors">Kopier</button>
      <button type="button" id="clear-errors">Tøm</button>
    ` : ''}
  `;
  root.querySelector('#export').addEventListener('click', async (event) => {
    event.target.disabled = true;
    try {
      if (await exportBackup()) {
        root.querySelector('#last-backup').textContent = formatBackupDate(await getLastBackupAt());
      }
    } catch (error) {
      logError(error);
      alert(`Eksporten feilet: ${error.message}`);
    } finally {
      event.target.disabled = false;
    }
  });

  if (!errors.length) return;

  const text = formatErrors(errors);
  root.querySelector('#error-log').textContent = text;
  root.querySelector('#copy-errors').onclick = async (event) => {
    await navigator.clipboard.writeText(text);
    event.target.textContent = 'Kopiert';
  };
  root.querySelector('#clear-errors').onclick = () => {
    clearErrors();
    render(root);
  };
}
