// Drawing the motes: a soft streak along the way each one is flying, never thinner than a pixel (fainter instead).
@group(1) @binding(0) var<uniform> SH: array<vec4f, 9>;
@group(1) @binding(4) var envT: texture_cube<f32>;
@group(2) @binding(0) var<storage, read> motes: array<Mote>;
@group(2) @binding(1) var<storage, read> live: array<u32>;
@group(2) @binding(2) var deepT: texture_2d<f32>;
struct MOut { @builtin(position) pos: vec4f, @location(0) q: vec2f, @location(1) z: f32, @location(2) @interpolate(flat) c: vec4f, @location(3) @interpolate(flat) hard: f32 }
@vertex fn vs(@builtin(vertex_index) vi: u32, @builtin(instance_index) ii: u32) -> MOut {
  let m = motes[live[ii]]; let k = u32(m.info.x); let q = vec2f(f32(vi & 1u), f32(vi >> 1u)) * 2. - 1.; let p = m.at.xyz; let v = m.vel.xyz; let sd = m.vel.w; let t = m.info.y / m.info.z; let to = p - V.eye.xyz; let z = dot(to, V.cf.xyz); let sp = length(v); let sc = V.sun_c.rgb; let T = V.sun.w;
  var along = V.cs.xyz; var open = 0.; if (k == 0u) { open = .02; } else if (k == 4u) { open = .008; } else if (k == 1u) { open = .012; } else if (k == 2u || k == 5u) { open = .006; } if (sp > .05) { along = v / sp; }
  let side = normalize(cross(along, to) + vec3f(1e-5)); let head = normalize(cross(side, normalize(to))); // Across and along the flight, seen from here.
  let px = z * V.tan.y * 2. / V.res.y; var w = m.info.w; if (k == 1u) { w *= 1. - .5 * t; } let wide = max(w, px * .62); let thin = w / wide; var len = wide + sp * open * length(cross(along, normalize(to)));
  if (k == 2u || k == 3u || k == 5u) { len = max(wide, w * (1. + .9 * sin(sd * 90. + T * (4. + 9. * sd)))); }
  var c = vec4f(0.); let amb = SH[0].rgb + SH[1].rgb * .5; var lg = vec3f(0.); if (k > 1u) { for (var j = 0; j < 8; j++) { let L = lamp_at(j); if (L.w < .05) { continue; } let e = V.lamp[j].xyz - p; lg += L.col * L.w / (dot(e, e) * .3 + 3.); } }
  if (k == 0u) { let h = 1. - t; c = vec4f(mix(vec3f(2.6, .38, .04), vec3f(9., 3.7, .95), h * h) * (.3 + .7 * h) * ss(1., .75, t) * (.6 + .8 * sd), .85) * mix(1., ss(.02, .2, m.info.y), step(1., m.info.z)); } // Overlapping sparks cover each other instead of adding up to white.
  else if (k == 1u) { let f = .45 + .55 * sin(T * (9. + 14. * sd) + sd * 60.); c = vec4f(mix(vec3f(2.2, .22, .02), vec3f(8., 2.7, .5), (1. - t) * f) * ss(1., .7, t) * ss(0., .06, t), .6); }
  else if (k == 2u) { let a = sin(sd * 300. + T * (3. + 16. * sd) * step(.4, sp) + dot(p, vec3f(9., 3., 7.))); let gl = pow(abs(a), 26.); let e = textureSampleLevel(envT, lc, normalize(vec3f(a, abs(sin(sd * 80.)) + .15, cos(sd * 140.))), 3.).rgb; c = vec4f(e * .3 + sc * gl * 1.7 + lg * (.12 + gl), .3) * ss(1., .85, t); }
  else if (k == 3u) { let a = .85 * ss(1., .6, t) * ss(0., .05, t); c = vec4f((vec3f(.012) + vec3f(1.6, .3, .03) * pow(max(1. - t * 2.4, 0.), 2.)) * (amb + lg * .4 + sc * .1) * a, a); }
  else if (k == 4u) { c = vec4f(vec3f(.075, .001, .0015) * (amb * 1.3 + sc * .28 + lg * .3) + env_at(normalize(to)) * .04, 1.) * ss(1., .9, t); }
  else { let h = hash33(vec3f(floor(sd * 900.), 3., 7.)); let a = ss(1., .85, t); c = vec4f(mix(vec3f(.03 + .3 * h.x * h.x), vec3f(.32, .035, .02), step(.62, h.y)) * (amb + sc * .16 * (1. + sin(sd * 90. + T * 11.)) + lg * .3) * a, a); }
  c *= thin * mix(1., thin, step(1.5, f32(k))); let w3 = p + side * q.x * wide * 1.5 + head * q.y * len * 1.25; // The player's car stays visible: whatever crosses the line from here to it thins out.
  if (V.hero.w > 0. && k < 2u) { var h = V.hero.xyz - V.eye.xyz; let D = length(h); h /= D; let a = dot(to, h); c *= 1. - .93 * (1. - ss(.7, 1.5, length(to - h * a) / (.8 + 1.9 * saturate(a / D)))) * (1. - ss(D + .5, D + 3., a)); }
  var o: MOut; o.pos = V.vp * vec4f(w3, 1.); o.q = q; o.z = z; o.c = c * ss(.5, 1.4, z); o.hard = select(0., 1., k > 1u); if (z < .4) { o.pos = vec4f(0., 0., -1., 0.); } return o;
}
fn env_at(d: vec3f) -> vec3f { return textureSampleLevel(envT, lc, reflect(d, vec3f(0., 1., 0.)), 3.).rgb; }
@fragment fn fs(i: MOut) -> @location(0) vec4f {
  let z = textureLoad(deepT, vec2i(i.pos.xy), 0).r; if (z < i.z - .02) { discard; } let r = dot(i.q, i.q); if (r > 1.) { discard; }
  return i.c * mix((1. - r) * (1. - r), ss(1., .72, r), i.hard);
}
