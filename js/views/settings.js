import { VERSION } from '../version.js';
import { getErrors, clearErrors } from '../errorlog.js';

function formatErrors(errors) {
  return errors.map((e) => `[${e.at}] ${e.message}`).join('\n\n');
}

export function render(root) {
  const errors = getErrors();
  root.innerHTML = `
    <h1>Innstillinger</h1>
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
