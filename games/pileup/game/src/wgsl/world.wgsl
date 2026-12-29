// Scenery: roads, planting, buildings with rooms behind the glass, shopfronts, and the damage done to them.
@group(2) @binding(0) var atlas: texture_2d<f32>;
@group(2) @binding(1) var shopT: texture_2d<f32>;
@group(2) @binding(2) var artT: texture_2d<f32>;
@group(2) @binding(3) var roomT: texture_2d<f32>;
@group(2) @binding(4) var colT: texture_2d_array<f32>;
@group(2) @binding(5) var nrmT: texture_2d_array<f32>;
@group(2) @binding(6) var mirT: texture_2d<f32>;
override EARLY = false; // Depth was laid down first, holes and all.

struct WIn { @location(0) pos: vec3f, @location(1) nrm: vec3f, @location(2) col: vec4f, @location(3) uv: vec2f }
struct WOut { @invariant @builtin(position) pos: vec4f, @location(0) y: f32, @location(1) p: vec3f, @location(2) n: vec3f, @location(3) @interpolate(flat) c: vec4f, @location(4) uv: vec2f }
@vertex fn vs(a: WIn) -> WOut {
  var p = a.pos; let g = hill(p.xz); var o: WOut; o.y = p.y - g; let id = i32(a.col.a * 255. + .5); let T = V.sun.w;
  if (id == 41) { p += vec3f(sin(T * 1.1 + p.x * .5 + p.z * .3), 0., cos(T * .9 + p.x * .3 + p.y * .4)) * .035; }
  if (id == 13) { p += vec3f(sin(T * 1.3 + p.x * .4 + p.z * .3), 0., cos(T * 1.1 + p.x * .3)) * .09 * a.uv.x; }
  o.p = p; o.n = a.nrm; o.c = a.col; o.uv = a.uv; o.pos = clip(p, g); return o;
}
// What is not drawn at all: leaf cut-outs, burnt awnings, and whatever stands between the camera and its subject.
fn cut(i: WOut, id: i32) -> bool {
  if (i.y < V.tan.w) { return true; } let dt = wobble(i.pos.xy); let uv = i.uv; let H = V.hero;
  if (H.w > 0.) {
    var h = H.xyz - V.eye.xyz; let w = i.p - V.eye.xyz; let D = length(h); let l = length(w); h /= D; if (i.y > .9 && l < 2. + 1.6 * dt) { return true; }
    if (i.y > 1.6) { let s = dot(w, h); if (s < select(D * .5, D - 1.5, H.w > .7) && length(w - h * s) / (2.2 + select(1., 4.5, H.w > .7) * max(s, 0.) / D) < .96 + .08 * dt) { return true; } }
    if ((id == 13 || id == 41 || id == 30) && l < max(5., D * .55) + 7. * dt) { return true; }
  }
  if (id == 41) { return textureSample(artT, ac, uv).a < .38; } if (id == 13) { return textureSample(atlas, ac, uv).a < .42; } if (id == 42 || id == 43) { return textureSample(artT, ac, uv).a < .4; }
  if (id == 37) {
    if (uv.y < 1.5 && uv.y < .42 * (1. - abs(sin(uv.x * 6.2832)))) { return true; }
    for (var k = 0; k < i32(V.num.x); k++) { let d = length(i.p - V.scar[k].xyz) / V.scar[k].w; if (d < 1.5 && vn(i.p * vec3f(3., 1.2, 3.)) > .25 + d * .42) { return true; } }
  }
  if (id == 40) { let a = fwidth(uv.x); var bar = fract(uv.x / .13) < .2 || uv.y > .93 || uv.y < .06; if (a > .06) { bar = bar || dt < .2; } return !bar; }
  return false;
}
@fragment fn fs_depth(i: WOut) { if (cut(i, i32(i.c.a * 255. + .5))) { discard; } }

struct SOut { @builtin(position) pos: vec4f, @location(0) uv: vec2f, @location(1) @interpolate(flat) l: f32 }
@vertex fn vs_shadow(a: WIn) -> SOut { let i = i32(a.col.a * 255. + .5); return SOut(V.vp * vec4f(a.pos, 1.), a.uv, select(select(0., 2., i == 41), 1., i == 13)); }
@fragment fn fs_shadow(i: SOut) { if (i.l > 1.5) { if (textureSample(artT, ac, i.uv).a < .4) { discard; } } else if (i.l > .5) { if (textureSample(atlas, ac, i.uv).a < .4) { discard; } } }

var<private> dx: vec3f;
var<private> dy: vec3f;
// Detail that appears as you get closer: another octave each time the pixels get small enough to show it.
fn fine(p: vec3f, fp: f32, f0: f32) -> f32 { var s = 0.; var a = .5; var f = f0; for (var i = 0; i < 5; i++) { let k = ss(.55, .2, f * fp); if (k <= 0.) { break; } s += (vn(p * f) - .5) * a * k; f *= 2.6; a *= .66; } return s; }
fn emboss(n: vec3f, h: f32) -> vec3f { let a = cross(dy, n); let b = cross(n, dx); let d = dot(dx, a); let g = sign(d) * (dpdx(h) * a + dpdy(h) * b); return normalize(abs(d) * n - g); }
fn ln(d: f32, w: f32, a: f32) -> f32 { return 1. - ss(w - a, w + a, d); }
fn bump(n: vec3f, t: vec3f) -> vec3f { var T = vec3f(1., 0., 0.); var B = vec3f(0., 0., -1.); if (abs(n.y) <= .5) { T = normalize(cross(vec3f(0., 1., 0.), n)); B = vec3f(0., 1., 0.); } return normalize(T * t.x + B * t.y + n * t.z); }
fn unpack(t: vec3f) -> vec3f { let q = t.xy * 2. - 1.; return vec3f(q, sqrt(max(0., 1. - dot(q, q)))); }
// Where a ray entering a box (size s, from p on its front face) comes out. w: 0 back, 1 side, 2 floor, 3 ceiling.
struct Room { h: vec3f, w: i32 }
fn room(p: vec2f, d: vec3f, s: vec3f) -> Room {
  let tx = (select(-p.x, s.x - p.x, d.x > 0.)) / select(d.x, 1e-4, abs(d.x) < 1e-4); let ty = (select(-p.y, s.y - p.y, d.y > 0.)) / select(d.y, 1e-4, abs(d.y) < 1e-4);
  var t = s.z / max(d.z, .02); var w = 0; if (tx < t) { t = tx; w = 1; } if (ty < t) { t = ty; w = select(2, 3, d.y > 0.); } return Room(vec3f(p, 0.) + d * t, w);
}
// The furnished inside of room k (see rooms.js) where the ray p + d meets box s. card picks what stands in the middle. w: how deep.
fn inside(k: i32, card: f32, p: vec2f, d: vec3f, s: vec3f, px: f32) -> vec4f {
  let R = room(p, d, s); let h = R.h; let w = R.w; var z = h.z; let o = vec2f(f32(k % 4) * .25, f32(k / 4) / 3.); var q: vec2f; let u = clamp(h / s, vec3f(.012), vec3f(.988));
  if (w == 0) { q = vec2f(u.x * .5, (1. - u.y) * .5); } else if (w == 1) { q = select(vec2f(.5 - u.z * .5, .5 + (1. - u.y) * .5), vec2f(.5 + u.z * .5, (1. - u.y) * .5), d.x < 0.); } else { q = vec2f(.5 + u.x * .5, select(.75, .5, w == 2) + u.z * .25); }
  let ld = clamp(log2(max(px, 1e-4) * 256. / s.y * (1. + h.z * .25)), 0., 4.); var c = textureSampleLevel(roomT, ac, o + q * vec2f(.25, 1. / 3.), ld).rgb;
  let zc = s.z * .42; let a = vec2f((p.x + d.x / d.z * zc) / s.y + .5 - .5 * s.x / s.y, (p.y + d.y / d.z * zc) / s.y);
  if (zc < h.z && a.x > .01 && a.x < .99 && a.y > .01 && a.y < .99) { let i = floor(card * 16.); let t = textureSampleLevel(roomT, ac, vec2f((md(i, 8.) + a.x) * .125, (4. + floor(i / 8.) + 1. - a.y) / 6.), min(ld, 3.)); c = mix(c, t.rgb / max(t.a, .3), ss(.25, .7, t.a)); z = mix(z, zc, step(.5, t.a)); }
  return vec4f(c, z);
}

@fragment fn fs(i: WOut) -> @location(0) vec4f {
  at_px = i.pos.xy; let id = i32(i.c.a * 255. + .5); if (!EARLY) { if (cut(i, id)) { discard; } }
  let P = i.p; let vY = i.y; let vC = i.c; let uv = i.uv; let night = V.sun_c.w; let wet = V.cf.w; let T0 = V.sun.w; let sc = V.sun_c.rgb; let sun = V.sun.xyz; let blood = V.opt.x > .5;
  var b = lin(vC.rgb); var n = normalize(i.n); let v = normalize(V.eye.xyz - P); var e = vec3f(0.); dx = dpdx(P); dy = dpdy(P); let fuv = fwidth(uv);
  var r = .8; var m = 0.; var ao = 1.; var coat = 0.; let dist = length(V.eye.xyz - P); let fp = max(length(dx), length(dy));
  var gn = n * sign(dot(n, v)); if (dot(n, v) < 0. && id != 13 && id != 41) { n = -n; }
  var g = P.xy; var ga = dx.xy; var gb = dy.xy; if (abs(n.y) > .5) { g = P.xz; ga = dx.xz; gb = dy.xz; } else if (abs(n.x) > .5) { g = P.zy; ga = dx.zy; gb = dy.zy; }
  var mw = 0.; var pw = 0.;
  if (id == 8 || (id >= 25 && id <= 29) || id == 45) { // Ground.
    var l = 4; if (id == 8 || id == 25 || id == 45) { l = 0; } else if (id == 28) { l = 1; } else if (id == 29) { l = 2; } else if (id == 26) { l = 3; }
    let s = array<f32, 5>(.24, .32, .22, .3, .2)[l]; let t = textureSampleGrad(colT, lr, g * s, l, ga * s, gb * s); let nt0 = textureSampleGrad(nrmT, lr, g * s, l, ga * s, gb * s).rgb;
    let g2 = mat2x2f(.8, .6, -.6, .8) * g * s * .31; let t2 = textureSampleGrad(colT, lr, g2, l, ga * s * .31, gb * s * .31).rgb; let mac = vn(vec3f(P.xz * .045, 3.)) * .6 + vn(vec3f(P.xz * .21, 8.)) * .4;
    var tc = mix(t.rgb, t2, select(.45, 0., l == 1)); r = mix(nt0.b, 1., .15); var nt = unpack(nt0);
    if (id == 26) { let lum = grey(tc); b = mix(vec3f(.02, .034, .01), vec3f(.105, .12, .045), saturate(lum * 3.6 - .1)) * (.45 + .5 * mac + .55 * vn(vec3f(P.xz * 2.1, 4.)) * vn(vec3f(P.xz * .5, 9.))); r = .95; }
    else if (id == 27) { b = mix(vec3f(dot(tc, vec3f(.33))), tc, .45) * b * 2.1 * (.8 + .4 * mac); }
    else if (l == 0) {
      b = tc * mix(vec3f(1., .93, .84), vec3f(.5, .51, .54), ss(.05, .7, wet)) * mix(1.45, 1., ss(0., .5, wet)) * (.68 + .6 * mac);
      let seam = abs(fract(P.x / 3.7 + .5) - .5); b *= 1. - .16 * ss(.34, .18, abs(seam - .24)); if (vn(vec3f(floor(P.xz * vec2f(.27, .11)), 5.)) > .83) { b *= .78; }
      let ck = vn(vec3f(P.xz * .7, 1.) + vn(vec3f(P.xz * 2.3, 4.)) * .8); b *= 1. - .38 * ss(.014, .0, abs(ck - .5)) * ss(.56, .66, mac);
      b *= 1. - .5 * ss(.76, .9, vn(vec3f(P.xz * vec2f(.9, .4), 12.)));
      b *= 1. - .2 * ss(.5, .85, vn(vec3f(P.xz * vec2f(.35, .02), 33.))) - .14 * ss(.55, .8, vn(vec3f(P.xz * vec2f(2.2, .05), 34.)));
      if (id == 45) { // Tar, patches, manholes, leaves, oil.
        let wk = i32(vC.g * 7.97); let q = uv; let k = vC.r;
        if (wk == 0) { let a = (1. - q.x * q.x) * (1. - ss(.55, 1., abs(q.y))) * k * (.4 + .6 * vn(vec3f(P.xz * 6., 40.))); b *= 1. - .78 * a; }
        else if (wk == 1) { let a = (1. - ss(.5, 1., abs(q.x))) * k; b = mix(b, vec3f(.009), .9 * a); r = mix(r, .8, a); }
        else if (wk == 2) { let d = max(abs(q.x), abs(q.y)) + .05 * (vn(vec3f(P.xz * 4., 41.)) - .5); if (d < .98) { b *= select(1.28, .58, k < .6); b = mix(b, vec3f(.012), ss(.93, .96, d) * .7); } }
        else if (wk == 3) { let d = length(q); if (d < 1.) { b = mix(vec3f(.05, .045, .04), vec3f(.13, .115, .1), step(.5, fract(q.x * 5.)) * step(.5, fract(q.y * 5.)) * step(d, .84) + step(.92, d)); b = mix(b, vec3f(.01), ss(.03, .0, abs(d - .88))); r = .45; m = .4; } }
        else if (wk == 4) { let t = vn(vec3f(P.xz * 8., 42.)) * .6 + vn(vec3f(P.xz * 29., 43.)) * .4; let a = ss(.72 - .3 * q.x, .8 - .3 * q.x, t) * ss(0., .3, q.x); b *= 1. - .4 * q.x * q.x; b = mix(b, mix(vec3f(.17, .1, .04), vec3f(.09, .075, .03), vn(vec3f(P.xz * 17., 44.))), a * .85); }
        else { let a = (1. - ss(.25, 1., length(q) + (vn(vec3f(P.xz * 3., 45.)) - .5) * .9)) * k; b *= 1. - .62 * a; r = mix(r, .42, a); }
      }
      if (id == 25) { let w = vn(vec3f(P.xz * 5., 2.)) * .5 + vn(vec3f(P.xz * 17., 3.)) * .5; let k = ss(.2, .42, w + .12); b = mix(b, lin(vC.rgb) * .82, k * .92); r = mix(r, .5, k); }
      if (wet > 0.) { let pd = ss(.46, .62, vn(vec3f(P.xz * .16, 21.)) * .62 + vn(vec3f(P.xz * .6, 22.)) * .28 + (1. - r) * .25); let w = wet * mix(.55, 1., pd); b *= 1. - .55 * w; r = mix(r, mix(.34, .04, pd), wet); nt = vec3f(nt.xy * (1. - .93 * pd * wet) * mix(1., .55, wet), nt.z); mw = w; }
    } else { b = tc * b * 1.55 * (.72 + .5 * mac); if (l == 2) { b *= 1. - .3 * ss(.55, .8, vn(vec3f(g * vec2f(1.6, .25), 6.))); } if (wet > 0.) { b *= 1. - .35 * wet; r = mix(r, .35, wet * .6); } }
    n = bump(n, nt);
  } else if (id >= 20 && id <= 23) { // Tower facades.
    let l = id - 15; let t = textureSample(colT, lr, uv, l); let nt = textureSample(nrmT, lr, uv, l).rgb; r = max(nt.b, .06); n = bump(n, unpack(nt)); b = t.rgb * mix(vec3f(1.), b * 1.35, .75);
    if (r < .35) { m = select(.3, .75, id < 22); b = max(b, vec3f(.05)); }
    var el = -1; if (id == 20) { el = 9; } else if (id == 22) { el = 10; } else if (id == 23) { el = 11; }
    if (el > 0) { let c = floor(uv * 6.); e = textureSample(colT, lr, uv + vec2f(vC.r * 7., 0.), el).rgb * night * sqrt(night) * 2.8 * select(.06 + .94 * step(.52, h1(vec3f(c, vC.r * 310. + vC.g * 170.))) * (.45 + .55 * h1(vec3f(c, 5.))), 1., id < 22); }
    ao = mix(.6, 1., ss(0., 14., vY));
  } else if (id == 32 || id == 33) { // Brick and plaster.
    let br = id == 32; let s = select(.25, .3, br); let tc = textureSampleGrad(colT, lr, g * s, select(13, 12, br), ga * s, gb * s).rgb; let nt = textureSampleGrad(nrmT, lr, g * s, select(10, 9, br), ga * s, gb * s).rgb; let lm = grey(tc);
    if (br) { let pale = dot(b, vec3f(.333)); b = mix(b, vec3f(.42, .38, .33), ss(.22, .42, lm) * .6) * mix(.5, 1.5, ss(.02, .24, lm)) * mix(vec3f(1.), vec3f(tc.r * 1.9, 1., 1.) / (tc.r * .8 + .75), .22 * (1. - pale)); } else { b *= clamp(lm / .36, .72, 1.18); }
    let st = vn(vec3f(g.x * 1.7, g.y * .13, vC.r * 9.)); let bl = vn(vec3f(g * .23, vC.g * 5.)); b *= 1. - .3 * ss(.55, .85, st) * ss(.3, .7, bl); b *= .86 + .26 * bl; b *= mix(.62, 1., ss(0., 1.1, vY + .5 * vn(vec3f(g * 1.3, 2.))));
    r = clamp(nt.b, .5, 1.); n = bump(n, normalize(vec3f((nt.xy * 2. - 1.) * select(.8, 1.1, br), .9))); if (fp < .02) { let q = fine(P, fp, 7.); b *= 1. + q * .7; n = emboss(n, q * .006); } ao = mix(.7, 1., ss(0., 3., vY));
  } else if (id == 34) { // Windows, with a room behind each.
    let c = floor(uv); let f = uv - c; let ty = i32(vC.b * 7.99);
    var op = vec3f(.08, .03, .84); var cs = vec2f(3.6, 3.2); var gr = vec2f(3., 1.);
    if (ty == 0) { op = vec3f(.26, .27, .8); cs = vec2f(2.6, 3.3); gr = vec2f(1., 2.); } else if (ty == 1) { op = vec3f(.17, .3, .78); cs = vec2f(3.2, 3.3); gr = vec2f(3., 1.); } else if (ty == 2) { op = vec3f(.1, .2, .88); cs = vec2f(4., 3.8); gr = vec2f(5., 4.); } else if (ty == 3) { op = vec3f(0., .24, 1.); cs = vec2f(1.6, 3.6); gr = vec2f(1.); }
    let os = vec2f(1. - 2. * op.x, op.z - op.y); let w = (f - op.xy) / os; let sz = os * cs; let mm = w * sz; let aa = max(fuv * cs, vec2f(.002)); let bh = floor(vC.r * 255. + .5); let h0 = h1(vec3f(c, bh)); let h2 = h1(vec3f(c.y, c.x, bh + 3.)); let h3 = h1(vec3f(c, bh + 7.));
    if (ty == 3 && f.y < op.y) { b = mix(vec3f(.03, .04, .05), pow(vec3f(vC.g), vec3f(2.2)) * .35, .5); r = .12; coat = 1.; }
    else {
      let e2 = (.5 - abs(fract(w * gr) - .5)) * sz / gr; let lw = select(.045, .028, ty == 2); var fr = 0.; if (ty != 3) { fr = max(ln(e2.x, lw, aa.x), ln(e2.y, lw, aa.y)); } if (ty == 0) { fr = max(fr, step(w.y, .5) * ln(e2.x, lw * 1.6, aa.x)); }
      let T = cross(vec3f(0., 1., 0.), n); let d = -v; var rd = vec3f(dot(d, T), d.y, max(-dot(d, n), .05)); let rs = vec3f(cs * select(vec2f(1.), vec2f(2., 1.), ty == 2), 4.2); var rp = vec2f(select(f.x, md(c.x, 2.) + f.x, ty == 2) * cs.x, f.y * cs.y);
      let rk = vec2f(select(c.x, floor(c.x * .5), ty == 2), c.y); let k0 = h1(vec3f(rk, bh + 11.)); let k1 = h1(vec3f(rk.yx, bh + 17.)); if (h1(vec3f(rk, bh + 23.)) < .5) { rp.x = rs.x - rp.x; rd.x = -rd.x; }
      var ri = select(7, 3, k0 < .8); if (ty == 1 || ty == 2) { ri = i32(k0 * 7.99); }
      let lit = step(.6 - .12 * night, h0) * max(night, .12); let in_ = inside(ri, k1, rp, rd, rs, max(length(dx), length(dy))); let hz = in_.w; let rc = pow(in_.rgb, vec3f(1.15));
      let warm = select(vec3f(.78, .9, 1.), vec3f(1., .74, .45), h3 < .75); let day = irr(n) * (1. - night * .75); e = rc * (warm * lit * (1.9 - hz * .12) + night * .014 + day * (.13 + .75 * exp(-hz * .55)));
      var cc = vec3f(.62, .55, .38); if (h3 < .4) { cc = vec3f(.7, .66, .58); } else if (h3 < .6) { cc = vec3f(.42, .2, .17); } else if (h3 < .8) { cc = vec3f(.3, .4, .42); }
      let fold = .72 + .28 * sin(mm.x * 46.) * ss(.09, .02, aa.x); let k = h2 * .52; let cu = max(ln(w.x * sz.x, k * sz.x, aa.x), ln((1. - w.x) * sz.x, k * sz.x, aa.x)) * step(.55, h2); let bd = step(.84, h3) * step(1. - h2 * .95, w.y);
      let cv = select(cc * fold, vec3f(.62, .6, .54) * (.8 + .2 * sin(mm.y * 88.) * ss(.05, .01, aa.y)), bd > .5); let cm = max(cu, bd);
      e = mix(e, cv * (warm * lit * .55 + irr(n) * .16), cm); b = vec3f(.012); r = .06; if (ty == 3) { e *= .55 * pow(vec3f(vC.g), vec3f(.4)); }
      e *= mix(.5, 1., ss(0., .5, 1. - w.y)); coat = 1.; n = normalize(n + (T * (h2 - .5) + vec3f(0., 1., 0.) * (h3 - .5)) * .035); b = mix(b, mix(vec3f(.02), vec3f(.72), vC.g * vC.g), fr); e *= 1. - fr; coat *= 1. - fr; r = mix(r, .5, fr);
    }
    ao = .8; gn = n;
  } else if (id == 35) { // Shopfronts, doors and arcades.
    let sh = i32(vC.r * 15.99); let W = max(vC.g * 12.75, .5); let aa = max(fuv.x, .002); let ay = max(fuv.y, .002); let dr = vC.b > .25; let p = uv; let H = select(2.65, 3.15, dr); let ms = select(W / max(1., floor(W / 1.9 + .5)), W, dr); let ex = (.5 - abs(fract(p.x / ms) - .5)) * ms;
    var fr = max(ln(ex, select(.04, .075, dr), aa), max(ln(min(p.y, H - p.y), select(.05, .09, dr), ay), ln(abs(p.y - select(2.05, 2.2, dr)), .035, ay))); if (dr) { fr = max(fr, step(p.y, .22) * step(-.5, p.y)); }
    let T = cross(vec3f(0., 1., 0.), n); let d = -v; let rd = vec3f(dot(d, T), d.y, max(-dot(d, n), .05)); let fl = select(.5, 0., dr); let rs = vec3f(W + 1.4, 3.3, 4.6); let q0 = vec2f(p.x + .7, p.y + fl); let R = room(q0, rd, rs); let hp = R.h; let wl = R.w;
    let tl = vec2f(f32(sh % 4) * .25, f32(sh / 4)); let lod = clamp(log2(max(aa, ay) * 512. / rs.x * (1. + hp.z * .12)), 0., 5.); let ry = (tl.y + 1. - clamp(hp.y / rs.y, .01, .99)) * .125;
    var rc: vec3f; if (wl == 0) { rc = textureSampleLevel(shopT, ac, vec2f(tl.x + .25 * clamp(hp.x / rs.x, .01, .99), ry), lod).rgb; } else if (wl == 1) { rc = textureSampleLevel(shopT, ac, vec2f(tl.x + .25 * clamp(hp.z / rs.z * .6 + .2, .01, .99), ry), lod).rgb * .8; }
    else if (wl == 2) { rc = mix(vec3f(.3, .26, .21), vec3f(.12, .1, .09), step(.5, fract((floor(hp.x * 2.) + floor(hp.z * 2.)) * .5))); } else { rc = vec3f(.62) + 3.5 * step(.7, fract(hp.z * .62)) * step(abs(hp.x - rs.x * .5), rs.x * .3); }
    rc *= .55 + .45 * exp(-hp.z * .2); let lv = .3 + night * 1.15; e = rc * lv * mix(vec3f(1.), vec3f(1., .86, .66), .6);
    // Staff and customers, partway back.
    for (var k = 0; k < 2; k++) {
      let zc = 1.3 + f32(k) * 1.5; let q = q0.x + rd.x / rd.z * zc; let sl = floor(q / 2.4); let hh = h1(vec3f(sl, f32(sh) + floor(W * 10.), f32(k))); let a = vec2f(fract(q / 2.4), (q0.y + rd.y / rd.z * zc) / 2.4);
      if (zc < hp.z && hh > .45 && a.y > 0. && a.y < 1. && q > .2 && q < rs.x - .2) { var j = 13.; if (hh < .6) { j = 4.; } else if (hh < .7) { j = 5.; } else if (hh < .8) { j = 8.; } else if (hh < .9) { j = 9.; } let t = textureSampleLevel(roomT, ac, vec2f((md(j, 8.) + a.x) * .125, (4. + floor(j / 8.) + 1. - a.y) / 6.), clamp(lod, 0., 3.)); e = mix(e, t.rgb / max(t.a, .3) * lv * .62, ss(.3, .7, t.a)); }
    }
    if (!dr) { let q = q0 + rd.xy / rd.z * .45; let u2 = vec2f((q.x - .7) / W, (q.y - .5) / 1.62); if (u2.x > 0. && u2.x < 1. && u2.y > 0. && u2.y < 1.) { let t = textureSampleLevel(shopT, ac, vec2f(tl.x + .25 * clamp(u2.x, .01, .99), .5 + (tl.y + 1. - clamp(u2.y, .02, .98)) * .0625), clamp(log2(max(aa, ay) * 512. / W), 0., 4.)); e = mix(e, t.rgb / max(t.a, .3) * (lv * .9 + irr(n) * .3), ss(.3, .7, t.a)); } }
    b = mix(vec3f(.012), vec3f(.045), fr); r = mix(.05, .45, fr); coat = 1. - fr; e *= 1. - fr; ao = mix(.6, 1., ss(0., 1.5, vY));
  } else if (id == 36) { b = textureSample(shopT, ac, uv).rgb; r = .4; e = b * (.03 + night * 1.25); }
  else if (id == 37) { let k = mix(step(.5, fract(uv.x)), .5, ss(.25, .6, fuv.x)); b = mix(b, vec3f(.78, .74, .66), k) * (.85 + .2 * vn(P * 3.)); r = .9; e = b * sc * .016 + b * night * .05; }
  else if (id == 38) { let q = select(P.y, P.x, abs(n.y) > .5); let a = fwidth(q); n = normalize(n + vec3f(0., .55 * cos(q * 57.) * ss(.06, .015, a), 0.)); b *= .78 + .22 * sin(q * 57.) * ss(.06, .015, a); b *= .8 + .35 * vn(P * vec3f(1.4, .5, 1.4)); m = .35; r = .5; }
  else if (id == 39) { let q = g / .16; let a = fwidth(q); let k = max(ln(.5 - abs(fract(q.x) - .5), .05, a.x), ln(.5 - abs(fract(q.y) - .5), .05, a.y)); b *= .85 + .3 * h1(vec3f(floor(q), 1.)); b = mix(b, vec3f(.35), k * .6); r = mix(.16, .8, k); }
  else if (id == 40) { r = .45; m = .4; }
  else if (id == 11) { b = textureSample(atlas, ac, uv).rgb; r = .45; e = b * (.04 + night * .7); }
  else if (id == 12) { e = b * (1.2 + night * 4.5); }
  else if (id == 13) { let t = textureSample(atlas, ac, uv); b = sat(t.rgb / max(t.a, .4) * b * 1.25, .95); r = .75; let bk = max(dot(-sun, v), 0.); e = b * sc * .07 * (.3 + bk * bk * 1.4) * vec3f(1.1, 1., .55); ao = .6 + .4 * ss(-.3, .6, n.y); }
  else if (id == 41) { let t = textureSample(artT, ac, uv); b = sat(t.rgb / max(t.a, .4) * b, .86) * (.75 + .5 * vn(P * .55)); n = normalize(n + (t.rgb * 2.4 - .55) * vec3f(.6, .3, -.6)); r = .95; b *= vec3f(.95, 1.04, .72); let bk = max(dot(-sun, v), 0.); e = b * sc * .05 * (.25 + bk * bk * 1.6) * vec3f(1.1, 1., .5); ao = .62 + .38 * ss(-.5, .7, n.y); }
  else if (id == 42 || id == 43) {
    let t = textureSample(artT, ac, uv); b = t.rgb / max(t.a, .4);
    if (id == 42) { b *= .62 * mix(.75, 1., ss(0., 1.4, vY + .6 * vn(vec3f(g * 1.3, 2.)))) * (.82 + .3 * vn(vec3f(g * .4, 7.))); b *= 1. - .22 * ss(.6, .85, vn(vec3f(g.x * 1.9, g.y * .15, 3.))); r = .85; } else { r = .4; e = b * (.02 + night * 1.5); b *= .8; }
  } else if (id == 44) { // The sea.
    let w = P.xz; let q = vec3f(w * .16, T0 * .35); let q2 = vec3f(w * .71 + 4., T0 * .8); let a0 = vn(q); let a1 = vn(q2); let d = vec2f(vn(q + vec3f(.6, 0., 0.)) - a0, vn(q + vec3f(0., .6, 0.)) - a0) * .5 + vec2f(vn(q2 + vec3f(.5, 0., 0.)) - a1, vn(q2 + vec3f(0., .5, 0.)) - a1) * .35;
    n = normalize(vec3f(-d.x, 1.6 + dist * .012, -d.y)); let o = abs(P.x) - 87.; let f = ss(.0, .5, vn(vec3f(w * .9, T0 * .4)) - .35 - abs(fract(o * .055 - T0 * .05 + vn(vec3f(w * .05, 1.)) * .6) - .1) * 4. - o * .012);
    b = mix(mix(vec3f(.05, .17, .16), vec3f(.008, .045, .065), ss(0., 60., o)), vec3f(.7), f); r = mix(.09, .8, f);
  } else if (id == 5) { m = .6; r = .5; b *= 1.1; }
  else if (id == 14) { b = mix(b, vec3f(.02), step(.5, fract((P.x + P.z) * .33))); r = .5; }
  else if (id == 30) { // Bark. Pale trunks are palms: old leaf scars ring the stem and fibres run down it. Dark ones are timber.
    let pl = ss(.12, .24, grey(b)); let yy = vY * 6.5 + vn(vec3f(P.xz * 2., vY * 1.7)) * .9; let f = fract(yy); let aa = saturate(fwidth(yy) * 1.4); let ring = mix(ss(0., .16, f) * (1. - .45 * ss(.55, 1., f)), .72, aa); let an = atan2(n.z, n.x);
    let fb = vn(vec3f(an * 9., vY * 1.3, floor(yy) * pl)) * .6 + select(.5, vn(vec3f(an * 26., vY * 3.1, 3.)), fp < .02) * .4; let q = fine(P * vec3f(1., .35, 1.), fp, 9.);
    b *= mix(1., mix(.42, 1.12, ring), pl) * (.5 + .85 * fb) * (1. + q * 1.1); b = mix(b, b * vec3f(.8, .93, .72), ss(.5, .8, vn(P * vec3f(1.3, .5, 1.3))) * .7); b *= mix(.55, 1., ss(0., .8, vY)); if (fp < .05) { n = emboss(n, (ring * .018 * pl + fb * .012 + q * .012) * ss(.05, .02, fp)); } r = .92;
  } else if (id == 31) { b *= .7 + .5 * vn(vec3f(P.xz * .8, 1.)); r = .95; }
  else { b *= .86 + .2 * vn(P * 1.7); r = .7; }
  if (fp < .03 && (id < 8 || id == 28 || id == 29 || id == 31 || id == 37 || id == 38)) { let q = fine(P, fp, select(6., 18., id == 37)); b *= 1. + q * select(.8, .35, id == 5); r = clamp(r - q * .3, .05, 1.); n = emboss(n, q * .007 * ss(.03, .012, fp)); }
  if (id == 32 || id == 33 || id == 5) { b = sat(b, .85) * .8; }
  // Blast damage: soot spreading out from each hit, plaster knocked off to the brick, windows gone, fires inside.
  if (V.num.x > 0. && id != 8 && id != 25 && id != 26 && id != 45 && id != 44 && id != 41 && id != 13) {
    var k = 0.; var ht = 0.;
    for (var j = 0; j < i32(V.num.x); j++) { var d = length((P - V.scar[j].xyz) * vec3f(1., .8, 1.)) / V.scar[j].w; if (d < 1.7) { d += (vn(P * 1.1) - .5) * .75 + (vn(P * 4.3) - .5) * .32; let a = 1. - ss(.3, 1.3, d); if (a > k) { k = a; ht = V.heat[j / 4][j % 4]; } } }
    if (k > 0.) {
      let t1 = vn(P * 2.3); let t2 = vn(P * 9.);
      if (id == 34 || id == 35 || id == 36) {
        let sh = h1(vec3f(floor(g * 4.5 + vec2f(t1, t2) * 1.6), 3.)); let gone = step(sh, select(k * 1.9, k * 1.5 - .35, id == 36)); if (id == 36) { e *= 1. - .75 * ss(.1, .8, k + (t2 - .5) * .4); }
        b = mix(b, vec3f(.008), gone); e = mix(e, e * .06 + vec3f(.9, .28, .05) * ht * (.25 + 1.6 * t1 * t1) * k, gone); r = mix(r, .9, gone); coat *= 1. - gone; b *= 1. - .6 * k;
      } else {
        var hole = ss(.74, .8, k + (t2 - .5) * .22); let br = ss(.5, .58, k + (t1 - .5) * .35) * step(abs(n.y), .6) * select(1., 0., id == 37 || id == 0); if (abs(n.y) > .6) { hole *= .6 * ss(.2, .7, t2); }
        let bq = vec2f(g.x / .24 + .5 * floor(g.y / .085), g.y / .085); let bf = abs(fract(bq) - .5); let bk = mix(vec3f(.17, .066, .04) * (.6 + .8 * h1(vec3f(floor(bq), 2.))), vec3f(.2, .18, .16), step(.44, max(bf.x * .96, bf.y)));
        b = mix(b, bk, br * (1. - m)); b *= mix(1., .16, ss(.05, .75, k) * (1. - V.opt.x)); b = mix(b, vec3f(.007), hole); r = mix(r, .92, k); m *= 1. - k; coat *= 1. - k; e = e * (1. - k) + vec3f(1., .3, .05) * ht * hole * t1 * t1 * 1.3; n = emboss(n, (br * .05 + hole * .09) * step(fp, .12)); ao *= 1. - .4 * hole;
      }
      if (blood) { var dr = 0.; if (abs(n.y) < .6) { dr = vn(vec3f(g.x * 5., vY * .55, 3.)) - .5; } let sp = k + (t1 - .5) * .7 + (t2 - .5) * .5 + dr * .7 - .5; let w = ss(0., .05, sp); b = mix(b, mix(vec3f(.14, .0025, .003), vec3f(.04, .0008, .0012), ss(0., .5, sp)), w * .96); r = mix(r, .12, w); m *= 1. - w; }
    }
  }
  // Blood mode: pools that spread, meet and fill the road, then climb the kerb.
  if (blood && V.num.y > 0. && n.y > .4) {
    var f = 0.; for (var j = 0; j < i32(V.num.y); j++) { let d = vec3f(P.x, vY, P.z) - V.pool[j].xyz; if (abs(d.y) > .7) { continue; } let a = max(0., 1. - dot(d.xz, d.xz) / (5. * V.pool[j].w * V.pool[j].w)); f += a * a; }
    if (f > .02) {
      let n1 = vn(vec3f(P.xz * .55, 7.)); let n2 = vn(vec3f(P.xz * 2.1, 8.)); let n3 = vn(vec3f(P.xz * 8., 9.)); let lv = f + (n1 - .5) * .55 + (n2 - .5) * .24 + (n3 - .5) * .07 - .36 - .3 * ss(.08, .14, vY) * step(vY, 1.); let w = ss(0., .02, lv); let dp = ss(0., .5, lv);
      if (w > 0.) { let rp = vec2f(vn(vec3f(P.xz * 1.7, T0 * .35)) - .5, vn(vec3f(P.zx * 1.7, T0 * .35 + 5.)) - .5) * .05; b = mix(b, mix(vec3f(.2, .003, .003), vec3f(.075, .0008, .0015), dp), w); r = mix(r, mix(.16, .045, dp), w); m *= 1. - w; coat *= 1. - w; ao = mix(ao, .62, w); e *= 1. - w; n = normalize(mix(n, normalize(gn + vec3f(rp.x, 0., rp.y) + vec3f(n2 - .5, 0., n3 - .5) * .25 * (1. - dp)), w * .97)); mw = max(mw, w); pw = w; }
    }
  }
  var c = light(P, n, v, b, r, m, ao, coat, gn);
  if (mw > 0. && V.opt.y > .5 && n.y > .5 && vY < .3) {
    let su = i.pos.xy / V.res.xy + n.xz * vec2f(.07, .05); var mc = textureSampleLevel(mirT, lc, su, 0.).rgb; mc = mc / max(1. - top(mc), .02);
    let fr = .03 + .97 * pow(1. - max(v.y, 0.), 5.); c = mix(c, mc, saturate(fr * 1.25 + .05) * ss(.4, .05, r) * max(wet, V.opt.x * .6) * (1. - .35 * pw));
  }
  if (pw > 0.) { c = mix(c, (c * .45 + grey(c) * .55) * vec3f(1.25, .16, .17), pw * .9); }
  return enc(fogged(c + e, P));
}
