import { formatNumber } from './format.js';

const WIDTH = 340;
const HEIGHT = 200;
const PAD = { top: 12, bottom: 24, side: 40, none: 10 };
const shortDate = new Intl.DateTimeFormat('nb-NO', { day: 'numeric', month: 'short' });

function niceStep(range) {
  const rough = range / 4;
  const power = 10 ** Math.floor(Math.log10(rough));
  return [1, 2, 2.5, 5, 10].map((m) => m * power).find((step) => step >= rough);
}

function scaleFor(values) {
  const min = Math.min(...values);
  const max = Math.max(...values);
  const step = niceStep(Math.max(max - min, Math.abs(max) * 0.02, 1));
  const low = Math.floor(min / step) * step;
  const high = Math.max(Math.ceil(max / step) * step, low + step);
  return { low, high, step };
}

// Store tall forkortes på aksen, ellers tar volum (f.eks. 12 500) for mye plass.
function axisLabel(value) {
  return value >= 10000 ? `${formatNumber(value / 1000, 1)}k` : formatNumber(value, 1);
}

/**
 * Linjediagram som SVG-tekst. series: [{ label, className, axis: 'left' | 'right', points: [{ date, value }] }].
 * Serier på høyre akse får sin egen skala. Fargene settes i CSS via className.
 */
export function lineChart(series) {
  const visible = series.filter((s) => s.points.length);
  const points = visible.flatMap((s) => s.points);
  if (!points.length) return '';

  const axes = {};
  for (const side of ['left', 'right']) {
    const values = visible.filter((s) => (s.axis ?? 'left') === side).flatMap((s) => s.points.map((p) => p.value));
    if (values.length) axes[side] = scaleFor(values);
  }

  const left = axes.left ? PAD.side : PAD.none;
  const right = axes.right ? PAD.side : PAD.none;
  const plotW = WIDTH - left - right;
  const plotH = HEIGHT - PAD.top - PAD.bottom;

  const times = points.map((p) => new Date(p.date).getTime());
  const minTime = Math.min(...times);
  const maxTime = Math.max(...times);
  const x = (date) => (maxTime === minTime
    ? left + plotW / 2
    : left + ((new Date(date).getTime() - minTime) / (maxTime - minTime)) * plotW);
  const y = (value, axis) => PAD.top + plotH - ((value - axis.low) / (axis.high - axis.low)) * plotH;

  const gridAxis = axes.left ?? axes.right;
  const parts = [];
  for (let value = gridAxis.low; value <= gridAxis.high + gridAxis.step / 2; value += gridAxis.step) {
    parts.push(`<line class="chart-grid" x1="${left}" x2="${WIDTH - right}" y1="${y(value, gridAxis)}" y2="${y(value, gridAxis)}"/>`);
  }
  for (const [side, axis] of Object.entries(axes)) {
    const labelX = side === 'left' ? left - 6 : WIDTH - right + 6;
    const anchor = side === 'left' ? 'end' : 'start';
    for (let value = axis.low; value <= axis.high + axis.step / 2; value += axis.step) {
      parts.push(`<text class="chart-label axis-${side}" x="${labelX}" y="${y(value, axis) + 4}" text-anchor="${anchor}">${axisLabel(value)}</text>`);
    }
  }

  const dateY = HEIGHT - 6;
  if (maxTime === minTime) {
    parts.push(`<text class="chart-label" x="${x(minTime)}" y="${dateY}" text-anchor="middle">${shortDate.format(minTime)}</text>`);
  } else {
    parts.push(`<text class="chart-label" x="${left}" y="${dateY}" text-anchor="start">${shortDate.format(minTime)}</text>`);
    parts.push(`<text class="chart-label" x="${WIDTH - right}" y="${dateY}" text-anchor="end">${shortDate.format(maxTime)}</text>`);
  }

  for (const s of visible) {
    const axis = axes[s.axis ?? 'left'];
    const coords = s.points.map((p) => [x(p.date).toFixed(1), y(p.value, axis).toFixed(1)]);
    parts.push(`
      <g class="${s.className}">
        ${coords.length > 1 ? `<polyline class="chart-line" points="${coords.map((c) => c.join(',')).join(' ')}"/>` : ''}
        ${coords.map(([cx, cy]) => `<circle class="chart-dot" cx="${cx}" cy="${cy}" r="3"/>`).join('')}
      </g>
    `);
  }

  const legend = series.map((s) => `
    <span class="chart-legend-item ${s.className}"><i></i>${s.label}${s.axis === 'right' ? ' (høyre akse)' : ''}</span>
  `).join('');

  return `
    <svg class="chart" viewBox="0 0 ${WIDTH} ${HEIGHT}" role="img" aria-label="${series.map((s) => s.label).join(', ')} over tid">
      ${parts.join('')}
    </svg>
    <div class="chart-legend">${legend}</div>
  `;
}
