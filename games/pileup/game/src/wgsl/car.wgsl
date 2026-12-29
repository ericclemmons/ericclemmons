// Vehicles, debris, pickups and street props, bent out of shape in the vertex shader.
@group(2) @binding(0) var tiles: texture_2d_array<f32>;
@group(2) @binding(1) var atlas: texture_2d<f32>;
@group(3) @binding(0) var<uniform> M: Model;
override GLASS = false;

struct CarIn {
  @location(0) pos: vec4f, @location(1) nrm: vec4f, @location(2) col: vec4f, @location(3) uv: vec2f, @location(9) id: vec2u, @location(10) met: vec4f,
  @location(4) iP: vec4f, @location(5) iQ: vec4f, @location(6) iDent: vec4f, @location(7) iRgb: vec4f, @location(8) iFlag: vec4f,
}
struct Placed { w: vec3f, l: vec3f, dmg: f32 }
fn place(a: CarIn) -> Placed {
  var p = a.pos.xyz * 10.; let L = p; var dmg = 0.;
  if (M.mode == 1) {
    let H = M.h.xyz; let z = clamp(p.z / H.z, -1.15, 1.15); let x = p.x / H.x; let y = p.y / H.y;
    let f = ss(.1, 1., -z) * a.iDent.x; let r = ss(.1, 1., z) * a.iDent.y; let l = ss(.05, 1., -x) * a.iDent.z; let s = ss(.05, 1., x) * a.iDent.w; let C = min(H.z * .42, 1.35);
    dmg = min(f + r + l + s + a.iFlag.z * .35, 2.); p.z += (f - r) * C; p.x += (l - s) * H.x * .6; let w = min(dmg, 1.4); let sd = a.iRgb.w * 37.;
    let k = vec3f(sin(L.y * 6.1 + L.z * 4.3 + sd) + .5 * sin(L.z * 13. + L.y * 9. + sd * 2.), sin(L.z * 7.3 + L.x * 3.7 + sd * 1.7) + .6 * abs(sin(L.z * 5. + L.x * 6. + sd)), sin(L.x * 7.1 + L.y * 5.3 + sd * 2.3) + .5 * sin(L.x * 15. + L.z * 8. + sd));
    p += k * w * vec3f(.055, .07, .06) * min(H.y, 1.2); p.y -= ss(-.2, 1., y) * min(dmg, 1.2) * .24 * H.y;
    if (a.iFlag.z > .5 && a.id.x == 6u) { p = vec3f(p.x * .85, -H.y + (p.y + H.y) * .45, p.z); }
  } else if (M.mode == 2) { p *= a.iDent.xyz; }
  return Placed(a.iP.xyz + turnq(a.iQ, p), L, dmg);
}

struct CarOut {
  @builtin(position) pos: vec4f, @location(0) y: f32, @location(1) p: vec3f, @location(2) n: vec3f, @location(3) l: vec3f, @location(4) c: vec4f, @location(5) uv: vec2f, @location(6) d: f32, @location(7) m: f32,
  @location(8) @interpolate(flat) id: vec2u, @location(9) @interpolate(flat) I: vec4f, @location(10) @interpolate(flat) F: vec4f, @location(11) @interpolate(flat) E: vec3f, @location(12) @interpolate(flat) Q: vec4f,
}
@vertex fn vs(a: CarIn) -> CarOut {
  let P = place(a); var w = P.w; var o: CarOut; o.d = P.dmg; o.l = P.l; o.y = w.y; let g = hill(w.xz); o.Q = a.iQ;
  o.E = turnq(vec4f(-a.iQ.xyz, a.iQ.w), V.eye.xyz - a.iP.xyz - vec3f(0., hill(a.iP.xz), 0.));
  let dg = vec2f(hill(a.iP.xz + vec2f(1., 0.)), hill(a.iP.xz + vec2f(0., 1.))) - hill(a.iP.xz);
  w.y += g; o.p = w; var n = turnq(a.iQ, a.nrm.xyz); n = vec3f(n.x - dg.x * n.y, n.y, n.z - dg.y * n.y); o.n = n; o.c = a.col; o.uv = a.uv; o.id = a.id; o.I = a.iRgb;
  o.F = vec4f(a.iP.w, a.iFlag.x, a.iFlag.y, a.iFlag.w); o.m = a.met.x; o.pos = clip(w, g); return o;
}
@vertex fn vs_shadow(a: CarIn) -> @builtin(position) vec4f { var w = place(a).w; w.y += hill(w.xz); return V.vp * vec4f(w, 1.); }

// ---- Who is inside. A ray through the glass is tested against simple solid shapes in the vehicle's own space, so seats, drivers and
// passengers shift correctly as you move past. M.cab: head height, first row, rows, spacing. M.cab2: seat offset, is it a bus.
fn hh(a: f32, b: f32) -> f32 { return fract(sin(a * 127.1 + b * 311.7 + 3.3) * 43758.55); }
struct Hit { t: f32, c: vec3f, n: vec3f }
var<private> K: Hit; // The nearest thing found so far.
fn ell(o: vec3f, d: vec3f, c: vec3f, r: vec3f) -> vec4f {
  let p = (o - c) / r; let q = d / r; let a = dot(q, q); let b = dot(p, q); let k = b * b - a * (dot(p, p) - 1.); if (k < 0.) { return vec4f(0., 0., 0., 1e9); }
  let t = (-b - sqrt(k)) / a; if (t < 0.) { return vec4f(0., 0., 0., 1e9); } return vec4f(normalize((p + q * t) / r), t);
}
fn slab(o: vec3f, d: vec3f, c: vec3f, h: vec3f) -> vec4f {
  let i = 1. / (abs(d) + 1e-5) * sign(d + 1e-7); let a = (c - o) * i; let k = abs(i) * h; let x = a - k; let y = a + k;
  let t = max(x.x, max(x.y, x.z)); let e = min(y.x, min(y.y, y.z)); if (e < t || t < 0.) { return vec4f(0., 0., 0., 1e9); }
  return vec4f(-sign(d) * step(x.yzx, x.xyz) * step(x.zxy, x.xyz), t);
}
fn keep(h: vec4f, c: vec3f) { if (h.w < K.t) { K = Hit(h.w, c, h.xyz); } }
fn sitter(o: vec3f, d: vec3f, c: vec3f, h: f32, sz: f32, drv: bool) {
  let m = c - vec3f(0., .25, 0.) - o; let b = dot(m, d); if (dot(m, m) - b * b > .42 || b < -.6) { return; }
  let sk = mix(vec3f(.55, .34, .23), vec3f(.085, .043, .026), hh(h, 1.)); let ha = mix(vec3f(.018, .012, .01), vec3f(.2, .11, .05), step(.72, hh(h, 2.)) * hh(h, 3.));
  var sh = pow(vec3f(hh(h, 4.), hh(h, 5.), hh(h, 6.)), vec3f(1.5)) * .6 + .05; sh = mix(vec3f(dot(sh, vec3f(.33))), sh, .42) * .85;
  let hd = vec3f(.08, .118, .1) * sz; var t = ell(o, d, c, hd);
  if (t.w < K.t) {
    let q = (o + d * t.w - c) / hd; let cap = hh(h, 7.) < .16; let hr = q.y * .8 + q.z * .75 > select(select(.34, -.12, hh(h, 8.) < .45), .22, cap); var C = sk; if (hr) { C = select(ha, sh * .6 + .02, cap); }
    if (!hr && q.z < -.4) { let e = length(vec2f(abs(q.x) - .36, (q.y - .1) * 1.5)); C *= .25 + .75 * ss(.1, .17, e); C = mix(C, vec3f(.3, .09, .07) * (.5 + C), (1. - ss(.04, .09, abs(q.y + .46))) * (1. - ss(.26, .34, abs(q.x)))); if (hh(h, 9.) < .25 && abs(q.y - .12) < .14) { C = vec3f(.01); } }
    K = Hit(t.w, C, t.xyz);
  }
  if (hh(h, 8.) < .3) { keep(ell(o, d, c + vec3f(0., -.09, .045) * sz, vec3f(.092, .15, .08) * sz), ha); }
  keep(ell(o, d, c + vec3f(0., -.42, .05) * sz, vec3f(.185, .29, .13) * sz), sh);
  keep(ell(o, d, c + vec3f(0., -.235, .045) * sz, vec3f(.225, .085, .095) * sz), sh);
  if (drv) { for (var i = 0; i < 2; i++) { let s = f32(i) * 2. - 1.; t = ell(o, d, c + vec3f(s * .17, -.34, -.2), vec3f(.05, .055, .21)); keep(t, select(sh, sk, (o + d * t.w).z < c.z - .22)); } }
}
fn seat(o: vec3f, d: vec3f, c: vec3f, up: vec3f) {
  let b = select(0., .05, M.cab2.y > .5); keep(slab(o, d, c + vec3f(0., -.38 + b, .2), vec3f(.22 + b * .6, .3 + b * 2., .06)), up);
  if (b == 0.) { keep(slab(o, d, c + vec3f(0., .0, .2), vec3f(.12, .085, .045)), up * .8); }
}
// Everyone on board: seed s, live 1 with a driver, .6 once the driver has climbed out, 0 for wrecked or parked. bag is how far airbags are out.
fn aboard(o: vec3f, d: vec3f, s0: f32, live: f32, bag: f32, seats: bool, up: vec3f) {
  K = Hit(1e9, vec3f(0.), vec3f(0., 1., 0.)); let drv = live > .9; let ppl = live > .5; let s = floor(s0 * 997.); let cab = M.cab; let ox = M.cab2.x;
  if (M.cab2.y < .5) {
    for (var i = 0; i < 4; i++) {
      let r = f32(i / 2); let x = f32(i & 1) * 2. - 1.; if (r >= cab.z) { break; }
      let c = vec3f(x * ox, cab.x + (hh(s, f32(i)) - .5) * .05, cab.y + r * cab.w); let d0 = i == 0;
      if (select(ppl && hh(s, f32(i) + 20.) < select(.24, .42, i == 1), drv, d0)) { sitter(o, d, c, s + f32(i) * 13., 1., d0); }
      if (seats) { seat(o, d, c, up); }
      if (bag > 0. && r == 0.) { keep(ell(o, d, c + vec3f(0., -.2, -.3), vec3f(.23, .25, .17) * bag), vec3f(.62, .6, .56)); }
    }
    return;
  }
  if (drv) { sitter(o, d, vec3f(-ox, cab.x + .12, cab.y - 1.), s + 77., 1.05, true); }
  let side = abs(d.x) > abs(d.z) * .4; let sx = select(1., -1., d.x < 0.); let sz = select(1., -1., d.z < 0.); var r0 = (o.z - cab.y) / cab.w; r0 = select(ceil(r0), floor(r0), d.z < 0.); r0 = clamp(r0, 0., cab.z - 1.);
  for (var i = 0; i < 5; i++) {
    var x: f32; var r: f32;
    if (side) { if (i > 3) { break; } x = (f32(i) - 1.5) * sx; x = select(-1., 1., x > 0.) * select(ox - .27, ox + .17, abs(x) > 1.); r = floor((o.z + d.z * (x - o.x) / d.x - cab.y) / cab.w + .5); }
    else { r = r0 + f32(i) * sz; let q = o.x + d.x * (cab.y + r * cab.w - o.z) / d.z; x = select(-1., 1., q > 0.) * select(ox - .27, ox + .17, abs(q) > ox - .05); }
    if (r < 0. || r > cab.z - 1.) { continue; }
    let h = s + r * 7. + x * 3.1; let c = vec3f(x, cab.x + (hh(h, 30.) - .5) * .14, cab.y + r * cab.w);
    if (ppl && hh(h, 31.) < .62) { sitter(o, d, c, h, select(1., .9, cab.w < .8), false); }
    if (seats) { seat(o, d, vec3f(x, cab.x - .06, c.z), up); } if (K.t < 1e8) { break; }
  }
}
// The whole inside of a vehicle seen through its glass: seats, people, lining, and daylight through the far windows.
fn cabin(i: CarOut, wn: vec3f, sh: f32) -> vec3f {
  let o = i.l; let d = normalize(i.l - i.E); let bus = M.cab2.y > .5; let dst = length(V.eye.xyz - i.p); let cab = M.cab;
  var up = mix(vec3f(.03), vec3f(.16, .12, .085), step(.6, fract(i.I.w * 7.7))); if (M.kind == 5) { up = select(vec3f(.3, .03, .025), vec3f(.035, .06, .045), cab.w < .8); }
  if (cab.z < .5 || dst > 130.) { return irr(wn) * .02; }
  let bag = select(0., ss(.25, .6, i.d + i.F.x * .5), i.F.w < .5); aboard(o, d, i.I.w, i.F.w, bag, true, up);
  let am = irr(vec3f(0., 1., 0.)) * .55 + irr(wn) * .5; let lamp = select(vec3f(0.), vec3f(1., .84, .6) * V.sun_c.w * .55 * step(.5, i.F.w), bus);
  if (K.t < 1e8) { let w = turnq(i.Q, K.n); return K.c * (am * (.62 + .38 * w.y) + V.sun_c.rgb * (max(dot(w, V.sun.xyz), 0.) * .3 + .05) * sh + lamp * (.6 + .5 * K.n.y)); }
  let W = M.h.x * .86; let y0 = cab.x - .16; let y1 = cab.x + select(.2, .42, bus);
  let tx = (W * sign(d.x) - o.x) / select(d.x, 1e-4, abs(d.x) < 1e-4); let ty = (select(cab.x - select(.85, 1.15, bus), y1, d.y > 0.) - o.y) / select(d.y, 1e-4, abs(d.y) < 1e-4); let h = o + d * min(max(tx, 0.), max(ty, 0.));
  if (tx < ty && h.y > y0) { let pil = select(ss(.05, .09, abs(h.z - cab.y - .25)), step(.16, abs(fract((h.z - cab.y) / cab.w + .5) - .5)), bus); return mix(am * .05, env(turnq(i.Q, d), 2.5) * .62, pil); }
  if (d.y > 0.) { return vec3f(.34, .33, .3) * (am * .6 + lamp * 1.6); } return vec3f(.045) * (am + lamp);
}

@fragment fn fs(i: CarOut) -> @location(0) vec4f {
  at_px = i.pos.xy; if (i.y < V.tan.w) { discard; }
  let id = i32(i.id.x); let ly = i32(i.id.y); var n = normalize(i.n); let v = normalize(V.eye.xyz - i.p); var gn = normalize(cross(dpdx(i.p), dpdy(i.p))); if (dot(gn, v) < 0.) { gn = -gn; }
  var tx = vec4f(1.); if (ly > 0) { tx = textureSample(tiles, lr, i.uv, ly - 1); }
  let kind = M.kind; let H = M.h.xyz; let I = i.I; let vL = i.l; let vD = i.d; let night = V.sun_c.w; let blood = V.opt.x > .5; let T = V.sun.w;
  var b = lin(i.c.rgb) * tx.rgb; var r = i.c.a; var m = i.m; var coat = 0.; var ao = 1.; let burnt = i.F.x; let live = i.F.w; var e = vec3f(0.);
  let nd = dot(n, v); if (nd < 0.) { if (nd < -.2) { n = -n; } else { n = normalize(n - v * nd * 1.05); } }
  if (vD > .05) { n = normalize(mix(n, gn, min(vD * 2.2, mix(.85, .45, step(.5, burnt))))); }
  if (id == 0) { b *= lin(I.rgb); b = sat(b, .9) * .8; r = .36; m = .3; coat = 1.; if (kind == 8 || kind == 9) { r = .32; m = .55; coat = .25; } }
  else if (id == 15) {
    if (kind == 0) { coat = 1.; r = min(r, .3); m = max(m, .2); b *= .95; } else if (kind == 5) { r = .35; coat = .7; m = 0.; }
    else if (kind == 9) { b *= mix(vec3f(1.), lin(I.rgb), .55); r = .4; m = .1;
      let q = vec2f(vL.z / -8.4 * sign(vL.x) + .5, (vL.y - .55) / 1.05 + .5); if (abs(vL.x) > 1.12 && q.x > 0. && q.x < 1. && q.y > 0. && q.y < 1.) { b = textureSample(atlas, ac, vec2f(q.x, mix(.5, .375, q.y))).rgb; }
    } else { coat = .8; }
  } else if (id == 6) { r = max(r, .55); m *= .7; }
  if (kind == 5 && b.b > b.r * 1.5) { b = vec3f(dot(b, vec3f(.33))); }
  if (kind == 8 && m > .9 && id == 2) { b = mix(vec3f(.62), lin(I.rgb) * 1.1, .55); r = .3; m = .8; }
  else if (id == 12) { e = b * 1.5; } else if (id == 11) { let t = textureSample(atlas, ac, i.uv).rgb; b = t; e = t * .9; }
  var pane = false;
  if (M.mode == 1 && kind == 5 && M.cab.w < .8 && id == 15) {
    let mx = top(tx.rgb); let mn = min(tx.r, min(tx.g, tx.b)); pane = vL.y > .27 && vL.y < .95 && mn > .3 && mx - mn < .2 && abs(i.n.y) < .6;
    // Rub rails and roof ribs, pressed into the sheet metal.
    if (!pane && mx - mn > .2 && vL.z > -4.3) {
      let a = max(fwidth(vL.y), .002); var k = 0.; var dk = 0.;
      for (var j = 0; j < 3; j++) { let q = (vL.y - select(select(-.62, -.28, j == 1), .16, j == 0)) / .055; if (abs(q) < 1.6) { k += sin(q * 1.96) * exp(-a * 30.); dk = max(dk, 1. - ss(.75, 1.1, abs(q))); } }
      n = normalize(n + vec3f(0., k * .55, 0.)); b = mix(b, vec3f(.018), dk * step(1.05, abs(vL.x))); let s = abs(fract(vL.z / .73 + .5) - .5) * .73; b *= 1. - .35 * ss(.012, .004, s) * step(vL.y, .25) * step(1.05, abs(vL.x));
    }
  }
  let zf = vL.z / H.z;
  if (M.mode == 1 && id != 0 && id != 1 && live > .5) {
    let lum = grey(b);
    if (zf > select(.72, .5, kind == 0) && abs(vL.x) > H.x * .3 && b.r > .12 && b.g < b.r * .12 + .01 && vL.y > -H.y * .7) { e += vec3f(3.2, .1, .05) * (.25 + night * .9 + i.F.z * 2.6) * ss(.1, .4, b.r); }
    if (zf < -.78 && abs(vL.x) > H.x * .42 && abs(vL.y + H.y * .12) < H.y * .4 && lum > .12 && abs(b.r - b.b) < .25) { e += vec3f(1., .92, .75) * (.3 + night * 5.) * ss(.1, .45, lum); }
  }
  // Light bars on the police, fire and ambulance: red one side, blue the other. Mirrors beacon() in gpu.js.
  if (M.mode == 1 && I.w >= 2. && id != 0 && id != 1 && vL.y > H.y * .3) {
    let sd = step(0., vL.x); let ph = fract(T * 1.7 + I.w * 3.); let on = step(abs(sd * .5 + .25 - ph), .21) * step(.3, fract(ph * 8.));
    var bar = b.r > .1 && b.g < b.r * .4; if (kind == 1) { bar = vL.y > H.y * .78; } else if (kind == 6) { bar = b.r > .2 && b.g < b.r * .8 && b.b < b.r * .4; }
    if (bar) { b = mix(b, select(vec3f(.5, .02, .01), vec3f(.02, .05, .5), sd > .5 && kind == 1), .7); e = select(vec3f(6., .2, .08), vec3f(.25, .7, 6.), sd > .5 && kind != 6) * (.06 + on) * (1. - burnt); }
  }
  if (kind == 8 && M.mode == 1) {
    let bz = min(abs(abs(vL.z) - 2.9), abs(vL.z)); if (abs(vL.x) > .5 && vL.y > -.6) { b *= 1. - .5 * ss(.05, .0, bz); }
    let q = vec2f(abs(vL.z - 3.6), abs(vL.y - .5)); if (abs(vL.x) > 1. && q.x + q.y < .42) { b = select(vec3f(.75, .04, .02), vec3f(.9), q.x + q.y > .36); m = 0.; r = .5; }
  }
  if (M.mode > 0 && M.mode < 3) {
    let q = vn(vL * 3.1 + I.w * 9.); let q2 = vn(vL * 11. + I.w * 5.); var c = saturate(burnt * 1.5 - .45 * q - .15 * q2);
    if (vD > .12 && id != 1) {
      let fs = vn(vec3f(vL.x * 9., vL.y * 34., vL.z * 7.) + I.w * 20.); let sc = ss(.74, .84, fs * .55 + q * .35 + min(vD, 1.) * .16) * ss(.2, .7, vD);
      b = mix(b, vec3f(.3, .3, .31), sc * .8); coat *= 1. - sc * .8; m = mix(m, .8, sc); r = mix(r, .42, sc); b *= 1. - .3 * ss(.3, 1.2, vD) * q2; ao *= 1. - .35 * ss(.1, 1., vD) * q;
    }
    // Blood mode: soaked. Splashes that join up as it takes more hits, running down the sides.
    if (blood) {
      let dr = vn(vec3f(vL.x * 7., vL.y * 1.1, vL.z * 7.) + I.w * 11.); let sp = burnt * 1.25 + (q - .5) * .75 + (q2 - .5) * .4 + (dr - .5) * .55 * step(n.y, .6) - .42; let w = ss(0., .05, sp) * step(.01, burnt);
      b = mix(b, mix(vec3f(.13, .002, .0025), vec3f(.035, .0006, .001), ss(.0, .55, sp)), w * select(.97, .8, id == 1)); r = mix(r, .1, w); m *= 1. - w; coat = mix(coat, .9, w); c = 0.;
    }
    // Burnt out: soot, bare scaled steel, rust along the edges, pale ash where it lies flat, and the last of the heat in the seams.
    if (c > 0.) {
      let fp = length(fwidth(vL)); let q3 = select(.5, vn(vL * 31.), fp < .05); let ru = ss(.42, .75, q2 * .6 + q3 * .5); let as_ = ss(.35, .95, n.y) * ss(.35, .8, q);
      var bc = mix(vec3f(.022, .021, .021), vec3f(.085, .08, .077), ss(.3, .8, q3 * .5 + q * .5)); bc = mix(bc, vec3f(.15, .062, .026), ru * .62); bc = mix(bc, vec3f(.2, .19, .18), as_ * .5); if (id == 1) { bc = vec3f(.006); }
      b = mix(b, bc, c); r = mix(r, .62 + .25 * q3, c); m = mix(m, .25, c);
    }
    coat *= 1. - c; e *= 1. - c;
    if (i.F.y > 0. && !blood) { let hz = ss(.5, .85, vn(vL * 1.7 + vec3f(0., -T * .7, T * .2))); e += vec3f(1.9, .36, .03) * i.F.y * hz * (pow(vn(vL * 19. + I.w * 3.), 3.) * 1.6 + .1 * q2); }
  }
  if (M.mode == 1) { ao *= mix(.45, 1., ss(-1., -.25, vL.y / H.y)); }
  if (id == 1 || pane) {
    var cr = 0.; let dm = vD + burnt * .6; if (dm > .12) { let c = floor(vL * 9. + vn(vL * 5.) * 2.); let s = h1(c + floor(I.w * 97.)); cr = ss(.55, .95, s) * min(dm * 2., 1.); if (GLASS && s < dm * 1.25 - .35) { discard; } }
    let nv = max(dot(n, v), 0.); let fr = .05 + .95 * pow(1. - nv, 5.); var s = env(reflect(-v, n), 0.) * fr; let sh = shadow(i.p, n); s += V.sun_c.rgb * sh * min(ggx(max(dot(n, normalize(V.sun.xyz + v)), 0.), .07) * .02, 20.);
    var tint = vec3f(.012, .016, .018) * irr(n); if (!GLASS && M.mode == 1 && M.cab.z > .5 && V.cu.w < .5) { tint += cabin(i, normalize(i.n), sh) * (1. - fr) * mix(vec3f(.8, .84, .82), vec3f(.3, .32, .32), step(.82, fract(I.w * 13.)) * step(f32(kind), 4.5)) * (1. - .7 * burnt); }
    let a = select(1., saturate(.3 + fr + cr * .4), GLASS); return vec4f(enc(fogged(s + tint + cr * irr(n) * .5, i.p)).rgb, a);
  }
  let c = light(i.p, n, v, b, r, m, ao, coat, normalize(mix(normalize(i.n), n, step(.05, vD)))) + e; return enc(fogged(c, i.p));
}

// People inside nearby cars, which have real seats: drawn through the glass at their true depth, so the seats hide them properly.
struct CrewOut { @location(0) c: vec4f, @builtin(frag_depth) z: f32 }
@fragment fn fs_crew(i: CarOut) -> CrewOut {
  at_px = i.pos.xy; if (i.id.x != 1u) { discard; }
  let d = normalize(i.l - i.E); let bag = select(0., ss(.25, .6, i.d + i.F.x * .5), i.F.w < .5); aboard(i.l, d, i.I.w, i.F.w, bag, false, vec3f(0.)); if ((K.t > 9. && M.kind != 5) || K.t > 1e8) { discard; }
  let w = i.p + turnq(i.Q, d) * K.t; let n = turnq(i.Q, K.n); let q = V.vp * vec4f(w, 1.); let sh = shadow(i.p, n); let bus = M.cab2.y > .5;
  let c = K.c * (1. - .75 * i.F.x) * (irr(vec3f(0., 1., 0.)) * .6 * (.6 + .4 * n.y) + irr(normalize(i.n)) * .6 + V.sun_c.rgb * (max(dot(n, V.sun.xyz), 0.) * .32 + .05) * sh + select(vec3f(0.), vec3f(1., .84, .6) * V.sun_c.w * .5, bus));
  return CrewOut(enc(fogged(c, i.p)), q.z / q.w);
}
