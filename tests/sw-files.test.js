import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, readdirSync, statSync } from 'node:fs';
import { join, relative } from 'node:path';

const root = new URL('..', import.meta.url).pathname;

function filesIn(dir) {
  return readdirSync(join(root, dir)).flatMap((name) => {
    const path = join(root, dir, name);
    return statSync(path).isDirectory() ? filesIn(relative(root, path)) : [relative(root, path)];
  });
}

// Glemmer vi en fil i sw.js, virker appen online men knekker i flymodus.
test('service workeren cacher alle app-filene', () => {
  const sw = readFileSync(join(root, 'sw.js'), 'utf8');
  const listed = new Set([...sw.matchAll(/'([^']+\.(?:js|css|png|html|json|woff2))'/g)].map((m) => m[1]));
  const expected = ['index.html', 'manifest.json', ...filesIn('js'), ...filesIn('css'), ...filesIn('icons'), ...filesIn('fonts').filter((file) => file.endsWith('.woff2'))];
  const missing = expected.filter((file) => !listed.has(file));
  assert.deepEqual(missing, []);
});
