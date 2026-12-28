// Tells the search engines behind IndexNow (Bing, Seznam, Yandex and others, not Google) which pages changed.
//   node tools/indexnow.mjs changed      after the build, before publishing: the addresses whose page differs
//                                        from the published one, on one line
//   node tools/indexnow.mjs send <url>…  after publishing: sends them
// https://www.indexnow.org/documentation
import { existsSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { pathToFileURL } from 'node:url';
import { config } from '../src/content/config.mjs';

const dist = join(import.meta.dirname, '../dist');
const locs = (xml) => [...xml.matchAll(/<loc>([^<]+)<\/loc>/g)].map((m) => m[1]);
const get = async (u) => { const r = await fetch(u, { signal: AbortSignal.timeout(20000) }); if (r.ok) return r.text(); if (r.status === 404) return ''; throw new Error(`${u} answered ${r.status}`); };

// A page without what changes on its own: the versions of scripts and styles, and the numbers of downloads.
export const essence = (html) => html.replace(/\?v=[0-9a-f]{8}/g, '').replace(/<p data-downloads>.*?<\/p>/gs, '');

export const changed = async (read = get) => {
  const all = new Set([...locs(readFileSync(join(dist, 'sitemap.xml'), 'utf8')), ...locs(await read(`${config.origin}/sitemap.xml`))]);
  const differs = await Promise.all([...all].map(async (u) => {
    const f = join(dist, new URL(u).pathname, 'index.html');
    return essence(existsSync(f) ? readFileSync(f, 'utf8') : '') !== essence(await read(u));
  }));
  return [...all].filter((_, i) => differs[i]);
};

export const request = (urlList) => ({
  method: 'POST', headers: { 'Content-Type': 'application/json; charset=utf-8' },
  body: JSON.stringify({ host: new URL(config.origin).host, key: config.indexNowKey, urlList }),
});

if (import.meta.url === pathToFileURL(process.argv[1]).href) {
  const [mode, ...urls] = process.argv.slice(2);
  if (mode === 'changed') console.log((await changed()).join(' '));
  else if (mode === 'send' && urls.length) {
    const res = await fetch('https://api.indexnow.org/indexnow', { ...request(urls), signal: AbortSignal.timeout(20000) });
    console.log(`IndexNow answered ${res.status} for ${urls.length} addresses:\n${urls.join('\n')}`);
    if (!res.ok) throw new Error(await res.text());
  } else { console.error('usage: node tools/indexnow.mjs changed | send <url>…'); process.exit(2); }
}
