// The shape of the ground. sim/town.blood lays the hills out and physics runs on a flat plane beneath them;
// everything drawn is lifted by HILL.y. The same formula is in HILL_GL for moving things.
const HILL = {
  z: [], x: [], base: 0, sea: 0, low: 0,
  load() { const f = sim.f, R = o => ({ at: f[o], inv: f[o + 1], amp: f[o + 2] }); this.z = [0, 1, 2, 3].map(i => R(AT.hill + i * 4)); this.x = [0, 1].map(i => R(AT.side + i * 4)); this.base = f[AT.town]; this.sea = f[AT.town + 1]; this.low = 0; for (let d = -160; d < 960; d += 20) this.low = Math.min(this.low, this.y(0, -d)); this.low += Math.min(0, this.x[0].amp) + Math.min(0, this.x[1].amp); },
  // Height and slope at (x, z).
  at(x, z) {
    let y = this.base, dz = 0; for (const r of this.z) { const t = Math.max(0, Math.min(1, (-z - r.at) * r.inv)); y += r.amp * t * t * (3 - 2 * t); dz -= r.amp * r.inv * 6 * t * (1 - t); }
    const [a, b] = this.x, s = Math.max(0, Math.min(1, (x - a.at) * a.inv)), u = Math.max(0, Math.min(1, (-x - b.at) * b.inv)), S = s * s * (3 - 2 * s), U = u * u * (3 - 2 * u), k = 1 - this.sea * U;
    return [y * k + a.amp * S + b.amp * U, a.amp * a.inv * 6 * s * (1 - s) - (b.amp - this.sea * y) * b.inv * 6 * u * (1 - u), dz * k];
  },
  y(x, z) { return this.at(x, z)[0]; },
  lift(p) { return [p[0], p[1] + this.y(p[0], p[2]), p[2]]; },
  // Grid lines along which long flat pieces are cut so they can follow the curve.
  cuts() { const c = (rs, sg) => { const o = new Set(); rs.forEach((r, i) => { if (!r.inv || !r.amp && !(this.sea && i)) return; const w = 1 / r.inv, n = Math.ceil(w / (w > 120 ? 9 : 5)); for (let k = 0; k <= n; k++) o.add(+(sg[i] * (r.at + w * k / n)).toFixed(3)); }); return [...o].sort((a, b) => a - b); }; return { z: c(this.z, [-1, -1, -1, -1]), x: c(this.x, [1, -1]) }; },
  set(gl, u) { const [a, b] = this.x, q = k => this.z.map(r => r[k]); gl.uniform4fv(u.uHA, q('at')); gl.uniform4fv(u.uHB, q('inv')); gl.uniform4fv(u.uHC, q('amp')); gl.uniform4f(u.uHX, a.at, b.at, a.inv, b.inv); gl.uniform4f(u.uHK, this.base, a.amp, b.amp, this.sea); },
};
// Lay a mesh over the hills. Ranges in `m.hold` move as one piece (buildings); the rest follows the ground, cut along the grid.
function drape(m, cuts, min) {
  const f = m.f, nt = m.n / 3, holds = (m.hold || []).sort((a, b) => a[0] - b[0]), tags = (m.tags || []).sort((a, b) => a[0] - b[0]), tag = []; let hi = 0, ti = 0;
  const put = (o, v) => { const [y, sx, sz] = HILL.at(v[0], v[2]), nx = v[3] - sx * v[4], nz = v[5] - sz * v[4], l = Math.hypot(nx, v[4], nz) || 1; f[o] = v[0]; f[o + 1] = v[1] + y; f[o + 2] = v[2]; f[o + 3] = nx / l; f[o + 4] = v[4] / l; f[o + 5] = nz / l; f[o + 6] = v[6]; f[o + 7] = v[7]; f[o + 8] = v[8]; f[o + 9] = v[9]; };
  const split = (polys, at, axis) => { for (const c of at) { const out = []; for (const P of polys) { let lo = 1e9, up = -1e9; for (const v of P) { lo = Math.min(lo, v[axis]); up = Math.max(up, v[axis]); } if (c <= lo + 0.02 || c >= up - 0.02) { out.push(P); continue; } const A = [], B = []; for (let i = 0; i < P.length; i++) { const a = P[i], b = P[(i + 1) % P.length], da = a[axis] - c, db = b[axis] - c; if (da <= 0) A.push(a); if (da >= 0) B.push(a); if (da * db < 0) { const t = da / (da - db), q = a.map((v, k) => v + (b[k] - v) * t); q[axis] = c; q[6] = a[6]; q[7] = a[7]; A.push(q); B.push(q); } } if (A.length > 2) out.push(A); if (B.length > 2) out.push(B); } polys = out; } return polys; };
  const between = (at, lo, up) => { if (up - lo < min) return null; const o = at.filter(c => c > lo + 0.02 && c < up - 0.02); return o.length ? o : null; };
  for (let t = 0; t < nt; t++) {
    const n = t * 3, o = t * 30; while (hi < holds.length && holds[hi][1] <= n) hi++; while (ti < tags.length && tags[ti][1] <= n) ti++; tag[t] = ti < tags.length && tags[ti][0] <= n ? tags[ti][2] : 0;
    if (hi < holds.length && holds[hi][0] <= n) { const d = holds[hi][2]; f[o + 1] += d; f[o + 11] += d; f[o + 21] += d; continue; }
    const V = [f.slice(o, o + 10), f.slice(o + 10, o + 20), f.slice(o + 20, o + 30)], xs = V.map(v => v[0]), zs = V.map(v => v[2]), cz = between(cuts.z, Math.min(...zs), Math.max(...zs)), cx = between(cuts.x, Math.min(...xs), Math.max(...xs));
    if (!cz && !cx) { put(o, V[0]); put(o + 10, V[1]); put(o + 20, V[2]); continue; }
    let P = [V]; if (cz) P = split(P, cz, 2); if (cx) P = split(P, cx, 0); let first = true; for (const p of P) for (let i = 1; i + 1 < p.length; i++) { let q = o; if (!first) { q = m.n * 10; tag[m.n / 3] = 0; m.n += 3; } first = false; put(q, p[0]); put(q + 10, p[i]); put(q + 20, p[i + 1]); }
  }
  m.tag = tag;
}
const HILL_GL = `uniform vec4 uHA,uHB,uHC,uHX,uHK;
float hill(vec2 p){vec4 t=clamp((-p.y-uHA)*uHB,0.,1.);float a=dot(uHC,t*t*(3.-2.*t))+uHK.x;vec2 s=clamp((vec2(p.x,-p.x)-uHX.xy)*uHX.zw,0.,1.);s*=s*(3.-2.*s);return a*(1.-uHK.w*s.y)+s.x*uHK.y+s.y*uHK.z;}
vec2 grad(vec2 p){float h=hill(p);return vec2(hill(p+vec2(1.,0.))-h,hill(p+vec2(0.,1.))-h);}
`;
