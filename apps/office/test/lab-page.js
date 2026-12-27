import * as X from '../src/sheet/xlsx.js'; import * as B from '../src/sheet/book.js'; import { isErr } from '../src/sheet/formula.js'; import * as C from '../src/chart.js'; import { readTyped } from '../src/sheet/functions.js';
const un = (b) => Uint8Array.from(atob(b), (c) => c.charCodeAt(0)), to = (u) => { let s = ''; for (let i = 0; i < u.length; i += 32768) s += String.fromCharCode(...u.subarray(i, i + 32768)); return btoa(s); };
window.LAB = { X, B, C, un, to, isErr, readTyped };
