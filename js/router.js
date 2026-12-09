// Ruter er en liste med { pattern: '#/exercises/:id', view, tab }.
export function createRouter(routes, onRoute) {
  const compiled = routes.map((route) => {
    const keys = [];
    const source = route.pattern
      .replace(/^#/, '')
      .replace(/:(\w+)/g, (_, key) => { keys.push(key); return '([^/]+)'; });
    return { ...route, keys, regex: new RegExp(`^${source}/?$`) };
  });

  function resolve() {
    const path = location.hash.replace(/^#/, '') || '/';
    for (const route of compiled) {
      const match = path.match(route.regex);
      if (match) {
        const params = Object.fromEntries(
          route.keys.map((key, i) => [key, decodeURIComponent(match[i + 1])]),
        );
        return onRoute(route, params);
      }
    }
    location.replace('#/');
  }

  window.addEventListener('hashchange', resolve);
  return { start: resolve };
}
