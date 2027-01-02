// Builds the static site into dist/. No dependencies: `node build.mjs`.
import { cpSync, existsSync, mkdirSync, readFileSync, readdirSync, rmSync, writeFileSync } from 'node:fs';
import { createHash } from 'node:crypto';
import { dirname, join } from 'node:path';
import { ui } from './src/content/ui.mjs';
import { areas, features } from './src/content/features.mjs';
import { devices, groups, zfx } from './src/content/devices.mjs';
import { docs } from './src/content/docs.mjs';
import { issues } from './src/content/issues.mjs';
import { config } from './src/content/config.mjs';
import song from './src/content/song.json' with { type: 'json' };
import releases from './src/content/releases.json' with { type: 'json' };

const root = import.meta.dirname, out = join(root, 'dist'), langs = ['en', 'de', 'sk'];
const pages = ['home', 'features', 'devices', 'roadmap', 'issues', 'community', 'download', ...Object.keys(docs)];
const read = (p) => readFileSync(join(root, 'src', p));
const esc = (s) => String(s).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]);
// p may carry an anchor: 'devices/drum-kit#library'.
const url = (l, p) => (l === 'en' ? '/' : `/${l}/`) + (p === 'home' ? '' : p.replace(/#|$/, '/$&'));
// Scripts and styles as they are served, with the song's data put in.
const fill = (s, k, v) => { if (!s.includes(`/*${k}*/[]`)) throw new Error(`no place for ${k}`); return s.replace(`/*${k}*/[]`, () => v); };
const served = {
  'site.css': read('site.css').toString(), 'site.js': read('site.js').toString(),
  'motion.js': fill(read('motion.js').toString(), 'BANDS', JSON.stringify(song.bands)),
  'home.js': [['TRACKS', JSON.stringify(song.tracks)], ['DRY', read('content/peaks-dry.json')], ['WET', read('content/peaks-wet.json')]].reduce((s, [k, v]) => fill(s, k, v), read('home.js').toString()),
};
const asset = (p) => `/${p}?v=${createHash('sha256').update(served[p]).digest('hex').slice(0, 8)}`;
// What the download buttons offer: the newest stable version, or the newest beta while there is none.
const latest = releases.find((r) => r.channel === 'stable') ?? releases.find((r) => r.channel === 'beta');
// The downloads of these versions, by system, without the source archives. Shown from this many on.
const downloadsFrom = 100;
const downloads = (rs) => {
  const by = ['macos', 'linux', 'windows'].map((s) => [s, rs.flatMap((r) => r.files).filter((f) => f.system === s).reduce((n, f) => n + (f.downloads ?? 0), 0)]);
  return { by: by.filter(([, n]) => n), total: by.reduce((n, [, x]) => n + x, 0) };
};
const fold = (s) => s.normalize('NFD').replace(/\p{M}/gu, '').toLowerCase();

// The languages must say the same things.
const shape = (o) => (o && typeof o === 'object' ? Object.keys(o).map((k) => [k, shape(o[k])]) : typeof o);
for (const l of langs) if (JSON.stringify(shape(ui[l])) !== JSON.stringify(shape(ui.en))) throw new Error(`ui.${l} differs in shape from ui.en`);
for (const [p, d] of Object.entries(docs)) for (const l of langs) if (JSON.stringify(shape(d[l])) !== JSON.stringify(shape(d.en))) throw new Error(`docs ${p}.${l} differs in shape from en`);
for (const x of [...features, ...devices, ...issues]) for (const l of langs) if (!x[l] || x[l].length === 0) throw new Error(`${x.id}: no ${l}`);

// Width and height out of a lossy WebP header, so no picture shifts the layout.
const size = (p) => { const b = read(p); const i = b.indexOf('VP8 ') + 8; return [b.readUInt16LE(i + 6) & 0x3fff, b.readUInt16LE(i + 8) & 0x3fff]; };
const widths = {}; // A picture called f-<feature id> goes to that feature by itself.
for (const f of readdirSync(join(root, 'src/img'))) { const m = f.match(/^(.+)-(\d+)\.webp$/); if (m) (widths[m[1]] ??= []).push(+m[2]); }
const pic = (name, alt, sizes, { mobile, eager, cls = '' } = {}) => {
  const ws = widths[name].sort((a, b) => a - b), top = `img/${name}-${ws.at(-1)}.webp`, [w, h] = size(top);
  const set = (n) => widths[n].map((x) => `/img/${n}-${x}.webp ${x}w`).join(', ');
  return `<picture>${mobile ? `<source media="(max-width:700px)" srcset="${set(mobile)}" sizes="100vw" width="${size(`img/${mobile}-${widths[mobile][0]}.webp`)[0]}" height="${size(`img/${mobile}-${widths[mobile][0]}.webp`)[1]}">` : ''}<img class="${cls}" src="/${top}" srcset="${set(name)}" sizes="${sizes}" width="${w}" height="${h}" alt="${esc(alt)}" ${eager ? 'fetchpriority="high" decoding="sync"' : 'loading="lazy" decoding="async"'}></picture>`;
};
const zoom = (t, name, inner) => `<button class="zoom" type="button" data-full="/img/${name}-${Math.max(...widths[name])}.webp" aria-label="${esc(t.zoom)}">${inner}</button>`;
const logo = '<svg class="logo" viewBox="0 0 100 100" aria-hidden="true"><circle cx="50" cy="52" r="33" pathLength="360" class="ring"/><circle cx="50" cy="52" r="33" pathLength="360" class="arc"/><path d="M34 36H66L34 68H66"/></svg>';
const badge = (t, s) => `<span class="badge ${s}">${esc(t.status[s])}</span>`;

// The text of the long pages (docs.mjs).
const text = (l, s) => esc(s).split(/(`[^`]+`)/).map((x) => (x[0] === '`' && x.length > 1 ? `<code>${x.slice(1, -1)}</code>` : x
  .replace(/\*\*([^*]+)\*\*/g, '<strong>$1</strong>').replace(/\*([^*]+)\*/g, '<em>$1</em>')
  .replace(/\[([^\]]+)\]\(([^)]+)\)/g, (_, a, to) => `<a href="${to[0] === '@' ? url(l, to.slice(1)) : to}">${a}</a>`))).join('');
const block = (t, l, b) => {
  if (typeof b === 'string') return `<p>${text(l, b)}</p>`;
  const [kind, ...x] = b;
  if (kind === 'ul' || kind === 'ol') return `<${kind}>${x.map((i) => `<li>${text(l, i)}</li>`).join('')}</${kind}>`;
  if (kind === 'table') return `<div class="scroll" tabindex="0" role="region" aria-label="${esc(x[0].join(', '))}"><table><thead><tr>${x[0].map((h) => `<th scope="col">${esc(h)}</th>`).join('')}</tr></thead><tbody>${x.slice(1).map((r) => `<tr>${r.map((c) => `<td>${text(l, c)}</td>`).join('')}</tr>`).join('')}</tbody></table></div>`;
  if (kind === 'code') return `<pre tabindex="0"><code>${esc(x[0])}</code></pre>`;
  if (kind === 'pic') return `<figure>${zoom(t, x[0], pic(x[0], x[1], '(max-width:1000px) 94vw, 1010px'))}<figcaption>${esc(x[2])}</figcaption></figure>`;
  throw new Error(`no block ${kind}`);
};
const doc = (t, l, p) => `${head(t, p)}<div class="wrap doc"><p class="note">${badge(t, 'dev')} ${esc(p.note)}</p><nav class="toc" aria-label="${esc(t.toc)}"><ul>${p.sections.map(([id, h]) => `<li><a href="#${id}">${esc(h)}</a></li>`).join('')}</ul></nav>
${p.sections.map(([id, h, ...bs]) => `<section id="${id}"><h2>${esc(h)}</h2><div>${bs.map((b) => block(t, l, b)).join('')}</div></section>`).join('\n')}</div>`;

const body = {
  home(t, l) {
    const h = t.home, ready = latest, heroSizes = '(max-width:1400px) 94vw, 1320px';
    const show = [['fmsix', 'eq', 'cab', 'rotary', 'loudness', 'compressor', 'resonator', 'plexdelay', 'tonematch', 'surroundpan'], ['delay', 'multiband', 'vocoder', 'plate', 'arp', 'limiter', 'phaser', 'harmoniser', 'rta', 'saturation']];
    const strip = (ids) => `<div class="strip" tabindex="0" role="region" aria-label="${esc(t.nav.devices)}"><div>${ids.map((id) => { const d = devices.find((x) => x.id === id), [w, hh] = size(`img/devices/${id}.webp`); return `<a href="${url(l, 'devices')}#${id}"><img src="/img/devices/${id}.webp" width="${w}" height="${hh}" alt="" loading="lazy"><span>${d.name}</span></a>`; }).join('')}</div></div>`;
    return `<section class="hero" data-p data-tone="light"><div class="pin"><div class="fly" aria-hidden="true">${pic('session', '', heroSizes, { mobile: 'session-far', eager: true })}</div><canvas class="morph" aria-hidden="true"></canvas>
<div class="txt"><div class="wrap"><h1>${h.h1.split(/(?<=\.) /).map((x) => `<span>${esc(x)}</span>`).join(' ')}</h1><div class="intro"><p>${esc(h.lead)}</p><div><p class="acts"><a class="btn" href="${url(l, ready ? 'download' : 'features')}">${esc(ready ? t.nav.download : h.cta)}</a><a class="btn ghost" href="#listen">${esc(h.cta2)}</a></p>${ready ? '' : `<p class="state">${esc(h.state)}</p>`}</div></div></div></div>${motion(t)}
<div class="iris">${zoom(t, 'session', pic('session', h.heroAlt, heroSizes, { mobile: 'session-m', eager: true }))}</div></div></section>
<section class="listen" id="listen" data-tone="dark"><div class="wrap"><div class="two"><h2>${esc(h.abH)}</h2><p>${esc(h.abP)}</p></div></div><canvas class="road" aria-hidden="true"></canvas><div class="wrap">
<div class="player" data-play="${esc(h.play)}" data-pause="${esc(h.pause)}" data-err="${esc(h.abErr)}"><button class="play" type="button" aria-label="${esc(h.play)}"><svg viewBox="0 0 24 24" aria-hidden="true"><path class="p1" d="M7 4.5v15l12.5-7.500z"/><path class="p2" d="M6.500 5h4v14h-4zM13.500 5h4v14h-4z"/></svg></button>
<div class="wave"><canvas aria-hidden="true"></canvas><input id="seek" type="range" min="0" max="28" step="0.1" value="0" aria-label="${esc(h.seek)}"></div>
<div class="ab" role="group" aria-label="${esc(h.abLabel)}"><button type="button" data-v="dry" aria-pressed="false">${esc(h.dry)}</button><button type="button" data-v="wet" aria-pressed="true">${esc(h.wet)}</button></div><p class="err" role="status"></p></div></div></section>
<section class="flows" data-tone="dark"><div class="wrap"><h2>${esc(h.flowsH)}</h2></div><div>${h.flows.map(([img, a, b, alt]) => `<article class="card" data-tone="light"><div class="wrap"><div><h3>${esc(a)}</h3><p>${esc(b)}</p></div><div data-p>${zoom(t, img, pic(img, alt, '(max-width:860px) 94vw, 820px'))}</div></div></article>`).join('')}</div></section>
<section class="mixer" data-tone="dark"><div class="wrap"><div class="two"><h2>${esc(h.mixH)}</h2><p>${esc(h.mixP)}</p></div><div class="skins" role="group" aria-label="${esc(h.skinLabel)}">${Object.entries(h.skins).map(([k, n], i) => `<button type="button" data-skin="${k}" aria-pressed="${!i}">${n}</button>`).join('')}</div></div>
<div class="desk" tabindex="0" role="region" aria-label="${esc(h.mixH)}">${Object.entries(h.skins).map(([k, n], i) => `<div data-skin="${k}"${i ? ' hidden' : ''}>${zoom(t, `mixer-${k}`, pic(`mixer-${k}`, `${h.mixAlt} ${n}`, '(max-width:1280px) 1280px, 100vw'))}</div>`).join('')}</div></section>
<section class="devs" data-p data-tone="light"><div class="wrap two"><h2>${esc(h.devH)}</h2><div><p>${esc(h.devP)}</p><p><a class="btn" href="${url(l, 'devices')}">${esc(h.devCta)}</a></p></div></div>${show.map(strip).join('')}</section>
<section class="plats" data-tone="light"><div class="wrap"><h2>${esc(h.platH)}</h2><div class="cols">${h.plats.map(([n, p], i) => `<div><h3>${n}</h3><p class="where">${esc(h.platState[i])}</p><p>${esc(p)}</p></div>`).join('')}</div><p class="gpl"><strong>${esc(h.openH)}.</strong> ${esc(h.openP)}</p></div></section>
<section class="end" data-tone="light"><div class="wrap"><h2>${esc(h.endH)}</h2><p class="acts"><a class="btn" href="${url(l, 'features')}">${esc(h.cta)}</a><a class="btn ghost" href="${url(l, 'roadmap')}">${esc(h.endCta)}</a></p></div><canvas class="flow-wave" aria-hidden="true"></canvas></section>`;
  },
  features(t, l) {
    const p = t.features;
    const row = (f) => { const [a, b] = f[l], own = `f-${f.id}`, img = f.img ?? (widths[own] && own), c = img === 'concept';
      return `<li class="feat" id="${f.id}" data-area="${f.area}" data-status="${f.status}" data-q="${esc(fold(`${a} ${b} ${f.en[0]} ${f.os ?? ''}`))}"><div><h3><a href="#${f.id}">${esc(a)}</a></h3><p>${esc(b)}</p>${f.more ? `<p><a href="${url(l, f.more)}">${esc(p.more)}</a></p>` : ''}</div><p class="meta">${badge(t, f.status)}${f.status !== 'built' && f.milestone ? `<span>${f.milestone}</span>` : ''}${f.os ? `<span>${f.os}</span>` : ''}</p>${img ? (c ? `<figure><img src="/img/concept-harmony.svg" width="1120" height="620" alt="${esc(t.roadmap.conceptAlt)}" loading="lazy"><figcaption>${esc(p.concept)}</figcaption></figure>` : zoom(t, img, pic(img, a, '(max-width:500px) 92vw, 440px'))) : ''}</li>`; };
    return `${head(t, p)}<div class="wrap cat"><form class="filters" role="search"><label class="q"><span>${esc(p.search)}</span><input id="q" type="search" autocomplete="off"></label><label><span>${esc(p.area)}</span><select id="area"><option value="">${esc(p.all)}</option>${Object.entries(areas).map(([k, v]) => `<option value="${k}">${esc(v[l])}</option>`).join('')}</select></label><label><span>${esc(p.status)}</span><select id="status"><option value="">${esc(p.any)}</option>${Object.entries(t.status).map(([k, v]) => `<option value="${k}">${esc(v)}</option>`).join('')}</select></label><p class="count" role="status" data-forms="${esc(p.count.join('|'))}">${features.length} ${esc(p.count[2])}</p></form><p class="note">${esc(latest ? p.noteReady : p.note)}</p>
${Object.entries(areas).map(([k, v]) => `<section class="area" id="area-${k}"><h2>${esc(v[l])}</h2><ul>${features.filter((f) => f.area === k).map(row).join('')}</ul></section>`).join('')}<div class="none" hidden><p>${esc(p.none)}</p><button type="button" class="btn clear">${esc(p.clear)}</button></div></div>`;
  },
  devices(t, l) {
    const p = t.devices;
    const card = (d) => { let img = `<p class="noui">${esc(p.noui)}</p>`; if (d.id !== 'shunt') { const f = `img/devices/${d.id}.webp`, [w, h] = size(f); img = `<button class="zoom" type="button" data-full="/${f}" aria-label="${esc(`${t.zoom}: ${d.name}`)}"><img src="/${f}" width="${w}" height="${h}" alt="${esc(d.name)}" loading="lazy" decoding="async"></button>`; }
      return `<li class="device" id="${d.id}" data-area="${d.group}" data-q="${esc(fold(`${d.name} ${d[l]} ${groups[d.group][l]}`))}">${img}<h3>${d.name}</h3><p>${esc(d[l])}</p></li>`; };
    return `${head(t, p)}<div class="wrap cat"><form class="filters" role="search"><label class="q"><span>${esc(p.search)}</span><input id="q" type="search" autocomplete="off"></label><div class="chips" role="group" aria-label="${esc(p.title)}"><button type="button" data-area="" aria-pressed="true">${esc(p.all)}</button>${Object.entries(groups).map(([k, v]) => `<button type="button" data-area="${k}" aria-pressed="false">${esc(v[l])}</button>`).join('')}</div><p class="count" role="status" data-forms="${esc(p.count.join('|'))}">${devices.length} ${esc(p.count[2])}</p></form>
<ul class="grid">${Object.keys(groups).flatMap((g) => devices.filter((d) => d.group === g)).map(card).join('')}</ul><div class="none" hidden><p>${esc(p.none)}</p><button type="button" class="btn clear">${esc(t.features.clear)}</button></div></div>
<section class="soon" id="drumkit"><div class="wrap two"><div><h2>Drum Kit</h2><p>${badge(t, 'dev')}</p><p>${esc(p.drumP)}</p><p class="acts"><a class="btn" href="${url(l, 'devices/drum-kit')}">${esc(p.drumCta)}</a><a class="btn ghost" href="${url(l, 'drum-kits')}">${esc(p.drumKits)}</a></p></div>${zoom(t, 'drum-kit', pic('drum-kit', 'Drum Kit', '(max-width:860px) 94vw, 628px'))}</div></section>
<section class="zfx"><div class="wrap two"><h2>${esc(p.zH)}</h2><div><p>${esc(p.zP)}</p><p class="names">${zfx.join(', ')}</p><p>${badge(t, 'planned')}</p><p>${esc(p.zNote)}</p></div></div></section>`;
  },
  roadmap(t, l) {
    const p = t.roadmap, li = (f) => `<li><a href="${url(l, 'features')}#${f.id}">${esc(f[l][0])}</a><p>${esc(f[l][1])}</p>${badge(t, f.status)}</li>`;
    const of = (m) => features.filter((f) => f.milestone === m && f.status !== 'built');
    const step = ([v, h, d], cls, inner) => `<section class="step ${cls}"><div class="wrap"><p class="ver">${esc(v)}</p><div><h2>${esc(h)}</h2><p class="lead">${esc(d)}</p>${inner}</div></div></section>`;
    return head(t, p) + step(p.v10, 's10', `<ul>${of('1.0').map(li).join('')}<li><strong>${esc(p.verify[0])}</strong><p>${esc(p.verify[1])}</p>${badge(t, 'dev')}</li></ul><p class="done">${esc(p.done)}: <a href="${url(l, 'features')}?status=built">${features.filter((f) => f.status === 'built' && f.milestone === '1.0').length} ${esc(p.doneLink)}</a></p>`)
      + step(p.v11, 's11', `<ul>${of('1.1').map(li).join('')}</ul><figure><img src="/img/concept-harmony.svg" width="1120" height="620" alt="${esc(p.conceptAlt)}" loading="lazy"><figcaption><b>${esc(p.concept)}</b> ${esc(p.conceptCap)}</figcaption></figure>`)
      + step(p.later, 'later', `<ul>${of(null).map(li).join('')}</ul>`);
  },
  issues(t, l) {
    const p = t.issues;
    if (!issues.length) return `${head(t, p)}<section class="empty"><div class="wrap"><h2>${esc(p.emptyH)}</h2><p>${esc(p.emptyP)}</p><p class="acts"><a class="btn" href="${config.issues}">${esc(p.all)}</a></p></div></section>`;
    return `${head(t, p)}<div class="wrap cat"><form class="filters" role="search"><label class="q"><span>${esc(p.search)}</span><input id="q" type="search" autocomplete="off"></label></form><ul>${issues.map((i) => `<li class="feat" id="${i.id}" data-q="${esc(fold(`${i.id} ${i[l].join(' ')} ${i.platforms} ${i.versions}`))}"><div><h3><a href="#${i.id}">${i.id}</a> ${esc(i[l][0])}</h3>${i[l][1] ? `<p><b>${esc(p.work)}:</b> ${esc(i[l][1])}</p>` : ''}</div><p class="meta"><span class="badge ${i.status === 'fixed' ? 'built' : 'dev'}">${esc(p[i.status])}</span><span>${esc(i.versions)}</span><span>${esc(i.platforms)}</span>${i.fixedIn ? `<span>${esc(p.fixedIn)} ${esc(i.fixedIn)}</span>` : ''}</p></li>`).join('')}</ul><div class="none" hidden><p>${esc(p.none)}</p></div></div>`;
  },
  community(t, l) {
    const p = t.community, to = [config.bugReport, config.featureRequest, config.issues, `${url(l, 'download')}#versions`];
    return `${head(t, p)}<div class="wrap"><ul class="rooms">${p.items.map(([a, b], i) => `<li><h2><a href="${to[i]}">${esc(a)}</a></h2><p>${esc(b)}</p></li>`).join('')}</ul></div>
<section class="bug"><div class="wrap two"><h2>${esc(p.knowH)}</h2><div><p>${esc(p.knowP)}</p><p>${esc(p.secP)} <a href="${config.security}">${esc(p.secCta)}</a></p></div></div></section>`;
  },
  download(t, l) {
    const p = t.download;
    const day = (d) => new Date(d).toLocaleDateString(l === 'en' ? 'en-GB' : l, { dateStyle: 'long', timeZone: 'UTC' });
    const badgeOf = (r) => `<span class="badge ${{ stable: 'built', beta: 'dev', nightly: 'planned' }[r.channel]}">${esc(p.channel[r.channel])}</span>`;
    const files = (r, s) => r.files.filter((f) => f.system === s);
    const mb = (n) => `${Math.max(1, Math.round(n / 1e6))} MB`;
    const get = (s) => (latest ? files(latest, s).map((f) => `<p class="get"><a class="btn" href="${f.url}">${esc(p.get)}</a><span>${esc(latest.version)}, ${mb(f.size)}</span></p>`).join('') : '');
    const num = (n) => n.toLocaleString(l === 'en' ? 'en-GB' : l);
    const count = (label, rs) => { const d = downloads(rs); return d.total < downloadsFrom ? '' : `<p data-downloads>${esc(label)}: ${num(d.total)} (${d.by.map(([s, n]) => `${esc(p.systems[s])}&nbsp;${num(n)}`).join(', ')})</p>`; };
    const row = (r) => `<li class="feat" id="v${esc(r.version)}"><div><h3>${esc(r.version)}</h3><p><time datetime="${r.date}">${day(r.date)}</time></p>${count(p.downloads, [r])}<p class="files">${Object.keys(p.systems).flatMap((s) => files(r, s).map((f) => `<a href="${f.url}">${esc(p.systems[s])}</a>`)).concat(`<a href="${r.url}">${esc(p.changes)}</a>`).join('')}</p></div><p class="meta">${badgeOf(r)}</p></li>`;
    return `${head(t, { ...p, h1: latest ? p.h1ready : p.h1, lead: latest ? p.leadReady : p.lead })}<div class="wrap">${latest ? `<p class="newest">${esc(p.latest)}: <a href="#v${esc(latest.version)}">${esc(latest.version)}</a> ${badgeOf(latest)}</p>` : ''}<div class="cols dl">${p.plats.map(([n, ...r]) => `<section><h2>${n}</h2>${get(n.toLowerCase())}<dl>${latest ? `<dt>${esc(p.startH)}</dt><dd>${esc(p.start[n.toLowerCase()])}</dd>` : ''}${r.map((x, i) => `<dt>${esc(p.rows[i])}</dt><dd>${esc(x)}</dd>`).join('')}</dl></section>`).join('')}</div></div>
<section class="versions" id="versions"><div class="wrap two"><div><h2>${esc(p.versionsH)}</h2>${releases.length ? `<p>${esc(p.versionsP)}</p>${count(p.downloadsAll, releases)}` : ''}</div>${releases.length ? `<ul>${releases.map(row).join('')}</ul>` : `<div><h3>${esc(p.soonH)}</h3><p>${esc(p.soonP)}</p></div>`}</div></section>
<section class="bug"><div class="wrap two"><h2>${esc(p.reqH)}</h2><p>${esc(p.reqP)}</p></div><div class="wrap two"><h2>${esc(p.fixH)}</h2><div><p>${esc(p.issuesP)}</p><p class="acts"><a class="btn" href="${config.bugReport}">${esc(t.nav.report)}</a><a class="btn ghost" href="${url(l, 'issues')}">${esc(t.nav.issues)}</a></p></div></div></section>`;
  },
};
const motion = (t) => `<button type="button" class="motion" data-stop="${esc(t.motion[0])}" data-go="${esc(t.motion[1])}" hidden></button>`;
const head = (t, p) => `<header class="top"><div class="wrap"><h1>${esc(p.h1)}</h1><p>${esc(p.lead)}</p></div><div class="strap">${motion(t)}<canvas class="flow-wave thin" aria-hidden="true"></canvas></div></header>`;

// Steinberg's guidelines: a page that names ASIO shows the official logo, unaltered, and the notice, in English.
const asio = '<div class="wrap asio"><img src="/img/asio-compatible.png" width="474" height="443" alt="ASIO Compatible"><p lang="en">ASIO is a registered trademark of Steinberg Media Technologies GmbH.</p></div>';
// What the site describes, for search engines: https://schema.org/SoftwareApplication. On the home page only.
const about = (l) => JSON.stringify({
  '@context': 'https://schema.org', '@type': 'SoftwareApplication', '@id': `${config.origin}/#zonus`,
  name: 'Zonus', description: ui[l].home.desc, url: `${config.origin}${url(l, 'home')}`, image: `${config.origin}/img/og.jpg`,
  applicationCategory: 'MultimediaApplication', operatingSystem: 'macOS, Linux, Windows',
  license: 'https://www.gnu.org/licenses/gpl-3.0.html', sameAs: config.source,
  offers: { '@type': 'Offer', price: 0, priceCurrency: 'EUR' },
  ...(latest && { softwareVersion: latest.version, downloadUrl: `${config.origin}${url(l, 'download')}` }),
}).replace(/</g, '\\u003c');
const layout = (l, page, inner, { title, seo, desc }, bare) => {
  const t = ui[l], alt = (x) => url(x, bare ? 'home' : page);
  const nav = (ks) => ks.map((k) => `<a href="${url(l, k)}"${k === page ? ' aria-current="page"' : ''}>${esc(t.nav[k])}</a>`).join('');
  const switcher = `<div class="langs" role="group" aria-label="${esc(t.langLabel)}">${langs.map((x) => `<a href="${alt(x)}" hreflang="${x}" lang="${x}" title="${ui[x].lang}" data-lang="${x}"${x === l ? ' aria-current="true"' : ''}>${x.toUpperCase()}</a>`).join('')}</div>`;
  const others = JSON.stringify(Object.fromEntries(langs.filter((x) => x !== l).map((x) => [x, [ui[x].suggest, ui[x].suggestGo, alt(x), ui[x].close]])));
  const full = seo ?? (page === 'home' ? title : `${title} | Zonus`);
  return `<!doctype html>
<html lang="${l}"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>${esc(full)}</title><meta name="description" content="${esc(desc)}">
${bare ? '<meta name="robots" content="noindex">' : `<link rel="canonical" href="${config.origin}${url(l, page)}">${langs.map((x) => `<link rel="alternate" hreflang="${x}" href="${config.origin}${url(x, page)}">`).join('')}<link rel="alternate" hreflang="x-default" href="${config.origin}${url('en', page)}">`}
<meta property="og:type" content="website"><meta property="og:site_name" content="Zonus"><meta property="og:title" content="${esc(full)}"><meta property="og:description" content="${esc(desc)}"><meta property="og:image" content="${config.origin}/img/og.jpg"><meta property="og:locale" content="${{ en: 'en_GB', de: 'de_DE', sk: 'sk_SK' }[l]}"><meta name="twitter:card" content="summary_large_image"><meta name="theme-color" content="#efe7da"><script>document.documentElement.classList.add("js")</script>
<link rel="icon" href="/img/icon.svg" type="image/svg+xml"><link rel="apple-touch-icon" href="/img/icon-180.png"><link rel="preload" href="/fonts/inter.woff2" as="font" type="font/woff2" crossorigin><link rel="stylesheet" href="${asset('site.css')}">${['site.js', 'motion.js', ...(page === 'home' ? ['home.js'] : [])].map((x) => `<script src="${asset(x)}" defer></script>`).join('')}${page === 'home' ? `<script type="application/ld+json">${about(l)}</script>` : ''}</head>
<body class="p-${page.replace('/', '-')}"><a class="skip" href="#main">${esc(t.skip)}</a>
<header class="bar"><div class="wrap"><a class="brand" href="${url(l, 'home')}">${logo}<span>Zonus</span></a><button class="burger" type="button" aria-expanded="false" aria-controls="menu">${esc(t.menu)}</button><div id="menu"><nav aria-label="${esc(t.menu)}">${nav(['features', 'devices', 'roadmap', 'download', 'community'])}</nav>${switcher}</div></div></header>
<main id="main">${inner}${/ASIO/.test(inner) ? asio : ''}</main>
<footer data-tone="dark"><div class="wrap"><a class="brand" href="${url(l, 'home')}">${logo}<span>Zonus</span></a><nav aria-label="Zonus">${nav(['features', 'devices', 'roadmap', 'download', 'community', 'issues'])}<a href="${config.bugReport}">${esc(t.nav.report)}</a><a href="${config.featureRequest}">${esc(t.nav.feature)}</a><a href="${config.source}">${esc(t.nav.source)}</a></nav><div class="small"><p>${esc(t.foot.made)}</p><p>${esc(t.foot.demo)}</p><p>${esc(t.foot.privacy)}</p>${motion(t)}</div></div></footer>
<dialog class="box" aria-label="${esc(t.zoom)}"><button type="button" class="btn">${esc(t.close)}</button><div class="pan"><img alt=""></div></dialog><script type="application/json" id="others">${others.replace(/</g, '\\u003c')}</script></body></html>`;
};

// Slovak typography: a one-letter word never ends a line. Attributes and scripts stay untouched.
const tidy = (l, html) => (l !== 'sk' ? html : html.replace(/>[^<]+</g, (x) => x.replace(/(?<=[\s>\u00a0(„])([aikosuvzAIKOSUVZ]) /g, '$1\u00a0')));
rmSync(out, { recursive: true, force: true });
for (const d of ['img', 'audio', 'fonts']) cpSync(join(root, 'src', d), join(out, d), { recursive: true });
// The signed list that Zonus's Library reads, as it is. None until the first packages are published.
const list = join(root, 'src/library/packages.list');
if (existsSync(list)) cpSync(list, join(out, 'library/packages.list'));
const put = (p, s) => { const f = join(out, p); mkdirSync(dirname(f), { recursive: true }); writeFileSync(f, s); };
for (const [p, s] of Object.entries(served)) put(p, s);
for (const l of langs) for (const p of pages) put(join(url(l, p), 'index.html'), tidy(l, docs[p] ? layout(l, p, doc(ui[l], l, docs[p][l]), docs[p][l]) : layout(l, p, body[p](ui[l], l), ui[l][p])));
const e = ui.en.e404;
put('404.html', layout('en', '404', `<section class="empty"><div class="wrap">${langs.map((l, i) => `<div lang="${l}"><h${i ? 2 : 1}>${esc(ui[l].e404.h1)}</h${i ? 2 : 1}><p>${esc(ui[l].e404.p)} <a href="${url(l, 'home')}">${esc(ui[l].e404.cta)}</a></p></div>`).join('')}</div></section>`, { title: e.title, desc: e.p }, true));
put('CNAME', 'zonus.eu\n'); put('.nojekyll', '');
put(`${config.indexNowKey}.txt`, config.indexNowKey);
put('robots.txt', `User-agent: *\nAllow: /\nSitemap: ${config.origin}/sitemap.xml\n`);
put('sitemap.xml', `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">${langs.flatMap((l) => pages.map((p) => `<url><loc>${config.origin}${url(l, p)}</loc></url>`)).join('')}</urlset>\n`);
console.log(`dist/: ${langs.length * pages.length} pages, ${features.length} features, ${devices.length} devices`);
