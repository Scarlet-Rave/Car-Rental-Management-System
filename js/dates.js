// Dates are plain 'YYYY-MM-DD' text, so time zones can never move a booking by a day.
const p2 = n => String(n).padStart(2, '0');
const utc = iso => Date.parse(iso + 'T00:00:00Z');
export const today = (d = new Date()) => `${d.getFullYear()}-${p2(d.getMonth() + 1)}-${p2(d.getDate())}`;
export const add = (iso, n) => new Date(utc(iso) + n * 864e5).toISOString().slice(0, 10);
export const diff = (a, b) => Math.round((utc(b) - utc(a)) / 864e5);
export const length = (from, to) => diff(from, to) + 1; // both days count
export const weekday = iso => new Date(utc(iso)).getUTCDay();
export const isDate = s => /^\d{4}-\d{2}-\d{2}$/.test(s) && !Number.isNaN(utc(s)) && add(s, 0) === s;
const show = (iso, o) => new Date(utc(iso)).toLocaleDateString('en-GB', { timeZone: 'UTC', ...o });
export const short = iso => show(iso, { day: 'numeric', month: 'short' });
export const full = iso => show(iso, { weekday: 'short', day: 'numeric', month: 'short', year: 'numeric' });
export const dayName = iso => show(iso, { weekday: 'short' });
export const span = (a, b) => (a === b ? short(a) : `${short(a)} to ${short(b)}`);
export const max = (a, b) => (a > b ? a : b);
