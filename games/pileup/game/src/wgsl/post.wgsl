// Whole-screen passes. Every picture is stored top row first, so `uv` runs from the top left.
@group(0) @binding(5) var t0: texture_2d<f32>;
@group(0) @binding(6) var t1: texture_2d<f32>;
@group(0) @binding(7) var t2: texture_2d<f32>;
@group(0) @binding(8) var t3: texture_2d<f32>;
@group(0) @binding(9) var dms: texture_depth_multisampled_2d;
@group(0) @binding(10) var ds: texture_depth_2d;
@group(0) @binding(11) var cubeT: texture_cube<f32>;
@group(0) @binding(12) var shN: texture_depth_2d;
@group(0) @binding(13) var shF: texture_depth_2d;
@group(0) @binding(14) var cmp: sampler_comparison;
override TIER: i32 = 2;

struct Q { @builtin(position) pos: vec4f, @location(0) uv: vec2f }
@vertex fn vs(@builtin(vertex_index) i: u32) -> Q { let p = vec2f(select(-1., 3., i == 1u), select(-1., 3., i == 2u)); return Q(vec4f(p, 0., 1.), vec2f(p.x * .5 + .5, .5 - p.y * .5)); }

fn dec(t: vec3f) -> vec3f { let e = lin(t); return e / (1. - min(e, vec3f(.985))); }
@fragment fn fs_sky(i: Q) -> @location(0) vec4f {
  let d = normalize(ray(i.uv)); let a = atan2(d.z, d.x) / 6.28318 + V.sky.x; let el = asin(clamp(d.y, -1., 1.)) / 3.14159; let cap = V.cu.w > .5;
  let q = vec2f(fract(a), (.5 - el) * 2048. / 1088.); var c = dec(textureSampleLevel(t0, lr, vec2f(q.x, min(q.y, .94)), 0.).rgb); if (d.y < 0.) { c = mix(c, V.gnd.rgb, ss(0., -.05, d.y)); }
  let s = max(dot(d, V.sun.xyz), 0.); c += V.sun_c.rgb * (pow(s, 40.) * .05); if (!cap) { c = max(sat(c, 1.32), vec3f(0.)) * .57; return vec4f(c / (1. + top(c)), 1.); } return vec4f(min(c, vec3f(13.)), 1.);
}
// Metres from the camera plane, from the depth of the first sample.
@fragment fn fs_deep_ms(i: Q) -> @location(0) vec4f { return vec4f(V.num.w / max(textureLoad(dms, vec2i(i.pos.xy), 0), 3e-6)); }
@fragment fn fs_deep(i: Q) -> @location(0) vec4f { return vec4f(V.num.w / max(textureLoad(ds, vec2i(i.pos.xy), 0), 3e-6)); }

// ---- Corners and creases, darkened. t0: distance.
fn spot(px: vec2i) -> vec3f { let S = vec2i(textureDimensions(t0)); let q = clamp(px, vec2i(0), S - 1); let z = textureLoad(t0, q, 0).r; let p = (vec2f(q) + .5) / vec2f(S) * vec2f(2., -2.) + vec2f(-1., 1.); return vec3f((p.x - V.tan.z) * V.tan.x * z, p.y * V.tan.y * z, z); }
@fragment fn fs_ao(i: Q) -> @location(0) vec4f {
  let S = vec2f(textureDimensions(t0)); let at = vec2i(i.uv * S); let p = spot(at); if (p.z > 90.) { return vec4f(1.); }
  let a = spot(at + vec2i(2, 0)) - p; let b = p - spot(at - vec2i(2, 0)); let c = spot(at - vec2i(0, 2)) - p; let d = p - spot(at + vec2i(0, 2)); var n = normalize(cross(select(b, a, abs(a.z) < abs(b.z)), select(d, c, abs(c.z) < abs(d.z)))); if (dot(n, p) > 0.) { n = -n; }
  let r = min(.45 / (p.z * V.tan.y), .14); let ph = wobble(i.pos.xy) * TAU; var s = 0.; let N = 12;
  for (var j = 0; j < N; j++) { let k = (f32(j) + .5) / f32(N); let g = ph + f32(j) * 2.4; let v = spot(vec2i((i.uv + vec2f(cos(g) * V.tan.y / V.tan.x, sin(g)) * r * sqrt(k)) * S)) - p; let l = dot(v, v); s += max(0., dot(v, n) - .0048 * p.z - .01) / (l + .06) * step(l, 2.6); }
  return vec4f(mix(clamp(1. - s * 2. / f32(N), .15, 1.), 1., ss(50., 90., p.z)));
}

// ---- Light hanging in the air: sunbeams cut by the shadow maps, and a glow round every fire. t0: distance.
fn open(p: vec3f) -> f32 {
  var s = (V.sn * vec4f(p, 1.)).xyz; if (all(s.xy > vec2f(.01)) && all(s.xy < vec2f(.99)) && s.z < 1.) { return textureSampleCompareLevel(shN, cmp, s.xy, s.z - .0006); }
  s = (V.sf * vec4f(p, 1.)).xyz; if (any(s.xy < vec2f(.005)) || any(s.xy > vec2f(.995)) || s.z > 1.) { return 1.; } return textureSampleCompareLevel(shF, cmp, s.xy, s.z - .0012);
}
@fragment fn fs_shafts(i: Q) -> @location(0) vec4f {
  let S = vec2f(textureDimensions(t0)); let z = textureLoad(t0, vec2i(i.uv * S), 0).r; let d = ray(i.uv); let l = length(d); let far = min(z, 110.); let N = 18; let dn = d / l; let mu = dot(dn, V.sun.xyz); let g = .72; let hg = (1. - g * g) / pow(1. + g * g - 2. * g * mu, 1.5) * .0796;
  var c = 0.; let j = wobble(i.pos.xy); var was = 0.;
  for (var k = 0; k < N; k++) { let u = (f32(k) + j) / f32(N); let t = far * u * u; let p = V.eye.xyz + d * t; let hgt = max(p.y - hill(p.xz), 0.); c += open(p) * (t - was) * exp(-hgt * .045 - t * .012); was = t; }
  var o = V.sun_c.rgb * c * l * (min(hg, .55) + .02) * .0021 * V.sky.w;
  // The glow round a fire has an exact answer, no marching needed.
  for (var k = 0; k < 8; k++) { let L = lamp_at(k); if (L.w < .05) { continue; } let q = V.lamp[k].xyz - V.eye.xyz; let b = dot(q, dn); let h = sqrt(max(dot(q, q) - b * b, .3)); o += L.col * L.w * (atan((z * l - b) / h) + atan(b / h)) / h * .0022 * V.sky.w; }
  return vec4f(o, 1.);
}

// ---- Undo the squeeze, add creases, air and particles. t0: picture, t1: creases, t2: particles, t3: air.
fn four(t: texture_2d<f32>, uv: vec2f, e: vec2f) -> vec4f { return (textureSampleLevel(t, lc, uv + e, 0.) + textureSampleLevel(t, lc, uv - e, 0.) + textureSampleLevel(t, lc, uv + vec2f(e.x, -e.y), 0.) + textureSampleLevel(t, lc, uv + vec2f(-e.x, e.y), 0.)) * .25; }
@fragment fn fs_merge(i: Q) -> @location(0) vec4f {
  let e = 2. / V.res.xy; var c = min(textureLoad(t0, vec2i(i.pos.xy), 0).rgb, vec3f(.985)); c = c / (1. - top(c)); if (TIER > 1) { c *= mix(four(t1, i.uv, e).r, 1., ss(1.2, 4., grey(c))); c += four(t3, i.uv, e).rgb; }
  let p = textureSampleLevel(t2, lc, i.uv, 0.); return vec4f(min(c * (1. - min(p.a, 1.)) + p.rgb, vec3f(24.)), 1.);
}
// ---- Glare. Six halvings, then back up, adding as it goes.
fn halve(uv: vec2f, first: bool) -> vec4f {
  let e = 1. / vec2f(textureDimensions(t0)); var c = vec3f(0.); var w = 0.;
  for (var j = 0; j < 4; j++) { var s = textureSampleLevel(t0, lc, uv + e * (vec2f(vec2i(j & 1, j >> 1)) * 2. - 1.), 0.).rgb; let g = top(s); let k = 1. / (1. + g * .35); if (first) { s = min(s, vec3f(12.)) * ss(.9, 2.6, g); } c += s * k; w += k; } return vec4f(c / w, 1.);
}
@fragment fn fs_bright(i: Q) -> @location(0) vec4f { return halve(i.uv, true); }
@fragment fn fs_down(i: Q) -> @location(0) vec4f { return halve(i.uv, false); }
@fragment fn fs_up(i: Q) -> @location(0) vec4f {
  let e = 1. / vec2f(textureDimensions(t0)); let u = i.uv; var c = textureSampleLevel(t0, lc, u, 0.).rgb * 4. + four(t0, u, e).rgb * 4.;
  c += (textureSampleLevel(t0, lc, u + vec2f(e.x, 0.), 0.).rgb + textureSampleLevel(t0, lc, u - vec2f(e.x, 0.), 0.).rgb + textureSampleLevel(t0, lc, u + vec2f(0., e.y), 0.).rgb + textureSampleLevel(t0, lc, u - vec2f(0., e.y), 0.).rgb) * 2.; return vec4f(c / 16., 1.);
}

// ---- Temporal supersampling. Each frame is drawn with a sub-pixel shift; samples gather at full output resolution.
// History follows the camera (and the player's car) and is clamped to what the new frame shows, so nothing smears.
// Alpha holds how much has gathered. With the scene held still it keeps adding up, like a long exposure. t0: frame, t1: history, t2: distance.
fn past(u: vec2f) -> vec4f {
  let S = vec2f(textureDimensions(t1)); let p = u * S; let c = floor(p - .5) + .5; let f = p - c; let f2 = f * f; let f3 = f2 * f; let w0 = -.5 * f3 + f2 - .5 * f; let w1 = 1.5 * f3 - 2.5 * f2 + 1.; let w3 = .5 * f3 - .5 * f2; let w2 = 1. - w0 - w1 - w3; let w12 = w1 + w2; let a0 = (c - 1.) / S; let a3 = (c + 2.) / S; let a12 = (c + w2 / w12) / S;
  let a = w12.x * w0.y; let b = w0.x * w12.y; let m = w12.x * w12.y; let d = w3.x * w12.y; let e = w12.x * w3.y;
  return max((textureSampleLevel(t1, lc, vec2f(a12.x, a0.y), 0.) * a + textureSampleLevel(t1, lc, vec2f(a0.x, a12.y), 0.) * b + textureSampleLevel(t1, lc, a12, 0.) * m + textureSampleLevel(t1, lc, vec2f(a3.x, a12.y), 0.) * d + textureSampleLevel(t1, lc, vec2f(a12.x, a3.y), 0.) * e) / (a + b + m + d + e), vec4f(0.));
}
@fragment fn fs_taa(i: Q) -> @location(0) vec4f {
  let R = V.res.xy; let uv = i.uv; let p = uv * R + V.jit.xy; let c = floor(p); let L = vec2i(R) - 1; var s = vec3f(0.); var m1 = s; var m2 = s; var w = 0.; var z = 1e9; let still = V.jit.z > .5;
  for (var y = -1; y < 2; y++) { for (var x = -1; x < 2; x++) {
    let q = c + vec2f(f32(x), f32(y)); let a = clamp(vec2i(q), vec2i(0), L); var t = textureLoad(t0, a, 0).rgb; t /= 1. + top(t); let d = q + .5 - p; let k = exp(-dot(d, d) * V.box_by.w) + 1e-4; s += t * k; w += k; m1 += t; m2 += t * t; if (((x + y) & 1) == 0) { z = min(z, textureLoad(t2, a, 0).r); }
  } }
  s /= w; m1 /= 9.; let sd = sqrt(max(m2 / 9. - m1 * m1, vec3f(0.))); var wp = V.eye.xyz + ray(uv) * z; let bd = abs(wp - V.box_at.xyz); if (V.box_at.w > 0. && max(bd.x, max(bd.y * 1.6, bd.z * .7)) < V.box_at.w) { wp -= V.box_by.xyz; }
  let q = V.prev * vec4f(wp, 1.); var u = q.xy / q.w * vec2f(.5, -.5) + .5; if (still) { u = uv; } var hs = vec4f(0.);
  if (all(u > vec2f(0.)) && all(u < vec2f(1.)) && q.w > 0.) {
    if (still) { hs = textureLoad(t1, vec2i(i.pos.xy), 0); hs.a = min(hs.a, V.jit.w); }
    else { hs = past(u); let a = clamp(hs.rgb, m1 - sd * 1.15, m1 + sd * 1.15); let off = length(a - hs.rgb) / (length(sd) + .01); hs = vec4f(a, min(hs.a, V.jit.w) * (1. - .5 * min(off, 1.))); }
  }
  return vec4f((hs.rgb * hs.a + s * w) / (hs.a + w), hs.a + w);
}

// ---- The print. t0: gathered picture, t1: glare.
fn open_up(c0: vec3f) -> vec3f { let c = min(c0, vec3f(.985)); return c / (1. - top(c)); }
fn aces(v0: vec3f) -> vec3f { let v = mat3x3f(.59719, .076, .0284, .35458, .90834, .13383, .04823, .01566, .83777) * v0; let a = v * (v + .0245786) - .000090537; let b = v * (.983729 * v + .432951) + .238081; return saturate(mat3x3f(1.60475, -.10208, -.00327, -.53108, 1.10813, -.07276, -.07367, -.00605, 1.07602) * (a / b)); }
@fragment fn fs_print(i: Q) -> @location(0) vec4f {
  let uv = i.uv; let d = uv - .5; let rr = dot(d, d); var c: vec3f; let blur = V.fx.x; let slow = V.fx.z; let asp = V.fx.w; let px = 1. / V.res.zw;
  if (blur > .01) { c = vec3f(0.); let j = hash12(i.pos.xy); for (var k = 0; k < 8; k++) { c += textureSampleLevel(t0, lc, uv - d * blur * (f32(k) + j - 4.) * .026 * rr, 0.).rgb * .125; } }
  else { c = textureLoad(t0, vec2i(i.pos.xy), 0).rgb; let s = textureSampleLevel(t0, lc, uv + vec2f(px.x, 0.), 0.).rgb + textureSampleLevel(t0, lc, uv - vec2f(px.x, 0.), 0.).rgb + textureSampleLevel(t0, lc, uv + vec2f(0., px.y), 0.).rgb + textureSampleLevel(t0, lc, uv - vec2f(0., px.y), 0.).rgb; c = clamp(c * 1.8 - s * .2, c * .78, c * 1.24); }
  c = open_up(c); c += textureSampleLevel(t1, lc, uv, 0.).rgb * .09; c *= V.grade.w * (1. + V.fx.y * .12); let raw = top(c);
  c = aces(c * 1.55); let g = luma(c); c = mix(vec3f(g), c, 1.06); c = mix(c, c * V.grade.rgb, .6);
  // Film print: cool shadows, warm highlights, deeper toe.
  c *= mix(vec3f(.9, .99, 1.12), vec3f(1.05, 1., .92), ss(.02, .45, g)); c = mix(c, mix(vec3f(g), c, .72) * vec3f(1.06, 1., .92), slow);
  // Vignette: a lens falloff, rounder than the frame, stronger in slow motion.
  let q = d * vec2f(min(1., mix(1., asp, .55)), min(1., mix(1., 1. / asp, .55))) * 2.; let f = ss(.35, 1.32, length(q * vec2f(1.12, 1.))); c *= 1. - f * (.54 + .22 * slow); c *= mix(vec3f(1.), vec3f(1.02, .6, .58), f * V.opt.x);
  c = pow(max(c, vec3f(0.)), vec3f(1. / 2.2)); c = mix(c, c * c * (3. - 2. * c), .4); c = c * .985 + .008;
  // Screens that go past white get the rest: fire, sparks and lamps shine instead of clipping.
  if (V.sky.z > 1.) { c *= 1. + (V.sky.z - 1.) * ss(1.1, 9., raw) * ss(.6, 1., g); }
  c += (hash12(i.pos.xy + floor(V.sun.w * 60.) * 17.) - .5) * .022; return vec4f(c, 1.);
}

// ---- Loading: smaller copies of a picture, and reflections blurred the way a rough surface blurs them.
@fragment fn fs_copy(i: Q) -> @location(0) vec4f { return textureSampleLevel(t0, lc, i.uv, 0.); }
fn face(f: i32, uv: vec2f) -> vec3f { let a = uv.x * 2. - 1.; let b = uv.y * 2. - 1.; var v = array<vec3f, 6>(vec3f(1., -b, -a), vec3f(-1., -b, a), vec3f(a, 1., b), vec3f(a, -1., -b), vec3f(a, -b, 1.), vec3f(-a, -b, -1.)); return normalize(v[f]); }
@fragment fn fs_rough(i: Q) -> @location(0) vec4f { // V.opt: face, roughness.
  let n = face(i32(V.opt.x), i.uv); let r = V.opt.y; if (r < .01) { return textureSampleLevel(cubeT, lc, n, 0.); }
  let u = select(vec3f(0., 1., 0.), vec3f(1., 0., 0.), abs(n.y) > .9); let t = normalize(cross(u, n)); let b = cross(n, t); let a = r * r; var c = vec3f(0.); var w = 0.; let N = 48;
  for (var j = 0; j < N; j++) { let x = (f32(j) + .5) / f32(N); let ph = f32(j) * 2.39996; let ct = sqrt((1. - x) / (1. + (a * a - 1.) * x)); let st = sqrt(max(1. - ct * ct, 0.)); let h = t * cos(ph) * st + b * sin(ph) * st + n * ct; let l = reflect(-n, h); let nl = dot(n, l); if (nl > 0.) { let D = ct * ct * (a * a - 1.) + 1.; let pdf = a * a / (3.1416 * D * D) * .25; let lod = .5 * log2(6. * 65536. / (12.566 * f32(N) * pdf)) + .5; c += min(textureSampleLevel(cubeT, lc, l, max(lod, 0.)).rgb, vec3f(12.)) * nl; w += nl; } } return vec4f(c / w, 1.);
}
