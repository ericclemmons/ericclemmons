// People on the pavements. They live only on this side: the simulation never sees them, they are worth nothing, and nobody gets hurt.
// They stroll until something goes wrong, then duck, run, dive clear, and film it from a safe distance.
// One body mesh, posed by 16 joint angles per person: hips, knees | shoulders, elbows | arm roll, lean, twist | head, fall, height.
const FOLK = { SKIN: 0, HAIR: 1, TOP: 2, BOTTOM: 3, SHOE: 4, BAG: 5, PHONE: 6, LONG: 1, CAP: 2, SKIRT: 4, PACK: 8, TOTE: 16, SHORTS: 32, SLEEVE: 64, FEM: 128, HOLD: 256 };
// Vertex: position, normal, slot, limb (0 trunk, 1 head, 2-3 arms, 4-5 legs), the flag that must be set for it to show.
function bodyMesh(S) {
  const V = [], I = [], F = FOLK, lerp = (a, b, t) => a + (b - a) * t;
  // Closed rings of points joined into a smooth skin.
  const skin = (g, slot, limb, req = 0) => {
    const at = V.length / 9, n = g[0].length, m = g.length, P = (i, k) => g[Math.max(0, Math.min(m - 1, i))][(k + n) % n], mid = g.map(r => r.reduce((s, p) => s.map((v, i) => v + p[i] / n), [0, 0, 0]));
    for (let i = 0; i < m; i++) for (let k = 0; k < n; k++) { const p = P(i, k), a = P(i, k + 1).map((v, j) => v - P(i, k - 1)[j]), b = P(i + 1, k).map((v, j) => v - P(i - 1, k)[j]); let N = [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]], l = Math.hypot(...N); const o = p.map((v, j) => v - mid[i][j]); if (l < 1e-9) { N = i ? [0, p[1] - mid[Math.max(0, i - 1)][1], p[2] - mid[Math.max(0, i - 1)][2]] : [0, p[1] - mid[1][1], p[2] - mid[1][2]]; l = Math.hypot(...N) || 1; } if (N[0] * o[0] + N[1] * o[1] + N[2] * o[2] < 0) l = -l; V.push(...p, N[0] / l, N[1] / l, N[2] / l, slot, limb, req); }
    for (let i = 0; i + 1 < m; i++) for (let k = 0; k < n; k++) { const q = (k + 1) % n, a = at + i * n + k, b = at + i * n + q, c = a + n, d = b + n; I.push(a, b, d, a, d, c); }
  };
  const oval = (x, y, z, rx, rz, n) => Array.from({ length: n }, (_, k) => { const a = k / n * 6.28319; return [x + Math.sin(a) * rx, y, z - Math.cos(a) * rz]; });
  const tube = (R, n, slot, limb, req) => skin(R.map(r => oval(...r, n)), slot, limb, req), box = (x, y, z, hx, hy, hz, slot, limb, req) => tube([[x, y - hy, z, hx * 0.8, hz * 0.8], [x, y - hy * 0.86, z, hx, hz], [x, y + hy * 0.86, z, hx, hz], [x, y + hy, z, hx * 0.8, hz * 0.8]], S ? 8 : 4, slot, limb, req), n = S ? 12 : 6, m = S ? 8 : 5, thin = a => S ? a : a.filter((_, i) => i % 2 === 0 || i === a.length - 1);
  // Trunk, hem over the trousers, neck.
  tube(thin([[0, 0.8, 0, 0.09, 0.08], [0, 0.85, 0.005, 0.145, 0.108], [0, 0.92, 0.008, 0.148, 0.108], [0, 0.96, 0, 0.1, 0.07]]), n, F.BOTTOM, 0);
  tube(thin([[0, 0.875, 0.01, 0.17, 0.13], [0, 0.95, 0.006, 0.163, 0.12], [0, 1.06, 0, 0.143, 0.104], [0, 1.18, -0.006, 0.156, 0.116], [0, 1.3, -0.01, 0.174, 0.126], [0, 1.38, 0.002, 0.18, 0.112], [0, 1.43, 0.012, 0.155, 0.09], [0, 1.468, 0.017, 0.1, 0.074], [0, 1.488, 0.016, 0.068, 0.066]]), n, F.TOP, 0);
  tube([[0, 1.45, 0.018, 0.07, 0.066], [0, 1.5, 0.014, 0.057, 0.059], [0, 1.54, 0.008, 0.054, 0.057], [0, 1.6, 0.004, 0.054, 0.06]], S ? 10 : 5, F.SKIN, 0);
  // Head: [height, half width, front, back].
  const HP = [[1.54, 0.024, -0.074, -0.03], [1.551, 0.043, -0.089, 0], [1.576, 0.06, -0.094, 0.044], [1.607, 0.069, -0.093, 0.074], [1.645, 0.0755, -0.091, 0.092], [1.687, 0.079, -0.093, 0.102], [1.73, 0.078, -0.089, 0.1], [1.765, 0.067, -0.072, 0.084], [1.789, 0.043, -0.043, 0.054], [1.798, 0.006, 0, 0.01]];
  const hr = y => { let i = 0; while (i < HP.length - 2 && HP[i + 1][0] < y) i++; const a = HP[i], b = HP[i + 1], t = Math.max(0, Math.min(1, (y - a[0]) / (b[0] - a[0]))); return [lerp(a[1], b[1], t), lerp(a[2], b[2], t), lerp(a[3], b[3], t)]; };
  const onHead = (a, y, g) => { const [w, f, b] = hr(y), c = (f + b) / 2, r = (b - f) / 2; return [Math.sin(a) * (w + g), y, c - Math.cos(a) * (r + g)]; };
  skin(thin(HP).map(h => Array.from({ length: n }, (_, k) => onHead(k / n * 6.28319, h[0], 0))), F.SKIN, 1);
  if (S) { tube([[0, 1.672, -0.09, 0.006, 0.006], [0, 1.645, -0.099, 0.01, 0.012], [0, 1.632, -0.1, 0.014, 0.014], [0, 1.624, -0.092, 0.008, 0.008]], 6, F.SKIN, 1); for (const s of [-1, 1]) tube([[s * 0.075, 1.625, 0.006, 0.004, 0.008], [s * 0.081, 1.65, 0.008, 0.007, 0.016], [s * 0.083, 1.675, 0.01, 0.006, 0.018], [s * 0.076, 1.69, 0.01, 0.003, 0.008]], 6, F.SKIN, 1); }
  // Hair and hat are shells over the skull whose lower edge changes on the way round.
  const shell = (edge, g, slot, req, rows = S ? 5 : 3) => skin(Array.from({ length: rows }, (_, i) => Array.from({ length: n }, (_, k) => { const a = k / n * 6.28319, back = 0.5 - 0.5 * Math.cos(a), t = i / (rows - 1), y0 = edge(back), y = lerp(y0, 1.798, 1 - (1 - t) ** 1.7); const p = onHead(a, Math.max(1.6, y), g * (i ? 1 : 0.35)); p[1] = y + g * t * 0.9; if (i === rows - 1) { p[0] *= 0.1; p[2] = lerp(p[2], 0.005, 0.9); } return p; })), slot, 1, req);
  shell(b => b < 0.16 ? 1.757 - b * 0.12 : b < 0.3 ? 1.738 - (b - 0.16) * 0.38 : b < 0.5 ? 1.685 - (b - 0.3) * 0.24 : 1.637 - (b - 0.5) * 0.12, 0.016, F.HAIR, 0); shell(b => b < 0.13 ? 1.76 - b * 0.1 : b < 0.3 ? 1.747 - (b - 0.13) * 0.86 : 1.6 - (b - 0.3) * 0.24, 0.024, F.HAIR, F.LONG);
  shell(b => 1.728 - b * 0.03, 0.022, F.BAG, F.CAP, 4); skin([0, 1, 2].map(i => Array.from({ length: S ? 8 : 5 }, (_, k, q = S ? 8 : 5) => { const a = k / q * 6.28319; return [Math.sin(a) * (0.07 - i * 0.004), 1.725 + (i - 1) * 0.005, -0.12 - Math.cos(a) * (0.066 - i * 0.004)]; })), F.BAG, 1, F.CAP);
  for (const s of [-1, 1]) {
    const L = s < 0 ? 2 : 3, G = s < 0 ? 4 : 5, x = s * 0.2, h = s * 0.088;
    tube(thin([[s * 0.165, 1.45, 0.008, 0.03, 0.04], [s * 0.188, 1.435, 0.006, 0.052, 0.058], [x, 1.38, 0.004, 0.056, 0.062], [x, 1.28, 0, 0.048, 0.054], [x, 1.18, 0, 0.043, 0.047], [x, 1.12, 0, 0.041, 0.044], [x, 1.02, 0, 0.037, 0.04], [x, 0.9, 0, 0.029, 0.031]]), m, F.TOP, L);
    if (S) { tube([[x, 0.915, 0, 0.026, 0.027], [x, 0.885, -0.002, 0.022, 0.034], [x, 0.85, -0.006, 0.018, 0.042], [x, 0.81, -0.01, 0.015, 0.038], [x, 0.765, -0.008, 0.012, 0.028], [x, 0.74, -0.006, 0.004, 0.01]], m, F.SKIN, L); tube([[x - s * 0.004, 0.88, -0.03, 0.01, 0.012], [x - s * 0.006, 0.85, -0.05, 0.01, 0.012], [x - s * 0.006, 0.815, -0.058, 0.006, 0.008]], 5, F.SKIN, L); }
    else tube([[x, 0.91, 0, 0.026, 0.03], [x, 0.84, -0.004, 0.018, 0.04], [x, 0.745, -0.006, 0.008, 0.02]], m, F.SKIN, L);
    tube(thin([[h * 0.9, 0.93, 0.004, 0.07, 0.092], [h, 0.86, 0.004, 0.08, 0.1], [h, 0.74, 0, 0.074, 0.088], [h, 0.6, -0.002, 0.062, 0.068], [h, 0.5, -0.004, 0.055, 0.058], [h, 0.42, 0.006, 0.055, 0.06], [h, 0.32, 0.01, 0.053, 0.059], [h, 0.18, 0.006, 0.043, 0.047], [h, 0.075, 0.004, 0.045, 0.05]]), m, F.BOTTOM, G);
    // Shoes: rings along the foot.
    skin((S ? [[0.075, 0.03, 0.05], [0.068, 0.042, 0.082], [0.02, 0.045, 0.098], [-0.04, 0.046, 0.085], [-0.1, 0.05, 0.06], [-0.15, 0.046, 0.046], [-0.182, 0.026, 0.03]] : [[0.074, 0.036, 0.07], [0, 0.046, 0.095], [-0.18, 0.036, 0.04]]).map(([z, w, t]) => Array.from({ length: m }, (_, k) => { const a = k / m * 6.28319; return [h + s * 0.008 + Math.sin(a) * w, t * 0.5 + Math.cos(a) * t * 0.5 + 0.002, z]; })), F.SHOE, G);
  }
  tube(thin([[0, 1.0, 0, 0.162, 0.118], [0, 0.9, 0.004, 0.19, 0.142], [0, 0.78, 0.004, 0.212, 0.165], [0, 0.66, 0.004, 0.228, 0.185], [0, 0.55, 0.004, 0.238, 0.196]]), S ? 16 : 7, F.BOTTOM, 0, F.SKIRT);
  box(0, 1.22, 0.185, 0.13, 0.18, 0.075, F.BAG, 0, F.PACK); if (S) { box(0, 1.13, 0.265, 0.09, 0.08, 0.02, F.BAG, 0, F.PACK); for (const s of [-1, 1]) tube([[s * 0.1, 1.2, -0.126, 0.018, 0.006], [s * 0.105, 1.36, -0.12, 0.018, 0.008], [s * 0.1, 1.455, -0.02, 0.018, 0.02], [s * 0.1, 1.4, 0.115, 0.018, 0.01]], 6, F.BAG, 0, F.PACK); }
  box(-0.255, 0.9, 0.01, 0.045, 0.14, 0.15, F.BAG, 0, F.TOTE); tube([[-0.252, 1.03, -0.06, 0.008, 0.012], [-0.215, 1.44, 0, 0.012, 0.03], [-0.252, 1.03, 0.07, 0.008, 0.012]], 5, F.BAG, 0, F.TOTE);
  skin([[0.739, 0.9], [0.741, 1], [0.749, 1], [0.751, 0.9]].map(([y, k]) => [[-1, -1], [1, -1], [1, 1], [-1, 1]].map(([a, b]) => [0.2 + a * 0.037 * k, y, -0.02 + b * 0.074 * k])), F.PHONE, 3, F.HOLD); // Lies across the palm, so it stands up once the arm is raised.
  return { v: new Float32Array(V), i: new Uint16Array(I) };
}
const crowd = {
  list: [], hot: null, cap: 96, used: new Set(), left: new Set(), scan: 0, near: [], out: new Float32Array(140 * 28), u32: null, n: 0,
  // Fill the pavements. More people near the crash, some along the way there.
  fill(paths, raised, spots, solids, seed, hub) {
    this.raised = raised.filter(q => q[2] < 10 - hub + 190 && q[3] > -hub - 190);
    this.list = []; this.near = []; this.hot = null; this.used.clear(); this.left.clear(); this.solids = solids; this.hub = hub; this.solid1 = solids.filter(s => Math.abs(s.c[2] + hub) < 190); const r = this.r = rng(seed ^ 0x3c0de), Z = -hub, R = (a, b) => a + (b - a) * r();
    const P = paths.filter(p => p).map(p => ({ ...p, L: Math.hypot(p.x1 - p.x0, p.z1 - p.z0) })), sum = P.reduce((s, p) => s + p.L, 0); if (!sum) return; let guard = 0;
    const spot = near => { for (let k = 0; k < 40; k++) { let q = r() * sum, p = P[0]; for (p of P) { q -= p.L; if (q < 0) break; } const s = r() * p.L, t = s / p.L, x = p.x0 + (p.x1 - p.x0) * t, z = p.z0 + (p.z1 - p.z0) * t, d = Math.hypot(x, z - Z); if (near ? d < 74 : z > Z + 60 && z < -20 && Math.abs(x) < 40) return { p, s }; } return null; };
    // Clusters: waiting to cross, or outside a shop.
    for (const [x, z, rx, rz, n, lx, lz] of spots) for (let i = 0, k = n * (0.7 + r() * 0.6) | 0; i < k; i++) { const px = x + R(-rx, rx), pz = z + R(-rz, rz); if (this.list.some(q => Math.hypot(q.x - px, q.z - pz) < 0.55)) continue; const q = r(); this.add({ p: null, st: 'idle', act: q < 0.3 ? 'phone' : q < 0.62 ? 'talk' : 'wait', x: px, z: pz, a: Math.atan2(-(lx - px), -(lz - pz)) + R(-0.5, 0.5) }); }
    while (this.list.length < 100 && guard++ < 500) {
      const near = this.list.length < 80, a = spot(near); if (!a) continue; const { p, s } = a, side = R(-p.w, p.w), dir = r() < 0.5 ? 1 : -1, q = r();
      if (q < 0.42) this.add({ p, s, side, dir, st: 'walk', v0: R(1.05, 1.65) });
      else if (q < 0.62) { const v0 = R(0.95, 1.3); for (const o of [-0.36, 0.36]) this.add({ p, s, side: side * 0.6 + o, dir, st: 'walk', v0, talk: 1 }); }
      else if (q < 0.8) { const [x, z] = this.at(p, s, side), n = 2 + (r() * 2 | 0), t0 = r() * 6; for (let i = 0; i < n; i++) { const t = t0 + i / n * 6.283 + R(-0.3, 0.3); this.add({ p, s, side, dir, st: 'idle', x: x + Math.sin(t) * 0.62, z: z + Math.cos(t) * 0.62, a: Math.atan2(Math.sin(t), Math.cos(t)), act: 'talk' }); } }
      else this.add({ p, s, side, dir, st: 'idle', act: r() < 0.6 ? 'phone' : 'wait', a: r() * 6.28 });
    }
  },
  at(p, s, o) { const t = s / p.L, dx = (p.x1 - p.x0) / p.L, dz = (p.z1 - p.z0) / p.L; return [p.x0 + (p.x1 - p.x0) * t - dz * o, p.z0 + (p.z1 - p.z0) * t + dx * o]; },
  add(o) {
    if (this.list.length >= 134) return null; const r = this.r, F = FOLK, pick = a => a[r() * a.length | 0], fem = r() < 0.5, grey = r() < 0.12; let f = fem ? F.FEM : 0; if (fem ? r() < 0.72 : r() < 0.07) f |= F.LONG; if (fem && r() < 0.3) f |= F.SKIRT; else if (r() < 0.34) f |= F.SHORTS; if (r() < 0.62) f |= F.SLEEVE; if (r() < (fem ? 0.06 : 0.2)) f |= F.CAP; const b = r(); if (b < 0.14) f |= F.PACK; else if (b < (fem ? 0.42 : 0.2)) f |= F.TOTE;
    const c = { skin: pick([0xf0c8a8, 0xe3b08c, 0xc98f66, 0xa8714a, 0x7d4e31, 0x59361f, 0xd8a27a]), hair: grey ? pick([0x9a958d, 0xc9c4ba]) : pick([0x17120f, 0x1d1714, 0x2e2018, 0x4a3020, 0x6e4a2a, 0xa87c42, 0x5c2a18]), top: pick([0xf2efe8, 0xe9e4d8, 0x22252b, 0x2f3a4c, 0x7d3a34, 0xb0674e, 0x4c6f74, 0x7f9a86, 0xc2a462, 0xa98a99, 0x5a6b9a, 0x6b6e72, 0xe0a58e, 0x3a4a34]), bottom: f & F.SKIRT ? pick([0x20222a, 0x7a2e38, 0xe8dfcf, 0x3e5a6a, 0xb8864a]) : pick([0x2c3a52, 0x3a4d6b, 0x1c1e22, 0x6f7a8a, 0xa8926c, 0x4a463f, 0x22304a]), shoe: pick([0xf0ede6, 0x1b1b1d, 0x5a3a24, 0xd8d4cc, 0x8c2f2a]), bag: pick([0x1f2226, 0x6a3f26, 0x2f4a3c, 0xb03a2e, 0xc7a46a, 0x2b3f66]) };
    const q = { x: 0, z: 0, y: 0, vy: 0, a: 0, v: 0, ph: r() * 6.28, t: r() * 3, J: new Float32Array(16), T: new Float32Array(16), sc: (fem ? 0.93 : 1) * (0.95 + r() * 0.1), fat: r() < 0.2 ? 1.12 + r() * 0.16 : 0.94 + r() * 0.12, seed: r(), nerve: r(), f, c, kx: 0, kz: 0, think: r() * 0.2, look: 0, ...o };
    if (o.x === undefined) [q.x, q.z] = this.at(o.p, o.s, o.side); if (q.st !== 'exit' && this.blocked(q.x, q.z, 0.2)) return null; if (q.st === 'walk') q.a = this.face(o.p, o.dir); q.ox = q.x; q.oz = q.z; q.g = q.g1 = this.step(q.x, q.z); this.list.push(q); this.pose(q, 1); return q;
  },
  // Height of the kerb, path or lawn underfoot.
  step(x, z) { let y = 0; for (const r of this.raised) if (r[4] > y && x > r[0] && x < r[1] && z > r[2] && z < r[3]) y = r[4]; return y; },
  // Heading: 0 looks along -z.
  face(p, dir) { return Math.atan2(-(p.x1 - p.x0) * dir, -(p.z1 - p.z0) * dir); },
  blocked(x, z, m) { for (const s of this.solid1) if (Math.abs(x - s.c[0]) < s.h[0] + m && Math.abs(z - s.c[2]) < s.h[2] + m) return true; for (const b of this.near) { const dx = x - b.x, dz = z - b.z; if (Math.abs(dx * b.fx + dz * b.fz) < b.L + m && Math.abs(dx * b.fz - dz * b.fx) < b.W + m) return true; } return false; },
  // Move unless that ends in a wall or a car. Someone already too close may still edge along, or out.
  move(q, x, z, m) { if (this.blocked(x, z, m) && (this.blocked(x, z, 0) || !this.blocked(q.x, q.z, m))) return false; q.x = x; q.z = z; return true; },
  // Something went off at p. `a` is how big; `first` is the car arriving.
  shock(p, a, first) {
    const x = p[0], z = p[2]; if (p[1] > 12) return; this.hot = { x, z, t: 0 };
    for (const q of this.list) {
      const dx = q.x - x, dz = q.z - z, d = Math.hypot(dx, dz) || 1, blast = first ? 5 : 5 + a * 4.5; if (d > 130 || q.st === 'down') continue;
      if (d < blast) { const k = (1 - d / blast) * 5 + 4; q.st = 'down'; q.t = 0; q.rest = 1.1 + q.nerve * 1.1; q.kx = dx / d * k; q.kz = dz / d * k; q.vy = 3 + k * 0.25; q.a = Math.atan2(-dx, -dz); }
      else if (d < blast + 16 && !first) { if (q.st !== 'duck') { q.st = 'duck'; q.t = 0; q.rest = 0.5 + q.nerve * 0.7; } }
      else if (d < 46 || q.st === 'flee') { if (q.st !== 'flee' && q.st !== 'duck') { q.st = 'jolt'; q.t = 0; q.rest = 0.08 + q.nerve * 0.35; } }
      else if (q.st !== 'watch') { q.st = 'watch'; q.t = 0; q.act = this.gawk(q); }
    }
  },
  gawk(q) { return q.nerve > 0.5 ? 'film' : q.nerve > 0.32 ? 'head' : q.nerve > 0.18 ? 'point' : 'stare'; },
  // Drivers stuck behind the wreck get out.
  exits(dt, hero) {
    // Crews of the police car, fire engine and ambulance jump down as soon as they have parked, and head for the wreck.
    for (let i = 1; i < MAXB; i++) { const f = sim.f, o = AT.bodies + i * BODY, sd = f[o + BD.seed]; if (sd < 2 || sim.u[o + BD.mode] !== 4 || this.used.has(i)) continue; this.used.add(i); this.left.add(sd); const k = sim.u[o + BD.kind], fx = -f[o + BD.az], fz = -f[o + BD.az + 2], at = k === 1 ? -0.1 : k === 6 ? 2.7 : 1.1, F = FOLK;
      const c = k === 1 ? { top: 0x1b2438, bottom: 0x141a28, bag: 0x10141e } : k === 6 ? { top: 0xb8924c, bottom: 0xa88442, bag: 0xd8a818 } : { top: 0xe6e8ea, bottom: 0x1c2740, bag: 0xb02a20 };
      for (const s of [1, -1]) { const x = f[o] + fz * s * (f[o + BD.h] + 0.42) + fx * at, z = f[o + 2] - fx * s * (f[o + BD.h] + 0.42) + fz * at; if (this.list.length >= 134) this.list.splice(this.list.findIndex(q => !q.job), 1); const q = this.add({ st: 'exit', t: 0, x, z, a: Math.atan2(-fz * s, fx * s), p: null, job: k }); if (q) { Object.assign(q.c, c, { shoe: 0x121214 }); q.f = q.f & (F.FEM | F.LONG) | (k === 4 ? F.PACK : F.CAP) | (k === 1 ? F.SLEEVE : 0); } } }
    this.scan -= dt; if (this.scan > 0 || this.used.size > 20) return; this.scan = 0.14; const f = sim.f, u = sim.u;
    for (let i = 1; i < MAXB; i++) { const o = AT.bodies + i * BODY, k = u[o + BD.kind]; if ((u[o + BD.mode] !== 1 && u[o + BD.mode] !== 4) || k < 1 || k > 6 || f[o + BD.seed] >= 2 || f[o + BD.spd] > 0.4 || this.used.has(i) || f[o + 1] > 5) continue; const d = Math.hypot(f[o] - hero.p[0], f[o + 2] - hero.p[2]); if (d < 11 || d > 62 || this.r() > 0.6) continue;
      const fx = -f[o + BD.az], fz = -f[o + BD.az + 2], s = this.r() < 0.72 ? 1 : -1, x = f[o] + fz * s * (f[o + BD.h] + 0.42) - fx * -0.35, z = f[o + 2] - fx * s * (f[o + BD.h] + 0.42) + fz * 0.35; if (this.blocked(x, z, 0.12)) continue; this.used.add(i); this.left.add(f[o + 46]); this.add({ st: 'exit', t: 0, x, z, a: Math.atan2(-fz * s, fx * s), p: null }); return; }
  },
  update(dt, hero, crashed) {
    if (!this.list.length || dt <= 0) return; const f = sim.f, u = sim.u, hot = this.hot; if (hot) hot.t += dt; if (crashed) this.exits(dt, hero);
    // Vehicles close enough to matter.
    const B = this.near = []; for (let i = 0; i < MAXB; i++) { const o = AT.bodies + i * BODY; if (!u[o + BD.mode] || u[o + BD.kind] === 10 || f[o + 1] > 6) continue; const l = Math.hypot(f[o + BD.az], f[o + BD.az + 2]) || 1; B.push({ x: f[o], z: f[o + 2], fx: f[o + BD.az] / l, fz: f[o + BD.az + 2] / l, L: f[o + BD.h + 2], W: f[o + BD.h], vx: f[o + BD.v], vz: f[o + BD.v + 2], sp: Math.hypot(f[o + BD.v], f[o + BD.v + 2]), loose: u[o + BD.mode] === 2 }); }
    for (const q of this.list) { q.t += dt; q.think -= dt; this.act(q, dt, hero, crashed, hot, B); if (Math.abs(q.x - q.ox) + Math.abs(q.z - q.oz) > 0.15) { q.ox = q.x; q.oz = q.z; q.g1 = this.step(q.x, q.z); } q.g += (q.g1 - q.g) * Math.min(1, dt * 12); this.pose(q, Math.min(1, dt * (q.st === 'down' ? 16 : 10))); }
  },
  act(q, dt, hero, crashed, hot, B) {
    let want = 0, face = q.a, turn = 5; q.look = 0;
    const from = hot && Math.hypot(hero.p[0] - q.x, hero.p[2] - q.z) < Math.hypot(hot.x - q.x, hot.z - q.z) ? { x: hero.p[0], z: hero.p[2] } : hot;
    // Wreckage on its way here: get clear.
    if (q.st !== 'down' && crashed) for (const b of B) { if (!b.loose || b.sp < 2.5) continue; const dx = q.x - b.x, dz = q.z - b.z, d = Math.hypot(dx, dz), vx = b.vx / b.sp, vz = b.vz / b.sp, along = dx * vx + dz * vz; if (along < 0 || along > b.sp * 1.1 + 3) continue; const off = dx * vz - dz * vx; if (Math.abs(off) > b.L + 1.4) continue; const s = off < 0 ? -1 : 1; q.st = d < b.L + 2.6 ? 'down' : 'flee'; if (q.st === 'down') { q.t = 0; q.rest = 0.9 + q.nerve; q.kx = vz * s * 7.5; q.kz = -vx * s * 7.5; q.vy = 2.8; q.a = Math.atan2(-q.kx, -q.kz); } else { q.go = Math.atan2(-vz * s, vx * s); q.think = 0.35; } break; }
    if (q.st === 'walk') {
      want = q.v0; q.s += q.dir * q.v * dt; if (q.s < 1 || q.s > q.p.L - 1) { q.s = Math.max(1, Math.min(q.p.L - 1, q.s)); q.dir = -q.dir; } const [x, z] = this.at(q.p, q.s, q.side), k = Math.min(1, dt * 3); if (!this.move(q, q.x + (x - q.x) * k, q.z + (z - q.z) * k, 0.1)) { q.dir = -q.dir; q.s += q.dir; } face = this.face(q.p, q.dir);
      // A supercar at full tilt turns heads.
      if (!crashed) { const dx = hero.p[0] - q.x, dz = hero.p[2] - q.z; if (Math.hypot(dx, dz) < 48 && hero.spd > 30) { q.look = 1; q.lx = hero.p[0]; q.lz = hero.p[2]; want = q.v0 * 0.35; } }
      q.v += (want - q.v) * Math.min(1, dt * 4); q.ph += q.v * dt * 6.283 / 1.42; q.a += angle(face - q.a) * Math.min(1, dt * turn); return;
    }
    if (q.st === 'idle') { if (!crashed && hero.spd > 30 && Math.hypot(hero.p[0] - q.x, hero.p[2] - q.z) < 48) { q.look = 1; q.lx = hero.p[0]; q.lz = hero.p[2]; } }
    else if (q.st === 'jolt') { q.look = 1; q.lx = hot.x; q.lz = hot.z; if (q.t > q.rest) { q.st = 'flee'; q.think = 0; } }
    else if (q.st === 'duck') { if (q.t > q.rest) { q.st = 'flee'; q.think = 0; } }
    else if (q.st === 'exit') { if (q.t > 0.75) { const d = Math.hypot(from.x - q.x, from.z - q.z); q.t = 0; if (q.job) { q.st = 'watch'; q.act = q.nerve < 0.4 ? 'point' : 'stare'; } else if (d < 30 || q.nerve < 0.45) { q.st = 'flee'; q.think = 0; } else { q.st = 'watch'; q.act = this.gawk(q); } } }
    else if (q.st === 'watch') {
      face = Math.atan2(-(from.x - q.x), -(from.z - q.z)); turn = 4; const d = Math.hypot(hero.p[0] - q.x, hero.p[2] - q.z); if (q.job) { if (d > 7 + q.nerve * 6) want = 3.1; } else if (Math.hypot(from.x - q.x, from.z - q.z) < 24) { q.st = 'flee'; q.think = 0; }
    } else if (q.st === 'down') {
      const k = q.y > 0.01 ? 0.4 : 5; q.kx *= Math.exp(-dt * k); q.kz *= Math.exp(-dt * k); this.move(q, q.x + q.kx * dt, q.z + q.kz * dt, 0.35); q.vy -= 11 * dt; q.y = Math.max(0, q.y + q.vy * dt); if (q.t > q.rest + 0.9 && !q.y) { q.st = 'flee'; q.think = 0; }
    } else if (q.st === 'flee') {
      const dx = q.x - from.x, dz = q.z - from.z, d = Math.hypot(dx, dz) || 1; want = 4.6 + q.nerve * 1.9;
      if (d > (q.job ? 20 : 44) + q.nerve * 22 && hot.t > 0.6) { q.st = 'watch'; q.t = 0; q.act = q.job ? 'stare' : this.gawk(q); }
      else if (q.think <= 0) { // Look for the clearest way out, preferring straight away from the trouble.
        q.think = 0.16 + q.seed * 0.1; const base = Math.atan2(-dx, -dz); let best = q.go ?? base, low = 1e9; for (const o of [0, 0.5, -0.5, 1, -1, 1.5, -1.5, 2.1, -2.1]) { const a = base + o + (q.seed - 0.5) * 0.5, sx = -Math.sin(a), sz = -Math.cos(a); let c = Math.abs(o) + 0.35 * Math.abs(angle(a - (q.go ?? a))); for (const s of [0.9, 2.2, 4]) if (this.blocked(q.x + sx * s, q.z + sz * s, 0.4)) { c += 5 - s; break; } if (Math.abs(q.x + sx * 5) > 78) c += 2; if (c < low) { low = c; best = a; } } q.go = best;
      } face = q.go ?? q.a; turn = 9;
    }
    q.v += (want - q.v) * Math.min(1, dt * (want > q.v ? 5 : 7)); q.a += angle(face - q.a) * Math.min(1, dt * turn);
    if (q.v > 0.05 && q.st !== 'down') { if (!this.move(q, q.x - Math.sin(q.a) * q.v * dt, q.z - Math.cos(q.a) * q.v * dt, 0.24)) { q.think = 0; q.v *= 0.5; } q.ph += q.v * dt * 6.283 / (1.2 + q.v * 0.26); }
    // Nobody ends up inside a car.
    if (q.st !== 'exit') for (const b of B) { const dx = q.x - b.x, dz = q.z - b.z, A = dx * b.fx + dz * b.fz, C = dx * b.fz - dz * b.fx, a = b.L + 0.28 - Math.abs(A), c = b.W + 0.28 - Math.abs(C); if (a > 0 && c > 0) { if (c < a) { const s = C < 0 ? -c : c; q.x += b.fz * s; q.z -= b.fx * s; } else { const s = A < 0 ? -a : a; q.x += b.fx * s; q.z += b.fz * s; } } }
  },
  // Joint targets for what they are doing, eased into. The hips drop so the lower foot always meets the ground.
  pose(q, k) {
    const T = q.T, J = q.J, s = Math.sin(q.ph), c = Math.cos(q.ph), run = Math.max(0, Math.min(1, (q.v - 1.9) / 2.2)), go = Math.min(1, q.v / 1.1), t = q.t, sw = Math.sin(t * 1.3 + q.seed * 9), mix = (a, b) => a + (b - a) * run; T.fill(0); let hold = false, set = false;
    const A = mix(0.4, 0.86) * go, K = mix(0.95, 1.75) * go, o = mix(0, 0.2) * go; T[0] = o + A * s; T[1] = o - A * s; T[2] = K * Math.max(0, c) + mix(0.06, 0.3) * go; T[3] = K * Math.max(0, -c) + mix(0.06, 0.3) * go;
    const E = mix(0.38, 0.85) * go; T[4] = -E * s; T[5] = E * s; T[6] = T[7] = mix(0.16 + 0.1 * go, 1.65); T[8] = T[9] = mix(0.07, 0.2); T[10] = mix(0.03, 0.26) * go; T[11] = mix(0.09, 0.2) * go * s;
    if (q.f & 16) { T[8] = 0.16; T[4] *= 0.3; }
    if (q.st === 'idle' || (q.st === 'watch' && q.v < 0.5)) { T[0] = 0.03 * sw; T[1] = -T[0]; T[10] = 0.02; T[13] = 0.03 * sw; T[12] = 0.12 * Math.sin(t * 0.7 + q.seed * 20); }
    if (q.talk && q.st === 'walk') T[12] = (q.side > 0 ? -1 : 1) * q.dir * -0.5 * Math.max(0, Math.sin(t * 0.6 + q.seed * 6));
    if (q.st === 'idle' && q.act === 'phone') { T[5] = 0.62; T[7] = 1.75; T[9] = -0.12; T[13] = -0.42; T[12] = 0.05; hold = true; }
    else if (q.st === 'idle' && q.act === 'talk') { const g = Math.max(0, Math.sin(t * 0.9 + q.seed * 12)); T[5] = 0.35 * g; T[7] = 0.3 + 1.25 * g + 0.25 * Math.sin(t * 5) * g; T[4] = 0.2 * g; T[6] = 0.3 + 0.7 * g; }
    else if (q.st === 'idle') { T[6] = T[7] = 1.5; T[4] = T[5] = 0.35; T[8] = T[9] = -0.25; }
    else if (q.st === 'watch' && q.v < 0.5) { if (q.act === 'film') { T[4] = T[5] = 1.25; T[6] = T[7] = 0.62; T[8] = T[9] = -0.3; hold = true; } else if (q.act === 'head') { T[4] = T[5] = 2.35; T[6] = T[7] = 2.2; T[8] = T[9] = 0.45; T[10] = -0.04; } else if (q.act === 'point') { T[5] = 1.45; T[7] = 0.08; } else { T[6] = T[7] = 0.4; } }
    else if (q.st === 'jolt') { T[4] = T[5] = 0.9; T[6] = T[7] = 1.7; T[8] = T[9] = 0.5; T[10] = -0.12; T[0] = 0.2; T[1] = -0.25; T[2] = T[3] = 0.35; }
    else if (q.st === 'duck') { T[0] = 1.5; T[1] = 1.25; T[2] = 2.1; T[3] = 2.05; T[10] = 0.7; T[4] = T[5] = 2.15; T[6] = T[7] = 2.35; T[8] = T[9] = 0.42; T[13] = -0.5; T[11] = 0; }
    else if (q.st === 'exit') { const e = 1 - Math.min(1, t / 0.6); T[0] = 1.2 * e; T[1] = 1.4 * e; T[2] = T[3] = 1.7 * e; T[10] = 0.6 * e; T[4] = T[5] = 0.5 * e; T[6] = T[7] = 0.3 + 0.8 * e; set = t < 0.03; }
    else if (q.st === 'down') { const up = Math.max(0, Math.min(1, (q.t - q.rest) / 0.9)), lie = 1 - up; T[14] = q.y > 0.02 || q.t < 0.2 ? 1.05 : 1.5 * (up < 0.45 ? lie : Math.max(0, 1 - up * 1.35)); T[4] = T[5] = 2.5 * lie + 0.4; T[6] = T[7] = 0.5 + up; T[8] = T[9] = 0.35; T[0] = 0.1 + 1.5 * Math.sin(up * 3.14); T[1] = 0.8 * Math.sin(up * 3.14); T[2] = 0.35 + 1.7 * Math.sin(up * 3.14); T[3] = 0.15 + 1.4 * Math.sin(up * 3.14); T[10] = 0; T[11] = 0; T[13] = 0.35 * lie; }
    else if (q.st === 'flee' && q.seed > 0.68) { T[4] = 2.6 + 0.3 * s; T[5] = 2.6 - 0.3 * s; T[6] = T[7] = 0.45 + 0.2 * c; T[8] = T[9] = -0.32; } // Arms in the air.
    if (q.look) T[12] = Math.max(-1.25, Math.min(1.25, angle(Math.atan2(-(q.lx - q.x), -(q.lz - q.z)) - q.a)));
    else if (q.st === 'flee' && q.seed < 0.3) T[12] = 0.9 * Math.max(0, Math.sin(t * 1.6 + q.seed * 30) - 0.55) * 2.2; // A glance back.
    if (set) k = 1; for (let i = 0; i < 15; i++) J[i] += (T[i] - J[i]) * ((i < 4 || (i > 3 && i < 6 && go > 0.3 && q.st !== 'down')) && q.v > 0.5 ? Math.max(k, 0.55) : k);
    const h = (a, b) => 0.43 * Math.cos(a) + 0.49 * Math.cos(a - b); J[15] = Math.max(h(J[0], J[2]), h(J[1], J[3])) - 0.92 + 0.07 * run * Math.abs(s) * go; if (J[14] > 0.01) J[15] += (0.09 - J[15]) * Math.min(1, J[14] / 1.2); q.hold = hold;
  },
  // Lay out instances for whoever is in view, nearest first. Returns how many get the detailed body.
  gather(eye, planes, far) {
    const seen = []; for (const q of this.list) { const y = q.y + q.g + HILL.y(q.x, q.z), d = Math.hypot(q.x - eye[0], y - eye[1], q.z - eye[2]); q.gy = y; if (d < far) seen.push([d, q, planes.every(p => p[0] * q.x + p[1] * (y + 0.9) + p[2] * q.z + p[3] > -1.6)]); } seen.sort((a, b) => b[2] - a[2] || a[0] - b[0]); const F = this.out; this.u32 ||= new Uint32Array(F.buffer); const U = this.u32, rgb = c => (c >> 16 & 255 | (c >> 8 & 255) << 8 | (c & 255) << 16 | 255 << 24) >>> 0; let hi = 0, vis = 0; this.n = 0;
    for (const [d, q, v] of seen) { const o = this.n++ * 28; F[o] = q.x; F[o + 1] = q.y + q.g; F[o + 2] = q.z; F[o + 3] = q.a; F[o + 4] = q.sc; F[o + 5] = q.fat; F[o + 6] = q.seed; F[o + 7] = q.f | (q.hold ? FOLK.HOLD : 0); F.set(q.J, o + 8); U[o + 24] = rgb(q.c.skin); U[o + 25] = rgb(q.c.top); U[o + 26] = rgb(q.c.bottom); U[o + 27] = (q.c.hair >> 19 & 31 | (q.c.hair >> 11 & 31) << 5 | (q.c.hair >> 3 & 31) << 10 | (q.c.bag >> 19 & 31) << 15 | (q.c.bag >> 11 & 31) << 20 | (q.c.bag >> 3 & 31) << 25) >>> 0; if (v) { vis++; if (d < 26 && hi < 24) hi++; } }
    this.vis = vis; return hi;
  },
};
const angle = a => { a %= 6.28319; return a > 3.14159 ? a - 6.28319 : a < -3.14159 ? a + 6.28319 : a; };
