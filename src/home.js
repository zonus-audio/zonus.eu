// The home page: the wave that becomes the icon, the player with its road of notes, the mixer's looks.
const ease = (a, b, x) => { const t = Math.max(0, Math.min(1, (x - a) / (b - a))); return t * t * (3 - 2 * t); };

// How far each part has been scrolled: --p while it crosses the screen, --s while it is pinned.
// Reduced motion and very low screens get the parts one after another, as in site.css.
const plain = matchMedia('(prefers-reduced-motion:reduce),(max-height:599.98px)');
const hero = $('.hero'), intro = $('.intro'), scrolled = $$('[data-p]'), tones = $$('[data-tone]');
let pinned = 0;
const measure = () => {
  const vh = innerHeight;
  if (plain.matches) { pinned = 0; for (const e of scrolled) { e.style.removeProperty('--p'); e.style.removeProperty('--s'); } } else for (const e of scrolled) {
    const r = e.getBoundingClientRect(), clamp = (x) => Math.max(0, Math.min(1, x));
    e.style.setProperty('--p', clamp((vh - r.top) / (vh + r.height)).toFixed(4));
    if (e === hero) { pinned = clamp(-r.top / Math.max(1, r.height - vh)); e.style.setProperty('--s', pinned.toFixed(4)); }
  }
  // The bar takes the colour of what is under it.
  const under = tones.findLast((e) => e.getBoundingClientRect().top <= 40) ?? tones[0], dark = under === hero ? pinned > 0.8 : under.dataset.tone === 'dark';
  bar.classList.toggle('dark', dark); bar.classList.toggle('away', under === hero && pinned > 0.63 && pinned <= 0.8);
  bar.style.setProperty('--under', under === hero && !plain.matches ? 'transparent' : getComputedStyle(under).backgroundColor);
  hero.classList.toggle('open', pinned > 0.85); hero.classList.toggle('left', pinned > 0.14);
};
addEventListener('scroll', measure, { passive: true }); addEventListener('resize', measure); measure();
// Keyboard focus on something the scrolling has covered brings it back into view.
const jump = (top) => scrollTo({ top, behavior: 'instant' });
{
  $('.txt').addEventListener('focusin', () => { if (pinned > 0.14) jump(0); });
  $('.iris').addEventListener('focusin', () => { if (!plain.matches && pinned < 0.85) jump(hero.offsetTop + hero.offsetHeight - innerHeight); });
  const cards = $$('.card'); cards.forEach((c, i) => c.addEventListener('focusin', (e) => {
    if (!plain.matches && e.target.matches(':focus-visible') && getComputedStyle(c).position === 'sticky') jump(c.parentElement.getBoundingClientRect().top + scrollY + cards.slice(0, i).reduce((s, x) => s + x.offsetHeight, 0));
  }));
}

// The window behind the headline sets off once its picture is there; with the animation paused it just lies in its place.
{
  const fly = $('.fly'), go = () => { if (moving) fly.classList.add('in'); };
  $('img', fly).decode().then(() => { go(); fly.classList.add('here'); switches.forEach((b) => b.addEventListener('click', go)); }, () => {});
}

// The wave bends into a circle as the page scrolls and becomes the knob of Zonus's icon.
{
  const c = $('.morph'), L = lens(c, hero); let s = 0;
  scene(c, (dt) => {
    s = moving ? s + (pinned - s) * (1 - Math.exp(-dt * 11)) : pinned; if (s > 0.93) return;
    L.step(dt);
    const [g, w, h] = canvas(c), big = w > 800, gap = big ? 9 : 7, line = big ? 5 : 4, m = ease(0.06, 0.44, s), S = Math.min(h * 0.86, w * 0.98), r0 = S * 0.345, cx = w / 2, cy = h * 0.53;
    const end = intro.offsetTop + intro.offsetHeight, room = h - end, flat = end + room * 0.55, turn = Math.max(0.0001, m * Math.PI * 1.5), len = w + (r0 * Math.PI * 1.5 - w) * m, R = len / turn, top = flat + (cy - r0 - flat) * m, H = Math.min(h * (big ? 0.23 : 0.17), room * 0.42) * (1 - m) + S * 0.17 * m, reach = big ? 80 : 44;
    const near = Math.max(0, 1 - Math.max(0, Math.abs(L.y - flat) / (h * 0.25) - 0.7) / 0.3), first = Math.floor(clock * RATE - w / 2 / gap) - 1, n = Math.ceil(w / gap) + 3, bars = [];
    for (let i = first; i < first + n; i++) {
      const u = (w / 2 + (i - clock * RATE) * gap) / w, edge = Math.max(0, Math.min(1, Math.min(u, 1 - u) * 40)) * m + 1 - m; if (edge <= 0) continue;
      const f = (u - 0.5) * turn, sn = Math.sin(f), cs = Math.cos(f), x = m < 0.0005 ? u * w : cx + R * sn, y = m < 0.0005 ? flat : top + R * (1 - cs), dx = (x - L.x) ** 2;
      bars.push([i, x, y, sn, cs, edge, near * (1 - m) * L.at(dx, reach) + m * L.at(dx + (y - L.y) ** 2, reach)]);
    }
    g.lineCap = 'round'; g.lineJoin = 'round'; g.lineWidth = line;
    for (let b = 0; b < 3; b++) {
      g.strokeStyle = TINT[b]; g.beginPath();
      for (const [i, x, y, sn, cs, edge, q] of bars) { const o = Math.min(H - line, Math.max(1, H * (lift(b, i, q, 0.5 + 0.3 * m) + 0.06 * m * GAIN[b]))) * edge, k = o * (1 - m); g.moveTo(x - sn * k, y + cs * k); g.lineTo(x + sn * o, y - cs * o); }
      g.stroke();
    }
    const k = ease(0.36, 0.56, s), a0 = Math.PI * 0.75, sweep = Math.PI * 1.5; if (!k) return;
    const arc = (col, to) => { g.strokeStyle = col; g.beginPath(); g.arc(cx, cy, S * 0.275, a0, a0 + sweep * to); g.stroke(); };
    g.lineWidth = S * 0.06; g.globalAlpha = k; arc('#d9cdbb', 1); g.globalAlpha = 1; arc('#ff7a2f', 0.02 + 0.66 * k);
    const z = S * 0.1 * (1 + 0.08 * live[0]), P = [[-z, -z], [z, -z], [-z, z], [z, z]]; let left = k * z * (4 + 2 * Math.SQRT2);
    g.lineWidth = S * 0.064; g.strokeStyle = TINT[0]; g.beginPath(); g.moveTo(cx + P[0][0], cy + P[0][1]);
    for (let j = 0; j < 3 && left > 0; j++) { const [ax, ay] = P[j], [bx, by] = P[j + 1], d = Math.hypot(bx - ax, by - ay), f = Math.min(1, left / d); g.lineTo(cx + ax + (bx - ax) * f, cy + ay + (by - ay) * f); left -= d; }
    g.stroke();
  });
}

// The song as a road of notes, one lane a part in the order of the score. A note lights a beam while it sounds.
{
  const TRACKS = /*TRACKS*/[], COLOUR = ['#3fd0a5', '#35b892', '#f0bd14', '#d9a300', '#ffcf45', '#c89400', '#ef7153', '#5cc4e8'], BAR = 1.125, FAR = 7;
  const lanes = [7, 0, 1, 2, 3, 4, 5, 6].map((i) => { const p = TRACKS[i].map((n) => n[2]); return { notes: TRACKS[i], col: COLOUR[i], lo: Math.min(...p), hi: Math.max(...p) }; }), N = lanes.length;
  const c = $('.road'); let aim = 0, turn = 0; $('.listen').addEventListener('pointermove', (e) => { aim = e.clientX / innerWidth - 0.5; }, { passive: true });
  scene(c, (dt) => {
    const [g, w, h] = canvas(c), t = song.at ? song.at() : clock; turn += (aim - turn) * (1 - Math.exp(-dt * 3));
    const y0 = h * 0.03, y1 = h * 0.88, vx = w * (0.5 - turn * 0.12), span = w * (w > 800 ? 0.86 : 1.15);
    const P = (x, z) => { const s = 1 / (1 + z * 0.62); return [vx + ((x - 0.5) * span + w / 2 - vx) * s, y0 + (y1 - y0) * s]; };
    const quad = (...p) => { g.beginPath(); p.forEach(([x, y]) => g.lineTo(x, y)); g.fill(); }, rule = (a, b, col, wide = 1) => { g.lineWidth = wide; g.strokeStyle = col; g.beginPath(); g.moveTo(...a); g.lineTo(...b); g.stroke(); };
    for (let i = 0; i <= N; i++) { const a = P(i / N, -0.6), b = P(i / N, FAR * 2.2), fade = g.createLinearGradient(0, a[1], 0, b[1]); fade.addColorStop(0, '#ffffff30'); fade.addColorStop(1, '#ffffff00'); rule(a, b, fade); }
    for (let b = Math.ceil((t - 0.6) / BAR) * BAR; b < t + FAR; b += BAR) rule(P(0, b - t), P(1, b - t), `rgba(255,255,255,${0.16 * (1 - (b - t) / FAR)})`);
    const wide = 0.34 / N;
    lanes.forEach(({ notes, col, lo, hi }, lane) => { for (let j = notes.length - 1; j >= 0; j--) {
      const [s, l, p, v] = notes[j]; let z0 = s - t, z1 = z0 + l * 0.92; if (z1 < -0.6 && z0 + LEN < FAR) { z0 += LEN; z1 += LEN; } if (z1 < -0.6 || z0 > FAR) continue;
      const on = z0 <= 0 && z1 > 0; z0 = Math.max(z0, -0.6); const x = (lane + 0.1) / N + (hi > lo ? (p - lo) / (hi - lo) : 0.5) * (0.8 / N - wide);
      g.globalAlpha = (on ? 1 : 0.82) * Math.min(1, (FAR - z0) / 3) * (z1 < 0 ? Math.max(0, 1 + z1 / 0.6) * 0.6 : 1); g.fillStyle = on ? '#fff' : col; quad(P(x, z0), P(x + wide, z0), P(x + wide, z1), P(x, z1));
      if (on) { const a = P(x, 0), b = P(x + wide, 0), H = h * (0.2 + 0.36 * v / 127) * Math.min(1, z1 / 0.25 + 0.25), beam = g.createLinearGradient(0, a[1], 0, a[1] - H); beam.addColorStop(0, col); beam.addColorStop(1, `${col}00`); g.globalAlpha = 0.9; g.fillStyle = beam; g.fillRect(a[0], a[1] - H, b[0] - a[0], H); }
    } });
    g.globalAlpha = 1; rule(P(0, 0), P(1, 0), '#ff7a2f', 3);
  });
}

// Mixer looks
const skins = $$('.skins button');
skins.forEach((b) => { b.onclick = () => { press(skins, b); $$('.desk > div').forEach((d) => { d.hidden = d.dataset.skin !== b.dataset.skin; }); }; });

// Before and after: both versions run in step, only their gains change, so switching never jumps.
const player = $('.player');
{
  const peaks = { dry: /*DRY*/[], wet: /*WET*/[] };
  const btn = $('.play'), seek = $('#seek'), cv = $('canvas', player), err = $('.err', player), abs = $$('.ab button'), L = lens(cv, $('.wave'));
  let ctx, bufs, gains, src = [], on = false, at = 0, t0 = 0, which = 'wet';
  const now = () => (on ? Math.max(0, at + ctx.currentTime - t0) % LEN : at);
  const clock = (s) => `${Math.floor(s / 60)}:${String(Math.floor(s % 60)).padStart(2, '0')}`;
  const draw = (dt) => {
    L.step(dt); const [g, w, h] = canvas(cv), step = w < 500 ? 4 : 2, all = peaks[which], n = all.length / step, x = w / n, pos = now() / LEN;
    for (let i = 0; i < n; i++) {
      const v = Math.max(...all.slice(i * step, (i + 1) * step)) / 100, q = L.at(((i + 0.5) * x - L.x) ** 2, w < 500 ? 30 : 46), beat = moving && on ? 0.1 * Math.sin(wall * 11 + i * 1.7) : 0;
      const y = Math.min(h, Math.max(2, h * (v * (0.62 + 0.35 * q + beat) + 0.3 * q)));
      g.fillStyle = i / n < pos ? '#ff7a2f' : which === 'wet' ? '#8b8f9b' : '#565b68'; g.fillRect(i * x, (h - y) / 2, Math.max(1, x - 2), y);
    }
    if (on) mark();
  };
  const mark = () => { seek.value = now(); seek.setAttribute('aria-valuetext', clock(now())); };
  const stop = () => { at = now(); src.forEach((s) => s.stop()); src = []; on = song.on = false; };
  const start = () => { t0 = ctx.currentTime + 0.03; src = ['dry', 'wet'].map((k) => { const s = ctx.createBufferSource(); s.buffer = bufs[k]; s.loop = true; s.loopEnd = LEN; s.connect(gains[k]); s.start(t0, at); return s; }); on = song.on = true; song.at = now; kick(); };
  const label = () => { btn.classList.toggle('on', on); btn.setAttribute('aria-label', on ? player.dataset.pause : player.dataset.play); };
  const load = async () => {
    ctx ??= new AudioContext();
    const got = await Promise.all(['dry', 'wet'].map(async (k) => { const r = await fetch(`/audio/${k}.m4a`); if (!r.ok) throw new Error(r.status); return ctx.decodeAudioData(await r.arrayBuffer()); }));
    gains = {}; ['dry', 'wet'].forEach((k) => { gains[k] = ctx.createGain(); gains[k].gain.value = +(k === which); gains[k].connect(ctx.destination); });
    bufs = { dry: got[0], wet: got[1] };
  };
  btn.onclick = async () => {
    if (btn.getAttribute('aria-busy') === 'true') return;
    err.textContent = '';
    if (on) { stop(); label(); return; }
    try { btn.setAttribute('aria-busy', 'true'); if (!bufs) await load(); await ctx.resume(); start(); } catch (e) { console.error(e); err.textContent = player.dataset.err; } finally { btn.removeAttribute('aria-busy'); label(); }
  };
  abs.forEach((b) => { b.onclick = () => { which = b.dataset.v; press(abs, b); if (gains) for (const k in gains) gains[k].gain.setTargetAtTime(+(k === which), ctx.currentTime, 0.015); kick(); }; });
  seek.oninput = () => { const v = +seek.value; if (on) { stop(); at = v; start(); } else { at = v; song.at = now; kick(); mark(); } };
  scene(cv, draw); mark();
}
