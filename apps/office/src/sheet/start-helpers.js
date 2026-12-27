export { key } from './book.js';
/** The day number a spreadsheet uses for a date. */
export const serialOf = (d) => Math.round(Date.UTC(d.getFullYear(), d.getMonth(), d.getDate()) / 864e5) + 25569;
