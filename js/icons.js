// Samme tegninger som i bunnmenyen (index.html). Fargen følger teksten via currentColor.
const svg = (paths, className, label) => `<svg class="${className}" viewBox="0 0 24 24" ${label ? `role="img" aria-label="${label}"` : 'aria-hidden="true"'}>${paths}</svg>`;

const BICEPS = '<path d="M2.5 15C3.8 10.8 6.6 8 9.6 8c2.6 0 4.1 2 4.6 4.6l-.8-5.2c-1.5-.4-1.8-2.6-.6-3.5l1.8-1.1c1.6-.8 3.5-.1 3.9 1.6l1.6 7.6c.6 3.6-1.6 6.8-5.1 6.8l-12.5.7"/><path d="M7.2 13.4c1.4-1.2 3.4-1.1 4.6.1"/>';
const SHOE = '<path d="M2.5 17V8.6c0-.7.6-1.1 1.2-.9l2.6.9c1 .3 2-.3 2.3-1.3l.4-1.6c.2-.7 1-1 1.6-.7l.9.5c-.2 1.8 1 3.4 2.7 3.9l6.2 2.1c1.6.5 2.6 2 2.6 3.7V17Z"/><path d="M2.5 17v1.4c0 .7.6 1.3 1.3 1.3h16.6c.7 0 1.3-.6 1.3-1.3V17"/><path d="m11 9.2 1.5-1.3"/><path d="m13 10.5 1.5-1.3"/>';

export const bicepsIcon = (className = 'icon', label = '') => svg(BICEPS, className, label);
export const shoeIcon = (className = 'icon', label = '') => svg(SHOE, className, label);
