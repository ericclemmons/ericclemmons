// The road ladder and saved progress. Star targets come from bot runs (test/levels.mjs).
// scene, seed, traffic mix, sky, damage needed for 1, 2 and 3 stars, what is different here
const K = 1000, LEVELS = [
  [0, 2332, 1, 0, 550 * K, 850 * K, 1050 * K, 'Light traffic'], [2, 2238, 1, 2, 550 * K, 800 * K, 975 * K, 'Light traffic'], [1, 3074, 1, 1, 650 * K, 1050 * K, 1350 * K, 'Mind the gap'],
  [0, 4291, 0, 0, 800 * K, 1075 * K, 1400 * K, 'Morning commute'], [2, 5148, 0, 1, 800 * K, 1250 * K, 1600 * K, 'Full lanes'], [1, 6066, 0, 2, 800 * K, 1200 * K, 1800 * K, 'Full lanes'],
  [0, 7029, 3, 0, 750 * K, 925 * K, 1100 * K, 'Bus day'], [2, 9127, 3, 1, 650 * K, 1075 * K, 1350 * K, 'Bus day'], [1, 9272, 4, 2, 1300 * K, 1850 * K, 2400 * K, 'Truck route'],
  [0, 10291, 4, 0, 1100 * K, 1450 * K, 2150 * K, 'Truck route'], [2, 11151, 4, 1, 900 * K, 1400 * K, 1700 * K, 'Truck route'], [1, 12312, 2, 0, 1700 * K, 2400 * K, 4000 * K, 'Tanker convoy'],
  [0, 13230, 2, 1, 2000 * K, 2500 * K, 2900 * K, 'Tanker convoy'], [1, 12201, 2, 2, 1600 * K, 2900 * K, 3900 * K, 'Tanker convoy'], [2, 14227, 2, 0, 1700 * K, 3000 * K, 3350 * K, 'The big one'],
].map(([scene, seed, mix, sky, a, b, c, twist]) => ({ scene, seed, mix, sky, goals: [a, b, c], twist }));
const RANDOM_AFTER = 3, starsFor = (goals, total) => goals.filter(g => total >= g).length;
// Kept in the browser at once, and in the viewer's own private record when the host offers one, so stars follow them between devices.
const saves = {
  s: LEVELS.map(() => 0), b: LEVELS.map(() => 0), onchange: null, ref: null, busy: false, dirty: false,
  merge(d) { let up = false; for (const k of ['s', 'b']) if (d && Array.isArray(d[k])) d[k].slice(0, LEVELS.length).forEach((v, i) => { v = Number(v) || 0; if (v > this[k][i]) { this[k][i] = v; up = true; } }); this.b.forEach((v, i) => { this.s[i] = Math.max(this.s[i], starsFor(LEVELS[i].goals, v)); }); return up; },
  // Three stars on a road open the next one. A road that already has a score stays open.
  open(i) { return i === 0 || this.s[i - 1] > 2 || this.b[i] > 0; },
  frontier() { for (let i = 0; i < LEVELS.length; i++) if (this.s[i] < 3) return i; return LEVELS.length - 1; },
  total() { return this.s.reduce((a, b) => a + b, 0); },
  load() { try { this.merge(JSON.parse(localStorage.getItem('pileup.roads') || 'null')); } catch { /* private mode */ } this.cloud(); },
  record(i, total) { const n = starsFor(LEVELS[i].goals, total), was = this.s[i]; if (this.merge({ s: this.s.map((v, k) => k === i ? n : v), b: this.b.map((v, k) => k === i ? total : v) })) this.put(); return { n, was, first: was < 3 && n > 2 }; },
  put() { const d = { s: this.s, b: this.b }; try { localStorage.setItem('pileup.roads', JSON.stringify(d)); } catch { /* private mode */ } this.push(); },
  async push() { if (!this.ref) return; this.dirty = true; if (this.busy) return; this.busy = true; while (this.dirty) { this.dirty = false; try { await this.ref.set({ s: [...this.s], b: [...this.b] }); } catch { break; } } this.busy = false; },
  async cloud() {
    try { if (!window.claude || !window.claude.use) return; const [db, user] = await Promise.all([window.claude.use('db'), window.claude.use('user')]); if (!db || !user) return; const id = await user.id(); if (!id) return;
      const ref = db.doc(`data/users/${id}/roads`), snap = await ref.get(), d = snap.exists ? snap.data() : null, up = d ? this.merge(d) : false; this.ref = ref; if (up) { this.put(); this.onchange && this.onchange(); } else if (this.total() && (!d || LEVELS.some((_, i) => this.s[i] > (d.s?.[i] || 0) || this.b[i] > (d.b?.[i] || 0)))) this.push(); } catch { /* signed out: the browser copy still works */ }
  },
};
