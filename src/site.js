const $ = (s, r = document) => r.querySelector(s), $$ = (s, r = document) => [...r.querySelectorAll(s)];
const store = { get: (k) => { try { return localStorage.getItem(k); } catch { return null; } }, set: (k, v) => { try { localStorage.setItem(k, v); } catch { /* private mode */ } } };
const fold = (s) => s.normalize('NFD').replace(/\p{M}/gu, '').toLowerCase();
const press = (all, on) => all.forEach((b) => b.setAttribute('aria-pressed', b === on));

// Menu
const bar = $('.bar'), burger = $('.burger');
const menu = (open) => { bar.classList.toggle('open', open); document.documentElement.classList.toggle('menu', open); burger.setAttribute('aria-expanded', open); };
burger.onclick = () => menu(!bar.classList.contains('open'));
addEventListener('keydown', (e) => { if (e.key === 'Escape' && bar.classList.contains('open')) { menu(false); burger.focus(); } });

// Language: remember an explicit choice, otherwise only suggest; never redirect.
$$('[data-lang]').forEach((a) => a.addEventListener('click', () => { store.set('lang', a.dataset.lang); a.href = a.pathname + location.search + location.hash; }));
const others = JSON.parse($('#others').textContent);
const want = (navigator.languages ?? [navigator.language]).map((x) => x.slice(0, 2)).find((x) => x === document.documentElement.lang || others[x]);
if (!store.get('lang') && others[want]) {
  const [text, go, href, close] = others[want], el = document.createElement('div');
  el.className = 'suggest'; el.lang = want; el.innerHTML = '<div class="wrap"><span></span><a></a><button type="button"></button></div>';
  $('span', el).textContent = text; $('a', el).textContent = go; $('a', el).href = href; $('button', el).textContent = close;
  $('a', el).onclick = () => store.set('lang', want);
  $('button', el).onclick = () => { store.set('lang', document.documentElement.lang); el.remove(); };
  bar.before(el);
}

// Picture viewer
const box = $('.box');
$$('.zoom').forEach((b) => { b.onclick = () => {
  const img = $('img', box), src = $('img', b);
  img.onload = () => img.style.setProperty('--w', `${img.naturalWidth}px`);
  img.src = b.dataset.full; img.alt = src.alt; box.showModal();
}; });
$('.btn', box).onclick = () => box.close();
$('.pan', box).onclick = (e) => { if (e.target === e.currentTarget) box.close(); };

// Catalogue: text, area and status, kept in the address so a view can be shared
const q = $('#q');
if (q) {
  const items = $$('[data-q]'), area = $('#area'), status = $('#status'), chips = $$('.chips button'), count = $('.count'), none = $('.none');
  const p = new URLSearchParams(location.search);
  let group = p.get('area') ?? '';
  const known = (v) => items.some((i) => i.dataset.area === v); if (group && !known(group)) group = '';
  q.value = p.get('q') ?? ''; if (area) area.value = group; if (status && status.querySelector(`[value="${CSS.escape(p.get('status') ?? '')}"]`)) status.value = p.get('status') ?? '';
  const apply = (write = true) => {
    const words = fold(q.value).split(/\s+/).filter(Boolean), st = status?.value ?? '';
    if (area) group = area.value;
    let n = 0;
    for (const i of items) { const ok = (!group || i.dataset.area === group) && (!st || i.dataset.status === st) && words.every((w) => i.dataset.q.includes(w)); i.hidden = !ok; n += ok; }
    $$('.area').forEach((s) => { s.hidden = !$('[data-q]:not([hidden])', s); });
    chips.forEach((c) => c.setAttribute('aria-pressed', c.dataset.area === group));
    if (count) { const f = count.dataset.forms.split('|'); count.textContent = `${n} ${n === 1 ? f[0] : n > 1 && n < 5 ? f[1] : f[2]}`; }
    none.hidden = n > 0;
    if (write) { const s = new URLSearchParams(Object.entries({ q: q.value.trim(), area: group, status: st }).filter(([, v]) => v)).toString(); history.replaceState(null, '', location.pathname + (s ? `?${s}` : '')); }
  };
  q.oninput = () => apply(); if (area) area.onchange = () => apply(); if (status) status.onchange = () => apply();
  chips.forEach((c) => { c.onclick = () => { group = c.dataset.area; apply(); }; });
  $('.filters').onsubmit = (e) => e.preventDefault();
  const clear = $('.clear'); if (clear) clear.onclick = () => { q.value = ''; group = ''; if (area) area.value = ''; if (status) status.value = ''; apply(); q.focus(); };
  apply(false);
}
