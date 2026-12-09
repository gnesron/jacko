import { formatNumber } from './format.js';

const WIDTH = 340;
const HEIGHT = 190;
const PAD = { top: 12, right: 12, bottom: 24, left: 40 };
const shortDate = new Intl.DateTimeFormat('nb-NO', { day: 'numeric', month: 'short' });

function niceStep(range) {
  const rough = range / 4;
  const power = 10 ** Math.floor(Math.log10(rough));
  return [1, 2, 2.5, 5, 10].map((m) => m * power).find((step) => step >= rough);
}

/**
 * Linjediagram som SVG-tekst. series: [{ label, className, points: [{ date, value }] }].
 * Fargene settes i CSS via className, så diagrammet følger mørk/lys-modus.
 */
export function lineChart(series) {
  const points = series.flatMap((s) => s.points);
  if (!points.length) return '';

  const times = points.map((p) => new Date(p.date).getTime());
  const values = points.map((p) => p.value);
  const minTime = Math.min(...times);
  const maxTime = Math.max(...times);
  const step = niceStep(Math.max(Math.max(...values) - Math.min(...values), 1));
  const minY = Math.floor(Math.min(...values) / step) * step;
  const maxY = Math.max(Math.ceil(Math.max(...values) / step) * step, minY + step);

  const plotW = WIDTH - PAD.left - PAD.right;
  const plotH = HEIGHT - PAD.top - PAD.bottom;
  const x = (date) => {
    if (maxTime === minTime) return PAD.left + plotW / 2;
    return PAD.left + ((new Date(date).getTime() - minTime) / (maxTime - minTime)) * plotW;
  };
  const y = (value) => PAD.top + plotH - ((value - minY) / (maxY - minY)) * plotH;

  const grid = [];
  for (let value = minY; value <= maxY + step / 2; value += step) {
    grid.push(`
      <line class="chart-grid" x1="${PAD.left}" x2="${WIDTH - PAD.right}" y1="${y(value)}" y2="${y(value)}"/>
      <text class="chart-label" x="${PAD.left - 6}" y="${y(value) + 4}" text-anchor="end">${formatNumber(value, 1)}</text>
    `);
  }

  const xLabels = maxTime === minTime
    ? [`<text class="chart-label" x="${x(minTime)}" y="${HEIGHT - 6}" text-anchor="middle">${shortDate.format(minTime)}</text>`]
    : [
      `<text class="chart-label" x="${PAD.left}" y="${HEIGHT - 6}" text-anchor="start">${shortDate.format(minTime)}</text>`,
      `<text class="chart-label" x="${WIDTH - PAD.right}" y="${HEIGHT - 6}" text-anchor="end">${shortDate.format(maxTime)}</text>`,
    ];

  const lines = series.map((s) => {
    const coords = s.points.map((p) => `${x(p.date).toFixed(1)},${y(p.value).toFixed(1)}`);
    return `
      <g class="${s.className}">
        ${coords.length > 1 ? `<polyline class="chart-line" points="${coords.join(' ')}"/>` : ''}
        ${coords.map((c) => { const [cx, cy] = c.split(','); return `<circle class="chart-dot" cx="${cx}" cy="${cy}" r="3"/>`; }).join('')}
      </g>
    `;
  });

  const legend = series.map((s) => `<span class="chart-legend-item ${s.className}"><i></i>${s.label}</span>`).join('');

  return `
    <svg class="chart" viewBox="0 0 ${WIDTH} ${HEIGHT}" role="img" aria-label="${series.map((s) => s.label).join(' og ')} over tid">
      ${grid.join('')}
      ${xLabels.join('')}
      ${lines.join('')}
    </svg>
    <div class="chart-legend">${legend}</div>
  `;
}
