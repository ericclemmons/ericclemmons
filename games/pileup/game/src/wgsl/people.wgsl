// People. Sixteen joint angles per person come from people.js; limbs bend at the elbow and knee with a soft crease.
struct PIn { @location(0) pos: vec3f, @location(1) nrm: vec3f, @location(2) id: vec3f, @location(4) iP: vec4f, @location(5) iS: vec4f, @location(6) j0: vec4f, @location(7) j1: vec4f, @location(8) j2: vec4f, @location(9) j3: vec4f, @location(10) skin: vec4f, @location(11) top: vec4f, @location(12) bot: vec4f, @location(13) pack: u32 }
struct Posed { p: vec3f, n: vec3f }
fn rx(p: vec3f, a: f32) -> vec3f { let c = cos(a); let s = sin(a); return vec3f(p.x, p.y * c - p.z * s, p.y * s + p.z * c); }
fn ry(p: vec3f, a: f32) -> vec3f { let c = cos(a); let s = sin(a); return vec3f(p.x * c + p.z * s, p.y, -p.x * s + p.z * c); }
fn rz(p: vec3f, a: f32) -> vec3f { let c = cos(a); let s = sin(a); return vec3f(p.x * c - p.y * s, p.x * s + p.y * c, p.z); }
fn body(a: PIn) -> Posed {
  var p = a.pos; var n = a.nrm; let L = i32(a.id.y + .5); let q = i32(a.id.z + .5); let F = i32(a.iS.w + .5); let slot = i32(a.id.x + .5); let j0 = a.j0; let j1 = a.j1; let j2 = a.j2; let j3 = a.j3; let fem = (F & 128) != 0;
  if ((q > 0 && (F & q) == 0) || (slot == 1 && q == 0 && (F & 2) != 0 && p.y > 1.752)) { return Posed(vec3f(0., -50., 0.), vec3f(0., 1., 0.)); }
  // Every head of hair is a little different.
  if (slot == 1) { let k = a.iS.z * 40.; let u = sin(p.x * 31. + k) + sin(p.z * 37. + k * 2.3) + sin(p.y * 43. + k * 1.7 + p.x * 22.); p += n * (.0045 + .0042 * u) * ss(1.56, 1.7, p.y); p.y += .006 * sin(k * 3. + p.x * 30.) * step(p.z, -.02); }
  // Build: heavier round the middle, or narrower shoulders and wider hips.
  let fat = a.iS.y - 1.; let y = p.y; if (L < 1) { let k = 1. + fat * 1.35 * ss(1.45, 1.15, y); p.x *= k; p.z *= k; }
  if (fem && L != 1) {
    if (L == 2 || L == 3) { p.x *= .9; } else { p.x *= mix(1.05, .89, ss(1., 1.3, y)); }
    if (L == 0 && y > 1.2 && y < 1.42 && p.z < 0.) { p.z -= .028 * ss(1.2, 1.27, y) * ss(1.42, 1.33, y) * ss(.17, .07, abs(abs(p.x) - .07)); }
    if (L == 0) { let k = mix(1., .9, ss(.1, .0, abs(y - 1.09))); p.x *= k; p.z *= k; }
  }
  var U = 1.;
  if (L > 3) {
    let l = L == 4; let sx = select(1., -1., l); let hip = select(j0.y, j0.x, l); let kn = select(j0.w, j0.z, l); let K = vec3f(sx * .088, .49, 0.); let H = vec3f(sx * .088, .92, 0.);
    var w = ss(.56, .43, y); p = K + rx(p - K, -kn * w); n = rx(n, -kn * w); w = ss(1., .84, y); p = H + rx(p - H, hip * w); n = rx(n, hip * w); U = 0.;
  } else if (L > 1) {
    let l = L == 2; let sx = select(1., -1., l); let sh = select(j1.y, j1.x, l); let el = select(j1.w, j1.z, l); let ro = sx * select(j2.y, j2.x, l); let E = vec3f(sx * .2, 1.14, 0.); let S = vec3f(sx * .183, 1.415, 0.);
    var w = ss(1.21, 1.08, y); p = E + rx(p - E, el * w); n = rx(n, el * w); w = ss(1.47, 1.36, y); p = S + rz(rx(p - S, sh * w), ro * w); n = rz(rx(n, sh * w), ro * w);
  } else if (L == 1) { let N = vec3f(0., 1.52, .01); p = N + ry(rx(p - N, j3.y), j3.x); n = ry(rx(n, j3.y), j3.x); }
  else { U = ss(.9, 1.16, y); if (q == 4) { let k = max(abs(j0.x), abs(j0.y)); let d = ss(.95, .55, y); p.z *= 1. + k * 1.1 * d; p.y += k * .1 * d; U = 0.; } }
  if (U > 0.) { let W = vec3f(0., .95, 0.); p = W + ry(rx(p - W, -j2.z * U), j2.w * U); n = ry(rx(n, -j2.z * U), j2.w * U); }
  p.y += j3.w; p = rx(p, -j3.z); n = rx(n, -j3.z); p = ry(p * a.iS.x, a.iP.w); n = ry(n, a.iP.w); return Posed(p + a.iP.xyz, n);
}
struct POut { @builtin(position) pos: vec4f, @location(0) y: f32, @location(1) p: vec3f, @location(2) n: vec3f, @location(3) l: vec3f, @location(4) @interpolate(flat) id: vec3f, @location(5) @interpolate(flat) S: vec4f, @location(6) @interpolate(flat) cS: vec3f, @location(7) @interpolate(flat) cT: vec3f, @location(8) @interpolate(flat) cB: vec3f, @location(9) @interpolate(flat) cH: vec3f, @location(10) @interpolate(flat) cG: vec3f }
@vertex fn vs(a: PIn) -> POut {
  let b = body(a); var w = b.p; let g = hill(w.xz); var o: POut; o.y = w.y; w.y += g; o.p = w; o.n = b.n; o.l = a.pos; o.id = a.id; o.S = a.iS; o.cS = a.skin.rgb; o.cT = a.top.rgb; o.cB = a.bot.rgb; let k = a.pack;
  o.cH = vec3f(vec3u(k & 31u, (k >> 5u) & 31u, (k >> 10u) & 31u)) / 31.; o.cG = vec3f(vec3u((k >> 15u) & 31u, (k >> 20u) & 31u, (k >> 25u) & 31u)) / 31.; o.pos = clip(w, g); return o;
}
@vertex fn vs_shadow(a: PIn) -> @builtin(position) vec4f { var w = body(a).p; w.y += hill(w.xz); return V.vp * vec4f(w, 1.); }

@fragment fn fs(i: POut) -> @location(0) vec4f {
  at_px = i.pos.xy; if (i.y < V.tan.w) { discard; } let D = length(i.p - V.eye.xyz); if (D < 2.4 && ign(i.pos.xy) > D * 1.2 - 1.7) { discard; }
  var s = i32(i.id.x + .5); let l = i32(i.id.y + .5); let F = i32(i.S.w + .5); let fem = (F & 128) != 0; var n = normalize(i.n); let v = normalize(V.eye.xyz - i.p); let p = i.l; var e = vec3f(0.); if (dot(n, v) < 0.) { n = normalize(n - v * dot(n, v) * 1.05); }
  var r = .8; var ao = 1.; let sd = i.S.z; let px = length(fwidth(p)); let dx = dpdx(i.p); let dy = dpdy(i.p);
  // Bare forearms and shins, depending on what they put on.
  if (s == 2 && l > 1 && (F & 64) != 0 && p.y < 1.225 + .02 * sd) { s = 0; } if (s == 3 && l > 3 && (((F & 32) != 0 && p.y < .52 + .1 * sd) || ((F & 4) != 0 && p.y < .8))) { s = 0; }
  var b = vec3f(.03); if (s == 0) { b = i.cS; } else if (s == 1) { b = i.cH; } else if (s == 2) { b = i.cT; } else if (s == 3) { b = i.cB; } else if (s == 5) { b = i.cG; } b = lin(b); if (s > 0) { b = sat(b, .8); }
  var h = 0.; let ax = abs(p.x);
  if (s == 0) {
    r = .52; b *= .92 + .16 * vn(p * 22.); b = mix(b, b * vec3f(1.15, .82, .78), .35 * ss(.62, .8, vn(p * 9. + sd * 9.)));
    if (l == 1) {
      let f = ss(.0, -.03, p.z); let ey = vec2f(ax - .031, p.y - 1.682); let so = 1. - ss(.0, .026, length(ey * vec2f(.8, 1.))); ao *= 1. - .45 * so * f; b *= 1. - .25 * so * f;
      if (f > .5 && px < .012) {
        let k = length(ey * vec2f(.62, 1.25)); b = mix(b, mix(vec3f(.5, .47, .45), vec3f(.05, .03, .02), ss(.0072, .0052, length(ey))), ss(.0105, .0085, k)); b = mix(b, b * .25, ss(.0035, .0015, abs(k - .0105)) * step(0., ey.y));
        b = mix(b, lin(i.cH) * .7, ss(.0055, .003, abs(p.y - 1.7055 + ax * ax * 3.)) * ss(.052, .046, ax) * ss(.01, .016, ax));
        let m = ss(.0085, .0045, abs(p.y - 1.605 + ax * ax * 2.)) * ss(.03, .022, ax); b = mix(b, b * vec3f(.95, .5, .48), m * select(.55, .95, fem)); b *= 1. - .5 * ss(.0018, .0008, abs(p.y - 1.607 + ax * ax * 2.)) * step(ax, .024);
      }
      if (!fem && sd > .55) { b = mix(b, lin(i.cH) * .8, .72 * ss(1.63, 1.605, p.y + .02 * vn(p * 60.)) * ss(.05, .0, p.z) * (1. - ss(.0085, .005, abs(p.y - 1.607)) * ss(.026, .018, ax))); }
    }
  } else if (s == 1) { r = .42; let st = vn(vec3f(atan2(p.x, p.z) * 24., p.y * 9., sd * 20.)); b *= .55 + .8 * st; h = st * .004; ao *= mix(.75, 1., ss(1.66, 1.74, p.y)); }
  else if (s == 2) {
    let k = fract(sd * 7.3); let alt = select(vec3f(.03, .035, .05), vec3f(.75, .73, .68), k < .5);
    if (k < .13) { b = mix(b, alt, mix(step(.5, fract(p.y * 13.)), .5, ss(.02, .05, px))); }
    else if (k < .24) { let a = step(.62, vn(p * vec3f(15., 15., 9.) + sd * 40.)); let c = step(.72, vn(p * vec3f(26., 24., 12.) + sd * 90.)); b = mix(b, mix(vec3f(.62, .5, .2), vec3f(.7, .2, .18), step(.5, fract(sd * 31.))), a); b = mix(b, vec3f(.05, .18, .12), c); }
    else if (k < .32) { let g = step(vec2f(.5), fract(p.xy * 14.)); b *= mix(1., .45, (g.x + g.y) * .5); }
    else if (k < .44 && l == 0) { let d = length(vec2f(p.x, p.y - 1.27)); if (p.z < 0.) { b = mix(b, alt, ss(.055, .052, d) * step(.028, d + .02 * step(.5, fract(p.y * 40.)))); } }
    // An open jacket over a pale shirt.
    if (k > .74 && l == 0 && p.z < 0. && (F & 64) == 0) { let w = .035 + .05 * ss(1.1, 1.42, p.y); b = mix(b, vec3f(.6, .58, .54), ss(w, w - .006, ax)); ao *= 1. - .5 * ss(.012, .0, abs(ax - w)); }
    if (l == 0) { ao *= 1. - .4 * ss(1.475, 1.5, p.y); }
    h = (vn(vec3f(p.x * 9., p.y * select(19., 11., l == 0), p.z * 9.) + sd * 30.) * .010 + vn(vec3f(p.x * 21., p.y * 30., p.z * 21.)) * .004) * ss(1.46, 1.38, p.y); r = .88;
  } else if (s == 3) { b *= .82 + .3 * vn(p * vec3f(14., 5., 14.) + sd * 9.); h = vn(vec3f(p.x * 10., p.y * select(12., 34., p.y < .25 || abs(p.y - .5) < .09), p.z * 10.) + sd * 17.) * .009; r = .9; b *= 1. - .35 * ss(.006, .002, abs(ax - .165)) * step(.6, p.y); }
  else if (s == 4) { let k = fract(sd * 5.7); let c = select(select(vec3f(.13, .06, .03), vec3f(.025), k < .7), vec3f(.74, .72, .68), k < .4); b = mix(c, select(vec3f(.02), vec3f(.7, .69, .66), fract(sd * 9.1) < .6), ss(.024, .02, p.y)); r = .6; }
  else if (s == 5) { r = .7; b *= .8 + .3 * vn(p * 30.); }
  else { r = .12; b = vec3f(.01); if (p.y > .746) { e = vec3f(.45, .6, .8) * (.25 + V.sun_c.w * .9); } }
  { let a = cross(dy, n); let c = cross(n, dx); let d = dot(dx, a); let g = sign(d) * (dpdx(h) * a + dpdy(h) * c); if (h > 0. && px < .03) { n = normalize(abs(d) * n - g * ss(.03, .008, px)); } }
  // Where limbs meet the body, and under the chin.
  if (l > 1 && l < 4) { ao *= mix(.62, 1., ss(.0, .06, ax - .165)); } if (l > 3) { ao *= mix(.7, 1., ss(.0, .07, ax - .02 + .12 * ss(.8, .5, p.y))); } ao *= mix(.6, 1., ss(0., .35, i.y));
  var c = light(i.p, n, v, b, r, 0., ao, 0., n) + e; if (s == 0) { c += b * vec3f(1., .35, .2) * V.sun_c.rgb * .02 * pow(1. - max(dot(n, v), 0.), 2.); } if (s == 1) { c += b * V.sun_c.rgb * .12 * pow(max(dot(reflect(-v, n), V.sun.xyz), 0.), 12.); }
  return enc(fogged(c, i.p));
}
