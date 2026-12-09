export function formatDuration(ms) {
  const totalSeconds = Math.max(0, Math.floor(ms / 1000));
  const hours = Math.floor(totalSeconds / 3600);
  const minutes = Math.floor((totalSeconds % 3600) / 60);
  const seconds = totalSeconds % 60;
  const pad = (n) => String(n).padStart(2, '0');
  return hours ? `${hours}:${pad(minutes)}:${pad(seconds)}` : `${minutes}:${pad(seconds)}`;
}

export function formatNumber(value, maxDecimals = 2) {
  return new Intl.NumberFormat('nb-NO', { maximumFractionDigits: maxDecimals }).format(value);
}

// Tallfelt i inputs: punktum som desimaltegn og ingen tusenskille, så verdien kan redigeres.
export function formatInputNumber(value) {
  return value == null ? '' : String(value).replace('.', ',');
}

export function parseDecimal(text) {
  const cleaned = String(text ?? '').trim().replace(/\s/g, '').replace(',', '.');
  if (cleaned === '') return null;
  const value = Number(cleaned);
  return Number.isFinite(value) && value >= 0 ? value : null;
}

export function parseReps(text) {
  const value = parseDecimal(text);
  return value == null || !Number.isInteger(value) ? null : value;
}

export function formatDate(iso) {
  return new Intl.DateTimeFormat('nb-NO', { weekday: 'long', day: 'numeric', month: 'long' }).format(new Date(iso));
}
