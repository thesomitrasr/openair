// The one piece of ai.js that needs no page.
import fs from 'node:fs'; const src = fs.readFileSync(new URL('../src/app/ai.js', import.meta.url), 'utf8').match(/export function parts[^\n]+/)[0]; export const { parts } = await import('data:text/javascript,' + encodeURIComponent(src));
