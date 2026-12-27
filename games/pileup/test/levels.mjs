// Star calibration: many bot runs per candidate seed. node test/levels.mjs [seedsPerSpec] [runs]
// node test/levels.mjs ladder [runs] checks the shipped roads: the share of bot runs that reach each star. Add `keen` for the bot that aims.
import os from 'os'; import { Worker, isMainThread, parentPort, workerData } from 'worker_threads'; import { fileURLToPath } from 'url'; import { boot, town, run } from './play.mjs';
const SPECS = [[0, 1], [2, 1], [1, 1], [0, 0], [2, 0], [1, 0], [0, 3], [2, 3], [1, 4], [0, 4], [2, 4], [1, 2], [0, 2], [2, 2], [1, 3]];
const LAD = process.argv[2] === 'ladder', S = +(process.argv[2] || 8), N = +(process.argv[3] || 60), KEEN = process.argv[4] === 'keen';
if (isMainThread) {
  const roads = LAD ? boot().LEVELS : [];
  const jobs = LAD ? roads.map((L, i) => ({ i, q: [L.scene, L.mix], seed: L.seed })) : SPECS.flatMap((q, i) => Array.from({ length: S }, (_, k) => ({ i, q, seed: 1000 * (i + 1) + k * 37 + 5 }))), out = []; let live = 0;
  const W = Math.max(1, os.cpus().length - 2); for (let w = 0; w < W; w++) { live++; const k = new Worker(fileURLToPath(import.meta.url), { workerData: { N, KEEN } }); const next = () => jobs.length ? k.postMessage(jobs.shift()) : (k.terminate(), --live || done()); k.on('message', m => { out.push(m); next(); }); next(); }
  function done() { out.sort((a, b) => a.i - b.i || a.p[2] - b.p[2]); for (const o of out) console.log('15/50/75', [.15, .5, .75].map(q => Math.round(o.a[Math.floor(q * o.a.length)] / 1000)).join(' '), '|', String(o.i + 1).padStart(2), o.q.join('/'), o.seed, 'p10/30/50/60/70/80/88/95', o.p.map(v => Math.round(v / 1000)).join(' '), '| property', Math.round(o.prop / 1000), 'posts', o.posts, 'blasts', o.blasts, 'secs', o.secs, o.bad ? 'NAN ' + o.bad : '', LAD ? '| stars ' + roads[o.i].goals.map(g => Math.round(o.a.filter(v => v >= g).length / o.a.length * 100) + '%').join(' ') : ''); }
} else {
  const kit = boot();
  parentPort.on('message', j => { const T = town(kit, j.seed, ...j.q), R = Array.from({ length: workerData.N }, (_, r) => run(kit, j.seed, ...j.q, T, r, workerData.KEEN)), a = R.map(x => x.total).sort((x, y) => x - y), mid = k => R.map(x => x[k]).sort((x, y) => x - y)[R.length >> 1]; parentPort.postMessage({ ...j, a, p: [0.1, 0.3, 0.5, 0.6, 0.7, 0.8, 0.88, 0.95].map(q => a[Math.floor(q * a.length)]), prop: mid('property'), posts: mid('snapped'), blasts: mid('blasts'), secs: mid('secs').toFixed(0), bad: R.filter(x => x.bad).length }); });
}
