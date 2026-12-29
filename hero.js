/* Isolinear hero: main is a twisting rope of light, 48 seats with a few
   filaments each. A branch is a set of seats that leaves the rope at xa, runs in
   its own lane to xb, and either merges back or is cut. */
{
const $ = id => document.getElementById(id);
const N = 48, VIOLET = [132, 112, 255], LIME = [198, 244, 50], INK = [226, 229, 240], CORAL = [255, 122, 102];
const mix = (a, b, k) => a.map((v, i) => v + (b[i] - v) * k);
const css = (c, a) => `rgba(${c.map(Math.round)},${a.toFixed(3)})`;
const clamp = (v, a = 0, b = 1) => Math.min(b, Math.max(a, v));
const ease = v => { v = clamp(v); return v * v * v * (v * (v * 6 - 15) + 10); };
const pct = v => (v < 0 ? '−' : '+') + Math.abs(Math.round(v)) + '%';
const still = matchMedia('(prefers-reduced-motion: reduce)').matches;
let seed = 7;
const rnd = () => { seed = (seed * 1664525 + 1013904223) >>> 0; return seed / 4294967296; };

const cv = $('rope'), hero = $('top');
/* name, seats, lift, and what the headline says while it is in test */
const POOL = [[
  ['Lead with time to go live, not price', 18, 11, 'handles price'], ['Ask who else has to say yes', 14, 6, 'opens calls'],
  ['Send the proposal within an hour', 14, -4, 'sends proposals'], ['Quote the buyer’s own words back', 18, 8, 'follows up'],
  ['Discount in the first follow-up', 12, -12, 'talks discounts'],
], [
  ['One customer story per industry', 14, 5], ['Shorten follow-ups to three sentences', 12, 0],
  ['Offer a security review early', 16, 7], ['Skip the feature list in call prep', 12, -3],
]];
const LAST = { grow: 2.6, run: 5, merge: 1.7, hold: 2.6, fade: .9, cut: 1.3 };
let branches = [], rate = 30, G = {}, time = 0, idx = [0, 0], rest = [0, 2.2], fil = [], dust = [];

function measure() {
  const W = cv.clientWidth, H = cv.clientHeight, t = hero.getBoundingClientRect().top, small = W < 900;
  const y = (id, side) => $(id).getBoundingClientRect()[side] - t;
  const bar = y('bar', 'top'), cta = y('cta', 'bottom');
  const D = W * (small ? .2 : .17), main = small ? cta + (bar - cta) * .42 : cta + (bar - cta) * .44;
  G = { W, H, small, D, main, R: small ? 20 : 30,
    lane: [{ y: (y('nav', 'bottom') + y('h1', 'top')) / 2 + (small ? 30 : 14), xa: W * (small ? -.12 : .1), xb: W * (small ? .9 : .72) },
           { y: bar - (small ? 74 : 34), xa: W * (small ? .1 : .3), xb: W * (small ? .66 : .72) }] };
  const per = small ? 3 : 4;
  if (fil.length !== N * per) {
    seed = 7;
    fil = [...Array(N * per)].map((_, i) => ({ seat: i % N, a: rnd() * 6.283, r: .35 + .65 * Math.sqrt(rnd()), al: .16 + rnd() * .34 }));
    dust = [...Array(small ? 60 : 130)].map(() => ({ f: Math.floor(rnd() * fil.length), u: rnd(), v: .03 + rnd() * .06, s: .5 + rnd() * .9 }));
  }
}
const radius = x => { const u = Math.abs(x / G.W * 2 - 1); return G.R * (1 + 2.1 * u ** 3); };
const angle = (f, x) => f.a + x / G.W * 5.2 - time * .22;
const yMain = (f, x) => G.main + radius(x) * f.r * Math.sin(angle(f, x));
function yBranch(b, f, x) {
  const L = G.lane[b.slot], s = ease((x - L.xa) / G.D) * (1 - ease((x - L.xb) / G.D)), m = yMain(f, x);
  return s ? m + s * (L.y + G.R * Math.sqrt(b.n / N) * .8 * f.r * Math.sin(angle(f, x)) - m) : m;
}
const front = b => {
  const L = G.lane[b.slot], p = b.t / b.dur;
  return b.phase === 'grow' ? L.xa + (L.xb - L.xa) * (1 - (1 - p) ** 1.6) : b.phase === 'merge' ? L.xb + (G.W + 60 - L.xb) * p ** 1.3 : b.phase === 'run' || !b.win ? L.xb : G.W + 60;
};

/* ---------- the story each branch goes through ---------- */
function start(slot, name, n, lift, phrase, mine) {
  const busy = new Set(branches.filter(b => b.slot !== slot && b.phase !== 'fade' && b.phase !== 'cut').flatMap(b => [...b.seats]));
  const free = [...Array(N).keys()].filter(s => !busy.has(s)).map(s => [rnd(), s]).sort((a, b) => a[0] - b[0]).slice(0, n).map(x => x[1]);
  const b = { slot, name, n: free.length, lift, phrase, mine, seats: new Set(free), phase: 'grow', t: 0, dur: LAST.grow, k: 1, col: VIOLET, wob: rnd() * 6, harm: lift <= -10, win: false };
  branches.push(b);
  if (!slot) say(phrase || 'sells', VIOLET);
  return b;
}
function to(b, phase, dur) { b.phase = phase; b.t = 0; b.dur = dur || LAST[phase]; }
function verdict(b) {
  b.base = rate;
  if (b.lift > 0) b.lift *= clamp((50 - rate) / 20);
  if (b.lift > 0 && b.lift < 1) b.lift = 0;
  b.win = b.lift > 0;
  if (b.win) b.after = rate *= 1 + b.lift / 100;
  to(b, b.win ? 'merge' : 'cut', b.win ? 0 : b.mine ? 2.6 : 0);
  if (!b.slot) $('phrase').style.color = css(b.win ? mix(LIME, [255, 255, 255], .1) : b.harm ? CORAL : [170, 174, 184], 1);
  if (b.mine) $('status').textContent = b.win ? `Simulated verdict: ${pct(b.lift)}. Merged, and live for all 48 seats.` : `Simulated verdict: ${b.lift ? pct(b.lift) : 'no difference'}. Closed, and every seat is back on main.`;
}
function advance(dt) {
  time += dt;
  for (const b of branches) {
    b.t += dt;
    const p = clamp(b.t / b.dur);
    if (b.phase === 'merge') b.col = mix(VIOLET, LIME, clamp(b.t * 4));
    if (b.phase === 'cut') { b.col = mix(VIOLET, b.harm ? CORAL : [120, 124, 134], clamp(b.t * 4)); b.k = 1 - ease((p - .35) / .65); }
    if (b.phase === 'fade') b.k = b.from * (1 - ease(p));
    if (p < 1) continue;
    if (b.phase === 'grow') to(b, 'run', b.harm ? 2.6 : 0);
    else if (b.phase === 'run') verdict(b);
    else if (b.phase === 'merge') to(b, 'hold');
    else if (b.phase === 'hold') { b.from = b.k; to(b, 'fade'); }
    else { b.dead = true; rest[b.slot] = time + .3 + rnd() * (b.slot ? 2 : .5); }
  }
  branches = branches.filter(b => !b.dead);
  for (const s of [0, 1]) if (!branches.some(b => b.slot === s) && time >= rest[s]) start(s, ...POOL[s][idx[s]++ % POOL[s].length]);
  for (const d of dust) { d.u += d.v * dt; if (d.u > 1) d.u -= 1; }
}
function say(text, col) {
  const p = $('phrase');
  p.textContent = text; p.style.color = css(mix(col, [255, 255, 255], .18), 1);
  if (!still) p.animate([{ opacity: 0, transform: 'translateY(.25em)' }, { opacity: 1, transform: 'none' }], { duration: 420, easing: 'ease-out' });
}

/* ---------- drawing ---------- */
function canvas(el, w, h) {
  const r = Math.min(el.clientWidth < 900 ? 2 : 1.6, devicePixelRatio || 1);
  if (el.width !== Math.round(w * r) || el.height !== Math.round(h * r)) { el.width = Math.round(w * r); el.height = Math.round(h * r); }
  const c = el.getContext('2d');
  c.setTransform(r, 0, 0, r, 0, 0); c.globalCompositeOperation = 'source-over'; c.clearRect(0, 0, w, h);
  c.globalCompositeOperation = 'lighter'; c.lineWidth = .8;
  return c;
}
function line(c, y, from, end, style) {
  if (end <= from) return;
  c.beginPath(); c.strokeStyle = style; c.moveTo(from, y(from));
  for (let x = from + 9; x < end; x += 9) c.lineTo(x, y(x));
  c.lineTo(end, y(end)); c.stroke();
}
function draw() {
  const { W, H } = G, c = canvas(cv, W, H);
  let won = null;
  for (const b of branches) { b.F = front(b); b.X = Math.min(G.lane[b.slot].xb + G.D, W * .9); if (b.win && b.F > b.X && (!won || b.k > won.k)) won = b; }
  const main = (f, from, end, al) => {
    const y = x => yMain(f, x);
    if (!won) return line(c, y, from, end, css(INK, al));
    const lit = Math.min(won.F, W);
    line(c, y, from, Math.min(end, won.X), css(INK, al));
    line(c, y, Math.max(from, won.X), Math.min(end, lit), css(mix(INK, LIME, won.k), al * (1 + .5 * won.k)));
    line(c, y, Math.max(from, lit), end, css(INK, al));
  };
  for (const f of fil) {
    const bs = branches.filter(b => b.seats.has(f.seat));
    if (!bs.length) { main(f, 0, W, f.al); continue; }
    const cut = Math.max(0, Math.min(...bs.map(b => G.lane[b.slot].xa))), k = Math.max(...bs.map(b => b.k));
    main(f, 0, cut, f.al);
    if (k < 1) main(f, cut, W, f.al * (1 - k));
    for (const b of bs) { line(c, x => yBranch(b, f, x), cut, Math.min(b.F, W), css(b.col, Math.min(1, f.al * 1.6) * b.k)); }
  }
  for (const d of dust) {
    const f = fil[d.f], x = d.u * W, b = branches.find(q => q.seats.has(f.seat) && q.k > .5);
    let y = yMain(f, x), col = won && x > won.X && x < won.F ? LIME : [255, 255, 255];
    if (b && x > G.lane[b.slot].xa) { if (x > b.F) continue; y = yBranch(b, f, x); col = mix(b.col, [255, 255, 255], .4); }
    c.fillStyle = css(col, .85); c.beginPath(); c.arc(x, y, d.s, 0, 7); c.fill();
  }
  for (const b of branches) {
    if (b.F > W || b.k < .05) continue;
    const L = G.lane[b.slot], f0 = { a: 0, r: 0 }, y = yBranch(b, f0, b.F), R = 34 + 8 * Math.sin(time * 5), g = c.createRadialGradient(b.F, y, 0, b.F, y, R);
    g.addColorStop(0, css(mix(b.col, [255, 255, 255], .35), .6 * b.k)); g.addColorStop(.3, css(b.col, .22 * b.k)); g.addColorStop(1, css(b.col, 0));
    c.fillStyle = g; c.fillRect(b.F - R, y - R, R * 2, R * 2);
    for (const f of fil) if (b.seats.has(f.seat)) { c.fillStyle = css(mix(b.col, [255, 255, 255], .6), .9 * b.k); c.beginPath(); c.arc(b.F, yBranch(b, f, b.F), 1.1, 0, 7); c.fill(); }
    if (!G.small && b.phase === 'run') { c.strokeStyle = css(b.col, .5); c.beginPath(); c.moveTo(b.F + 12, y); c.lineTo(W * .84 - 14, y); c.stroke(); }
  }
  tags();
}

let wrote = -1;
function tag(el, x, y, show, rows, col) {
  el.style.opacity = show; el.style.transform = `translate(${x}px,${y}px)`;
  if (!rows || Math.abs(time - wrote) < .12 && el.childElementCount) return;
  el.style.setProperty('--c', col);
  el.replaceChildren(...rows.map((t, i) => { const n = document.createElement(['p', 'b', 'small'][i]); n.textContent = t; return n; }));
}
function tags() {
  const { W, small } = G;
  let out = 0;
  for (const slot of [0, 1]) {
    const el = $(slot ? 'tag-down' : 'tag-up'), b = branches.filter(q => q.slot === slot).pop(), L = G.lane[slot];
    if (!b) { tag(el, 0, 0, 0); continue; }
    if (b.k > .5) out += b.phase === 'hold' || b.phase === 'fade' ? 0 : b.n;
    const p = b.phase === 'grow' ? 0 : b.phase === 'run' ? b.t / b.dur : 1;
    const lift = b.lift + (1 - p) * 9 * Math.sin(b.wob + p * 7), base = b.base || rate, open = b.phase === 'grow' || b.phase === 'run';
    const show = clamp((b.phase === 'grow' ? b.t - .5 : 9) * 2) * (b.phase === 'hold' ? 1 : b.k);
    const result = b.win ? `Merged, ${pct(b.lift)}` : b.harm ? `Pulled, ${pct(b.lift)}` : b.lift ? `Closed, ${pct(b.lift)}` : 'No difference';
    tag(el, small ? W / 2 : W * .84, small ? (slot ? L.y + 16 : L.y - 58) : slot ? L.y - 14 : L.y - 24, show,
      [b.name, b.phase === 'grow' ? `${b.n} seats` : open ? (base * (1 + lift / 100)).toFixed(1) + '%' : result,
       b.phase === 'grow' ? `forking from main` : open ? `${pct(lift)} against main, ${b.n} of ${N} seats` : b.win ? `took main to ${b.after.toFixed(1)}%` : 'every seat back on main'],
      css(mix(b.col, [255, 255, 255], .15), 1));
  }
  tag($('tag-main'), W * .03, G.main - radius(0) - 66, small ? 0 : 1, ['Main', rate.toFixed(1) + '%', `${N - out} of ${N} seats`], '#fff');
  if (Math.abs(time - wrote) >= .12) wrote = time;
}

/* the closing panel: the whole rope, merged */
const end = $('ropeend');
function drawEnd() {
  const w = end.clientWidth, h = end.clientHeight, c = canvas(end, w, h);
  for (const f of fil) line(c, x => { const u = x / w * 2 - 1; return h * .66 + (h * .055 + h * .42 * Math.abs(u) ** 2.4) * f.r * Math.sin(f.a + u * 2.6 - time * .22); }, 0, w, css(LIME, f.al * 1.25));
}

/* ---------- pitching ---------- */
const IDEAS = ['Name the cost of waiting', 'Open with their numbers', 'Lead with a customer story', 'Drop the recap'];
let seats = 18, tries = 0;
$('chips').innerHTML = IDEAS.map(t => `<button type="button">${t}</button>`).join('');
const setSeats = n => { seats = clamp(n, 6, 24); $('seatn').textContent = seats + ' seats'; $('less').disabled = seats <= 6; $('more').disabled = seats >= 24; };
$('less').addEventListener('click', () => setSeats(seats - 2));
$('more').addEventListener('click', () => setSeats(seats + 2));
function pitch(text) {
  text = text.trim().replace(/\s+/g, ' ');
  if (!text) { $('status').textContent = 'Type a hypothesis first, in your own words.'; $('hyp').focus(); return; }
  for (const b of branches) if (!b.slot && b.phase !== 'fade') { b.from = b.k; to(b, 'fade', .5); b.win = false; b.lift = 0; }
  const b = start(0, text, seats, [9, 6, -4, 8, 0][tries++ % 5], 'sells', true);
  $('status').textContent = `Forked. ${b.n} seats picked at random have it on their next request.`;
  $('hyp').value = ''; wrote = -1; setPaused(false);
  if (still) { for (let i = 0; i < 100; i++) advance(.1); wrote = -1; draw(); }
  else if (hero.getBoundingClientRect().top < -120) hero.scrollIntoView({ behavior: 'smooth' });
}
$('pitch').addEventListener('submit', e => { e.preventDefault(); pitch($('hyp').value); });
$('chips').addEventListener('click', e => { if (e.target.tagName === 'BUTTON') pitch(e.target.textContent); });
function setPaused(p) { window.isoPaused = p; $('pause').textContent = p ? 'Play' : 'Pause'; }
$('pause').addEventListener('click', () => setPaused(!window.isoPaused));

/* ---------- run ---------- */
setSeats(18); setPaused(false); measure();
for (let i = 0; i < 45; i++) advance(.1);
draw(); drawEnd();
const size = new ResizeObserver(() => { measure(); wrote = -1; draw(); drawEnd(); });
size.observe(cv); size.observe(end);
if (document.fonts) document.fonts.ready.then(() => { measure(); draw(); });
const seen = new Map([[cv, true], [end, false]]);
const watch = new IntersectionObserver(es => es.forEach(e => seen.set(e.target, e.isIntersecting)));
watch.observe(cv); watch.observe(end);
let last = 0;
if (!still) requestAnimationFrame(function tick(t) {
  const dt = Math.min(.05, (t - last) / 1000); last = t;
  if (!window.isoPaused) {
    if (seen.get(cv)) { advance(dt); draw(); } else if (seen.get(end)) time += dt;
    if (seen.get(end)) drawEnd();
  }
  requestAnimationFrame(tick);
});
}
