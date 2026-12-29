// Headless playtest: bots over many random roads, split across threads. node test/bots.mjs [runs] [scene]
// Every run is seeded, so the numbers do not depend on how the work was split. PILEUP_WASM picks another build.
import os from 'os';
import { Worker, isMainThread, parentPort, workerData } from 'worker_threads';
import { boot, town, run } from './play.mjs';
const names = ['junction', 'overpass', 'freeway'];
if (!isMainThread) {
  const kit = boot(); parentPort.on('message', job => { if (!job) return parentPort.close(); const [scene, r] = job, seed = 1000 + r * 7919; parentPort.postMessage({ scene, r, row: run(kit, seed, scene, 0, town(kit, seed, scene, 0), r) }); }); parentPort.postMessage(null);
} else {
  const N = +(process.argv[2] || 60), scenes = process.argv[3] ? [+process.argv[3]] : [0, 1, 2], jobs = scenes.flatMap(s => Array.from({ length: N }, (_, r) => [s, r])), rows = [[], [], []];
  await Promise.all(Array.from({ length: Math.min(jobs.length, Math.max(1, os.availableParallelism() - 3)) }, () => new Promise((ok, no) => { const w = new Worker(new URL(import.meta.url), { workerData }); w.on('error', no); w.on('exit', ok); w.on('message', m => { if (m) rows[m.scene][m.r] = m.row; w.postMessage(jobs.shift() || null); }); })));
  for (const scene of scenes) {
    const R = rows[scene], q = k => { const a = R.map(x => +x[k]).sort((a, b) => a - b); return [0.1, 0.5, 0.9, 1].map(p => Math.round(a[Math.min(a.length - 1, Math.floor(p * a.length))])).join('/'); };
    console.log(names[scene].padEnd(9), 'p10/50/90/max total', q('total'), '| property', q('property'), '| wrecks', q('wrecks'), '| booms', q('booms'), '| secs', q('secs'), '| miss', R.filter(x => x.missed).length, 'nan', R.filter(x => x.bad).length, '>=1M', R.filter(x => x.total >= 1e6).length);
  }
}
