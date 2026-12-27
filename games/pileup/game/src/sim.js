// Loads the Blood wasm module and mirrors the World layout from sim/world.blood.
const HDR = { scene: 0, seed: 1, time: 2, ts: 3, crashed: 4, done: 5, damage: 6, mult: 7, wrecks: 8, booms: 9, chain: 10, best: 11,
  charge: 12, ready: 13, since: 14, clock: 15, nEv: 16, nSprite: 17, nChunk: 18, nSolid: 19, hub: 20, rampX: 21, rampD: 22, rampLen: 23,
  rampH: 24, deckH: 25, deckEnd: 26, roadW: 27, missed: 31, need: 41, nTok: 44 };
const MAXB = 300, MAXO = 160, MAXU = 128; // As in sim/world.blood.
const AT = (() => {
  let o = 48; const at = {};
  for (const [k, words] of [['kstart', 12], ['kcount', 12], ['ev', 96 * 6], ['lights', 8 * 4], ['tokens', 6 * 6], ['solids', 16 * 8],
    ['inst', MAXB * 20], ['chunks', 260 * 20], ['sprites', 2400 * 12], ['bodies', MAXB * 55],
    ['hill', 16], ['side', 8], ['town', 8], ['scars', 48], ['scarN', 48], ['posts', MAXO * 10], ['blds', MAXU * 10]]) { at[k] = o; o += words; }
  return at;
})();
const BODY = 55, EV = { IMPACT: 1, BOOM: 2, MONEY: 3, TOKEN: 4, CRASH: 5, READY: 6, IGNITE: 7, DONE: 8, LAND: 9, HORN: 10, BREAKER: 11, KNOCK: 12, UNIT: 13 };
const sim = {
  async load(b64) {
    const raw = atob(b64), bytes = new Uint8Array(raw.length);
    for (let i = 0; i < raw.length; i++) bytes[i] = raw.charCodeAt(i);
    const { instance } = await WebAssembly.instantiate(bytes, {});
    const e = this.e = instance.exports;
    if (e.__wasm_call_ctors) e.__wasm_call_ctors();
    this.size = e.pl_size() >>> 0;
    this.ptr = e.blood_alloc(this.size, 16) >>> 0;
    this.f = new Float32Array(e.memory.buffer, this.ptr, this.size / 4);
    this.u = new Uint32Array(e.memory.buffer, this.ptr, this.size / 4);
  },
  init(seed, scene, mix = 0) { this.u.fill(0); this.e.pl_init(this.ptr, 1, seed, scene | mix << 8); },
  tick(dt, steer, push, hold) { this.e.pl_tick(this.ptr, 1, dt, steer, push, hold); },
  present(e, d) { this.e.pl_present(this.ptr, 1, e[0], e[1], e[2], d[0], d[1], d[2]); },
  events() {
    const n = this.u[HDR.nEv], out = [];
    for (let i = 0; i < n; i++) { const o = AT.ev + i * 6, f = this.f; out.push({ t: this.u[o], p: [f[o + 1], f[o + 2], f[o + 3]], a: f[o + 4], b: f[o + 5] }); }
    this.u[HDR.nEv] = 0; return out;
  },
  // Tell the simulation what stands near the crash, so it can be broken.
  town(posts, blds) {
    const f = this.f, u = this.u; posts.slice(0, MAXO).forEach((p, i) => { const o = AT.posts + i * 10; f[o] = p.x; f[o + 1] = p.z; f[o + 2] = p.r; f[o + 3] = p.h; u[o + 4] = p.kind; f[o + 5] = p.value; });
    blds.slice(0, MAXU).forEach((b, i) => { const o = AT.blds + i * 10; f.set([...b.c, ...b.h, b.value, b.value, 0], o); u[o + 9] = b.paint; }); u[AT.town + 4] = Math.min(MAXO, posts.length); u[AT.town + 5] = Math.min(MAXU, blds.length);
  },
  get property() { return this.f[AT.town + 2]; }, get snapped() { return this.u[AT.town + 3]; },
  // First responders: on their way, wrecked, and what the damage to them came to.
  units() { const n = this.size / 4; return { inbound: this.u[n - 3], hit: this.u[n - 2], pay: this.f[n - 1] }; },
  h(k) { return this.f[HDR[k]]; }, n(k) { return this.u[HDR[k]]; },
  hero() { const o = AT.bodies, f = this.f; return { p: [f[o], f[o + 1], f[o + 2]], v: [f[o + 7], f[o + 8], f[o + 9]], spd: f[o + 33] }; },
};
