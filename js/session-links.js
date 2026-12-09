// Aktiv økt og fullførte økter har hver sine adresser for samme skjermer.
export function sessionHref(session) {
  return session.finishedAt ? `#/history/${encodeURIComponent(session.id)}` : '#/session';
}

export function addExerciseHref(session) {
  return `${sessionHref(session)}/add`;
}
