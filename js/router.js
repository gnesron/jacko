// Ruter er en liste med { pattern: '#/exercises/:id', view, tab }. Første treff vinner.
// Spørreparametre etter ? i hashen slås inn i params.
// Bytter skjerm uten å legge igjen nettleserhistorikk. Samme hash gir ingen hashchange, så den sendes selv.
export function navigate(hash) {
  if (location.hash === hash) {
    window.dispatchEvent(new HashChangeEvent('hashchange'));
  } else {
    location.replace(hash);
  }
}

export function createRouter(routes, onRoute) {
  const compiled = routes.map((route) => {
    const keys = [];
    const source = route.pattern
      .replace(/^#/, '')
      .replace(/:(\w+)/g, (_, key) => { keys.push(key); return '([^/]+)'; });
    return { ...route, keys, regex: new RegExp(`^${source}/?$`) };
  });

  function resolve() {
    const [rawPath, rawQuery = ''] = location.hash.replace(/^#/, '').split('?');
    const path = rawPath || '/';
    const query = Object.fromEntries(new URLSearchParams(rawQuery));
    for (const route of compiled) {
      const match = path.match(route.regex);
      if (match) {
        const params = {
          ...query,
          ...Object.fromEntries(route.keys.map((key, i) => [key, decodeURIComponent(match[i + 1])])),
        };
        return onRoute(route, params);
      }
    }
    location.replace('#/');
  }

  window.addEventListener('hashchange', resolve);
  return { start: resolve };
}
