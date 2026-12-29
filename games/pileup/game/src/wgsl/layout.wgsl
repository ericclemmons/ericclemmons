// Made by gen/. Do not edit: change the structs in sim/ and run build.sh.
// ==== gpu
// abi: size=1264 align=16
struct View {
    vp: array<vec4<f32>, 4>, // offset 0
    sn: array<vec4<f32>, 4>, // offset 64
    sf: array<vec4<f32>, 4>, // offset 128
    inv: array<vec4<f32>, 4>, // offset 192
    prev: array<vec4<f32>, 4>, // offset 256
    eye: vec4<f32>, // offset 320
    sun: vec4<f32>, // offset 336
    sun_c: vec4<f32>, // offset 352
    cs: vec4<f32>, // offset 368
    cu: vec4<f32>, // offset 384
    cf: vec4<f32>, // offset 400
    tan: vec4<f32>, // offset 416
    ha: vec4<f32>, // offset 432
    hb: vec4<f32>, // offset 448
    hc: vec4<f32>, // offset 464
    hx: vec4<f32>, // offset 480
    hk: vec4<f32>, // offset 496
    hero: vec4<f32>, // offset 512
    res: vec4<f32>, // offset 528
    opt: vec4<f32>, // offset 544
    gnd: vec4<f32>, // offset 560
    grade: vec4<f32>, // offset 576
    sky: vec4<f32>, // offset 592
    fx: vec4<f32>, // offset 608
    jit: vec4<f32>, // offset 624
    box_at: vec4<f32>, // offset 640
    box_by: vec4<f32>, // offset 656
    num: vec4<f32>, // offset 672
    step: vec4<f32>, // offset 688
    lamp: array<vec4<f32>, 8>, // offset 704
    scar: array<vec4<f32>, 12>, // offset 832
    heat: array<vec4<f32>, 3>, // offset 1024
    pool: array<vec4<f32>, 12>, // offset 1072
};
// abi: size=64 align=16
struct Model {
    mode: i32, // offset 0
    kind: i32, // offset 4
    pad0: u32, // offset 8
    pad1: u32, // offset 12
    h: vec4<f32>, // offset 16
    cab: vec4<f32>, // offset 32
    cab2: vec4<f32>, // offset 48
};
// abi: size=48 align=16
struct Mote {
    at: vec4<f32>, // offset 0
    vel: vec4<f32>, // offset 16
    info: vec4<f32>, // offset 32
};
// abi: size=64 align=16
struct Burst {
    at: vec4<f32>, // offset 0
    vel: vec4<f32>, // offset 16
    first: u32, // offset 32
    count: u32, // offset 36
    kind: u32, // offset 40
    seed: u32, // offset 44
    look: vec4<f32>, // offset 48
};
// ==== world
// abi: size=80 align=4
struct Inst {
    p: Vec3, // offset 0
    burnt: f32, // offset 12
    q: Quat, // offset 16
    dent: Quat, // offset 32
    rgb: Vec3, // offset 48
    seed: f32, // offset 60
    glow: f32, // offset 64
    brake: f32, // offset 68
    boom: f32, // offset 72
    live: f32, // offset 76
};
// abi: size=48 align=4
struct Sprite {
    p: Vec3, // offset 0
    size: f32, // offset 12
    kind: f32, // offset 16
    t: f32, // offset 20
    rot: f32, // offset 24
    seed: f32, // offset 28
    v: Vec3, // offset 32
    pad: f32, // offset 44
};
// abi: size=220 align=4
struct Body {
    p: Vec3, // offset 0
    q: Quat, // offset 12
    v: Vec3, // offset 28
    w: Vec3, // offset 40
    h: Vec3, // offset 52
    im: f32, // offset 64
    ii: Vec3, // offset 68
    ax: Vec3, // offset 80
    ay: Vec3, // offset 92
    az: Vec3, // offset 104
    kind: u32, // offset 116
    mode: u32, // offset 120
    lane: u32, // offset 124
    mate: u32, // offset 128
    spd: f32, // offset 132
    cruise: f32, // offset 136
    hp: f32, // offset 140
    fuse: f32, // offset 144
    boom: u32, // offset 148
    value: f32, // offset 152
    full: f32, // offset 156
    paint: u32, // offset 160
    dent: Quat, // offset 164
    burnt: f32, // offset 180
    seed: f32, // offset 184
    still: f32, // offset 188
    r: f32, // offset 192
    dv: f32, // offset 196
    pop: f32, // offset 200
    pop_t: f32, // offset 204
    alert: f32, // offset 208
    smolder: f32, // offset 212
    brake: f32, // offset 216
};
// abi: size=32 align=4
struct Solid {
    c: Vec3, // offset 0
    h: Vec3, // offset 12
    kind: u32, // offset 24
    pad: u32, // offset 28
};
// abi: size=24 align=4
struct Token {
    p: Vec3, // offset 0
    kind: u32, // offset 12
    on: u32, // offset 16
    pad: u32, // offset 20
};
// abi: size=24 align=4
struct Event {
    typ: u32, // offset 0
    p: Vec3, // offset 4
    a: f32, // offset 16
    b: f32, // offset 20
};
// abi: size=16 align=4
struct Light {
    p: Vec3, // offset 0
    power: f32, // offset 12
};
// abi: size=16 align=4
struct Ramp {
    at: f32, // offset 0
    inv: f32, // offset 4
    amp: f32, // offset 8
    pad: f32, // offset 12
};
// abi: size=40 align=4
struct Post {
    x: f32, // offset 0
    z: f32, // offset 4
    r: f32, // offset 8
    h: f32, // offset 12
    kind: u32, // offset 16
    value: f32, // offset 20
    down: u32, // offset 24
    dx: f32, // offset 28
    dz: f32, // offset 32
    pad: u32, // offset 36
};
// abi: size=40 align=4
struct Bld {
    c: Vec3, // offset 0
    h: Vec3, // offset 12
    value: f32, // offset 24
    left: f32, // offset 28
    cool: f32, // offset 32
    paint: u32, // offset 36
};
// abi: size=16 align=4
struct Scar {
    p: Vec3, // offset 0
    r: f32, // offset 12
};
// abi: size=48 align=4
struct Lane {
    axis: u32, // offset 0
    dir: f32, // offset 4
    c: f32, // offset 8
    y: f32, // offset 12
    s0: f32, // offset 16
    s1: f32, // offset 20
    speed: f32, // offset 24
    gap: f32, // offset 28
    late: u32, // offset 32
    wait: f32, // offset 36
    shut: u32, // offset 40
    pad: u32, // offset 44
};
// abi: size=72 align=4
struct Contact {
    a: u32, // offset 0
    b: u32, // offset 4
    n: Vec3, // offset 8
    ra: Vec3, // offset 20
    rb: Vec3, // offset 32
    jn: f32, // offset 44
    jt: Vec3, // offset 48
    kn: f32, // offset 60
    bias: f32, // offset 64
    mu: f32, // offset 68
};
// abi: size=48 align=4
struct Part {
    p: Vec3, // offset 0
    size: f32, // offset 12
    v: Vec3, // offset 16
    grow: f32, // offset 28
    kind: u32, // offset 32
    life: f32, // offset 36
    span: f32, // offset 40
    seed: f32, // offset 44
};
// abi: size=80 align=4
struct Chunk {
    p: Vec3, // offset 0
    v: Vec3, // offset 12
    q: Quat, // offset 24
    w: Vec3, // offset 40
    s: Vec3, // offset 52
    kind: u32, // offset 64
    life: f32, // offset 68
    paint: u32, // offset 72
    burnt: f32, // offset 76
};
// abi: size=476844 align=4
struct World {
    scene: u32, // offset 0
    seed: u32, // offset 4
    time: f32, // offset 8
    ts: f32, // offset 12
    crashed: u32, // offset 16
    done: u32, // offset 20
    damage: f32, // offset 24
    mult: f32, // offset 28
    wrecks: u32, // offset 32
    booms: u32, // offset 36
    chain: u32, // offset 40
    best_chain: u32, // offset 44
    charge: f32, // offset 48
    ready: u32, // offset 52
    since: f32, // offset 56
    clock: f32, // offset 60
    n_ev: u32, // offset 64
    n_sprite: u32, // offset 68
    n_chunk: u32, // offset 72
    n_solid: u32, // offset 76
    hub: f32, // offset 80
    ramp_x: f32, // offset 84
    ramp_d: f32, // offset 88
    ramp_len: f32, // offset 92
    ramp_h: f32, // offset 96
    deck_h: f32, // offset 100
    deck_end: f32, // offset 104
    road_w: f32, // offset 108
    steer: f32, // offset 112
    push: f32, // offset 116
    hold: u32, // offset 120
    missed: u32, // offset 124
    rng: u32, // offset 128
    n_con: u32, // offset 132
    n_lane: u32, // offset 136
    next_p: u32, // offset 140
    next_d: u32, // offset 144
    chain_t: f32, // offset 148
    slow_t: f32, // offset 152
    slow_ts: f32, // offset 156
    air: u32, // offset 160
    need: f32, // offset 164
    quiet: f32, // offset 168
    next_l: u32, // offset 172
    n_tok: u32, // offset 176
    flame: f32, // offset 180
    vx: f32, // offset 184
    rdt: f32, // offset 188
    kstart: array<u32, 12>, // offset 192
    kcount: array<u32, 12>, // offset 240
    ev: array<Event, 96>, // offset 288
    lights: array<Light, 8>, // offset 2592
    tokens: array<Token, 6>, // offset 2720
    solids: array<Solid, 16>, // offset 2864
    inst: array<Inst, 300>, // offset 3376
    chunks_out: array<Inst, 260>, // offset 27376
    sprites: array<Sprite, 2400>, // offset 48176
    bodies: array<Body, 300>, // offset 163376
    hill: array<Ramp, 4>, // offset 229376
    side: array<Ramp, 2>, // offset 229440
    base: f32, // offset 229472
    sea: f32, // offset 229476
    property: f32, // offset 229480
    snapped: u32, // offset 229484
    n_post: u32, // offset 229488
    n_bld: u32, // offset 229492
    next_k: u32, // offset 229496
    spray: f32, // offset 229500
    scars: array<Scar, 12>, // offset 229504
    scar_n: array<Scar, 12>, // offset 229696
    posts: array<Post, 160>, // offset 229888
    blds: array<Bld, 128>, // offset 236288
    lanes: array<Lane, 24>, // offset 241408
    contacts: array<Contact, 1200>, // offset 242560
    parts: array<Part, 2400>, // offset 328960
    chunks: array<Chunk, 260>, // offset 444160
    order: array<u32, 2400>, // offset 464960
    bucket: array<u32, 257>, // offset 474560
    mix: u32, // offset 475588
    spray_at: Vec3, // offset 475592
    act: array<u32, 300>, // offset 475604
    n_act: u32, // offset 476804
    unit_n: u32, // offset 476808
    unit_t: f32, // offset 476812
    unit_dir: f32, // offset 476816
    unit_lo: f32, // offset 476820
    unit_hi: f32, // offset 476824
    unit_in: u32, // offset 476828
    inbound: u32, // offset 476832
    unit_hit: u32, // offset 476836
    unit_pay: f32, // offset 476840
};
// ==== shader
// shader prelude: helpers every shader may call. Integer hashing only (pcg3d), so the GPU and
// the CPU reference agree bit for bit on the noise lattice.

const PI: f32 = 3.14159265;
const TAU: f32 = 6.28318531;

// Jarzynski & Olano, "Hash Functions for GPU Rendering" (2020).
fn pcg3d(v0: vec3u) -> vec3u {
  var v = v0 * 1664525u + 1013904223u;
  v.x += v.y * v.z;
  v.y += v.z * v.x;
  v.z += v.x * v.y;
  v = v ^ (v >> vec3u(16u));
  v.x += v.y * v.z;
  v.y += v.z * v.x;
  v.z += v.x * v.y;
  return v;
}

fn u01(h: u32) -> f32 {
  return f32(h >> 8u) * (1.0 / 16777216.0);
}

fn cell_u(p: vec2f) -> vec2u {
  return vec2u(vec2i(floor(p)) + vec2i(32768));
}

fn hash12(p: vec2f) -> f32 {
  let h = pcg3d(vec3u(cell_u(p), 7919u));
  return u01(h.x);
}

fn hash22(p: vec2f) -> vec2f {
  let h = pcg3d(vec3u(cell_u(p), 104729u));
  return vec2f(u01(h.x), u01(h.y));
}

fn hash32(p: vec2f) -> vec3f {
  let h = pcg3d(vec3u(cell_u(p), 1299709u));
  return vec3f(u01(h.x), u01(h.y), u01(h.z));
}

fn hash11(x: f32) -> f32 {
  let h = pcg3d(vec3u(u32(i32(floor(x)) + 32768), 15485863u, 2u));
  return u01(h.x);
}

fn hash13(p: vec3f) -> f32 {
  let h = pcg3d(vec3u(vec3i(floor(p)) + vec3i(32768)));
  return u01(h.x);
}

fn hash33(p: vec3f) -> vec3f {
  let h = pcg3d(vec3u(vec3i(floor(p)) + vec3i(32768)) ^ vec3u(0x9e3779b9u));
  return vec3f(u01(h.x), u01(h.y), u01(h.z));
}

// Value noise, 0..1, quintic fade.
fn vnoise(p: vec2f) -> f32 {
  let i = floor(p);
  let f = p - i;
  let u = f * f * f * (f * (f * 6.0 - 15.0) + 10.0);
  let a = hash12(i);
  let b = hash12(i + vec2f(1.0, 0.0));
  let c = hash12(i + vec2f(0.0, 1.0));
  let d = hash12(i + vec2f(1.0, 1.0));
  return mix(mix(a, b, u.x), mix(c, d, u.x), u.y);
}

fn grad2(i: vec2f, f: vec2f) -> f32 {
  let a = hash12(i) * TAU;
  return dot(vec2f(cos(a), sin(a)), f);
}

// Gradient noise, about -0.7..0.7, quintic fade.
fn gnoise(p: vec2f) -> f32 {
  let i = floor(p);
  let f = p - i;
  let u = f * f * f * (f * (f * 6.0 - 15.0) + 10.0);
  let a = grad2(i, f);
  let b = grad2(i + vec2f(1.0, 0.0), f - vec2f(1.0, 0.0));
  let c = grad2(i + vec2f(0.0, 1.0), f - vec2f(0.0, 1.0));
  let d = grad2(i + vec2f(1.0, 1.0), f - vec2f(1.0, 1.0));
  return mix(mix(a, b, u.x), mix(c, d, u.x), u.y);
}

fn grad3(i: vec3f, f: vec3f) -> f32 {
  let g = hash33(i) * 2.0 - 1.0;
  return dot(normalize(g + vec3f(0.0001, 0.0, 0.0)), f);
}

// 3D gradient noise (the third axis is usually time), about -0.8..0.8.
fn gnoise3(p: vec3f) -> f32 {
  let i = floor(p);
  let f = p - i;
  let u = f * f * f * (f * (f * 6.0 - 15.0) + 10.0);
  let n000 = grad3(i, f);
  let n100 = grad3(i + vec3f(1.0, 0.0, 0.0), f - vec3f(1.0, 0.0, 0.0));
  let n010 = grad3(i + vec3f(0.0, 1.0, 0.0), f - vec3f(0.0, 1.0, 0.0));
  let n110 = grad3(i + vec3f(1.0, 1.0, 0.0), f - vec3f(1.0, 1.0, 0.0));
  let n001 = grad3(i + vec3f(0.0, 0.0, 1.0), f - vec3f(0.0, 0.0, 1.0));
  let n101 = grad3(i + vec3f(1.0, 0.0, 1.0), f - vec3f(1.0, 0.0, 1.0));
  let n011 = grad3(i + vec3f(0.0, 1.0, 1.0), f - vec3f(0.0, 1.0, 1.0));
  let n111 = grad3(i + vec3f(1.0, 1.0, 1.0), f - vec3f(1.0, 1.0, 1.0));
  let x00 = mix(n000, n100, u.x);
  let x10 = mix(n010, n110, u.x);
  let x01 = mix(n001, n101, u.x);
  let x11 = mix(n011, n111, u.x);
  return mix(mix(x00, x10, u.y), mix(x01, x11, u.y), u.z);
}

// Fractal sum of gradient noise, about -1..1.
fn fbm(p0: vec2f, octaves: i32) -> f32 {
  var p = p0;
  var a = 0.5;
  var s = 0.0;
  for (var i = 0; i < octaves; i++) {
    s += a * gnoise(p);
    p = vec2f(p.x * 1.6 + p.y * 1.2, p.y * 1.6 - p.x * 1.2) + vec2f(17.13, 9.71);
    a *= 0.5;
  }
  return s * 1.4;
}

fn rot2(p: vec2f, a: f32) -> vec2f {
  let c = cos(a);
  let s = sin(a);
  return vec2f(c * p.x - s * p.y, s * p.x + c * p.y);
}

// Centred, aspect-correct coordinates: y up, the short side spans -0.5..0.5.
fn aspect_uv(px: vec2f) -> vec2f {
  let r = frame.resolution;
  let m = min(r.x, r.y);
  return vec2f(px.x - 0.5 * r.x, 0.5 * r.y - px.y) / m;
}

fn srgb_to_linear(c: vec3f) -> vec3f {
  let lo = c / 12.92;
  let hi = pow((max(c, vec3f(0.0)) + 0.055) / 1.055, vec3f(2.4));
  return select(hi, lo, c <= vec3f(0.04045));
}

fn linear_to_srgb(c: vec3f) -> vec3f {
  let x = max(c, vec3f(0.0));
  let lo = x * 12.92;
  let hi = 1.055 * pow(x, vec3f(1.0 / 2.4)) - 0.055;
  return select(hi, lo, x <= vec3f(0.0031308));
}

fn linear_to_oklab(c: vec3f) -> vec3f {
  let l = 0.4122214708 * c.r + 0.5363325363 * c.g + 0.0514459929 * c.b;
  let m = 0.2119034982 * c.r + 0.6806995451 * c.g + 0.1073969566 * c.b;
  let s = 0.0883024619 * c.r + 0.2817188376 * c.g + 0.6299787005 * c.b;
  let l_ = pow(max(l, 0.0), 1.0 / 3.0);
  let m_ = pow(max(m, 0.0), 1.0 / 3.0);
  let s_ = pow(max(s, 0.0), 1.0 / 3.0);
  return vec3f(
    0.2104542553 * l_ + 0.7936177850 * m_ - 0.0040720468 * s_,
    1.9779984951 * l_ - 2.4285922050 * m_ + 0.4505937099 * s_,
    0.0259040371 * l_ + 0.7827717662 * m_ - 0.8086757660 * s_);
}

fn oklab_to_linear(c: vec3f) -> vec3f {
  let l_ = c.x + 0.3963377774 * c.y + 0.2158037573 * c.z;
  let m_ = c.x - 0.1055613458 * c.y - 0.0638541728 * c.z;
  let s_ = c.x - 0.0894841775 * c.y - 1.2914855480 * c.z;
  let l = l_ * l_ * l_;
  let m = m_ * m_ * m_;
  let s = s_ * s_ * s_;
  return vec3f(
    4.0767416621 * l - 3.3077115913 * m + 0.2309699292 * s,
    -1.2684380046 * l + 2.6097574011 * m - 0.3413193965 * s,
    -0.0041960863 * l - 0.7034186147 * m + 1.7076147010 * s);
}

fn srgb_to_oklab(c: vec3f) -> vec3f {
  return linear_to_oklab(srgb_to_linear(c));
}

fn oklab_to_srgb(c: vec3f) -> vec3f {
  return linear_to_srgb(oklab_to_linear(c));
}

// Perceptual blend of two sRGB colours.
fn mix_oklab(a: vec3f, b: vec3f, t: f32) -> vec3f {
  return oklab_to_srgb(mix(srgb_to_oklab(a), srgb_to_oklab(b), t));
}

// Inigo Quilez's cosine palette.
fn palette(t: f32, a: vec3f, b: vec3f, c: vec3f, d: vec3f) -> vec3f {
  return a + b * cos(TAU * (c * t + d));
}

fn luma(c: vec3f) -> f32 {
  return dot(c, vec3f(0.2126, 0.7152, 0.0722));
}

// Jimenez's interleaved gradient noise, 0..1, per device pixel.
fn ign(px: vec2f) -> f32 {
  let p = floor(px);
  return fract(52.9829189 * fract(0.06711056 * p.x + 0.00583715 * p.y));
}

fn bayer2(p: vec2u) -> u32 {
  let x = p.x & 1u;
  let y = p.y & 1u;
  return ((x ^ y) << 1u) | y;
}

// Ordered-dither thresholds in 0..1.
fn bayer4(px: vec2f) -> f32 {
  let p = vec2u(floor(px));
  let v = bayer2(p) * 4u + bayer2(p >> vec2u(1u));
  return (f32(v) + 0.5) / 16.0;
}

fn bayer8(px: vec2f) -> f32 {
  let p = vec2u(floor(px));
  let v = bayer2(p) * 16u + bayer2(p >> vec2u(1u)) * 4u + bayer2(p >> vec2u(2u));
  return (f32(v) + 0.5) / 64.0;
}

// Signed film grain from the pixel grid (does not swim when the box scales).
fn grain(px: vec2f, amount: f32) -> f32 {
  let h = pcg3d(vec3u(vec2u(floor(px)), u32(frame.seed) + 77u));
  return (u01(h.x) + u01(h.y) - 1.0) * amount;
}

fn sd_round_box(p: vec2f, b: vec2f, r: f32) -> f32 {
  let q = abs(p) - b + r;
  return length(max(q, vec2f(0.0))) + min(max(q.x, q.y), 0.0) - r;
}
