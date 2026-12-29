// One bot run: weave towards the crash, then throw the wreck somewhere whenever the blast is ready.
// `town` gives the simulation the lamps, trees and buildings that the page would.
import fs from 'fs';
const src = f => fs.readFileSync(new URL('../game/src/' + f, import.meta.url), 'utf8');
export function boot() {
  const e = new WebAssembly.Instance(new WebAssembly.Module(fs.readFileSync(process.env.PILEUP_WASM || new URL('../game/pileup.wasm', import.meta.url))), {}).exports; e.__wasm_call_ctors?.(); const size = e.pl_size() >>> 0, p = e.blood_alloc(size, 16) >>> 0;
  const kit = new Function(['layout', 'sim', 'hill', 'mesh', 'world', 'city', 'blocks', 'district', 'levels'].map(f => src(f + '.js')).join('\n') + '\nreturn { sim, HDR, AT, BD, BODY, MAXB, LEVELS, buildWorld };')();
  Object.assign(kit.sim, { e, size, ptr: p, f: new Float32Array(e.memory.buffer, p, size / 4), u: new Uint32Array(e.memory.buffer, p, size / 4) }); return kit;
}
export function town(kit, seed, scene, mix, night = 0.5) {
  const { sim, AT } = kit; sim.init(seed, scene, mix); const s = [], f = sim.f; for (let i = 0; i < sim.n('nSolid'); i++) { const o = AT.solids + i * 8; s.push({ c: [f[o], f[o + 1], f[o + 2]], h: [f[o + 3], f[o + 4], f[o + 5]], k: sim.u[o + 6] }); } const W = kit.buildWorld(scene, seed, s, night); return [W.posts, W.blds];
}
// With `keen` it plays like someone paying attention: it steers at the most valuable thing ahead and throws the wreck
// at the richest nearby cluster, with a person's delay and a rough aim.
const noise = n => { const v = Math.sin(n * 127.1 + 311.7) * 43758.5453; return v - Math.floor(v); };
function rich(kit, x, z) {
  const { sim, AT, BD, BODY, MAXB } = kit, f = sim.f, u = sim.u, out = []; for (let i = 1; i < MAXB; i++) { const o = AT.bodies + i * BODY; if (!u[o + BD.mode] || !(f[o + BD.value] > 0) || u[o + BD.burnt]) continue; const dx = f[o] - x, dz = f[o + 2] - z; out.push([dx, dz, Math.hypot(dx, dz), f[o + BD.value], f[o + BD.v], f[o + BD.v + 2]]); } return out;
}
export function keen(kit, k, r) {
  const h = kit.sim.hero(), L = rich(kit, h.p[0], h.p[2]); let best = 0, dir = noise(r) * 6.28;
  for (let a = 0; a < 6.28; a += 0.2) { const c = Math.sin(a), d = -Math.cos(a); let v = 0; for (const [x, z, l, val] of L) if (l > 3 && l < 38) { const q = (x * c + z * d) / l; if (q > 0.8) v += val * (q - 0.8) * 5 * (1 - l / 44); } if (v > best) { best = v; dir = a; } }
  return dir + (noise(r * 3.1 + k) - 0.5) * 0.9;
}
export function run(kit, seed, scene, mix, T, r, smart = false) {
  const { sim, HDR } = kit; sim.init(seed, scene, mix); sim.town(...T); const aim = Math.sin(r * 12.9 + 1), u = sim.u; let n = 0, k = 0, wait = 0, bad = false, arrived = 0, first = 0; const lag = 10 + 30 * noise(r + 5), pick = noise(r + 9);
  while (!sim.n('done') && n++ < 6000) {
    let s = 0, q = 0, hold = 0;
    if (smart && !sim.n('crashed')) { const h = sim.hero(); let top = 0; s = aim * 0.5 * Math.sin(n / 50 + r); for (const [x, z, l, val, vx] of rich(kit, h.p[0], h.p[2])) if (z < -6 && z > -70) { const t = -z / 30, off = (x + vx * t) / -z, v = val * (Math.abs(off) < 0.3 ? 1 : 0) * (0.5 + noise(val + pick * 7)); if (v > top) { top = v; s = Math.max(-1, Math.min(1, off * 5)); } } }
    else if (smart && sim.n('ready') && ++wait > lag) { const a = keen(kit, k++, r); s = Math.sin(a); q = Math.cos(a); hold = 2; wait = 0; }
    else if (smart) s = 0; else if (!sim.n('crashed')) s = Math.max(-1, Math.min(1, aim * Math.sin(n / 50 + r))); else if (sim.n('ready') && ++wait > 20) { const a = r * 2.4 + k++ * 1.9; s = Math.sin(a); q = Math.cos(a); hold = 2; wait = 0; }
    sim.tick(1 / 60, s, q, hold | 32); for (let i = 0; i < u[HDR.nEv]; i++) if (u[kit.AT.ev + i * 6] === 13 && kit.sim.f[kit.AT.ev + i * 6 + 5] > 0) { arrived++; first ||= sim.h('since'); } u[HDR.nEv] = 0; if (!Number.isFinite(sim.h('damage'))) { bad = true; break; }
  }
  return { total: sim.h('damage') * sim.h('mult'), mult: sim.h('mult'), wrecks: sim.n('wrecks'), booms: sim.n('booms'), blasts: k, secs: n / 60, property: sim.property, snapped: sim.snapped, missed: sim.n('missed'), bad, arrived, first, units: sim.units() };
}
