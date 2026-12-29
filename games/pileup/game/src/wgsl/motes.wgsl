// Particles that live on the graphics card: sparks, embers, broken glass, soot, paint chips and drops, up to 131,072 at once.
// They bounce on the hills and on whatever the last frame drew, so sparks skip off cars and walls.
// Kinds: 0 spark, 1 ember, 2 glass, 3 soot, 4 drop, 5 chip.
struct Args { corners: u32, count: atomic<u32>, a: u32, b: u32 }
@group(1) @binding(0) var<storage, read_write> motes: array<Mote>;
@group(1) @binding(1) var<storage, read_write> live: array<u32>;
@group(1) @binding(2) var<storage, read_write> args: Args;
@group(1) @binding(3) var<uniform> B: Burst;
@group(1) @binding(4) var deepT: texture_2d<f32>;

fn dice(a: u32, b: u32) -> vec3f { let h = pcg3d(vec3u(a, B.seed, b)); return vec3f(u01(h.x), u01(h.y), u01(h.z)); }
@compute @workgroup_size(64) fn emit(@builtin(global_invocation_id) id: vec3u) {
  if (id.x >= B.count) { return; } let slot = (B.first + id.x) % arrayLength(&motes); let r = dice(id.x, 1u); let s = dice(id.x, 2u); let k = B.kind; var m: Mote;
  let up = r.x * select(2., 1.25, k != 4u) - select(1., .25, k != 4u); let a = r.y * TAU; let f = sqrt(max(1. - up * up, 0.)); let d = vec3f(cos(a) * f, up, sin(a) * f);
  m.at = vec4f(B.at.xyz + d * B.at.w * pow(s.x, .4), B.look.w); // Blasts are never even: some directions get long jets, others almost nothing.
  let jet = vn(d * 2.6 + f32(B.seed & 255u)); let far = pow(jet, 1.8) * 1.9 * (.2 + s.z * s.z);
  m.vel = vec4f(B.vel.xyz * (.3 + 1.2 * s.y) + d * B.vel.w * mix(far, .12 + 1.1 * s.z * s.z, select(0., 1., k > 1u && k != 4u)), r.z);
  m.info = vec4f(f32(k), 0., B.look.y * (.35 + 1.1 * s.x * s.y + .3 * r.z), B.look.x * (.5 + 1.3 * s.y * s.y)); motes[slot] = m;
}
// How far from the camera the last frame's picture is at this point, or -1 off screen.
fn wall(p: vec3f) -> vec3f { let q = V.prev * vec4f(p, 1.); if (q.w < .3) { return vec3f(-1.); } let u = q.xy / q.w * vec2f(.5, -.5) + .5; if (any(u <= vec2f(0.)) || any(u >= vec2f(1.))) { return vec3f(-1.); } let S = vec2f(textureDimensions(deepT)); return vec3f(textureLoad(deepT, vec2i(u * S), 0).r, u * S); }
fn seen(px: vec2f, z: f32) -> vec3f { let S = vec2f(textureDimensions(deepT)); return ray(px / S) * z; }
@compute @workgroup_size(64) fn move_all(@builtin(global_invocation_id) id: vec3u) {
  let i = id.x; if (i >= arrayLength(&motes)) { return; } var m = motes[i]; if (m.info.z <= 0.) { return; }
  let dt = V.step.x; m.info.y += dt; if (m.info.y >= m.info.z) { motes[i].info.z = 0.; return; }
  let k = u32(m.info.x); let sd = m.vel.w; var v = m.vel.xyz; var p = m.at.xyz; let T = V.sun.w; let life = m.info.y / m.info.z;
  if (dt > 0.) {
    var g = 9.8; var drag = .35; var bounce = .42; if (k == 1u) { g = -1.6 * (1. - life); drag = 1.7; bounce = .1; } else if (k == 2u) { drag = .25; bounce = .3; } else if (k == 3u) { g = 1.1 - 2.6 * (1. - life); drag = 2.2; bounce = 0.; } else if (k == 4u) { g = 11.; drag = .15; bounce = 0.; } else if (k == 5u) { g = 8.; drag = 1.1; bounce = .25; }
    v.y -= g * dt; v *= exp(-drag * dt);
    if (k == 1u || k == 3u) { let q = p * .42 + vec3f(sd * 7., -T * .35, 0.); v += vec3f(vn(q) - .5, (vn(q + 19.) - .5) * .7, vn(q + 41.) - .5) * 17. * dt; }
    let to = p + v * dt; let w = wall(to);
    if (w.x > 0. && k != 1u && k != 3u) { // Did it just pass behind something?
      let q = V.prev * vec4f(to, 1.); if (q.w > w.x + .03 && q.w < w.x + .8) {
        let a = seen(w.yz, w.x); let e1 = seen(w.yz + vec2f(1., 0.), textureLoad(deepT, vec2i(w.yz + vec2f(1., 0.)), 0).r) - a; let e2 = seen(w.yz + vec2f(0., 1.), textureLoad(deepT, vec2i(w.yz + vec2f(0., 1.)), 0).r) - a; var n = normalize(cross(e1, e2)); if (dot(n, a) > 0.) { n = -n; }
        let vn_ = dot(v, n); if (vn_ < 0.) { v = (v - n * vn_ * (1. + bounce)) * .8; if (k == 4u) { m.info.y = max(m.info.y, m.info.z - .25); v *= .1; } }
      } else { p = to; }
    } else { p = to; }
    let fl = hill(p.xz) + m.at.w + .012; if (p.y < fl) { p.y = fl; if (v.y < 0.) { v = vec3f(v.x * .62, -v.y * bounce, v.z * .62); } if (abs(v.y) < .5) { v.y = 0.; } if (k == 4u) { motes[i].info.z = 0.; return; } if (k == 1u || k == 0u) { m.info.y += dt * .8; } }
    m.at = vec4f(p, m.at.w); m.vel = vec4f(v, sd); motes[i] = m;
  }
  live[atomicAdd(&args.count, 1u)] = i;
}
