export function render(root) {
  root.innerHTML = `
    <h1>JACKO</h1>
    <button type="button" class="button button-primary" disabled>Start tom økt</button>
    <h2>Maler</h2>
    <p class="muted">Ingen maler ennå.</p>
    <h2>Siste økt</h2>
    <p class="muted">Ingen økter ennå.</p>
  `;
}
