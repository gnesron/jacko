import { getActiveSession } from './session-store.js';
import { formatDuration } from './format.js';

// Stripe over bunnmenyen som viser at en økt pågår, på alle skjermer unntatt selve økta.
export function createActiveStrip(element) {
  let session = null;
  const timeEl = element.querySelector('.active-strip-time');

  const tick = () => {
    if (session) timeEl.textContent = formatDuration(Date.now() - new Date(session.startedAt));
  };
  setInterval(tick, 1000);

  return async function refresh(onSessionScreen) {
    session = onSessionScreen ? null : await getActiveSession();
    element.hidden = !session;
    document.body.classList.toggle('has-active-strip', Boolean(session));
    tick();
  };
}
