// Game flow, camera, HUD. States: title (self-playing), fly, run, done.
// Everything here works on the simulation's flat plane; positions are lifted onto the hills (HILL) as they are drawn.
const $ = id => document.getElementById(id), calm = matchMedia('(prefers-reduced-motion: reduce)').matches;
// Blood mode counts the same score in liters, a hundred dollars to the liter, so stars and records carry across.
let BLOOD = false; const liters = n => Math.round(n / 100).toLocaleString('en-US') + ' L';
const money = n => BLOOD ? liters(n) : '$' + Math.round(n).toLocaleString('en-US'), short = n => BLOOD ? liters(n) : n >= 1e6 ? '$' + +(n / 1e6).toFixed(2) + 'M' : '$' + Math.round(n / 1000) + 'K', DEMO = [250000, 500000, 1000000];
const G = { level: 0, goals: DEMO, got: 0, calmT: 0, wide: 0, state: 'title', scene: 0, seed: 1, t: 0, shown: 0, shake: 0, flash: 0, blur: 0, hot: null, yaw: 0, pops: [], marks: new Float32Array(MAXB * 2), million: false, fresh: true, best: 0,
  cam: { eye: [0, 5, 10], dir: [0, 0, -1], up: [0, 1, 0], fov: 1, tgt: [0, 0, 0], R: 9 } };
const store = { get(k) { try { return +localStorage.getItem('pileup.' + k) || 0; } catch { return 0; } }, set(k, v) { try { localStorage.setItem('pileup.' + k, v); } catch { /* private mode */ } } };
const lerp = (a, b, t) => a + (b - a) * t, mix3 = (a, b, t) => a.map((v, i) => lerp(v, b[i], t)), ease = t => t * t * (3 - 2 * t), newSeed = () => (Math.random() * 1e9 | 0) + 1;

function load(scene, seed, mix = 0, sky = (seed >>> 3) % 3) {
  G.scene = scene; G.seed = seed; snd.siren(0); sim.init(seed, scene, mix); G.sky = SKIES[G.skyAt ?? sky]; G.got = 0; G.calmT = G.wide = 0; G.solids = [];
  for (let i = 0; i < sim.n('nSolid'); i++) { const o = AT.solids + i * 8, f = sim.f; G.solids.push({ c: [f[o], f[o + 1], f[o + 2]], h: [f[o + 3], f[o + 4], f[o + 5]], k: sim.u[o + 6] }); }
  const W = buildWorld(scene, seed, G.solids, G.sky.night); G.solids.push(...W.boxes); crowd.fill(W.paths, W.raised, W.spots, G.solids, seed, sim.h('hub')); sim.town(W.posts, W.blds); G.cash = 0; R3.scenery(W, signAtlas(scene, seed), G.sky, sim.h('hub')); input.look = false; G.free = null; G.t = 0; G.shown = 0; G.shake = G.flash = 0; G.hot = null; G.million = false; G.marks.fill(0); G.crashT = 0; G.help = 0; G.nag = 0; G.idle = 0; G.yaw = 0; G.side = Math.random() < 0.5 ? -1 : 1; G.cam.R = 9; for (const p of G.pops) p.el.remove(); G.pops = []; $('breaker').className = ''; $('call').className = ''; delete document.body.dataset.look; delete document.body.dataset.menu; $('tip').className = ''; input.aim = null; Object.assign(perf, { t: [], skip: 24 });
}
// Title backdrop: skip the run-up so the crash plays beside the sign.
function demo() { load(Math.random() * 3 | 0, newSeed()); for (let i = 0; i < 500 && !sim.n('crashed') && sim.hero().p[2] > -sim.h('hub') + 62; i++) sim.tick(1 / 60, 0, 0, 0); sim.events(); G.shift = innerWidth > innerHeight * 1.2 ? 0.42 : 0; }
// `level` is an index into LEVELS, or -1 for a random road. `quick` shortens the flyover on a retry.
function play(level, quick) {
  pause(false);
  G.level = level; if (level < 0) { if (!quick) G.free1 = [Math.random() * 3 | 0, newSeed(), [0, 0, 1, 2, 3, 4][Math.random() * 6 | 0]]; const [a, b, c] = G.free1; G.goals = DEMO; begin(a, b, c, undefined, quick); } else { const L = LEVELS[level]; G.goals = L.goals; begin(L.scene, L.seed, L.mix, L.sky, quick); }
  $('lvA').textContent = level < 0 ? 'Random road' : `Road ${level + 1}`; next$(); [0, 1, 2].forEach(i => { const e = $('t' + i); e.innerHTML = STAR(0); e.style.left = G.goals[i] / G.goals[2] * 100 + '%'; e.className = ''; });
}
const gate = i => i >= 0 && i + 1 < LEVELS.length && !saves.open(i + 1); // Does this road still hold back the next one?
const next$ = () => { $('lvB').textContent = G.got === 2 && gate(G.level) ? `${short(G.goals[2])} opens road ${G.level + 2}` : G.got < 3 ? `${['First', 'Second', 'Third'][G.got]} star at ${short(G.goals[G.got])}` : 'All three stars'; };
function begin(scene, seed, mix, sky, quick) {
  load(scene, seed, mix, sky); if (quick) G.t = 1.9; G.state = 'fly'; document.body.dataset.state = 'fly'; const [k, w] = placeName(scene, seed); $('where').innerHTML = ''; $('where').append(Object.assign(document.createElement('b'), { textContent: k }), Object.assign(document.createElement('span'), { textContent: G.level < 0 ? w : `${w}. ${LEVELS[G.level].twist}` }), Object.assign(document.createElement('em'), { textContent: gate(G.level) ? `${short(G.goals[2])} opens road ${G.level + 2}` : `First star at ${short(G.goals[0])}` })); if (G.level >= 0) $('where').querySelector('b').textContent = `Road ${G.level + 1}: ${k}`; G.best = store.get('best'); hint('');
}
function go() { G.state = 'run'; document.body.dataset.state = 'run'; G.t = 0; G.held = 0; G.taught = 0; store.set('drives', store.get('drives') + 1); }
function hint(s) { $('hint').textContent = s; $('hint').className = s ? 'on' : ''; clearTimeout(G.ht); if (s) G.ht = setTimeout(() => $('hint').className = '', 3600); }
function call(s, big) { const c = $('call'); c.textContent = s; c.className = ''; c.style.fontSize = big ? `min(76px, 15vh, ${(132 / s.length).toFixed(1)}vw)` : ''; void c.offsetWidth; c.className = big ? 'on big' : 'on'; }
function pop(p, text, cls = '', town = 0) { if (G.pops.length > 16) G.pops.shift().el.remove(); const el = document.createElement('i'); el.textContent = text; el.className = cls; $('pops').append(el); G.pops.push({ el, p, t: 0, town }); }

const STAR = on => `<svg viewBox="0 0 24 24" class="${on ? 'on' : ''}" aria-hidden="true"><path d="M12 1.8l3.1 6.7 7.3.9-5.4 5 1.4 7.2L12 18l-6.4 3.6L7 14.400l-5.400-5 7.300-.9z"/></svg>`;
function finish() {
  G.state = 'done'; const raw = sim.h('damage'), m = sim.h('mult'), total = Math.round(raw * m), missed = sim.n('missed'), L = G.level, n = starsFor(G.goals, total), best = L < 0 ? store.get('best') : saves.b[L], shut = gate(L), rec = L < 0 ? null : saves.record(L, total); if (L < 0 && total > best) store.set('best', total);
  const nextOpen = L >= 0 && L + 1 < LEVELS.length && saves.open(L + 1), opened = shut && rec.first, town = sim.property, cash = G.cash, help = sim.units(), cars = Math.max(0, raw - town - cash - help.pay);
  $('rHead').textContent = missed ? 'Not a scratch' : total >= 1e6 ? BLOOD ? 'Bloodbath' : 'Million dollar pileup' : (BLOOD ? ['Nosebleed', 'Flesh wound', 'Severed artery', 'Total carnage'] : ['Fender bender', 'Proper wreck', 'Major incident', 'Total carnage'])[n];
  $('rSum').textContent = missed ? 'You drove clean through. Aim for something next time.' : total > best && best ? `New best, up from ${money(best)}` : total > best ? 'First run on this road' : `Your best here is ${money(best)}`;
  $('rTotal').textContent = $('pTotal').textContent = money(total); const count = (n, one, many) => `${n} ${n === 1 ? one : many}`, rows = [['Vehicles', count(sim.n('wrecks') - help.hit, 'wreck', 'wrecks') + (sim.n('best') > 1 ? `, chain of ${sim.n('best')}` : ''), money(cars)], ['Property', count(sim.snapped, 'thing flattened', 'things flattened'), money(town)]]; if (help.pay > 500) rows.push(['Emergency services', count(help.hit, 'wreck', 'wrecks'), money(help.pay)]); if (cash) rows.push(['Pickups', '', money(cash)]); if (m > 1) rows.push([BLOOD ? 'Double blood' : 'Double damage', '', '×' + m]);
  $('bill').innerHTML = rows.map(([a, b, c]) => `<div><dt>${a}<small>${b}</small></dt><dd>${c}</dd></div>`).join('');
  $('rStars').innerHTML = G.goals.map((g, i) => `<li style="--i:${i}">${STAR(i < n)}</li>`).join('');
  $('rNext').textContent = opened && nextOpen ? `Road ${L + 2} is open` + (L + 1 === RANDOM_AFTER ? ', and so are random roads' : '') : n < 3 ? gate(L) ? `${money(G.goals[2] - total)} more opens road ${L + 2}` : `${money(G.goals[n] - total)} more for the ${['first', 'second', 'third'][n]} star` : 'All three stars';
  const re = $('again'); G.primary = L < 0 ? () => play(-1) : nextOpen ? () => play(L + 1) : () => play(L, true); $('next').textContent = $('next2').textContent = L < 0 ? 'New random road' : nextOpen ? `Play road ${L + 2}` : 'Try again'; if (L < 0) $('next2').textContent = 'New road'; re.hidden = L >= 0 && !nextOpen;
  setTimeout(() => { if (G.state === 'done') { document.body.dataset.state = 'done'; input.look = true; $('tip').textContent = input.coarse ? 'Drag to look around, pinch to zoom' : 'Drag to look around, scroll to zoom'; $('tip').className = 'on'; snd.medal(n); } }, missed ? 200 : 900);
}
// The road ladder. Locked roads say what opens them.
function ladder() {
  const f = saves.frontier(), row = (n, name, sub, r, on, cur, act, label) => { const b = document.createElement('button'); b.className = 'lv' + (cur ? ' cur' : ''); b.disabled = !on; b.setAttribute('aria-label', label); b.innerHTML = `<span class="num">${n}</span><span><b>${name}</b><small>${sub}</small></span><span class="r">${r}</span>`; b.onclick = act; $('grid').append(b); };
  $('lTotal').innerHTML = `${saves.total()} / ${LEVELS.length * 3} ${STAR(1)}`; $('grid').innerHTML = ''; const lock = '<svg viewBox="0 0 24 24" class="lock" aria-hidden="true"><path d="M6 10V7a6 6 0 0112 0v3h1.500v11h-15V10zm2.500 0h7V7a3.500 3.500 0 00-7 0z"/></svg>';
  LEVELS.forEach((L, i) => { const open = saves.open(i), [k, w] = placeName(L.scene, L.seed); row(i + 1, w, !open && saves.open(i - 1) ? `Get three stars on road ${i}` : `${k}. ${L.twist}`, open ? `<span class="stars">${[0, 1, 2].map(k => STAR(k < saves.s[i])).join('')}</span><small>${saves.s[i] > 2 ? 'Best ' + short(saves.b[i]) : (saves.b[i] ? short(saves.b[i]) + ' of ' : 'Needs ') + short(L.goals[2])}</small>` : lock, open, i === f, () => { snd.start(); play(i); }, `Road ${i + 1}, ${w}, ${open ? saves.s[i] + ' of 3 stars' : 'locked'}`); });
  const ok = saves.open(RANDOM_AFTER); row('?', 'Random road', ok ? 'Different every time' : `Get three stars on road ${RANDOM_AFTER}`, ok ? '' : lock, ok, false, () => { snd.start(); play(-1); }, 'Random road');
  if (document.body.dataset.ready) { const L = LEVELS[f]; $('start').textContent = saves.total() ? `Play road ${f + 1}` : 'Start'; $('nextRoad').innerHTML = `<span><b>${placeName(L.scene, L.seed)[1]}</b>, ${L.twist.toLowerCase()}</span><span>${saves.total() ? saves.total() + ' of ' + LEVELS.length * 3 + ' stars' : ''}</span>`; }
}
function menu(on) { if (on) { ladder(); document.body.dataset.menu = 1; const c = document.querySelector('.lv.cur'); if (c) c.scrollIntoView({ block: 'center' }); } else delete document.body.dataset.menu; }
function pause(on) { if (on && G.state !== 'run' && G.state !== 'fly') return; if (on) { document.body.dataset.paused = 1; input.pts.clear(); snd.hush(true); } else { delete document.body.dataset.paused; snd.hush(false); } }
// Looking around: the bill tucks away and the scene is held still.
function look(on) { if (on === !!document.body.dataset.look) return; if (on) { document.body.dataset.look = 1; $('tip').className = ''; } else { delete document.body.dataset.look; G.free = null; } }
// What a blast leaves on the road in blood mode: a pool that grows, and drops thrown out around it.
function spill(p, a) {
  const dk = sim.h('deckH'), y = dk && p[1] > dk - 1 && p[2] > -sim.h('deckEnd') ? dk : 0; R3.bleed(p[0], y, p[2], 2.6 + 2.6 * Math.sqrt(a)); if (!BLOOD) return;
  for (let i = 0, n = 10 + 8 * Math.min(a, 2.5); i < n; i++) { const t = Math.random() * 6.2832, d = (2 + Math.random() ** 1.6 * 13) * (0.7 + 0.4 * a), w = (0.18 + Math.random() ** 3 * 0.9) * (1.25 - d / 34), l = w * (1 + d * 0.13 * Math.random()), c = Math.cos(t), s = Math.sin(t); if (w > 0.1) R3.decal(p[0] + c * d, y + 0.05, p[2] + s * d, w, c * l, s * l, 1, 5); }
}
function gore(on) {
  BLOOD = on; R3.blood = on ? 1 : 0; snd.wet = on; store.set('blood', on ? 1 : 0); if (on) document.body.dataset.blood = 1; else delete document.body.dataset.blood;
  for (const id of ['blood', 'blood2']) { $(id).lastChild.textContent = on ? 'On' : 'Off'; $(id).setAttribute('aria-pressed', on); }
  $('lead').textContent = on ? 'Launch one car into rush hour. Every one of them is full of blood. Fill the street.' : 'Launch one car into rush hour. Blow it up. Land it on something bigger.';
  $('score').setAttribute('aria-label', on ? 'Blood lost so far' : 'Damage so far'); if (G.state !== 'title') next$();
}
// What flies off: glass and sparks from a knock, a storm of burning bits from a blast. It all lives on the graphics card (wgsl/motes.wgsl).
function shower(p, a, blast, v = [0, 0, 0]) {
  if (BLOOD) { const n = blast ? 5200 * a : 26 * a; R3.throw(MOTE.DROP, n, p, [v[0], blast ? 4 : 1, v[2]], blast ? 9 + 5 * a : 5, 0.022, blast ? 3 : 1.6, blast ? 1.1 : 0.4); if (!blast) R3.throw(MOTE.GLASS, 12 * a, p, [v[0], 1.4, v[2]], 5, 0.013, 5, 0.6); return; }
  if (!blast) { R3.throw(MOTE.SPARK, 13 * a, p, [v[0], 1.5, v[2]], 9 + a * 0.6, 0.009, 0.8, 0.3); R3.throw(MOTE.GLASS, 22 * a, p, [v[0], 1.6, v[2]], 5.5, 0.013, 6, 0.6); R3.throw(MOTE.CHIP, 5 * a, p, [v[0], 1.8, v[2]], 6, 0.022, 4, 0.5); return; }
  const k = Math.min(2.6, a); R3.throw(MOTE.SPARK, 1500 * k, p, [0, 5, 0], 24 + 6 * k, 0.012, 1.8, 0.9); R3.throw(MOTE.EMBER, 3000 * k, p, [0, 4.5, 0], 8 + 3 * k, 0.02, 4.2, 1.8 * k); R3.throw(MOTE.GLASS, 1300 * k, p, [0, 5, 0], 15, 0.014, 7, 0.9); R3.throw(MOTE.SOOT, 1100 * k, p, [0, 5, 0], 9 + 2 * k, 0.034, 6, 1.6 * k); R3.throw(MOTE.CHIP, 700 * k, p, [0, 6, 0], 14, 0.03, 5, 1);
}
function onEvents(play) {
  const eye = G.cam.eye;
  for (const e of sim.events()) {
    const d = Math.hypot(e.p[0] - eye[0], e.p[1] - eye[1], e.p[2] - eye[2]), near = Math.min(1, 26 / (d + 6)), s = play ? near : 0;
    if (e.t === EV.IMPACT) { if (e.a > 1) shower(e.p, Math.min(14, e.a), false); if (s) snd.hit(e.a, s); G.shake = Math.max(G.shake, Math.min(0.5, e.a * 0.022) * near); }
    else if (e.t === EV.BOOM) { crowd.shock(e.p, e.a); shower(e.p, e.a, true);
      if (s) { snd.boom(e.a, s); let d = 30; for (const c of R3.parked || []) d = Math.min(d, Math.hypot(c.x - e.p[0], c.z - e.p[2])); if (d < 24) snd.alarm(1 - d / 34); } G.shake = Math.max(G.shake, Math.min(1.5, 0.5 * e.a) * near); G.flash = Math.max(G.flash, Math.min(1, e.a * 0.4) * near); if (e.p[1] < 4) R3.decal(e.p[0], 0.05, e.p[2], 3.2 * Math.sqrt(e.a) + 1, 1, 0, 0.42, 1); spill(e.p, e.a);
      if (!G.hot || e.a >= G.hot.a * 0.9 || G.t - G.hot.t > 1.2) G.hot = { p: e.p, a: e.a, t: G.t };
      if (play) { if (e.b >= 3) call(`Chain ×${e.b}`); if (e.a > 1.5 && navigator.vibrate) navigator.vibrate(60); }
    } else if (e.t === EV.KNOCK) { const o = AT.posts + e.a * LAYOUT.Post.words; R3.topple(e.a, sim.f[o + LAYOUT.Post.dx], sim.f[o + LAYOUT.Post.dz]); if (s) snd.hit(4, s); }
    else if (!play) continue;
    else if (e.t === EV.MONEY) { const q = e.b && G.pops[G.pops.length - 1]; if (q && q.town && q.t < 0.5) { q.town += e.a; q.el.textContent = '+' + money(q.town); q.el.className = 'town' + (q.town > 38000 ? ' xl' : q.town > 13000 ? ' l' : ''); q.t = Math.min(q.t, 0.2); } else if (e.a >= (e.b ? 1500 : 4000)) pop(e.p, '+' + money(e.a), (e.a > 38000 ? 'xl' : e.a > 13000 ? 'l' : '') + (e.b ? ' town' : ''), e.b ? e.a : 0); }
    else if (e.t === EV.TOKEN) { snd.token(e.a); if (!e.a) G.cash += 25000; pop(e.p, e.a ? (BLOOD ? '×2 blood' : '×2 damage') : '+' + money(25000), 'tok'); }
    else if (e.t === EV.CRASH) { { const h = sim.hero(); shower(h.p, 16, false, [h.v[0] * 0.5, 0, h.v[2] * 0.5]); } G.flash = 0.5; G.shake = 0.9; G.crashT = G.t; input.level(); snd.burst('bandpass', 2400, 300, 0.7, 0.7); snd.burst('highpass', 3800, 8000, 0.8, 0.3); if (navigator.vibrate) navigator.vibrate(120); input.look = true; hint(''); }
    else if (e.t === EV.READY) { snd.ready(); G.calmT = 2.6; if (navigator.vibrate) navigator.vibrate([40, 50, 40]); if (store.get('blasts') < 4) hint(input.coarse ? 'Hold, drag to aim, let go' : 'Hold an arrow to aim, press Space'); }
    else if (e.t === EV.BREAKER) { store.set('blasts', store.get('blasts') + 1); G.wide = 1.6; G.free = null; hint(''); }
    else if (e.t === EV.LAND) { G.shake = Math.min(0.6, e.a * 0.12); snd.hit(Math.min(9, e.a * 1.6), 1); }
    else if (e.t === EV.HORN) snd.horn(e.a);
    else if (e.t === EV.UNIT) { if (!e.b) call('Police on the way'); else if (!G.help) { G.help = 1; call('Bonus blast'); } }
    else if (e.t === EV.DONE) finish();
  }
}

const inside = (e, m) => G.solids.some(s => s.k !== 3 && Math.abs(e[0] - s.c[0]) < s.h[0] + m && Math.abs(e[2] - s.c[2]) < s.h[2] + m && e[1] < s.c[1] + s.h[1] + m);
// Is something tall between a and b? Slab test against building boxes.
function hidden(a, b) {
  for (const s of G.solids) { if (s.k === 3) continue; let t0 = 0, t1 = 1; for (let i = 0; i < 3 && t0 <= t1; i++) { const d = b[i] - a[i], lo = s.c[i] - s.h[i] - 0.6 - a[i], hi = s.c[i] + s.h[i] + 0.6 - a[i]; if (Math.abs(d) < 1e-6) { if (lo > 0 || hi < 0) t1 = -1; continue; } const u = lo / d, v = hi / d; t0 = Math.max(t0, Math.min(u, v)); t1 = Math.min(t1, Math.max(u, v)); } if (t0 <= t1) return 1; } return 0;
}
function camera(rdt) {
  const c = G.cam, h = sim.hero(), tall = innerHeight > innerWidth, wide = tall ? 1.28 : 1, chase = { eye: [h.p[0] * 0.86 - h.v[0] * 0.05, h.p[1] + 2.15, h.p[2] + 6.9 - h.spd * 0.018], at: [h.p[0] * 0.95 + h.v[0] * 0.12, h.p[1] + 0.75, h.p[2] - 13], fov: (0.92 + h.spd / 66 * 0.34) * wide };
  let eye, at, fov, roll = 0; G.blur = 0;
  if (G.state === 'fly') {
    const Z = -sim.h('hub'), k = ease(Math.min(1, Math.max(0, (G.t - 0.7) / 2.5))), drop = sim.h('deckH'); eye = mix3([7.5, 21 + drop, Z + 50], chase.eye, k); eye[1] += Math.sin(k * 3.14) * 5; at = mix3([0, 0, Z - 4], chase.at, ease(Math.min(1, k * 1.15))); fov = lerp(0.95 * wide, chase.fov, k);
  } else if (!sim.n('crashed')) { eye = chase.eye; at = chase.at; fov = chase.fov; roll = -h.v[0] * 0.0035; G.blur = Math.max(0, h.spd / 66 - 0.35) * 2.6; }
  else {
    const since = sim.h('since'), hot = G.hot && G.t - G.hot.t < 2.4 ? (G.state === 'title' ? 0.6 : 0.1) : 0, show = G.state !== 'title' && (sim.n('ready') || G.wide > 0), tgt = hot ? mix3(h.p, G.hot.p, hot) : h.p.slice(); if (show && G.mid && sim.n('ready')) { const x = G.mid[0] - h.p[0], z = G.mid[2] - h.p[2], q = Math.min(0.5, 6.5 / Math.max(0.1, Math.hypot(x, z))); tgt[0] = h.p[0] + x * q; tgt[1] = h.p[1]; tgt[2] = h.p[2] + z * q; } tgt[1] = Math.min(tgt[1], 11);
    const k = 1 - Math.exp(-rdt * (since < 0.4 ? 9 : 5)); if (since < 0.05) c.tgt = h.p.slice(); c.tgt = mix3(c.tgt, tgt, k); { // Drift, but swing round to a side with a clear view when something tall gets in the way.
      let best = 0, low = 1e9, steep = 0; for (const up of [0, 1, 1.8]) for (const d of [0, 0.4, -0.4, 0.8, -0.8, 1.3, -1.3, 1.9, -1.9, 2.6, -2.6]) { const a = G.yaw + G.side * 0.3 + d, R = c.R, P = 1 - 0.32 * up, e = [c.tgt[0] + Math.sin(a) * R * P, c.tgt[1] + 1.6 + R * (0.42 + 0.44 * up), c.tgt[2] + Math.cos(a) * R * P], q = Math.abs(d) + up * 0.9 + 4 * hidden(c.tgt, e) + 2.2 * hidden([c.tgt[0] + Math.sin(a) * R * 0.62, 1, c.tgt[2] + Math.cos(a) * R * 0.62], e); if (q < low) { low = q; best = d; steep = up; } } G.steep = lerp(G.steep || 0, steep, 1 - Math.exp(-rdt * 2.6));
      G.swing = lerp(G.swing || 0, best ? Math.sign(best) * Math.min(2.4, 0.7 + 1.2 * Math.abs(best)) : G.nudge ? 0 : 0.13 * G.side, 1 - Math.exp(-rdt * 7)); G.yaw += rdt * G.swing;
    } // Ready to blow: pull back until the whole ring fits, and hold that through the blast.
    G.wide = Math.max(0, G.wide - rdt); const fit = Math.max(27, Math.min(46, 16.5 / (Math.tan(0.475 * wide) * innerWidth / innerHeight) + 9)), wantR = show ? fit : Math.min(25, 9 + since * 3.4) + (tall ? 8 : 0); c.R += (wantR - c.R) * (1 - Math.exp(-rdt * (show ? 3.2 : 1.8)));
    const flatR = 1 - 0.32 * G.steep, place = R => [c.tgt[0] + Math.sin(G.yaw + G.side * 0.3) * R * flatR, c.tgt[1] + 1.6 + R * (0.42 + 0.44 * G.steep), c.tgt[2] + Math.cos(G.yaw + G.side * 0.3) * R * flatR]; let R = c.R; const F = G.free;
    if (F) { if (!F.held) F.tgt = mix3(F.tgt, [tgt[0], tgt[1] + 0.8, tgt[2]], (1 - Math.exp(-rdt * 1.5)) * (F.panned || sim.n('done') ? 0 : 1)); const e = [F.tgt[0] + Math.sin(F.yaw) * Math.cos(F.pitch) * F.R, F.tgt[1] + Math.sin(F.pitch) * F.R, F.tgt[2] + Math.cos(F.yaw) * Math.cos(F.pitch) * F.R]; e[1] = Math.max(0.45, e[1]); for (let i = 0; i < 20 && inside(e, 0.6); i++) for (let k = 0; k < 3; k++) e[k] += (F.tgt[k] - e[k]) * 0.1; c.eye = mix3(c.eye, e, 1 - Math.exp(-rdt * 16)); at = c.at = mix3(c.at || F.tgt, F.tgt, 1 - Math.exp(-rdt * 16)); return frameCam(c.eye, at, lerp(c.fov, 0.85 * wide, 1 - Math.exp(-rdt * 5)), 0, rdt * 1.6); }
    eye = place(R); for (let i = 0; i < 4 && inside(eye, 1.5); i++) eye = place(R *= 0.88);
    const dk = sim.h('deckH'); if (dk && eye[2] > -sim.h('deckEnd') - 2 && Math.abs(eye[0]) < 9 && eye[1] > 4.5 && eye[1] < 10.5) eye[1] = 10.5; at = c.at = [c.tgt[0], c.tgt[1] + 0.8, c.tgt[2]]; fov = (sim.h('ts') < 0.3 ? 0.78 : 0.95) * wide;
    const s = 1 - Math.exp(-rdt * 7); eye = mix3(c.eye, eye, s); for (let i = 0; i < 4 && inside(eye, 0.8); i++) eye = mix3(eye, [c.tgt[0], c.tgt[1] + 3, c.tgt[2]], 0.12); fov = lerp(c.fov, fov, 1 - Math.exp(-rdt * 5));
  }
  c.eye = eye; return frameCam(eye, at, fov, roll, rdt);
}
function frameCam(eye, at, fov, roll, rdt) {
  const c = G.cam, q = (G.shake > 0.01 && !calm) ? G.shake * 0.42 : 0, T = G.clock * 34; G.shake *= Math.exp(-rdt * 4.2); G.flash *= Math.exp(-rdt * 7);
  // On an upright phone the bill covers the lower half, so look lower and the wreck sits above it.
  G.drop = lerp(G.drop || 0, document.body.dataset.state === 'done' && !document.body.dataset.look && innerHeight > innerWidth ? 0.27 : 0, 1 - Math.exp(-rdt * 4)); if (G.drop > 0.002) at = [at[0], at[1] - G.drop * Math.hypot(at[0] - eye[0], at[1] - eye[1], at[2] - eye[2]) * Math.tan(fov / 2) * 2, at[2]];
  const flat = [eye[0] + Math.sin(T * 1.13) * q, Math.max(0.5, eye[1] + Math.sin(T * 0.97 + 2) * q), eye[2] + Math.sin(T * 1.31 + 4) * q * 0.5], e2 = HILL.lift(flat); { const y = HILL.y(at[0], at[2]), k = sim.n('crashed') || G.state === 'fly' ? 1 : 0.45, base = e2[1] - flat[1]; if (k < 1) e2[1] = Math.max(e2[1], flat[1] - 0.4 + HILL.y(eye[0], eye[2] - 7)); at = [at[0], at[1] + base + (y - base) * k, at[2]]; } const d = [at[0] - e2[0], at[1] - e2[1], at[2] - e2[2]], l = Math.hypot(...d);
  c.dir = d.map(x => x / l); c.fov = fov; c.up = [Math.sin(roll), Math.cos(roll), 0]; return { eye: e2, flat, dir: c.dir, up: c.up, fov: fov, at };
}
// Touch camera after the crash. The first gesture takes over from the automatic one, from wherever it is.
function moveCam(kind, a, b) {
  if (document.body.dataset.state === 'done') look(true); if (!sim.n('crashed')) return;
  const c = G.cam; let F = G.free; if (!F) { const t = (c.at || c.tgt).slice(), d = c.eye.map((v, i) => v - t[i]), R = Math.max(3, Math.hypot(...d)); F = G.free = { tgt: t, R, yaw: Math.atan2(d[0], d[2]), pitch: Math.asin(Math.max(-1, Math.min(1, d[1] / R))) }; }
  const k = 1 / Math.min(innerWidth, innerHeight); if (kind === 'orbit') { F.yaw -= a * k * 3.4; F.pitch = Math.max(0.03, Math.min(1.5, F.pitch + b * k * 2.6)); }
  else if (kind === 'zoom') F.R = Math.max(2.6, Math.min(95, F.R * a));
  else { const s = F.R * k * 1.1, sy = Math.sin(F.yaw), cy = Math.cos(F.yaw); F.panned = true; F.tgt = [F.tgt[0] - cy * a * s - sy * b * s, F.tgt[1], F.tgt[2] + sy * a * s - cy * b * s]; const q = sim.hero().p; for (const i of [0, 2]) F.tgt[i] = Math.max(q[i] - 110, Math.min(q[i] + 110, F.tgt[i])); }
}

// Metal on tarmac throws sparks back along the slide; anything on fire sheds embers.
function trail(o, x, y, z, v, dt) {
  const f = sim.f, g = sim.h('deckH') && y > 7.5 ? sim.h('deckH') : 0, h = f[o + BD.h + 1]; if (v > 5 && y - g < h + 0.25 && !BLOOD) { const a = Math.random() < 0.5 ? -1 : 1, w = f[o + BD.h] * 0.7; R3.throw(MOTE.SPARK, Math.min(v, 30) * 26 * dt * (0.5 + Math.random()), [x + f[o + BD.ax] * w * a, g + 0.06, z + f[o + BD.ax + 2] * w * a], [f[o + BD.v] * 0.55, 1.6, f[o + BD.v + 2] * 0.55], 3.4, 0.01, 0.8, 0.3); }
  if ((f[o + BD.fuse] >= 0 || f[o + BD.smolder] > 0) && !BLOOD) R3.throw(MOTE.EMBER, 70 * dt * (0.5 + Math.random()), [x, y + h * 0.6, z], [0, 2.2, 0], 1.6, 0.013, 3.2, 1.1);
}
function skids(rdt) {
  const f = sim.f, u = sim.u; let burning = 0;
  for (let i = 0; i < MAXB; i++) {
    const o = AT.bodies + i * BODY; if (u[o + BD.mode] !== 2) continue; if (f[o + BD.fuse] >= 0 || f[o + BD.smolder] > 0) burning++; if (u[o + BD.kind] === 10) continue; const x = f[o], y = f[o + 1], z = f[o + 2], v = Math.hypot(f[o + BD.v], f[o + BD.v + 2]); trail(o, x, y, z, v, rdt); const dk = sim.h('deckH') && y > 7.5 ? sim.h('deckH') : 0, lx = G.marks[i * 2], lz = G.marks[i * 2 + 1], dx = x - lx, dz = z - lz, L = Math.hypot(dx, dz);
    if (v < 4 || y - dk > f[o + BD.h + 1] + 0.4 || L > 6) { G.marks[i * 2] = x; G.marks[i * 2 + 1] = z; continue; } if (L < 0.8) continue;
    const w = f[o + BD.h] * 0.8, nx = -dz / L * w, nz = dx / L * w; for (const s of [-1, 1]) R3.decal((x + lx) / 2 + nx * s, dk + 0.045, (z + lz) / 2 + nz * s, BLOOD ? 0.34 : 0.13, dx / 2 * (BLOOD ? 1.12 : 1), dz / 2 * (BLOOD ? 1.12 : 1), BLOOD ? 0.9 : 0.42, BLOOD ? 6 : 0); G.marks[i * 2] = x; G.marks[i * 2 + 1] = z;
  } return burning;
}

// What a blast right now would reach. Mirrors World.explode for the player: blast 15 m, 26.6 damage at the centre.
function reach() {
  const f = sim.f, u = sim.u, H = AT.bodies, out = [];
  for (let i = 1; i < MAXB; i++) {
    const o = H + i * BODY; if (!u[o + BD.mode] || u[o + BD.boom] || u[o + BD.kind] === 10) continue;
    const l = Math.max(0.5, Math.hypot(f[o] - f[H], f[o + 1] - f[H + 1], f[o + 2] - f[H + 2])), R = 15 + f[o + BD.h + 2] * 0.6; if (l > R) continue;
    const k = 1 - l / R; out.push({ p: [f[o], f[o + 1], f[o + 2]], r: Math.min(2.6, 0.9 + f[o + BD.h + 2] * 0.35), hit: f[o + BD.fuse] >= 0 || f[o + BD.hp] <= 26.6 * k * k });
  }
  return out;
}
// Marker over the player's car, blast ring, brackets on everything in range, and the button's live count.
function aim() {
  const on = G.state === 'run' && sim.n('crashed'), rdy = on && sim.n('ready'), n0 = v => v.toFixed(0);
  const px = p => { const q = R3.project(p); return q && [q[0] * innerWidth, q[1] * innerHeight, q[2]]; }, set = (id, d) => { if (G['d' + id] !== d) { G['d' + id] = d; $(id).setAttribute('d', d); } };
  let me = '', gone = '', land = '', ring = '', far = '', hit = '', label = '', cls = '';
  if (on) {
    const h = sim.hero(), q = px([h.p[0], h.p[1] + 1.7, h.p[2]]); label = 'Charging';
    if (q) me = `M${Math.max(24, Math.min(innerWidth - 24, q[0])).toFixed(1)} ${Math.max(150, Math.min(innerHeight - 170, q[1] - 6 + Math.sin(G.clock * 6) * 3)).toFixed(1)}l-11 -15h22z`;
    if (rdy && (input.aim || G.nudge)) { // The throw: a dotted arc to where the wreck will come down.
      const [x, z] = G.nudge || [0, 0], V = 16, vx = h.v[0] * 0.25 + x * V, vz = h.v[2] * 0.25 + z * V, vy = Math.max(0, h.v[1]) + 8.5, T = (vy + Math.sqrt(vy * vy + 26 * Math.max(0, h.p[1] - 0.6))) / 13; let pen = 0; for (let i = 0; i <= 18; i++) { const t = i / 18 * T, p = px([h.p[0] + vx * t, Math.max(0.2, h.p[1] + vy * t - 6.5 * t * t), h.p[2] + vz * t]); if (p) gone += (pen ? 'L' : 'M') + n0(p[0]) + ' ' + n0(p[1]); pen = p ? 1 : 0; }
      const lx = h.p[0] + vx * T, lz = h.p[2] + vz * T, P = []; for (let i = 0; i < 24; i++) { const a = i / 24 * 6.2832, p = px([lx + Math.sin(a) * 2.6, 0.12, lz + Math.cos(a) * 2.6]); if (p) P.push(n0(p[0]) + ' ' + n0(p[1])); } if (P.length === 24) land = 'M' + P.join('L') + 'Z';
    }
    if (rdy) {
      const T = reach(), s = innerHeight / (2 * Math.tan(G.cam.fov / 2)), y = sim.h('deckH') && h.p[1] > 7.5 ? sim.h('deckH') + 0.1 : 0.1;
      for (let i = 0, pen = 0; i <= 48; i++) { const a = i / 48 * 2 * Math.PI, p = px([h.p[0] + Math.sin(a) * 15, y, h.p[2] + Math.cos(a) * 15]); if (p) ring += (pen ? 'L' : 'M') + n0(p[0]) + ' ' + n0(p[1]); pen = p ? 1 : 0; }
      G.good = false; for (const t of T) { const p = px(t.p); if (!p) continue; if (!t.hit) { far += `M${n0(p[0])} ${n0(p[1])}h.1`; continue; } const r = Math.max(9, t.r * s / p[2]), k = r * 0.45; let d = ''; for (const [a, b] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) d += `M${n0(p[0] + a * r)} ${n0(p[1] + b * (r - k))}v${n0(b * k)}h${n0(-a * k)}`; hit += d; }
      const good = T.filter(t => t.hit).length >= 2 || T.length >= 7; G.mid = T.length ? [0, 1, 2].map(i => T.reduce((a, t) => a + t.p[i], 0) / T.length) : null; cls = 'ready' + (input.aim ? ' held' : good ? ' now' : ''); label = 'Blow<br>it up'; G.good = good;
    }
  }
  set('aMe', me); set('aArc', gone); set('aLand', land); set('aRing', ring); set('aFar', far); set('aHit', hit); if (label && G.bl !== label) { G.bl = label; $('bl').innerHTML = label; } if ($('breaker').className !== cls) $('breaker').className = cls;
}
function hud(rdt) { aim();
  const total = sim.h('damage') * sim.h('mult'), gap = total - G.shown; if (gap > 1) { G.shown += Math.max(gap * Math.min(1, rdt * 5.5), Math.min(gap, 900 * rdt * 60)); if (G.state === 'run') snd.tick(Math.min(1, G.shown / 1e6)); } else G.shown = total;
  const txt = money(G.shown); if (txt !== G.txt) { G.txt = txt; const s = $('score'); while (s.children.length < txt.length) s.append(document.createElement('span')); while (s.children.length > txt.length) s.lastChild.remove(); for (let i = 0; i < txt.length; i++) { const el = s.children[i]; if (el.textContent !== txt[i]) el.textContent = txt[i]; const c = /\d/.test(txt[i]) ? '' : 'p'; if (el.className !== c) el.className = c; } }
  $('fill').style.transform = `scaleX(${Math.min(1, G.shown / G.goals[2])})`; const m = sim.h('mult'); if (m !== G.m) { G.m = m; $('mult').textContent = m > 1 ? '×' + m : ''; }
  if (G.state === 'run') while (G.got < 3 && total >= G.goals[G.got]) { $('t' + G.got).className = 'on'; G.got++; next$(); call(G.got === 3 && gate(G.level) ? `Road ${G.level + 2} open` : ['First star', 'Second star', 'Third star'][G.got - 1], true); snd.medal(G.got); }
  if (G.state === 'run' && !G.million && G.shown >= 1e6) { G.million = true; call(BLOOD ? '10,000 liters' : '$1,000,000', true); snd.medal(3); }
  const w = G.state === 'run' && !sim.n('crashed') && input.wheel, W$ = $('wheel'); W$.style.opacity = w ? 0.75 : 0; if (w) W$.style.transform = `translate(${w.x}px,${w.y}px) translate(-50%,-50%) rotate(${w.turn * 95}deg)`;
  $('ring').style.strokeDashoffset = 289 * (1 - Math.min(1, sim.n('ready') ? 1 : sim.h('charge') / Math.max(1, sim.h('need')))); $('hud').classList.toggle('crashed', !!sim.n('crashed'));
  for (const p of G.pops) { p.t += rdt; const q = R3.project([p.p[0], p.p[1] + 2 + p.t * 2.2, p.p[2]]); if (!q || q[1] < 0.2 || p.t > 1.25) { p.el.style.opacity = 0; } else { p.el.style.opacity = Math.min(1, (1.25 - p.t) * 3); p.el.style.transform = `translate(${q[0] * innerWidth}px,${q[1] * innerHeight}px) translate(-50%,-50%) scale(${Math.min(1.15, 0.6 + p.t * 5)})`; } } while (G.pops.length && G.pops[0].t > 1.25) G.pops.shift().el.remove();
}

// Quality follows frame time, both ways. Resolution goes first, then effects. A step that did not help is undone (the
// display is capped, not the GPU), and a step up that proved too much is not tried again for a while.
const perf = { t: [], skip: 60, was: null, cap: 0, wait: 0, good: 0, try: 0 };
function pace(ms) {
  if (perf.skip > 0) { perf.skip--; return; } if (document.body.dataset.paused || G.still) return; perf.t.push(ms); if (perf.t.length < 40) return;
  const a = perf.t.sort((x, y) => x - y), mid = a[20], slow = a[33]; perf.t = []; const phone = input.coarse, floor = phone ? 1 : 2, top = phone ? 7 : 7, limit = Math.max(19.5, perf.cap * 1.15);
  if (perf.was) { const w = perf.was; perf.was = null; if (w.up && mid > limit) { R3.res = w.res; R3.tier = w.tier; perf.wait = 40; perf.skip = 10; return; } if (!w.up && w.mid - mid < 1.5 && mid > 28) { R3.res = w.res; R3.tier = w.tier; perf.cap = mid; perf.skip = 10; return; } }
  if (mid > limit) { perf.good = 0; perf.was = { mid, res: R3.res, tier: R3.tier }; if (R3.res > floor + 1) R3.res -= mid > 26 ? 2 : 1; else if (R3.tier > 1) R3.tier--; else if (R3.res > 0) R3.res--; else if (R3.tier > 0) R3.tier--; else perf.was = null; perf.skip = 12; return; }
  perf.wait--; if (slow < limit && ++perf.good > 3 && perf.wait <= 0 && G.state !== 'run') { perf.good = 0; if (R3.tier < (phone ? 3 : 4)) { perf.was = { up: 1, mid, res: R3.res, tier: R3.tier }; R3.tier++; perf.skip = 12; } else if (R3.res < top) { perf.was = { up: 1, mid, res: R3.res, tier: R3.tier }; R3.res++; perf.skip = 12; } }
}
// The accelerator is a finger on the screen. Say so while the car is standing still, then teach steering and slowing down once.
function pedal(gas, rdt) {
  const v = sim.hero().spd; if (G.gas && !gas && v > 18) snd.burst('bandpass', 2100, 1200, 0.45, 0.1, 1, 3); G.gas = gas;
  if (!gas && v < 2) { G.idle += rdt; if (G.idle > 0.25 && !G.nag) { G.nag = 1; hint(input.coarse ? 'Hold the screen to drive' : 'Hold the up arrow to drive'); clearTimeout(G.ht); } return; }
  G.idle = 0; if (gas && G.nag === 1) { G.nag = 2; hint(''); } if (gas) G.held = (G.held || 0) + rdt;
  if (gas && !G.taught && G.held > 0.5 && input.blocked && !input.told) { G.taught = input.told = 1; hint('Pull sideways to steer. To use tilt, open Pause.'); }
  if (gas && !G.taught && G.held > 0.5 && store.get('drives') < 4) { G.taught = 1; hint(input.tilt ? 'Tilt to steer' : input.coarse ? 'Pull left or right to steer' : 'Left and right arrows to steer'); }
  else if (gas && G.taught === 1 && G.held > 3.4) { G.taught = 2; hint(input.coarse ? 'Lift your finger to slow down' : 'Let go to slow down'); }
}
function step(rdt) {
  const held = document.body.dataset.state === 'done' && document.body.dataset.look; G.t += rdt; if (!G.frozen) G.clock = (G.clock || 0) + rdt; G.frozen = held && sim.h('ts') < 0.02; let hold = held ? 16 : 0, steer = 0, push = 0; G.nudge = null; const crashed = sim.n('crashed'); input.frame(rdt, crashed && G.state !== 'title');
  if (G.state === 'title') { steer = Math.sin(G.t * 0.7 + G.seed % 7) * 0.55; if (sim.n('ready')) hold = 2; if (sim.n('done') && G.t > 9) demo(); }
  else if (G.state === 'fly') { hold = 4; if (G.t > 3.3) go(); }
  else if (G.state === 'run') { steer = input.steer; push = input.push; hold = input.aim && !input.blast ? 8 : 0; if (crashed) { const D = G.cam.dir, l = Math.hypot(D[0], D[2]) || 1, fx = D[0] / l, fz = D[2] / l, x = -fz * steer + fx * push, z = fx * steer + fz * push; steer = x; push = -z; G.nudge = Math.hypot(x, z) > 0.12 ? [x, z] : null; } if (input.blast) { hold = 2; input.aim = null; } if (sim.n('ready') && G.calmT > 0) { hold |= 1; G.calmT -= rdt; } } input.blast = false;
  const dt = G.frozen ? 0 : rdt * (sim.n('crashed') ? sim.h('ts') : 1); if (G.state === 'title' || input.gas) hold |= 32; const gas = input.gas; if (G.state === 'run' && !crashed) pedal(gas, rdt); sim.tick(rdt, steer, push, hold); onEvents(G.state !== 'title'); const h = sim.hero(); if (!crashed && sim.n('crashed')) crowd.shock(h.p, 1, true); crowd.update(Math.min(0.05, rdt * (G.frozen ? 0 : sim.h('ts'))), h, sim.n('crashed')); const burning = skids(dt), cam = camera(rdt);
  { let v = 0; if (G.state === 'run' && sim.units().inbound) for (let i = 1; i < MAXB; i++) { const o = AT.bodies + i * BODY; if (sim.f[o + BD.seed] >= 2 && sim.u[o + BD.mode] === 1) v = Math.max(v, 1 - Math.hypot(sim.f[o] - h.p[0], sim.f[o + 2] - h.p[2]) / 170, 0.05); } snd.siren(v); }
  snd.frame(h.spd, G.state === 'run' && !sim.n('crashed'), sim.h('ts'), G.state === 'title' ? 0 : burning, gas); sim.present(cam.flat, cam.dir); R3.settle(rdt * (sim.n('crashed') ? sim.h('ts') : 1));
  const was = G.last || cam.eye, still = G.frozen && Math.hypot(cam.eye[0] - was[0], cam.eye[1] - was[1], cam.eye[2] - was[2]) < 0.004 && G.lastDir && Math.hypot(...cam.dir.map((v, i) => v - G.lastDir[i])) < 0.0004; if (!still) { G.last = cam.eye; G.lastDir = cam.dir; } else { cam.eye = G.last; cam.dir = G.lastDir; } G.still = still;
  const wide = sim.n('crashed') || G.state === 'fly', fo = G.free ? G.free.tgt : sim.n('crashed') ? G.cam.tgt : [cam.flat[0] + cam.dir[0] * 25, sim.h('deckH') && cam.flat[1] > 8 ? 8 : 0, cam.flat[2] + cam.dir[2] * 25];
  const see = G.free || sim.n('crashed') ? (G.free ? G.free.tgt : h.p) : h.p, hp = HILL.lift(see);
  R3.draw(cam, G.sky, HILL.lift(fo), { time: G.clock, dt, still, shift: (G.shift = lerp(G.shift || 0, innerWidth > innerHeight * 1.2 && /title|done/.test(document.body.dataset.state) ? 0.42 : 0, 0.08)), shadowR: G.free ? Math.max(24, Math.min(80, G.free.R * 1.5)) : wide ? 36 : 30, hero: [hp[0], hp[1] + 0.3, hp[2], sim.n('crashed') ? (G.state === 'title' ? 0.5 : 0.93) : 0], cut: !sim.n('crashed') ? 0 : G.free && G.state === 'done' ? 0.5 : 1, blur: calm ? 0 : G.blur, flash: calm ? G.flash * 0.3 : G.flash, slow: sim.n('crashed') && G.state !== 'done' ? Math.max(0, Math.min(1, (0.75 - sim.h('ts')) * 1.6)) : 0 }); hud(rdt);
}
let last = 0;
function loop(now) {
  requestAnimationFrame(loop); const ms = now - last; last = now; if (ms > 400) { perf.skip = 8; return; } if (document.body.dataset.paused) return; pace(ms); R3.resize(); step(Math.min(0.05, ms / 1000));
}

const HOW = 'Hold the screen to drive, lift to slow down. Tilt or pull sideways to steer.';
async function boot() {
  const go$ = $('start'); go$.disabled = true; assets.onstep = f => { go$.textContent = `Loading ${Math.round(f * 100)}%`; };
  try { if (input.coarse) { R3.tier = 3; R3.res = 4; } if (document.fonts) for (const f of ['italic 900 40px Archivo', '900 40px Overpass', '40px Pacifico', '40px "Bebas Neue"', '40px Righteous', '40px "Abril Fatface"']) document.fonts.load(f).catch(() => {}); await Promise.all([sim.load(WASM_B64), assets.load()]); go$.textContent = 'Building the city'; await new Promise(r => setTimeout(r, 30)); await R3.init($('view')); await R3.tiles(); } catch (e) { $('oops').textContent = 'The game could not start: ' + e.message; $('oops').hidden = false; go$.textContent = 'Did not load'; return; }
  const start = () => { snd.start(); play(saves.frontier()); }, again = () => { snd.start(); play(G.level, true); }; saves.load(); saves.onchange = () => { if (/title/.test(G.state) || document.body.dataset.menu) ladder(); };
  input.init($('view')); input.oncam = moveCam; input.ontap = () => { snd.start(); if (G.state === 'fly' && G.t > 0.4) go(); }; input.ontilt = () => { $('tilt').lastChild.textContent = 'On'; $('tilt').disabled = true; $('tiltHelp').hidden = true; input.blocked = false; $('how').textContent = HOW; if (G.state === 'run' && !sim.n('crashed')) hint('Tilt to steer'); };
  input.onkey = k => { if (k === 'KeyM') $('mute').click(); else if (document.body.dataset.paused) { if (k === 'Escape' || k === 'KeyP') pause(false); } else if (document.body.dataset.menu) { if (k === 'Escape') menu(false); } else if (k === 'Escape' && document.body.dataset.look) look(false); else if ((k === 'Escape' || k === 'KeyP') && G.state === 'run') pause(true); else if (G.state === 'title' && /Enter|Space/.test(k)) start(); else if (G.state === 'fly') go(); else if (document.body.dataset.state === 'done' && /Enter|Space/.test(k)) $('next').click(); else if (k === 'KeyR' && G.state !== 'title') again(); };
  const full = () => { if (input.coarse && document.documentElement.requestFullscreen) document.documentElement.requestFullscreen().catch(() => {}); };
  $('start').onclick = async () => { snd.start(); if (!input.perms) full(); if (input.coarse && !input.tilt) { const ok = input.askTilt(); await Promise.race([ok, new Promise(r => setTimeout(r, 12000))]); } if (input.perms) full(); start(); };
  $('tilt').onclick = async () => { snd.start(); $('tilt').lastChild.textContent = 'Asking'; if (await input.askTilt()) return; $('tilt').lastChild.textContent = 'Blocked'; $('tiltSay').textContent = ''; $('tiltHelp').hidden = false; };
  $('tiltAsk').onclick = async () => { $('tiltSay').textContent = ''; if (!await input.askTilt()) $('tiltSay').textContent = 'Still blocked. Follow the steps above first.'; }; $('tiltClose').onclick = () => { $('tiltHelp').hidden = true; };
  $('tiltHelp').dataset.ios = !!(window.DeviceOrientationEvent && DeviceOrientationEvent.requestPermission && /iPhone|iPad|iPod|Macintosh/.test(navigator.userAgent));
  $('grab').onclick = () => look(true); $('back').onclick = () => look(false); $('pauseBtn').onclick = () => pause(true); $('resume').onclick = $('grab2').onclick = $('shade').onclick = () => pause(false); $('restart').onclick = () => { pause(false); again(); };
  $('credBtn').onclick = () => { $('credits').hidden = false; }; $('credClose').onclick = () => { $('credits').hidden = true; };
  $('next').onclick = $('next2').onclick = () => { snd.start(); G.primary(); }; $('again').onclick = again; $('levels').onclick = $('levels2').onclick = () => menu(true); $('levels3').onclick = () => { menu(true); }; $('lvClose').onclick = () => menu(false); $('mute').onclick = () => { snd.mute(snd.on); $('mute').lastChild.textContent = snd.on ? 'On' : 'Off'; $('mute').setAttribute('aria-pressed', !snd.on); };
  gore(!!store.get('blood')); $('blood').onclick = $('blood2').onclick = () => gore(!BLOOD);
  input.trigger($('breaker'));
  $('how').textContent = input.coarse ? HOW : 'Hold the up arrow to drive, let go to slow down. Left and right steer. Space blows up your car.'; $('tilt').hidden = !input.coarse; addEventListener('visibilitychange', () => { if (document.hidden) pause(true); });
  if (window.claude && window.claude.use) window.claude.use('permissions').then(p => { input.perms = p; }).catch(() => {});
  if (document.fonts) { try { await Promise.race([Promise.all(['italic 900 40px Archivo', '900 40px Overpass', '40px Pacifico', '40px "Bebas Neue"', '40px Righteous', '40px "Abril Fatface"'].map(f => document.fonts.load(f))), new Promise(r => setTimeout(r, 1500))]); } catch { /* fallback face */ } }
  demo(); go$.disabled = false; document.body.dataset.ready = 1; ladder(); if (!window.PILEUP_TEST) requestAnimationFrame(t => { last = t; requestAnimationFrame(loop); });
}
