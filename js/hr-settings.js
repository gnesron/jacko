import { get, put } from './db.js';
import { DEFAULT_HR } from './progress.js';

export const HR_LIMITS = { restingHr: [30, 120], referenceHr: [100, 230] };

/** Hvilepuls og referansepuls fra meta, med standardverdier til de er satt i Innstillinger. */
export async function getHrSettings() {
  const [resting, reference] = await Promise.all([get('meta', 'restingHr'), get('meta', 'referenceHr')]);
  return {
    restingHr: resting?.value ?? DEFAULT_HR.restingHr,
    referenceHr: reference?.value ?? DEFAULT_HR.referenceHr,
  };
}

/** Kaster Error med en forklaring hvis verdiene ikke henger sammen. */
export async function saveHrSettings({ restingHr, referenceHr }) {
  for (const [key, value] of Object.entries({ restingHr, referenceHr })) {
    const [min, max] = HR_LIMITS[key];
    if (!Number.isInteger(value) || value < min || value > max) {
      throw new Error(`${key === 'restingHr' ? 'Hvilepuls' : 'Referansepuls'} må være et helt tall fra ${min} til ${max}.`);
    }
  }
  if (referenceHr <= restingHr) throw new Error('Referansepulsen må være høyere enn hvilepulsen.');
  await put('meta', { key: 'restingHr', value: restingHr });
  await put('meta', { key: 'referenceHr', value: referenceHr });
}
