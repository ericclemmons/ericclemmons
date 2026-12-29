// One lighting model for everything solid: GGX sun with soft shadows, image-based ambient, clear coat, blast lights, fog.
@group(1) @binding(0) var<uniform> SH: array<vec4f, 9>;
@group(1) @binding(1) var shN: texture_depth_2d;
@group(1) @binding(2) var shF: texture_depth_2d;
@group(1) @binding(3) var cmp: sampler_comparison;
@group(1) @binding(4) var envT: texture_cube<f32>;

var<private> at_px: vec2f;

fn irr(n: vec3f) -> vec3f {
  let c = SH[0].rgb + SH[1].rgb * n.y + SH[2].rgb * n.z + SH[3].rgb * n.x + SH[4].rgb * n.x * n.y + SH[5].rgb * n.y * n.z + SH[6].rgb * (3. * n.z * n.z - 1.) + SH[7].rgb * n.x * n.z + SH[8].rgb * (n.x * n.x - n.y * n.y);
  return max(c, vec3f(.01));
}
fn env(d: vec3f, lod: f32) -> vec3f { return textureSampleLevel(envT, lc, d, lod).rgb; }
fn vogel(i: i32, n: f32, a: f32) -> vec2f { let r = sqrt((f32(i) + .5) / n); let g = f32(i) * 2.39996 + a; return vec2f(cos(g), sin(g)) * r; }

fn shadow(p: vec3f, n: vec3f) -> f32 {
  var s = (V.sn * vec4f(p + n * .05, 1.)).xyz;
  if (all(s.xy > vec2f(.01)) && all(s.xy < vec2f(.99)) && s.z < 1.) {
    let size = f32(textureDimensions(shN).x); let t = 1. / size; let z = s.z - .0004;
    if (V.opt.w > .5) { // Sharp where things touch, softer the further the shadow falls.
      let a0 = wobble(at_px) * TAU; var zb = 0.; var nb = 0.;
      for (var i = 0; i < 6; i++) { let d = textureLoad(shN, vec2i((s.xy + vogel(i, 6., a0) * t * 13.) * size), 0); if (d < z) { zb += d; nb += 1.; } }
      let k = length(vec3f(V.sn[0].x, V.sn[1].x, V.sn[2].x));
      let w = clamp((z - zb / max(nb, 1.)) * 520. * .02 * k * step(.5, nb), t * .9, t * 13.); var a = 0.;
      for (var i = 0; i < 9; i++) { a += textureSampleCompareLevel(shN, cmp, s.xy + vogel(i, 9., a0 + 1.7) * w, z); }
      return a / 9.;
    }
    var a = 0.;
    for (var i = 0; i < 4; i++) { let o = vec2f(f32(i & 1) * 2. - 1., f32(i >> 1) * 2. - 1.); a += textureSampleCompareLevel(shN, cmp, s.xy + o * t * .75, z) + textureSampleCompareLevel(shN, cmp, s.xy + vec2f(o.y, -o.x) * t * 1.9 * vec2f(1., .35), z); }
    return a * .125;
  }
  s = (V.sf * vec4f(p + n * .25, 1.)).xyz;
  if (any(s.xy < vec2f(.005)) || any(s.xy > vec2f(.995)) || s.z > 1.) { return 1.; }
  return textureSampleCompareLevel(shF, cmp, s.xy, s.z - .0012);
}

fn ggx(nh: f32, r: f32) -> f32 { var a = r * r; a *= a; let d = nh * nh * (a - 1.) + 1.; return a / (3.1416 * d * d); }

fn light(p: vec3f, n: vec3f, v: vec3f, b: vec3f, r0: f32, m: f32, ao: f32, coat: f32, cn: vec3f) -> vec3f {
  let r = clamp(r0, .045, 1.); let nv = max(dot(n, v), .001); let f0 = mix(vec3f(.04), b, m); let d = b * (1. - m);
  let sun = V.sun.xyz; let sc = V.sun_c.rgb;
  let nl = max(dot(n, sun), 0.); var sh = 0.; if (nl > 0. || coat > 0.) { sh = shadow(p, n); }
  let h = normalize(sun + v); let nh = max(dot(n, h), 0.); let vh = max(dot(v, h), 0.);
  let F = f0 + (1. - f0) * pow(1. - vh, 5.); let k = (r + 1.) * (r + 1.) * .125; let g = 1. / ((nl * (1. - k) + k) * (nv * (1. - k) + k) * 4.);
  var c = sc * sh * nl * (d * .3183 + F * min(ggx(nh, r) * g, 30.));
  let rf = reflect(-v, n); let q = r * vec4f(-1., -.0275, -.572, .022) + vec4f(1., .0425, 1.04, -.04);
  let a4 = min(q.x * q.x, exp2(-9.28 * nv)) * q.x + q.y; let ab = vec2f(-1.04, 1.04) * a4 + q.zw;
  let so = saturate(pow(nv + ao, 2.) - 1. + ao);
  c += irr(n) * d * ao + env(rf, r * 6.) * (f0 * ab.x + ab.y) * so;
  if (coat > 0.) {
    let cv = max(dot(cn, v), 0.); let fr = (.04 + .96 * pow(1. - cv, 5.)) * coat; let cr = reflect(-v, cn);
    c = c * (1. - fr) + env(cr, 0.) * fr * mix(.6, 1., ao);
    c += sc * sh * max(dot(cn, sun), 0.) * min(ggx(max(dot(cn, h), 0.), .09) * .25, 40.) * fr * 2.;
  }
  for (var i = 0; i < 8; i++) {
    let L = lamp_at(i); if (L.w < .05) { continue; }
    let e = V.lamp[i].xyz - p; let l = dot(e, e); let ed = e / sqrt(l); let lc_ = L.col * L.w / (l * .3 + 3.); let ne = max(dot(n, ed), 0.);
    c += lc_ * (d * (ne * .75 + .2) + f0 * ggx(max(dot(n, normalize(ed + v)), 0.), max(r, .25)) * ne * .3);
  }
  return c;
}
fn fogged(c: vec3f, p: vec3f) -> vec3f {
  let e = p - V.eye.xyz; let l = length(e); let d = e / l; let f = 1. - exp(-pow(l * V.cs.w, 1.4));
  var fc = env(normalize(vec3f(d.x, max(d.y, 0.) + .06, d.z)), 5.); fc /= 1. + max(0., grey(fc) - .4) * 1.3;
  let sg = max(dot(d, V.sun.xyz), 0.); fc += V.sun_c.rgb * (pow(sg, 8.) * .022 + pow(sg, 40.) * .05);
  return mix(c, fc, f * .92);
}
// Squeezed into 0..1 so edges blend well when the samples are averaged; undone in `merge`. Reflection captures keep real values.
fn enc(c0: vec3f) -> vec4f { let c = max(c0, vec3f(0.)); if (V.cu.w > .5) { return vec4f(min(c, vec3f(13.)), 1.); } return vec4f(c / (1. + top(c)), 1.); }
