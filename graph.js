/* Isolinear homepage graphs.
   Main is a cable of 48 strands, one per seat. An experiment is a set of
   strands that leaves main at t0, runs in its own lane, and returns at t1.
   Time is measured in pixels, so a position on screen is also a moment. */
{
const N = 48;
const $ = id => document.getElementById(id);
const VIOLET = [139, 123, 255], LIME = [198, 244, 50], INK = [242, 243, 245], CORAL = [255, 122, 102];
const rgba = (c, a) => `rgba(${c.map(Math.round)},${a})`;
const mix = (a, b, k) => a.map((v, i) => v + (b[i] - v) * k);
const clamp = (v, a = 0, b = 1) => Math.min(b, Math.max(a, v));
const ease = v => { v = clamp(v); return v * v * v * (v * (v * 6 - 15) + 10); };
const pct = v => (v < 0 ? '−' : '+') + Math.abs(Math.round(v)) + '%';
const still = matchMedia('(prefers-reduced-motion: reduce)').matches;

let seed = 11;
const rnd = () => { seed = (seed * 1664525 + 1013904223) >>> 0; return seed / 4294967296; };
const shuffled = n => { const a = [...Array(n).keys()]; for (let i = n - 1; i; i--) { const j = Math.floor(rnd() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a; };

const MAIN = rgba(INK, .6), RETURNING = rgba(INK, .2);
const TINT = [...Array(13)].map((_, k) => rgba(mix(INK, LIME, k / 12), .6 + .35 * k / 12));

/* How far main has climbed by time t: one step for each merged win. */
const level = (exps, t, D) => exps.reduce((s, e) => s + (e.win ? ease((t - e.t1 - D * .5) / D) : 0), 0);

function fit(cv) {
  const r = Math.min(2, devicePixelRatio || 1), w = cv.clientWidth, h = cv.clientHeight;
  if (cv.width !== Math.round(w * r) || cv.height !== Math.round(h * r)) { cv.width = Math.round(w * r); cv.height = Math.round(h * r); }
  const c = cv.getContext('2d');
  c.setTransform(r, 0, 0, r, 0, 0);
  c.clearRect(0, 0, w, h);
  return [c, w, h];
}

/* Draw every strand from x=0 to x=head, where head is the present moment. */
function strands(c, o) {
  const { exps, now, head, yc, gap, D, climb } = o, half = (N - 1) / 2;
  const own = Array.from({ length: N }, () => []);
  for (const e of exps) e.seats.forEach((s, k) => own[s].push([e, (k - (e.seats.length - 1) / 2) * gap]));
  const top = level(exps, now, D), xs = [], drop = [], tint = [];
  for (let x = 0; ; x += 5) {
    x = Math.min(x, head);
    const t = now - head + x;
    let k = 0;
    for (const e of exps) if (e.win) { const d = t - e.t1 - D; if (d >= 0) k = Math.max(k, Math.min(1, d / 14) * clamp(1 - (d - 60) / 240) * (e.soft ? .5 : 1)); }
    xs.push(x); drop.push(climb * (top - level(exps, t, D))); tint.push(TINT[Math.round(k * 12)]);
    if (x >= head) break;
  }
  c.lineWidth = o.lw || 1.15; c.lineJoin = 'round';
  const tips = [];
  for (let i = 0; i < N; i++) {
    const base = (i - half) * gap;
    let col = null, y = 0;
    for (let j = 0; j < xs.length; j++) {
      const t = now - head + xs[j];
      let want = tint[j];
      y = yc + base + drop[j];
      for (const [e, slot] of own[i]) {
        if (t < e.t0 || t > e.t1 + D) continue;
        y += ease((t - e.t0) / D) * (1 - ease((t - e.t1) / D)) * (e.off + slot - base);
        want = t < e.t1 ? e.col : e.win ? (e.soft ? e.softCol : TINT[12]) : RETURNING;
      }
      if (want !== col) {
        if (col) { c.lineTo(xs[j], y); c.stroke(); }
        c.beginPath(); c.strokeStyle = col = want; c.moveTo(xs[j], y);
      } else c.lineTo(xs[j], y);
    }
    c.stroke();
    tips.push([y, col]);
  }
  return { tips, dropAt: t => climb * (top - level(exps, t, D)) };
}

/* Where a branch ended: a lime gate across main, or a blunt cap on the branch. */
function endings(c, o, r) {
  for (const e of o.exps) {
    if (e.t1 > o.now) continue;
    const at = e.win ? e.t1 + o.D : e.t1, x = o.head - (o.now - at);
    if (x > o.head || x < -10) continue;
    const h = (e.win ? N : e.seats.length) * o.gap + 12, y = o.yc + r.dropAt(at) + (e.win ? 0 : e.off);
    c.fillStyle = e.win ? rgba(LIME, 1) : e.harm ? rgba(CORAL, 1) : rgba(INK, .7);
    c.fillRect(x - 1, y - h / 2, 2.5, h);
  }
}

/* ---------- timeline: a team that never stops testing ---------- */
const POOL = [
  ['Lead with time to go live, not price', 16, 11], ['Send the proposal within an hour of the call', 12, -4],
  ['Name the cost of waiting in call prep', 14, 6], ['Open proposals with the buyer’s own goal', 16, 0],
  ['Offer a security review before they ask', 12, 8], ['Discount in the first follow-up', 14, -12],
  ['Bring one customer story per industry', 16, 7], ['Shorten follow-ups to three sentences', 12, 5],
  ['Ask for the next meeting before the recap', 14, -3],
];
const cv = $('live');
const S = { now: 0, exps: [], next: [0, 230], idx: 0, rate: 30 };
let G = {};

function geometry() {
  const w = cv.clientWidth, small = innerWidth <= 820, right = Math.max(32, (w - 1224) / 2 + 32);
  G = small ? { small, head: w - 18, gap: 1.9, off: 100, D: 95, run: 190, speed: 24, climb: 12, week: 48, yc: 156 }
            : { small, head: w - right - 262, gap: 2.7, off: 134, D: 150, run: 330, speed: 36, climb: 13, week: 80, yc: 214 };
}
const active = lane => S.exps.find(e => e.lane === lane && e.t1 === Infinity);

function fork(lane, name, count, lift) {
  const busy = new Set((active(1 - lane) || { seats: [] }).seats);
  const seats = shuffled(N).filter(s => !busy.has(s)).slice(0, count).sort((a, b) => a - b);
  const harm = lift <= -10;
  const e = { lane, name, seats, lift, harm, t0: S.now, t1: Infinity, win: false, w: rnd() * 6,
    end: S.now + G.D + G.run * (harm ? .5 : .9 + rnd() * .35), off: lane ? G.off : -G.off, col: rgba(VIOLET, .95) };
  S.exps.push(e);
  return e;
}
function decide(e) {
  e.t1 = S.now;
  /* gains shrink as main improves, so the simulation settles instead of running away */
  if (e.lift > 0) e.lift *= clamp((50 - S.rate) / 20);
  if (e.lift > 0 && e.lift < 1) e.lift = 0;
  if (e.lift > 0) { e.win = true; e.before = S.rate; S.rate *= 1 + e.lift / 100; }
  S.next[e.lane] = S.now + G.D + 50 + rnd() * 90;
}
function advance(d) {
  S.now += d;
  for (const e of S.exps) if (e.t1 === Infinity && S.now >= e.end) decide(e);
  for (const lane of [0, 1]) if (!active(lane) && S.now >= S.next[lane]) { const p = POOL[S.idx++ % POOL.length]; fork(lane, ...p); }
  S.exps = S.exps.filter(e => e.win ? S.now - e.t1 < 6000 : S.now - e.t1 < G.head + G.D + 50);
}
/* success rate as it would look mid-test: noisy early, settling late */
function reading(e) {
  if (e.t1 < Infinity) return e.lift;
  const f = clamp((S.now - e.t0) / (e.end - e.t0));
  return e.lift + (1 - f) * 9 * Math.sin(e.w + f * 8);
}

function draw() {
  const [c, w, h] = fit(cv), o = { ...G, exps: S.exps, now: S.now };
  c.font = "500 13px 'Plus Jakarta Sans',system-ui,sans-serif";
  for (let k = Math.floor(S.now / G.week); ; k--) {
    const x = G.head - (S.now - k * G.week);
    if (x < -80) break;
    if (k % 2) continue;
    c.fillStyle = rgba(INK, .07); c.fillRect(x, 0, 1, h - 26);
    if (x < G.head - 84) { c.fillStyle = rgba(INK, .58); c.fillText('Week ' + (((k + 24) % 52 + 52) % 52 + 1), x, h - 8); }
  }
  for (const e of S.exps) {
    const k = clamp((S.now - e.t1) / 24);
    e.col = rgba(mix(VIOLET, e.win ? LIME : e.harm ? CORAL : INK, k), .95 - (e.win ? 0 : .5 * k));
  }
  const r = strands(c, o);
  endings(c, o, r);
  for (const [y, col] of r.tips) { c.fillStyle = col === MAIN || col === TINT[0] ? rgba(INK, 1) : col; c.beginPath(); c.arc(G.head, y, G.small ? 1.5 : 1.9, 0, 7); c.fill(); }
  c.fillStyle = rgba(INK, .58); c.textAlign = 'right'; c.fillText('Now', G.head + 12, h - 8); c.textAlign = 'left';

  for (const e of S.exps) {
    const k = clamp((S.now - e.t1) / 30);
    if (!k) continue;
    const x = G.head - (S.now - e.t0 - G.D * .85), room = Math.max(120, e.t1 - e.t0 - G.D * .1);
    if (x + room < 0) continue;
    const edge = G.yc + r.dropAt(e.t0 + G.D) + e.off + (e.lane ? 1 : -1) * e.seats.length * G.gap / 2;
    const y = e.lane ? Math.min(edge + 20, h - 46) : Math.max(edge - 28, 14);
    c.globalAlpha = k;
    c.font = "600 14px 'Plus Jakarta Sans',system-ui,sans-serif"; c.fillStyle = rgba(INK, .95);
    let s = e.name; while (s.length > 6 && c.measureText(s + '…').width > room) s = s.slice(0, -1);
    c.fillText(s === e.name ? s : s.trim() + '…', x, y);
    c.fillStyle = e.win ? rgba(LIME, 1) : e.harm ? rgba(CORAL, 1) : rgba(INK, .7);
    c.fillText((e.win ? 'Merged, ' : e.harm ? 'Pulled early, ' : 'Closed, ') + (Math.round(e.lift) ? pct(e.lift) : 'no difference'), x, y + 18);
    c.globalAlpha = 1;
  }
  place();
}

let lastText = -1;
function place() {
  const write = Math.abs(S.now - lastText) > 7 || lastText < 0;
  if (write) lastText = S.now;
  const put = (el, y, show, name, rate, note, meta, color) => {
    el.classList.toggle('on', show > .35);
    el.style.opacity = G.small ? '' : show;
    if (!G.small) el.style.transform = `translate(${G.head + 22}px,${y}px) translateY(-50%)`;
    if (!write || !show) return;
    el.style.setProperty('--c', color);
    el.replaceChildren(...[['p', name], ['div'], ['small', meta]].map(([t, s]) => { const n = document.createElement(t); if (s) n.textContent = s; return n; }));
    const b = document.createElement('b'); b.textContent = rate.toFixed(1) + '%';
    el.children[1].append(b, note);
  };
  let out = 0;
  for (const lane of [0, 1]) {
    const el = $(lane ? 'tip-down' : 'tip-up'), e = S.exps.filter(x => x.lane === lane).pop();
    const s = e ? ease((S.now - e.t0) / G.D) * (1 - ease((S.now - e.t1) / G.D)) : 0;
    if (!e || !s) { put(el, 0, 0); continue; }
    const run = e.t1 === Infinity, lift = reading(e), base = e.before || S.rate;
    if (run) out += e.seats.length;
    put(el, G.yc + s * e.off, s, e.name, base * (1 + lift / 100), run ? pct(lift) + ' against main' : e.win ? 'Merging into main' : e.harm ? 'Pulled, back to main' : 'Closed, back to main',
      run ? `${e.seats.length} of ${N} seats trying it, week ${Math.floor((S.now - e.t0) / G.week) + 1}` : `${e.seats.length} seats rejoining main`,
      run ? '#ab9fff' : e.win ? '#c6f432' : e.harm ? '#ff7a66' : '#b4b8c0');
  }
  put($('tip-main'), G.yc, 1, 'Main', S.rate, 'everyone else', `${N - out} of ${N} seats`, '#f2f3f5');
}

function advanceBy(px) { for (let d = 0; d < px; d += 4) advance(4); }
function restart() {
  geometry(); seed = 11;
  Object.assign(S, { now: 0, exps: [], next: [0, G.run * .75], idx: 0, rate: 30 });
  advanceBy(G.small ? 760 : 1330); lastText = -1; draw();
}
restart();
let lastW = cv.clientWidth;
const heroSize = new ResizeObserver(() => { if (cv.clientWidth !== lastW) { lastW = cv.clientWidth; restart(); } });
heroSize.observe(cv);

let seen = true, last = 0, paused = false;
$('pause').addEventListener('click', () => { paused = !paused; $('pause').textContent = paused ? 'Play' : 'Pause'; });
const heroSeen = new IntersectionObserver(([e]) => { seen = e.isIntersecting; });
heroSeen.observe(cv);
if (!still) requestAnimationFrame(function tick(t) {
  const dt = Math.min(50, t - last); last = t;
  if (seen && !paused) { advance(dt / 1000 * G.speed); draw(); }
  requestAnimationFrame(tick);
});

/* ---------- the story: one graph, drawn up to wherever the reader is ---------- */
const tale = $('tale'), steps = [...$('chapters').children];
const crew = shuffled(N).slice(0, 24).sort((a, b) => a - b), few = shuffled(N).slice(0, 12).sort((a, b) => a - b);
/* how far across the graph each chapter takes you */
const STOPS = [.085, .27, .415, .62, .985];
/* where the drawing ends on screen at each stop: early on we are zoomed in, then time pulls back */
const EDGE = [.5, .72, .86, .92, .985];
function edge(v) { let i = 1; while (i < 4 && v > STOPS[i]) i++; return EDGE[i - 1] + (EDGE[i] - EDGE[i - 1]) * clamp((v - STOPS[i - 1]) / (STOPS[i] - STOPS[i - 1])); }
let at = STOPS[0], drawn = -1;
function label(id, x, y, show, text, value, color) {
  const el = $(id);
  /* a label not reached yet is parked at 0, or it would widen the page */
  el.style.opacity = clamp(show); el.style.left = '0px'; el.style.top = y + 'px';
  if (text) { el.children[0].textContent = text; el.children[1].textContent = value; }
  if (color) el.style.setProperty('--c', color);
  if (show > 0) el.style.left = Math.min(x, tale.clientWidth - el.offsetWidth) + 'px';
}
function tell() {
  const [c, W, h] = fit(tale), w = W * edge(at) / at, gap = Math.min(2.7, h / 190), D = w * .11, now = W * edge(at), climb = h * .045, air = h * .085, mid = h * .5;
  const a = { seats: crew, t0: w * .1, t1: w * .42, off: -36 * gap - air, win: true };
  const b = { seats: few, t0: w * .63, t1: w * .79, off: 30 * gap + air, harm: true };
  const ka = clamp((now - a.t1) / 18), kb = clamp((now - b.t1) / 18);
  a.col = rgba(mix(VIOLET, LIME, ka), .95); b.col = rgba(mix(VIOLET, CORAL, kb), .95);
  const exps = [a, b], up = climb * level(exps, now, D);
  const o = { exps, now, head: now, yc: mid - up, gap, D, climb };
  const t = strands(c, o); endings(c, o, t);
  for (const [y, col] of t.tips) { c.fillStyle = col === MAIN || col === TINT[0] ? rgba(INK, 1) : col; c.beginPath(); c.arc(now, y, gap * .72, 0, 7); c.fill(); }
  const f = clamp((now - a.t0 - D) / (a.t1 - a.t0 - D)), seen = x => (now - x * w) / (w * .04);
  label('l-start', 0, mid + 24 * gap + 12, 1);
  label('l-try', w * .195, mid + a.off - 12 * gap - 12, seen(.17), ka ? 'It worked' : '24 seats try it', (33.3 - (1 - f) * 2.6 * Math.cos(f * 7)).toFixed(1) + '%', ka ? '#c6f432' : '#ab9fff');
  label('l-rest', w * .195, mid + 24 * gap + 12, seen(.17));
  label('l-all', w * .565, mid - climb - 24 * gap - 12, seen(.56));
  label('l-bad', w * .72, mid - climb + b.off + 6 * gap + 12, seen(.71), kb ? 'It hurt, so it’s pulled' : '12 seats try the next', kb ? '−12%' : '…', kb ? '#ff7a66' : '#ab9fff');
}
/* where the reader is: slide between stops as each chapter passes the reading line */
function reach() {
  const line = innerHeight * (innerWidth <= 900 ? .72 : .5), y = steps.map(s => { const b = s.getBoundingClientRect(); return b.top + b.height / 2; });
  if (line <= y[0]) return STOPS[0];
  for (let i = 1; i < y.length; i++) if (line < y[i]) return STOPS[i - 1] + (STOPS[i] - STOPS[i - 1]) * ease(((line - y[i - 1]) / (y[i] - y[i - 1]) - .15) / .7);
  return STOPS[STOPS.length - 1];
}
const taleSize = new ResizeObserver(() => { drawn = -1; tell(); }); taleSize.observe(tale);
let pending = false;
function follow() {
  const to = reach();
  at = still || Math.abs(to - at) < .0008 ? to : at + (to - at) * .14;
  if (at !== drawn) { drawn = at; tell(); }
  pending = at !== to;
  if (pending) requestAnimationFrame(follow);
}
addEventListener('scroll', () => { if (!pending) { pending = true; requestAnimationFrame(follow); } }, { passive: true });
at = reach(); tell();

/* ---------- the record ---------- */
const LOG = [
  ['Lead with time to go live, not price', 'Account executive, mid-market', 24, 11], ['Discount in the first follow-up', 'Sales manager', 12, -12],
  ['Name the cost of waiting in call prep', 'New rep, second month', 24, 6], ['Open proposals with the buyer’s own goal', 'VP of sales', 24, 0],
  ['Offer a security review before they ask', 'Solutions engineer', 24, 8], ['Bring one customer story per industry', 'Account executive, enterprise', 16, null],
];
let main = 30;
$('log').innerHTML = '<div class="row th" role="row"><span role="columnheader">Hypothesis</span><span role="columnheader">Tried by</span><span role="columnheader">Result</span><span role="columnheader">Main afterwards</span></div>' + LOG.map(([t, who, seats, lift]) => {
  if (lift > 0) main *= 1 + lift / 100;
  const [v, c] = lift === null ? ['Being tried now', '#ab9fff'] : lift > 0 ? ['Merged, ' + pct(lift), '#c6f432'] : lift ? ['Pulled, ' + pct(lift), '#ff8d7b'] : ['No difference', '#b4b8c0'];
  return `<div class="row" role="row"><span role="cell"><b>${t}</b><small>${who}</small></span><span role="cell">${seats} seats</span><span role="cell" class="v" style="--c:${c}">${v}</span><span role="cell" class="meter" style="--w:${main / 40};--b:${lift === null ? '#6553e8' : lift > 0 ? '#c6f432' : '#5b606a'}"><i></i>${lift === null ? 'Undecided' : main.toFixed(1) + '%'}</span></div>`;
}).join('');

if (document.fonts) document.fonts.ready.then(draw);
}
