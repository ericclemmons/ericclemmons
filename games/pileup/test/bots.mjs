// Headless playtest: bots over many random roads. node test/bots.mjs [runs]
import { boot, town, run } from './play.mjs';
const N = +(process.argv[2] || 60), kit = boot(), names = ['junction', 'overpass', 'freeway'];
for (let scene = 0; scene < 3; scene++) {
  const rows = []; for (let r = 0; r < N; r++) { const seed = 1000 + r * 7919; rows.push(run(kit, seed, scene, 0, town(kit, seed, scene, 0), r)); }
  const q = k => { const a = rows.map(x => +x[k]).sort((a, b) => a - b); return [0.1, 0.5, 0.9, 1].map(p => Math.round(a[Math.min(a.length - 1, Math.floor(p * a.length))])).join('/'); };
  console.log(names[scene].padEnd(9), 'p10/50/90/max total', q('total'), '| property', q('property'), '| wrecks', q('wrecks'), '| booms', q('booms'), '| secs', q('secs'), '| miss', rows.filter(x => x.missed).length, 'nan', rows.filter(x => x.bad).length, '>=1M', rows.filter(x => x.total >= 1e6).length);
}
