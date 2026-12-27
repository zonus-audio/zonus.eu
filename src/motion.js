// Moving drawings: one loop for all of them, which runs only while one is on screen and motion is allowed.
const BANDS = /*BANDS*/[], RATE = 16, LEN = 28, STEPS = BANDS[0].length;
const TINT = ['#1d2230', '#a08c74', '#ff7a2f'], GAIN = [1, 0.74, 0.46];
const calm = matchMedia('(prefers-reduced-motion:reduce)').matches;
const mod = (a, n) => ((a % n) + n) % n;

// The song sets `at` once it has been started; until then the drawings follow a silent clock of their own.
const song = { on: false, at: null };
let moving = store.get('motion') ? store.get('motion') === 'on' : !calm;
let clock = 6, wall = 0, raf = 0, last = 0;
const live = [0, 0, 0], scenes = [];

const frame = (ms) => {
  const dt = Math.min(0.05, (ms - last) / 1000); last = ms; raf = 0;
  if (moving) {
    wall += dt; clock = song.on ? song.at() : mod(clock + dt, LEN);
    for (let b = 0; b < 3; b++) { const v = BANDS[b][Math.floor(clock * RATE) % STEPS] / 100; live[b] += (v - live[b]) * (v > live[b] ? 0.5 : 0.12); }
  }
  let any = false;
  for (const s of scenes) if (s.seen) { any = true; s.draw(moving ? dt : 0); }
  if (any && (moving || song.on)) raf = requestAnimationFrame(frame);
};
const kick = () => { if (!raf) { last = performance.now(); raf = requestAnimationFrame(frame); } };
const scene = (el, draw) => {
  const s = { seen: false, draw }; scenes.push(s);
  new IntersectionObserver(([e]) => { s.seen = e.isIntersecting; if (s.seen) kick(); }).observe(el);
  new ResizeObserver(kick).observe(el);
};
const canvas = (c) => {
  const d = Math.min(devicePixelRatio || 1, 2), w = c.clientWidth, h = c.clientHeight, W = Math.round(w * d), H = Math.round(h * d);
  if (c.width !== W || c.height !== H) { c.width = W; c.height = H; }
  const g = c.getContext('2d'); g.setTransform(d, 0, 0, d, 0, 0); g.clearRect(0, 0, w, h); return [g, w, h];
};

// Where the pointer is over a drawing: a springy lens that grows on the spot and sinks back.
const lens = (c, area = c) => {
  const o = { x: 0, y: 0, tx: 0, f: 0, v: 0, on: false };
  const put = (e) => {
    const r = c.getBoundingClientRect(), y = e.clientY - r.top; if (y < 0 || y > r.height) { off(); return; }
    o.tx = e.clientX - r.left; if (!o.on && o.f < 0.05) o.x = o.tx; o.y = y; o.on = true; kick();
  };
  const off = () => { o.on = false; kick(); };
  area.addEventListener('pointermove', put, { passive: true }); area.addEventListener('pointerdown', put, { passive: true });
  area.addEventListener('pointerleave', off); area.addEventListener('pointercancel', off);
  o.step = (dt) => {
    if (!moving) { o.x = o.tx; o.f = +o.on; o.v = 0; return; }
    o.x += (o.tx - o.x) * (1 - Math.exp(-dt * 16)); o.v += ((o.on ? 1 : 0) - o.f) * 170 * dt; o.v *= Math.exp(-dt * 15); o.f += o.v * dt;
  };
  o.at = (d2, r) => Math.max(0, o.f) * Math.exp(-d2 / (2 * r * r));
  return o;
};

// Half the height of bar `i` in band `b`, before scaling; `q` is how far the lens lifts it.
const lift = (b, i, q, keep = 0.5) => {
  const a = BANDS[b][mod(i, STEPS)] / 100;
  const dance = 0.62 + 0.5 * live[b] * (0.55 + 0.45 * Math.sin(wall * (5 + b * 2.3) + i * (0.9 + b * 0.7))) + 0.12 * Math.sin(wall * 2 + i * 0.21);
  return GAIN[b] * (a * dance * keep + q * (0.4 + 0.45 * a) * (0.86 + 0.14 * Math.sin(wall * 9 + i * 1.9)));
};
// The recording, running along a straight line.
$$('.flow-wave').forEach((c) => {
  const L = lens(c, c.closest('section,header')), thin = c.classList.contains('thin');
  scene(c, (dt) => {
    L.step(dt); const [g, w, h] = canvas(c), big = w > 800, gap = thin ? 7 : big ? 9 : 7, bar = thin ? 3 : big ? 5 : 4, R = thin ? 46 : big ? 80 : 44;
    const first = Math.floor(clock * RATE - w / 2 / gap) - 1, n = Math.ceil(w / gap) + 3; g.lineCap = 'round'; g.lineWidth = bar;
    for (let b = 0; b < 3; b++) {
      g.strokeStyle = TINT[b]; g.beginPath();
      for (let i = first; i < first + n; i++) { const x = w / 2 + (i - clock * RATE) * gap, y = Math.min(h / 2 - bar, Math.max(1, h / 2 * lift(b, i, L.at((x - L.x) ** 2, R), thin ? 0.7 : 0.5))); g.moveTo(x, h / 2 - y); g.lineTo(x, h / 2 + y); }
      g.stroke();
    }
  });
});

// The switch that stops everything which moves by itself
const switches = $$('.motion');
const face = () => { document.documentElement.classList.toggle('still', !moving); switches.forEach((b) => { b.textContent = moving ? b.dataset.stop : b.dataset.go; }); };
switches.forEach((b) => { b.hidden = false; b.onclick = () => { moving = !moving; store.set('motion', moving ? 'on' : 'off'); face(); kick(); }; });
face();
addEventListener('scroll', () => { if (!moving) kick(); }, { passive: true });
