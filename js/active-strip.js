import { getActiveSession } from './session-store.js';

// Stripe over bunnmenyen som viser at en økt pågår, på alle skjermer unntatt selve økta.
export function createActiveStrip(element) {
  return async function refresh(onSessionScreen) {
    const session = onSessionScreen ? null : await getActiveSession();
    element.hidden = !session;
    document.body.classList.toggle('has-active-strip', Boolean(session));
  };
}
