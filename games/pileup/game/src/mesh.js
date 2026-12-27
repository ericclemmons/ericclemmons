// Mesh builder for scenery, debris and tokens. Vertex: pos3f, normal3f, colour3ub + material id, uv2f (36 bytes).
const M = { PAINT: 0, GLASS: 1, TRIM: 2, HEAD: 3, TAIL: 4, METAL: 5, TYRE: 6, PLAIN: 7, ROAD: 8, LAND: 9, TOWER: 10, SIGN: 11, GLOW: 12, LEAF: 13, HAZARD: 14, GLASSY: 20, BANDED: 21, BRICK: 22, DARK: 23, SHOP: 24, LINE: 25, GRASS: 26, SAND: 27, PAVE: 28, CONC: 29, BARK: 30, ROOF: 31 };
class MB {
  constructor() { this.f = []; this.n = 0; }
  tri(a, b, c, col, mat, ref, uv) {
    const ux = b[0] - a[0], uy = b[1] - a[1], uz = b[2] - a[2], vx = c[0] - a[0], vy = c[1] - a[1], vz = c[2] - a[2];
    let x = uy * vz - uz * vy, y = uz * vx - ux * vz, z = ux * vy - uy * vx; const l = Math.hypot(x, y, z);
    if (l < 1e-9) return; x /= l; y /= l; z /= l;
    if (ref) { const mx = (a[0] + b[0] + c[0]) / 3 - ref[0], my = (a[1] + b[1] + c[1]) / 3 - ref[1], mz = (a[2] + b[2] + c[2]) / 3 - ref[2]; if (mx * x + my * y + mz * z < 0) { x = -x; y = -y; z = -z; } }
    [a, b, c].forEach((p, i) => this.f.push(p[0], p[1], p[2], x, y, z, col, mat, uv ? uv[i][0] : 0, uv ? uv[i][1] : 0)); this.n += 3;
  }
  quad(a, b, c, d, col, mat, ref, uv) { this.tri(a, b, c, col, mat, ref, uv && [uv[0], uv[1], uv[2]]); this.tri(a, c, d, col, mat, ref, uv && [uv[0], uv[2], uv[3]]); }
  box(x, y, z, hx, hy, hz, col, mat = M.PLAIN, seg = 1, skip = '') {
    const r = [x, y, z];
    for (let i = 0; i < seg; i++) {
      const z0 = z - hz + 2 * hz * i / seg, z1 = z - hz + 2 * hz * (i + 1) / seg, R = [x, y, (z0 + z1) / 2];
      if (!skip.includes('t')) this.quad([x - hx, y + hy, z0], [x + hx, y + hy, z0], [x + hx, y + hy, z1], [x - hx, y + hy, z1], col, mat, R);
      if (!skip.includes('b')) this.quad([x - hx, y - hy, z0], [x + hx, y - hy, z0], [x + hx, y - hy, z1], [x - hx, y - hy, z1], col, mat, R);
      if (!skip.includes('s')) for (const s of [-1, 1]) this.quad([x + s * hx, y - hy, z0], [x + s * hx, y + hy, z0], [x + s * hx, y + hy, z1], [x + s * hx, y - hy, z1], col, mat, R);
    }
    if (!skip.includes('e')) for (const s of [-1, 1]) this.quad([x - hx, y - hy, z + s * hz], [x + hx, y - hy, z + s * hz], [x + hx, y + hy, z + s * hz], [x - hx, y + hy, z + s * hz], col, mat, r);
  }
  // Rings of points joined front to back; each ring is [[x,y,z],...].
  loft(rings, col, mat, cap = true, smooth = false) {
    const f0 = this.f.length;
    for (let i = 0; i + 1 < rings.length; i++) {
      const A = rings[i], B = rings[i + 1], n = A.length, ref = [0, 0, 0];
      for (const p of A) for (let k = 0; k < 3; k++) ref[k] += p[k] / (2 * n); for (const p of B) for (let k = 0; k < 3; k++) ref[k] += p[k] / (2 * n);
      for (let k = 0; k < n; k++) { const q = (k + 1) % n; this.quad(A[k], A[q], B[q], B[k], typeof col === 'function' ? col(i, k) : col, typeof mat === 'function' ? mat(i, k) : mat, ref); }
    }
    if (smooth) { const f = this.f, mid = rings.map(g => g.reduce((s, p) => s.map((v, k) => v + p[k] / g.length), [0, 0, 0])), at = new Map(); rings.forEach((g, i) => g.forEach(p => at.set(p.join(), mid[i]))); for (let i = f0; i < f.length; i += 10) { const c = at.get(f[i] + ',' + f[i + 1] + ',' + f[i + 2]); if (!c) continue; const d = [f[i] - c[0], f[i + 1] - c[1], f[i + 2] - c[2]], l = Math.hypot(...d); if (l > 1e-5) for (let k = 0; k < 3; k++) f[i + 3 + k] = d[k] / l; } }
    if (cap) for (const [R, o] of [[rings[0], rings[1]], [rings[rings.length - 1], rings[rings.length - 2]]]) for (let k = 1; k + 1 < R.length; k++) this.tri(R[0], R[k], R[k + 1], typeof col === 'function' ? col(0, -1) : col, typeof mat === 'function' ? mat(0, -1) : mat, o[0].map((_, j) => o.reduce((s, p) => s + p[j], 0) / o.length));
  }
  cyl(c, axis, r, h, n, col, mat, r2 = r) {
    const ring = (t, rr) => Array.from({ length: n }, (_, i) => { const a = i / n * Math.PI * 2, u = Math.cos(a) * rr, v = Math.sin(a) * rr; return axis === 0 ? [c[0] + t, c[1] + u, c[2] + v] : axis === 1 ? [c[0] + u, c[1] + t, c[2] + v] : [c[0] + u, c[1] + v, c[2] + t]; });
    this.loft([ring(-h, r), ring(h, r2)], col, mat, true, n > 6);
  }
  // Reorder triangles into slabs along z, nearest the start first, low and tall kept apart, so a pass can skip the ones it cannot see.
  slabs(size = 36) {
    const f = this.f, tag = this.tag, nt = this.n / 3, key = new Int32Array(nt), by = new Map(); for (let t = 0; t < nt; t++) { const o = t * 30, z = (f[o + 2] + f[o + 12] + f[o + 22]) / 3, y = Math.max(f[o + 1], f[o + 11], f[o + 21]), k = Math.floor(z / size) * 2 + (y > HILL.y(f[o], f[o + 2]) + 18 ? 1 : 0); key[t] = k; let b = by.get(k); if (!b) by.set(k, b = { n: 0, z0: 1e9, z1: -1e9, h: -99, at: 0 }); b.n += 3; b.h = Math.max(b.h, y); for (const q of [f[o + 2], f[o + 12], f[o + 22]]) { b.z0 = Math.min(b.z0, q); b.z1 = Math.max(b.z1, q); } }
    const list = [...by.entries()].sort((a, b) => b[0] - a[0]).map(v => v[1]); let at = 0; for (const b of list) { b.at = at; b.w = at; at += b.n; }
    const out = new Array(f.length), tg = new Int16Array(nt); for (let t = 0; t < nt; t++) { const b = by.get(key[t]); let o = b.w * 10; if (tag) tg[b.w / 3] = tag[t]; b.w += 3; for (let i = t * 30, e = i + 30; i < e; i++) out[o++] = f[i]; } this.f = out; this.tag = tg; return list;
  }
  data() {
    const n = this.n, buf = new ArrayBuffer(n * 36), f = new Float32Array(buf), u = new Uint8Array(buf), s = this.f;
    for (let i = 0; i < n; i++) {
      const o = i * 10, w = i * 9; for (let k = 0; k < 6; k++) f[w + k] = s[o + k];
      const c = s[o + 6]; u[i * 36 + 24] = c >> 16 & 255; u[i * 36 + 25] = c >> 8 & 255; u[i * 36 + 26] = c & 255; u[i * 36 + 27] = s[o + 7];
      f[w + 7] = s[o + 8]; f[w + 8] = s[o + 9];
    }
    return buf;
  }
  // Same triangles in the 24-byte vehicle layout.
  car() {
    const n = this.n, buf = new ArrayBuffer(n * 24), v = new DataView(buf), s = this.f, half = x => { const q = new Uint32Array(new Float32Array([x]).buffer)[0], e = (q >> 23 & 255) - 112; return e <= 0 ? 0 : q >> 16 & 0x8000 | e << 10 | q >> 13 & 0x3ff; };
    for (let i = 0; i < n; i++) { const o = i * 24, a = i * 10; for (let k = 0; k < 3; k++) { v.setInt16(o + k * 2, Math.round(s[a + k] / 10 * 32767), true); v.setInt8(o + 8 + k, Math.round(s[a + 3 + k] * 127)); v.setUint8(o + 12 + k, s[a + 6] >> (16 - k * 8) & 255); } const id = s[a + 7]; v.setUint8(o + 6, id === 5 ? 2 : id); v.setUint8(o + 15, id === 5 ? 90 : 170); v.setUint16(o + 16, half(s[a + 8]), true); v.setUint16(o + 18, half(s[a + 9]), true); v.setUint8(o + 20, id === 5 ? 230 : 0); }
    return { buf, n };
  }
}
const HALF = [[0.97, 0.58, 2.25], [0.92, 0.72, 2.35], [0.98, 0.9, 2.4], [1, 0.92, 2.75], [1.02, 1.12, 2.7], [1.28, 1.6, 6], [1.2, 1.65, 4], [1.25, 1.75, 2.9], [1.27, 1.75, 5.8], [1.28, 1.95, 6.2], [0.34, 0.5, 0.34]];
const PANEL = new MB(); { const S = 6, y = t => 0.9 * Math.sin(t * 2.6) + 0.5 * t, P = (i, x) => { const t = i / S * 2 - 1; return [x * (1 - 0.12 * Math.abs(t)), y(t) + (x > 0 ? 0.4 : -0.3) * t, t]; }; for (let i = 0; i < S; i++) { const a = P(i, -1), b = P(i, 1), c = P(i + 1, 1), d = P(i + 1, -1), dn = p => [p[0], p[1] - 0.25, p[2]]; PANEL.quad(a, b, c, d, 0xffffff, M.PAINT, [0, -99, 0]); PANEL.quad(dn(a), dn(b), dn(c), dn(d), 0x1c1d1f, M.TRIM, [0, 99, 0]); } }
const LOOSE = new MB(); LOOSE.cyl([0, 0, 0], 0, 0.35, 0.11, 24, 0x121315, M.TRIM, 0.35); LOOSE.cyl([0, 0, 0], 0, 0.33, 0.13, 24, 0x17181a, M.TRIM); LOOSE.cyl([0, 0, 0], 0, 0.21, 0.135, 16, 0x9aa0a6, M.METAL); LOOSE.cyl([0, 0, 0], 0, 0.07, 0.15, 10, 0x33363a, M.TRIM);
const COIN = [new MB(), new MB()];
[[0, 0xffc629], [1, 0x23d5ff]].forEach(([k, c]) => { const m = COIN[k], n = k ? 8 : 36; m.cyl([0, 0, 0], 2, 1, 0.12, n, c, M.GLOW); const v = k ? 0.875 : 0.75; for (const s of [-1, 1]) m.quad([-0.62, -0.62, s * 0.13], [0.62, -0.62, s * 0.13], [0.62, 0.62, s * 0.13], [-0.62, 0.62, s * 0.13], 0xffffff, M.SIGN, [0, 0, 0], s > 0 ? [[0.75, v + 0.125], [0.875, v + 0.125], [0.875, v], [0.75, v]] : [[0.875, v + 0.125], [0.75, v + 0.125], [0.75, v], [0.875, v]]); });
