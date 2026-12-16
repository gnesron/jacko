import { VERSION } from '../version.js';
import { escapeHtml } from '../html.js';
import { getErrors, clearErrors, logError } from '../errorlog.js';
import { exportBackup, getLastBackupAt, readBackupFile, importBackup } from '../backup.js';
import { countRecords } from '../import.js';
import { getHrSettings, saveHrSettings } from '../hr-settings.js';
import { parseReps } from '../format.js';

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
  const [lastBackupAt, hr] = await Promise.all([getLastBackupAt(), getHrSettings()]);
  root.innerHTML = `
    <h1>Innstillinger</h1>
    <h2>Puls</h2>
    <form class="card form" id="hr-form" novalidate>
      <label class="field">
        <span>Hvilepuls</span>
        <input name="restingHr" type="text" inputmode="numeric" pattern="[0-9]*" value="${hr.restingHr}" enterkeyhint="next">
      </label>
      <label class="field">
        <span>Referansepuls</span>
        <input name="referenceHr" type="text" inputmode="numeric" pattern="[0-9]*" value="${hr.referenceHr}" enterkeyhint="done">
      </label>
      <p class="muted small">Kondisjon sammenlignes med «fart ved ${hr.referenceHr}»: farten du ville hatt med referansepulsen.</p>
      <p class="form-error" role="alert" hidden></p>
    </form>
    <h2>Backup</h2>
    <div class="card">
      <button type="button" class="button button-primary" id="export">Eksporter data (JSON)</button>
      <p class="muted" id="last-backup" style="margin:8px 0 0">${formatBackupDate(lastBackupAt)}</p>
    </div>
    <div class="card">
      <label class="button wide file-button">
        Importer data
        <input type="file" id="import-file" accept=".json,application/json">
      </label>
      <div id="import-panel" hidden></div>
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

  setupImport(root);
  setupHr(root);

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

// Lagres når et felt forlates, så det ikke lagres halvferdige tall mens man skriver.
function setupHr(root) {
  const form = root.querySelector('#hr-form');
  const errorEl = form.querySelector('.form-error');
  const hint = form.querySelector('.small');
  form.addEventListener('submit', (event) => {
    event.preventDefault();
    document.activeElement?.blur();
  });
  form.addEventListener('change', async () => {
    const values = {
      restingHr: parseReps(form.elements.restingHr.value),
      referenceHr: parseReps(form.elements.referenceHr.value),
    };
    try {
      await saveHrSettings(values);
      errorEl.hidden = true;
      hint.textContent = `Kondisjon sammenlignes med «fart ved ${values.referenceHr}»: farten du ville hatt med referansepulsen.`;
    } catch (error) {
      errorEl.textContent = error.message;
      errorEl.hidden = false;
    }
  });
}

const plural = (n, one, many) => `${n} ${n === 1 ? one : many}`;

function describeCounts(counts) {
  return `${plural(counts.sessions, 'økt', 'økter')}, ${counts.sets} sett, `
    + `${plural(counts.exercises, 'øvelse', 'øvelser')} og ${plural(counts.templates, 'mal', 'maler')}`;
}

function setupImport(root) {
  const input = root.querySelector('#import-file');
  const panel = root.querySelector('#import-panel');

  input.addEventListener('change', async () => {
    const file = input.files[0];
    input.value = '';
    if (!file) return;

    let backup;
    try {
      backup = await readBackupFile(file);
    } catch (error) {
      panel.hidden = false;
      panel.innerHTML = `<p class="form-error">${escapeHtml(error.message)}</p>`;
      return;
    }

    const exported = backup.exportedAt
      ? new Intl.DateTimeFormat('nb-NO', { day: 'numeric', month: 'long', year: 'numeric' }).format(new Date(backup.exportedAt))
      : 'ukjent dato';
    panel.hidden = false;
    panel.innerHTML = `
      <p><strong>${escapeHtml(file.name)}</strong><br>
        <span class="muted">Eksportert ${exported}: ${describeCounts(countRecords(backup.data))}.</span></p>
      <button type="button" class="button wide" data-mode="merge">Slå sammen</button>
      <p class="muted small">Legger til det som ikke finnes fra før. Ingenting du har nå endres.</p>
      <button type="button" class="button button-danger wide" data-mode="replace">Erstatt alt</button>
      <p class="muted small">Sletter alle data på telefonen og bruker fila i stedet.</p>
      <button type="button" class="button-quiet wide" data-mode="cancel">Avbryt</button>
    `;

    panel.onclick = async (event) => {
      const mode = event.target.closest('[data-mode]')?.dataset.mode;
      if (!mode) return;
      if (mode === 'cancel') {
        panel.hidden = true;
        return;
      }
      if (mode === 'replace' && !confirm('Erstatte alle data på telefonen med innholdet i fila? Dette kan ikke angres.')) return;
      panel.querySelectorAll('button').forEach((button) => { button.disabled = true; });
      try {
        const added = await importBackup(backup.data, mode);
        panel.innerHTML = `<p>${mode === 'replace' ? 'Erstattet med' : 'La til'} ${describeCounts(added)}.</p>`;
      } catch (error) {
        logError(error);
        panel.innerHTML = `<p class="form-error">Importen feilet, og ingenting ble endret: ${escapeHtml(error.message)}</p>`;
      }
    };
  });
}
