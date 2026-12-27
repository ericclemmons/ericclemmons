// Pick a layout per road: try seeds that keep the road's scenery and name style, play each with the bot that aims, print the spread.
// node test/seeds.mjs [seeds] [runs] [road] [skip]
import os from 'os'; import { Worker, isMainThread, parentPort, workerData } from 'worker_threads'; import { fileURLToPath } from 'url'; import { boot, town, run } from './play.mjs';
const S = +(process.argv[2] || 14), N = +(process.argv[3] || 60), ROAD = +(process.argv[4] || 0), SKIP = +(process.argv[5] || 0);
if (isMainThread) {
  const jobs = boot().LEVELS.flatMap((L, i) => Array.from({ length: S }, (_, k) => ({ i, q: [L.scene, L.mix], seed: L.seed + (k + SKIP) * 8 }))).filter(j => !ROAD || j.i === ROAD - 1), out = []; let live = 0;
  for (let w = 0; w < os.cpus().length - 2; w++) { live++; const k = new Worker(fileURLToPath(import.meta.url), { workerData: { N } }); const next = () => jobs.length ? k.postMessage(jobs.shift()) : (k.terminate(), --live || done()); k.on('message', m => { out.push(m); next(); }); next(); }
  function done() { out.sort((a, b) => a.i - b.i || b.p[1] - a.p[1]); for (const o of out) console.log(String(o.i + 1).padStart(2), o.seed, 'p10/25/50/75/90', o.p.map(v => Math.round(v / 1000)).join(' '), 'missed', o.missed, 'straight', Math.round(o.straight / 1000), 'secs', o.secs, 'units', o.units, 'blasts', o.blasts); }
} else {
  const kit = boot();
  parentPort.on('message', j => { const T = town(kit, j.seed, ...j.q), R = Array.from({ length: workerData.N }, (_, r) => run(kit, j.seed, ...j.q, T, r, true)), a = R.map(x => x.total).sort((x, y) => x - y), mid = k => R.map(x => x[k]).sort((x, y) => x - y)[R.length >> 1];
    const { sim, HDR } = kit; sim.init(j.seed, ...j.q); sim.town(...T); for (let n = 0; n < 900 && !sim.n('crashed') && !sim.n('done'); n++) { sim.tick(1 / 60, 0, 0, 32); sim.u[HDR.nEv] = 0; }
    parentPort.postMessage({ ...j, p: [0.1, 0.25, 0.5, 0.75, 0.9].map(q => a[Math.floor(q * a.length)]), missed: R.filter(x => x.missed).length, straight: sim.n('crashed') * 1000, secs: mid('secs').toFixed(0), units: mid('arrived'), blasts: mid('blasts') }); });
}
