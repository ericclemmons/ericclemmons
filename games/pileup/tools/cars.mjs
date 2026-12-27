// Offline: source GLBs in tools/raw -> game/assets/cars.json (meshes, gzipped then base64) + cars.webp (512px texture tiles).
import { NodeIO } from '@gltf-transform/core'; import { ALL_EXTENSIONS } from '@gltf-transform/extensions'; 
import { MeshoptSimplifier as MS, MeshoptEncoder } from 'meshoptimizer'; import sharp from 'sharp'; import { createHash } from 'crypto'; import fs from 'fs'; import { gzipSync } from 'zlib';
const here = new URL('.', import.meta.url).pathname, out = here + '../game/assets/'; fs.mkdirSync(out, { recursive: true });
const ID = { PAINT: 0, GLASS: 1, TRIM: 2, TYRE: 6, LIVERY: 15 }; // the shader's material behaviours
const HALF = [[0.97, 0.58, 2.25], [0.92, 0.72, 2.35], [0.98, 0.9, 2.4], [1, 0.92, 2.75], [1.02, 1.12, 2.7], [1.28, 1.6, 6], [1.2, 1.65, 4], [1.25, 1.75, 2.9], [1.27, 1.75, 5.8], [1.28, 1.95, 6.2], [0.34, 0.5, 0.34]];
// front: source axis the nose points along. paint/glass: material names. tris: near detail budget.
const L = [
  { f: '0a20e49a', k: 0, front: '?', drop: /shadow|clearcoat/, livery: /car_body/, glass: /glass/, tyre: /tire/, tris: 42000, far: 7000, hero: 1 },
  { f: '7fd6e157', k: 1, front: '-x', paint: /solar_body/, glass: /solar_glass$/ }, { f: 'e2678da9', k: 1, front: '-x', paint: /Bodycolor/, glass: /GLASS/ }, { f: '8509a7f8', k: 1, front: '-x', paint: /Bodycolor/, glass: /GLASS/ },
  { f: '5c17c582', k: 1, front: '-x', paint: /Bodycolor/, glass: /GLASS/ }, { f: '055ff8a2', k: 1, front: '-x', paint: /body/, glass: /GLASS/ }, { f: '22abe528', k: 1, front: '+z', paint: /^body/, glass: /^glass/ }, { f: '680e4ad1', k: 1, front: '-x', paint: /saloon_body$/, glass: /frmnt_glass/ },
  { f: '2866efdf', k: 2, front: '-x', paint: /dust_body/, glass: /dust_glass$/ },
  { f: '6c48c94b', k: 3, front: '-x', paint: /^body/, glass: /GLASS/ }, { f: '67beae18', k: 3, front: '-x', paint: /_body/, glass: /GLASS/ },
  { f: '09d718c9', k: 4, front: '-x', paint: /^Body/, glass: /GLASS/ }, { f: '2856dd3c', k: 4, front: '-x', livery: /^Body/, glass: /GLASS/ },
  { f: 'a959ee8c', k: 5, front: '+z', livery: /./, whole: 1 }, { f: '14fe03d7', k: 5, front: '+x', livery: /^material(_4)?$/, glass: /^glass/, far: 9999 },
  { f: 'cbc508a5', k: 6, front: '+x', paint: /^body/, glass: /^glass/ },
  { f: '192518f4', k: 7, front: '-x', paint: /Material\.(006|027)$/, glass: /Material\.0(15|16|17|22)$/, len: 1.36 },
  { f: '055c6431', k: 8, front: '+z', metal: /Main_Tank/, tyre: /Tires/ }, { f: 'cd9a5677', k: 9, front: '+x', livery: /./, tyre: /none/ },
  { f: 'ph/Barrel_02/Barrel_02.gltf', k: 10, front: '-z', livery: /./, tris: 900, far: 250 },
  { f: 'ph/concrete_road_barrier/concrete_road_barrier.gltf', k: 11, front: '-z', prop: 1, tris: 900, far: 200 }, { f: 'ph/fire_hydrant/fire_hydrant.gltf', k: 12, front: '-z', prop: 1, tris: 1500, far: 200 }, { f: 'ph/utility_box_02/utility_box_02.gltf', k: 13, front: '-z', prop: 1, tris: 900, far: 150 },
  // First responders. `as` is the body they share with ordinary traffic.
  { f: '61766c1e', k: 14, as: 1, front: '-x', paint: /Bodycolor/, glass: /GLASS/, far: 7000 }, { f: '5d98c7ef', k: 15, as: 6, front: '+x', paint: /^Whie_car/, glass: /^Window/, len: 1.12, far: 9999 },
];
const io = new NodeIO().registerExtensions(ALL_EXTENSIONS); await MS.ready; await MeshoptEncoder.ready;
const layers = [], byHash = new Map(); // tiles, 0 is plain white
async function tile(buf, region, tint) { const h = createHash('md5').update(buf).update(JSON.stringify(region || 0)).digest('hex'); if (byHash.has(h)) return byHash.get(h); let s = sharp(buf).removeAlpha(); if (region) s = s.extract(region); let raw = await s.resize(512, 512, { fit: 'fill', kernel: 'lanczos3' }).raw().toBuffer(); if (tint) tint(raw); layers.push(raw); byHash.set(h, layers.length); return layers.length; }
const lin = c => c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4, srgb = c => c <= 0.0031308 ? c * 12.92 : 1.055 * c ** (1 / 2.4) - 0.055;
const papaya = px => { for (let i = 0; i < px.length; i += 3) { const [r, g, b] = [px[i], px[i + 1], px[i + 2]]; if (g > r * 1.35 && g > b * 1.6 && g > 40) { const v = Math.min(1.25, g / 105); px[i] = Math.min(255, 238 * v); px[i + 1] = Math.min(255, 88 * v); px[i + 2] = 6 * v; } } };
// The hero car keeps its paint in the specular map: fold that into one base colour.
async function bakeSpec(d) { for (const m of d.getRoot().listMaterials()) { const g = m.getExtension('KHR_materials_pbrSpecularGlossiness'); if (!g) continue; const f = g.getDiffuseFactor(); m.setBaseColorFactor(f).setMetallicFactor(0).setRoughnessFactor(/tire/.test(m.getName()) ? 0.85 : 0.32); const D = g.getDiffuseTexture(), S = g.getSpecularGlossinessTexture(); if (!/body/.test(m.getName()) || !D || !S) continue; const [w, h] = D.getSize(), a = await sharp(D.getImage()).removeAlpha().raw().toBuffer(), b = await sharp(S.getImage()).resize(w, h).removeAlpha().raw().toBuffer(); for (let i = 0; i < a.length; i += 3) { const x = Math.max(b[i], b[i + 1], b[i + 2]), y = Math.max(a[i], a[i + 1], a[i + 2]); const green = b[i + 1] > b[i] * 1.35 && b[i + 1] > b[i + 2] * 1.6; if (green || (x > 70 && x > y && x < 200)) for (let k = 0; k < 3; k++) a[i + k] = b[i + k]; } papaya(a); D.setImage(await sharp(a, { raw: { width: w, height: h, channels: 3 } }).png().toBuffer()).setMimeType('image/png'); m.setBaseColorTexture(D).setBaseColorFactor([1, 1, 1, 1]); } }
const half = v => { const f = new Float32Array([v]), x = new Uint32Array(f.buffer)[0], s = x >> 16 & 0x8000, e = (x >> 23 & 255) - 112, m = x >> 13 & 0x3ff; return e <= 0 ? s : e > 30 ? s | 0x7bff : s | e << 10 | m; };
const meta = { cars: [] }, chunks = []; let off = 0; const put = b => { const o = off; chunks.push(b); off += b.length; const pad = (4 - off % 4) % 4; if (pad) { chunks.push(Buffer.alloc(pad)); off += pad; } return o; };
for (const c of L) {
  const file = here + 'raw/' + (c.f.includes('/') ? c.f : c.f + '.glb'), d = await io.read(file); if (c.hero) await bakeSpec(d);
  const V = { p: [], n: [], a: [], uv: [] }, idx = []; // a: id, layer, r,g,b(srgb 0-255), rough, metal
  const tcache = new Map(), px = async t => { if (!t) return null; if (!tcache.has(t)) { const r = await sharp(t.getImage()).removeAlpha().raw().toBuffer({ resolveWithObject: true }); tcache.set(t, { d: r.data, w: r.info.width, h: r.info.height }); } return tcache.get(t); };
  const at = (t, u, v) => { const x = Math.floor((u - Math.floor(u)) * t.w) % t.w, y = Math.floor((v - Math.floor(v)) * t.h) % t.h, o = (y * t.w + x) * 3; return [t.d[o] / 255, t.d[o + 1] / 255, t.d[o + 2] / 255]; };
  for (const nd of d.getRoot().listNodes()) {
    const mesh = nd.getMesh(); if (!mesh) continue; const M = nd.getWorldMatrix(), nm = (() => { const [a, b, , , e, f, g, , i, j, k] = [M[0], M[4], 0, 0, M[1], M[5], M[9], 0, M[2], M[6], M[10]], cc = M[8]; return [f * k - g * j, g * i - e * k, e * j - f * i, cc * j - b * k, a * k - cc * i, b * i - a * j, b * g - cc * f, cc * e - a * g, a * f - b * e]; })(), det = M[0] * nm[0] + M[4] * nm[1] + M[8] * nm[2];
    for (const pr of mesh.listPrimitives()) {
      if (pr.getMode() !== 4) continue; const m = pr.getMaterial(), name = m?.getName() || ''; if (c.drop?.test(name)) continue;
      const P = pr.getAttribute('POSITION'), N = pr.getAttribute('NORMAL'), T = pr.getAttribute('TEXCOORD_0'), I = pr.getIndices(), n = P.getCount(), base = V.p.length / 3;
      const bt = m?.getBaseColorTexture(), mr = await px(m?.getMetallicRoughnessTexture()), bf = m ? m.getBaseColorFactor() : [1, 1, 1, 1]; const blend = m?.getAlphaMode() === 'BLEND';
      let id = c.paint?.test(name) ? ID.PAINT : c.glass?.test(name) ? ID.GLASS : c.livery?.test(name) ? ID.LIVERY : (c.tyre || /tier|tire|rim(?!_)|tyre|rezina/i).test(name) && !/glass/i.test(name) ? ID.TYRE : ID.TRIM;
      let col = id === ID.PAINT ? [255, 255, 255] : bf.slice(0, 3).map(v => srgb(v) * 255), layer = 0, split = false;
      if (bt && id !== ID.GLASS) { const sz = bt.getSize(); if (c.hero) { layer = await tile(bt.getImage(), { left: 0, top: 0, width: sz[0] / 2, height: sz[1] }); await tile(bt.getImage(), { left: sz[0] / 2, top: 0, width: sz[0] / 2, height: sz[1] }); split = true; } else layer = await tile(bt.getImage()); }
      let rf = m ? m.getRoughnessFactor() : 0.8, mf = m ? m.getMetallicFactor() : 0; const e = [0, 0, 0], u = [0, 0];
      const tri = I ? I.getArray() : Uint32Array.from({ length: n }, (_, i) => i), side = new Uint8Array(n); if (split) for (let t = 0; t < tri.length; t += 3) { const g = [0, 1, 2].reduce((s, q) => s + T.getElement(tri[t + q], u)[0], 0) / 3; for (let q = 0; q < 3; q++) side[tri[t + q]] = g - Math.floor(g) >= 0.5 ? 1 : 0; }
      for (let i = 0; i < n; i++) {
        P.getElement(i, e); V.p.push(M[0] * e[0] + M[4] * e[1] + M[8] * e[2] + M[12], M[1] * e[0] + M[5] * e[1] + M[9] * e[2] + M[13], M[2] * e[0] + M[6] * e[1] + M[10] * e[2] + M[14]);
        if (N) N.getElement(i, e); else e.fill(0); const s = det < 0 ? -1 : 1, x = (nm[0] * e[0] + nm[1] * e[1] + nm[2] * e[2]) * s, y = (nm[3] * e[0] + nm[4] * e[1] + nm[5] * e[2]) * s, z = (nm[6] * e[0] + nm[7] * e[1] + nm[8] * e[2]) * s, l = Math.hypot(x, y, z) || 1; V.n.push(x / l, y / l, z / l);
        if (T) T.getElement(i, u); else u.fill(0); let r = rf, mt = mf; if (mr) { const q = at(mr, u[0], u[1]); r = rf * q[1]; mt = mf * q[2]; } if (id === ID.TYRE && !bt) mt = Math.min(mt, 0.9);
        let U = u[0], ly = layer; if (split) { U = (u[0] - Math.floor(u[0])) * 2 - side[i]; ly += side[i]; } V.uv.push(U, u[1]); V.a.push(id, ly, col[0], col[1], col[2], Math.max(0.03, r) * 255, mt * 255);
      }
      for (let t = 0; t < tri.length; t += 3) idx.push(base + tri[t], base + tri[t + (det < 0 ? 2 : 1)], base + tri[t + (det < 0 ? 1 : 2)]);
    }
  }
  // Orient nose to -z, fit to the physics box, ground at -h.y.
  const n = V.p.length / 3; let front = c.front; const ext = () => { const lo = [1e9, 1e9, 1e9], hi = [-1e9, -1e9, -1e9]; for (let i = 0; i < n; i++) for (let k = 0; k < 3; k++) { lo[k] = Math.min(lo[k], V.p[i * 3 + k]); hi[k] = Math.max(hi[k], V.p[i * 3 + k]); } return [lo, hi]; };
  if (front === '?') front = process.env.HF || '-z'; const rot = { '-z': (x, z) => [x, z], '+z': (x, z) => [-x, -z], '-x': (x, z) => [-z, x], '+x': (x, z) => [z, -x] }[front];
  for (const A of [V.p, V.n]) for (let i = 0; i < n; i++) { const [x, z] = rot(A[i * 3], A[i * 3 + 2]); A[i * 3] = x; A[i * 3 + 2] = z; }
  let [lo, hi] = ext(); const w = hi[0] - lo[0], h = hi[1] - lo[1], l = hi[2] - lo[2], H = HALF[c.as ?? c.k]; let S = [1, 1, 1], C = [(lo[0] + hi[0]) / 2, lo[1], (lo[2] + hi[2]) / 2], drop = 0;
  if (H) { const s = Math.cbrt(8 * H[0] * H[1] * H[2] * (c.len || 1) / (w * h * l)), fit = (r, a) => s * Math.max(1 - a, Math.min(1 + a, r / s)); S = [fit(2 * H[0] * 1.03 / w, 0.1), fit(2 * H[1] / h, 0.08), fit(2 * H[2] * (c.len || 1) / l, 0.1)]; drop = -H[1]; }
  const zoff = c.len ? H[2] * (c.len - 1) : 0; for (let i = 0; i < n; i++) { V.p[i * 3] = (V.p[i * 3] - C[0]) * S[0]; V.p[i * 3 + 1] = (V.p[i * 3 + 1] - C[1]) * S[1] + drop; V.p[i * 3 + 2] = (V.p[i * 3 + 2] - C[2]) * S[2] + zoff; }
  // Weld, simplify, split glass out, pack.
  const pack = Buffer.alloc(n * 24); for (let i = 0; i < n; i++) { const o = i * 24; for (let k = 0; k < 3; k++) { pack.writeInt16LE(Math.max(-32767, Math.min(32767, Math.round(V.p[i * 3 + k] / 10 * 32767))), o + k * 2); pack.writeInt8(Math.round(V.n[i * 3 + k] * 127), o + 8 + k); pack[o + 12 + k] = Math.round(Math.max(0, Math.min(255, V.a[i * 7 + 2 + k]))); } pack[o + 6] = V.a[i * 7]; pack[o + 7] = V.a[i * 7 + 1]; pack[o + 15] = Math.min(255, V.a[i * 7 + 5]); pack[o + 20] = V.a[i * 7 + 6]; pack.writeUInt16LE(half(V.uv[i * 2]), o + 16); pack.writeUInt16LE(half(V.uv[i * 2 + 1]), o + 18); }
  const seen = new Map(), remap = new Uint32Array(n), keep = []; for (let i = 0; i < n; i++) { const key = pack.toString('latin1', i * 24, i * 24 + 24); let j = seen.get(key); if (j === undefined) { j = keep.length; seen.set(key, j); keep.push(i); } remap[i] = j; }
  const nv = keep.length, pos = new Float32Array(nv * 3), att = new Float32Array(nv * 5); keep.forEach((i, j) => { for (let k = 0; k < 3; k++) { pos[j * 3 + k] = V.p[i * 3 + k]; att[j * 5 + k] = V.n[i * 3 + k]; } att[j * 5 + 3] = V.uv[i * 2]; att[j * 5 + 4] = V.uv[i * 2 + 1]; });
  let I0 = new Uint32Array(idx.map(i => remap[i])); I0 = I0.filter((_, i) => { const t = i - i % 3; return I0[t] !== I0[t + 1] && I0[t + 1] !== I0[t + 2] && I0[t] !== I0[t + 2]; });
  const simp = (src, tris, err, fl) => src.length / 3 <= tris ? src : MS.simplifyWithAttributes(src, pos, 3, att, 5, [0.35, 0.35, 0.35, 0.12, 0.12], null, tris * 3, err, fl)[0];
  const sloppy = (src, tris) => { const a = simp(src, tris, 0.06, ['Prune']); if (a.length / 3 <= tris * 1.6) return a; const cov = [0.4, 0.2, 0.1, 0.05]; for (const e of cov) { const b = MS.simplifySloppy(src, pos, 3, null, tris * 3, e)[0]; if (b.length) return b; } return a; };
  const lods = [simp(I0, c.tris || 13000, 0.012, ['Prune']), 0]; if (c.whole) { // Wheels are loose parts that pruning throws away, and the body falls apart when forced lower: treat them separately.
    const low = [], rest = []; for (let t = 0; t < I0.length; t += 3) (Math.max(...[0, 1, 2].map(q => pos[I0[t + q] * 3 + 1])) < -0.5 && Math.min(...[0, 1, 2].map(q => Math.abs(pos[I0[t + q] * 3]))) > 0.5 ? low : rest).push(I0[t], I0[t + 1], I0[t + 2]);
    lods[1] = Uint32Array.from([...simp(Uint32Array.from(rest), 3600, 0.05, ['Prune']), ...simp(Uint32Array.from(low), 1600, 0.12, [])]); console.log('  loose parts', low.length / 3, 'body', rest.length / 3, '->', lods[1].length / 3);
  } else lods[1] = sloppy(lods[0], c.far || 2600);
  // Compact and order by vertex use.
  const slot = new Int32Array(nv).fill(-1), order = [], parts = []; for (const lod of lods) { const op = [], gl = []; for (let t = 0; t < lod.length; t += 3) { const g = pack[keep[lod[t]] * 24 + 6] === ID.GLASS; for (let q = 0; q < 3; q++) { const v = lod[t + q]; if (slot[v] < 0) { slot[v] = order.length; order.push(v); } (g ? gl : op).push(slot[v]); } } parts.push([op, gl]); }
  const vb = Buffer.alloc(order.length * 24); order.forEach((v, j) => pack.copy(vb, j * 24, keep[v] * 24, keep[v] * 24 + 24)); const flat = [...parts[0][0], ...parts[0][1], ...parts[1][0], ...parts[1][1]], ib = order.length > 65535 ? Buffer.from(new Uint32Array(flat).buffer) : Buffer.from(new Uint16Array(flat).buffer);
  [lo, hi] = ext(); meta.cars.push({ kind: c.k, as: c.as, v: put(vb), nv: order.length, i: put(ib), wide: order.length > 65535 ? 1 : 0, n: parts.flat().map(p => p.length), box: [lo, hi].flat().map(v => +v.toFixed(3)) });
  console.log(c.f.slice(0, 24).padEnd(24), 'k', c.k, 'verts', order.length, 'tris', parts.flat().map(p => p.length / 3).join('/'), 'scale', S.map(s => (s / S[0]).toFixed(2)).join(' '), 'len', (hi[2] - lo[2]).toFixed(2), 'h', (hi[1] - lo[1]).toFixed(2));
}
const cols = 8, rows = Math.ceil(layers.length / cols); meta.layers = layers.length; meta.cols = cols; meta.rows = rows;
await sharp({ create: { width: cols * 512, height: rows * 512, channels: 3, background: '#888' } }).composite(layers.map((b, i) => ({ input: b, raw: { width: 512, height: 512, channels: 3 }, left: i % cols * 512, top: (i / cols | 0) * 512 }))).webp({ quality: 84, effort: 6 }).toFile(out + 'cars.webp');
const js = Buffer.from(JSON.stringify(meta)), head = Buffer.alloc(8); head.writeUInt32LE(js.length, 0); const pad = Buffer.alloc((4 - (8 + js.length) % 4) % 4, 32); head.writeUInt32LE(js.length + pad.length, 0); fs.writeFileSync(out + 'cars.json', JSON.stringify(gzipSync(Buffer.concat([head, js, pad, ...chunks]), { level: 9 }).toString('base64')));
console.log('layers', layers.length, 'bin', (off / 1e6).toFixed(2), 'MB, webp', (fs.statSync(out + 'cars.webp').size / 1e6).toFixed(2), 'MB');
