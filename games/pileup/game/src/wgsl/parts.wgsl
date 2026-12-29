// Smoke, fire, flares and marks on the road. Particle kinds: 0 flame, 1 smoke, 2 spark, 3 flash, 4 dust, 5 big fireball, 6 lamp flare, 7 flame tongue, 8 ground fire.
@group(1) @binding(0) var<uniform> SH: array<vec4f, 9>;
@group(1) @binding(4) var envT: texture_cube<f32>;
@group(2) @binding(0) var boomT: texture_2d<f32>;
@group(2) @binding(1) var blastT: texture_2d<f32>;
@group(2) @binding(2) var smokeT: texture_2d<f32>;
@group(2) @binding(3) var deepT: texture_2d<f32>;
fn env(d: vec3f, lod: f32) -> vec3f { return textureSampleLevel(envT, lc, d, lod).rgb; }
fn corner(i: u32) -> vec2f { return vec2f(f32(i & 1u), f32(i >> 1u)) * 2. - 1.; }

struct PartOut { @builtin(position) pos: vec4f, @location(0) q0: vec2f, @location(1) rq: vec2f, @location(2) @interpolate(flat) k: vec4f, @location(3) wp: vec3f, @location(4) vz: f32, @location(5) @interpolate(flat) fc: vec3f }
@vertex fn vs(@builtin(vertex_index) vi: u32, @location(0) a: vec4f, @location(1) b: vec4f, @location(2) c: vec4f) -> PartOut {
  var o: PartOut; var q = corner(vi); o.k = vec4f(b.x, b.y, b.w, a.w); var p = a.xyz; let g = hill(p.xz); p.y += g; o.rq = q; o.fc = c.xyz; let eye = V.eye.xyz; let gore = V.opt.x;
  if (b.x > 6.5) { let big = b.x > 7.5; let L = a.w * select(.3 + .7 * (1. - pow(1. - b.y, 3.)), 1., big); let d = normalize(c.xyz + vec3f(0., .001, 0.)); let s = normalize(cross(d, eye - p)); q.y = q.y * .5 + .5; p += d * (q.y * 1.12 - .12) * L + s * q.x * L * select(.3, 1.25, big); }
  else if (b.x > 1.5 && b.x < 2.5) { let v = c.xyz * (.021 + .008 * gore) + vec3f(0., .001, 0.); let s = normalize(cross(v, eye - p)); p += v * q.y + s * q.x * a.w * (.2 + gore * (.35 + .6 * fract(b.w * 9.))); }
  else {
    var R = b.z; if (b.x > 4.5) { R = select((b.w - .5) * .7, 0., b.x > 5.5); } let s = sin(R); let e = cos(R); let r = vec2f(q.x * e - q.y * s, q.x * s + q.y * e); o.rq = r;
    var z = 1.55; if (b.x > 5.5) { z = 1.; } else if (b.x > 4.5) { z = 1.62; } else if (b.x > 2.5 && b.x < 3.5) { z = 1.; } p += (V.cs.xyz * r.x + V.cu.xyz * r.y) * z * a.w; if (b.x > 5.5) { p += normalize(eye - p) * .35; }
  }
  o.q0 = q; if (V.eye.w > .5) { p.y = 2. * g - p.y; } o.wp = p; o.vz = dot(p - eye, V.cf.xyz); o.pos = V.vp * vec4f(p, 1.); return o;
}
// One moment of a filmed explosion, blended between frames of an n by n sheet.
fn film(t: texture_2d<f32>, u: vec2f, f: f32, n: f32) -> vec4f { let a = min(floor(f), n * n - 1.); let b = min(a + 1., n * n - 1.); let s = vec2f(u.x, 1. - u.y); return mix(textureSample(t, lc, (vec2f(md(a, n), floor(a / n)) + s) / n), textureSample(t, lc, (vec2f(md(b, n), floor(b / n)) + s) / n), fract(f)); }
fn hot(c: vec4f) -> vec3f { let u = c.rgb / max(c.a, .02); let g = dot(u, vec3f(.35, .5, .15)); return lin(u) * vec3f(1.15, .56, .27) * c.a * (.12 + .55 * ss(.22, .5, g) + 1.9 * ss(.45, 1., g) * ss(.45, 1., g)); }
fn haze(wp: vec3f) -> vec4f { return vec4f(min(env(normalize(vec3f(wp.x - V.eye.x, 2., wp.z - V.eye.z)), 5.), vec3f(1.)), 1. - exp(-pow(distance(V.eye.xyz, wp) * V.cs.w, 1.4))); }
// Blood: a wet surface from a height field. h is thickness, 0 at the edge.
fn gore_at(wp: vec3f, h: f32, px: f32, a: f32) -> vec4f {
  let g = vec2f(dpdx(h), -dpdy(h)) / max(px, 1e-4); let v = normalize(V.eye.xyz - wp); let n = normalize(v - (V.cs.xyz * g.x + V.cu.xyz * g.y) * .55); let hv = normalize(V.sun.xyz + v); let sc = V.sun_c.rgb;
  let b = mix(vec3f(.17, .003, .003), vec3f(.045, .0007, .0012), ss(.02, .55, h)); let am = SH[0].rgb + SH[1].rgb * n.y;
  let c = b * (am * 1.1 + sc * .21 * (.3 + .7 * max(dot(n, V.sun.xyz), 0.))) + env(reflect(-v, n), 2.5) * (.035 + .3 * pow(1. - max(dot(n, v), 0.), 4.)) + sc * .22 * pow(max(dot(n, hv), 0.), 70.); let f = haze(wp); return vec4f(mix(c, f.rgb, f.w) * a, a);
}
@fragment fn fs(i: PartOut) -> @location(0) vec4f {
  var q = i.q0; let k = i.k; let t = k.y; let K = i32(k.x + .5); let wp = i.wp; let vz = i.vz; let T = V.sun.w; let hero = V.hero; let eye = V.eye.xyz; var soft = 1.; let gore = V.opt.x;
  if (V.num.z > .5) { let z = textureLoad(deepT, min(vec2i(i.pos.xy * 2.), vec2i(V.res.xy) - 1), 0).r; if (K == 6) { if (z < vz - .4) { discard; } } else { soft = saturate((z - vz) / clamp(k.w * .35, .08, 1.6)); } }
  var near = ss(1., select(3.5 + k.w * .5, 6. + k.w * 2.2, (K == 1 || K == 4) && hero.w > 0.), vz);
  // Keep a clear line of sight from the camera to the player's car.
  if (hero.w > 0. && K != 2 && K != 6) { var h = hero.xyz - eye; let w = wp - eye; let D = length(h); h /= D; let s = dot(w, h); let r = length(w - h * s) / (2. + 5.5 * s / D); near *= 1. - hero.w * (1. - ss(.6, 1.35, r)) * (1. - ss(D + 2., D + 7., s)); }
  let uv = q * .5 + .5; let px = length(vec2f(dpdx(q.x), dpdy(q.x)));
  if (gore > .5 && K != 6 && K != 1 && K != 4) {
    let sd = k.z * 61.; near *= ss(3., 5. + k.w * 1.6, vz); if (K == 3) { discard; }
    if (K == 2) { let w = sqrt(max(1. - q.y * q.y, 0.)) * (.35 + .65 * (q.y * .5 + .5)); let f = w - abs(q.x); if (f < 0.) { discard; } return gore_at(wp, f * .6, px, ss(0., .25, f) * soft * ss(1., .8, t)); }
    if (K > 6) {
      var y = q.y; let g8 = K == 8; let pulse = select(1., (.25 + .75 * pow(abs(sin(t * k.w * 7. + sd)), 3.)) * (1. - t), g8); y /= pulse * select(1., .62, g8); if (y > 1. || y < 0.) { discard; }
      let n1 = vn(vec3f(q.x * 1.2, y * 2.6 - t * 4., sd)); let n2 = vn(vec3f(q.x * 5., y * 6. - t * 7., sd + 9.)); let x = q.x + (n1 - .5) * .9 * y; let w = select(.2, .1, g8) + .42 * y * (1. - y * .75) * select(1., .6, g8);
      let f = 1. - abs(x) / w - (n2 - .25) * (.3 + 1.9 * y) - select(0., t * t * 1.7, K == 7) - ss(.7, 1., y) * .7; if (f < 0.) { discard; } return gore_at(wp, f * .55, px, ss(0., .1, f) * near * soft);
    }
    // A burst: strings of liquid flung out from the middle, each with a bead at its tip, thinning until they part.
    let r = length(q); let tt = 1. - pow(1. - t, 2.2); let n1 = vn(vec3f(i.rq * 2.3, sd - tt)); let n2 = vn(vec3f(i.rq * 6.5, sd + 5. - tt * 2.)); let an = atan2(i.rq.y, i.rq.x) / 6.28318 + .5 + (n1 - .5) * .13; var f = .4 * (1. - 1.15 * tt) - r + (n1 - .5) * .5 + (n2 - .5) * .22;
    for (var j = 0; j < 3; j++) {
      let N = array<f32, 3>(9., 17., 31.)[j]; let c = an * N; let id = floor(c); let a = h1(vec3f(id, k.z * 97., f32(j))); let e = h1(vec3f(id, k.z * 53., f32(j) + 7.)); let L = (.3 + .62 * a) * (.3 + .7 * tt); let x = (fract(c) - .5 - (e - .5) * .5) * 6.28318 / N * r; let z = r / max(L, .01); let bd = array<f32, 3>(.075, .05, .032)[j] * (.6 + .8 * e) * (1. - .45 * tt);
      let st = bd * (.75 * (1. - z) * (1. - z) + .3 * z) * (1.3 - 1.5 * tt) - abs(x) - step(1., z); f = max(f, max(st - (n2 - .45) * .05 * tt, bd - length(vec2f(x, (r - L) * .55)) - (n2 - .5) * .02));
    }
    if (f < 0.) { discard; } f *= ss(1., .9, r); return gore_at(wp, f * 2.2, px, ss(0., .018, f) * near * soft * ss(1., .8, t));
  }
  if (K == 2) { let a = (1. - abs(q.x)) * (1. - q.y * q.y) * (1. - t); return vec4f(vec3f(14., 5.5, 1.4) * a * soft, 0.); }
  if (K > 6) {
    var y = q.y; let g8 = K == 8; let sc = select(t * 5., t * k.w * 9. + wp.x, g8); let n = vn(vec3f(q.x * 2.2, y * 3.2 - sc, k.z * 61.)) * .62 + vn(vec3f(q.x * 5.5, y * 7. - sc * 1.7, k.z * 61. + 9.)) * .38; let w = .5 * pow(max(1. - y, 0.), .6) * (.34 + .8 * y); let die = select(t * t * 1.05, ss(.72, 1., t) * .8, g8);
    var f = 1. - abs(q.x + (n - .5) * 1.25 * y) / max(w, .02) - (n - .32) * (.5 + 1.5 * y) - die * 1.7;
    if (g8) { q.x += (n - .5) * .5 * y + .12 * sin(y * 7. - t * k.w * 8. + k.z * 30.) * y; y -= .16 * q.x * q.x; if (y < 0.) { discard; } let ex = sqrt(max(1. - q.x * q.x, 0.)); let lick = vn(vec3f(q.x * 3.4 + k.z * 40., t * k.w * 3.2 + k.z * 9., 1.)) * .75 + vn(vec3f(q.x * 6.5 + k.z * 20., t * k.w * 6., 5.)) * .3; f = (ex * (.1 + .95 * lick * lick * 1.7) * (1. - die) - y + (n - .5) * .3 * y) * 1.6; }
    if (f < 0.) { discard; } let e = ss(0., .13, f) * near * soft * ss(select(0., -.1, g8), .06, y); let h = f * .75 + (1. - y) * .42 - die * .9; let c = mix(mix(vec3f(.75, .09, .01), vec3f(2.7, .72, .09), ss(.05, .4, h)), vec3f(6.5, 3.7, 1.35), ss(.45, 1., h)); return vec4f(c * e * select(.9, .75, g8), e * .8);
  }
  if (K == 3) { let d = max(0., 1. - length(q)); return vec4f(vec3f(5.5, 2.6, .9) * d * d * (1. - t) * .8 * soft * near, 0.); }
  if (K == 6) { let d = length(q); let c = exp(-d * d * 26.) * 1.6 + exp(-d * 5.) * .22 * (1. - d); return vec4f(i.fc * max(c, 0.) * k.y, 0.); }
  let amb = SH[0].rgb + SH[1].rgb * .45; let hz = haze(wp); let sc = V.sun_c.rgb; var lg = vec3f(0.);
  for (var j = 0; j < 8; j++) { let L = lamp_at(j); if (L.w < .05) { continue; } let e = V.lamp[j].xyz - wp; lg += L.col * L.w / (dot(e, e) * .3 + 4.); }
  if (K == 5 || K == 0) {
    var c: vec4f; if (K == 5) { c = film(boomT, uv, 2.2 + t * 22.3, 5.); } else { c = film(blastT, uv, 3. + t * 20., 5.); }
    let f = (1. - ss(.72, 1., t)) * soft * near; let sm = 1. - ss(.12, .4, dot(c.rgb / max(c.a, .02), vec3f(.35, .5, .15))); let lit = (amb * .55 + sc * .05 + lg * .25) * .16 * c.a; var z = hot(c) * select(.95, 1.05, K == 5) + lit * sm; z = mix(z, hz.rgb * c.a, hz.w * sm); return vec4f(z * f, c.a * f * select(1., .85, K == 0));
  }
  let c = film(smokeT, uv, fract(k.z * 7.) * 20. + t * 40., 8.); let a = ss(0., .5, c.a) * select(ss(0., .1, t), ss(.06, .32, t), K == 1) * pow(max(1. - t, 0.), 1.3) * soft * near * select(.55 - .33 * gore, .2, K == 4);
  let n = normalize(V.cs.xyz * i.rq.x + V.cu.xyz * i.rq.y + normalize(eye - wp) * .7); let wr = .55 + .45 * dot(n, V.sun.xyz); let dl = dot(c.rgb / max(c.a, .05), vec3f(.33));
  var b = mix(vec3f(.007), vec3f(.042, .042, .045), t); if (K == 4) { b = vec3f(.36, .33, .29); } else if (gore > .5) { b = vec3f(.1, .006, .006); } b *= .2 + 1.7 * dl * dl;
  return vec4f(mix(b * (sc * .13 * wr * wr + amb * .8 + lg * .3), hz.rgb, hz.w) * a, a);
}

// ---- Skid marks, scorches, soft shadows under cars, pools of lamplight, blood.
struct DecOut { @builtin(position) pos: vec4f, @location(0) q: vec2f, @location(1) @interpolate(flat) k: vec2f, @location(2) w: vec3f }
@vertex fn vs_decal(@builtin(vertex_index) vi: u32, @location(0) a: vec4f, @location(1) b: vec4f) -> DecOut {
  let q = corner(vi); let f = b.xy; let s = vec2f(-f.y, f.x); var p = a.xz + f * q.y + normalize(s + 1e-6) * q.x * a.w; if (b.w > .5 && b.w < 1.5) { p = a.xz + f * q.y * a.w + s * q.x * a.w; }
  return DecOut(V.vp * vec4f(p.x, a.y + hill(p), p.y, 1.), q, b.zw, vec3f(p.x, a.y, p.y));
}
@fragment fn fs_decal(i: DecOut) -> @location(0) vec4f {
  let q = i.q; let k = i.k; let w = i.w; var a = 0.; let blood = V.opt.x > .5;
  if (k.y < .5) { a = (1. - ss(.55, 1., abs(q.x))) * k.x * (.6 + .5 * vn(w * vec3f(9., 1., 9.))); }
  else if (k.y > 4.5) {
    var f = 0.; if (k.y > 5.5) { f = (1. - abs(q.x)) * .5 - .45 * vn(w * vec3f(5., 1., 5.)) + .12; } else { let r = length(q); let d = q / max(r, .01); f = .5 + .45 * vn(vec3f(d * 3., w.x)) + .25 * vn(vec3f(d * 9., w.z)) - r * 1.05; }
    a = ss(0., .06, f) * k.x; if (a <= 0. || !blood) { discard; }
    let v = normalize(V.eye.xyz - w); let n = normalize(vec3f(vn(w * 6.) - .5, 6., vn(w * 6. + 4.) - .5)); let b = mix(vec3f(.11, .002, .002), vec3f(.03, .0004, .0007), ss(0., .3, f));
    let c = b * (SH[0].rgb + SH[1].rgb + V.sun_c.rgb * .32 * max(V.sun.y, 0.)) * .9 + grey(env(reflect(-v, n), 1.5)) * vec3f(1., .14, .15) * (.03 + .5 * pow(1. - max(dot(n, v), 0.), 5.)); return vec4f(c * a, a);
  } else if (k.y < 1.5) { if (blood) { discard; } let r = length(q) + (vn(w * 1.3) - .5) * .5 + (vn(w * 4.) - .5) * .22; a = ss(1., .25, r) * k.x; }
  else if (k.y < 2.5) { let d = max(abs(q) - vec2f(.55, .8), vec2f(0.)) / vec2f(.45, .2); a = k.x * (1. - ss(0., 1., length(d))); }
  else { let z = q.y * .5 + .5; let x = q.x / (.25 + .75 * z); let g = ss(0., .12, z) * pow(max(1. - z, 0.), 1.6) * exp(-x * x * 3.); return vec4f(select(vec3f(.7, .42, .18) * exp(-dot(q, q) * 3.), vec3f(.55, .47, .34) * g, k.y < 3.5) * k.x, 0.); }
  return vec4f(vec3f(.006) * a, min(a, .96));
}
