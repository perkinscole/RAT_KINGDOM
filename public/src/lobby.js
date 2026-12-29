import { ROSTER } from './knight.js';

// Where knight i stands in the lobby: one row, however many there are.
export const place = (i) => (i - (ROSTER.length - 1) / 2) * (ROSTER.length > 4 ? Math.min(1.75, 0.98 * innerWidth / innerHeight) : 2);
