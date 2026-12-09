const MAX_ENTRIES = 50;
const entries = [];

function add(message) {
  entries.push({ at: new Date().toISOString(), message: String(message) });
  if (entries.length > MAX_ENTRIES) entries.shift();
}

export function installErrorLog() {
  window.addEventListener('error', (event) => {
    const where = event.filename ? ` (${event.filename}:${event.lineno}:${event.colno})` : '';
    add(`${event.message}${where}${event.error?.stack ? `\n${event.error.stack}` : ''}`);
  });
  window.addEventListener('unhandledrejection', (event) => {
    const reason = event.reason;
    add(`Uhåndtert avvisning: ${reason?.stack || reason?.message || reason}`);
  });
}

export function logError(error) {
  add(error?.stack || error?.message || error);
}

export function getErrors() {
  return entries.slice();
}

export function clearErrors() {
  entries.length = 0;
}
