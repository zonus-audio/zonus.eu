// Checks the built site: every internal link, anchor and file exists, ids are unique, pages have the basics. `node check.mjs`
import { existsSync, readFileSync, readdirSync } from 'node:fs';
import { join } from 'node:path';
const dist = join(import.meta.dirname, 'dist'), bad = [];
const pages = readdirSync(dist, { recursive: true }).filter((f) => f.endsWith('.html'));
const html = Object.fromEntries(pages.map((p) => [p, readFileSync(join(dist, p), 'utf8')]));
const ids = (h) => [...h.matchAll(/ id="([^"]+)"/g)].map((m) => m[1]);
let n = 0;
const external = new Set(), titles = new Map();
for (const [p, h] of Object.entries(html)) {
  const own = ids(h); if (new Set(own).size !== own.length) bad.push(`${p}: duplicate id`);
  if ((h.match(/<h1/g) ?? []).length !== 1) bad.push(`${p}: needs exactly one h1`);
  if (/undefined|\[object|NaN/.test(h)) bad.push(`${p}: a value is missing`);
  const title = h.match(/<title>([^<]*)/)?.[1]; if (titles.has(title)) bad.push(`${p}: same title as ${titles.get(title)}`); titles.set(title, p);
  for (const [, j] of h.matchAll(/<script type="application\/ld\+json">(.*?)<\/script>/gs)) try { JSON.parse(j); } catch { bad.push(`${p}: structured data is not JSON`); }
  const refs = [...h.matchAll(/(?:href|src|data-full)="([^"]+)"/g)].map((m) => m[1]).concat([...h.matchAll(/srcset="([^"]+)"/g)].flatMap((m) => m[1].split(', ').map((x) => x.split(' ')[0])));
  for (const r of refs) {
    if (/^https?:/.test(r)) { if (!r.startsWith('https://zonus.eu')) external.add(r); continue; }
    n++; const [path, frag] = r.replace(/\?[^#]*/, '').split('#');
    const f = !path ? p : path.endsWith('/') ? join('.', path, 'index.html') : path.slice(1);
    if (!existsSync(join(dist, f))) bad.push(`${p}: ${r} is missing`); else if (frag && !ids(html[f]).includes(frag)) bad.push(`${p}: ${r} has no such anchor`);
  }
}
for (const r of [...external].sort()) console.log('external', r);
console.log(`${pages.length} pages, ${n} internal references, ${bad.length} problems`); if (bad.length) { console.log(bad.join('\n')); process.exit(1); }
