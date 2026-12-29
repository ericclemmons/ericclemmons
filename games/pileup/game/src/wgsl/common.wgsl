// Shared by every shader. The structs above come from sim/*.blood, the hash and noise helpers from Blood's `shader` package.
struct Frame { resolution: vec2f, time: f32, dpr: f32, pointer: vec2f, seed: f32, pad0: f32 }
var<private> frame: Frame;

@group(0) @binding(0) var<uniform> V: View;
@group(0) @binding(1) var lc: sampler; // smooth, stops at the edge
@group(0) @binding(2) var lr: sampler; // smooth, repeats
@group(0) @binding(3) var ac: sampler; // sharp at a slant, stops at the edge
@group(0) @binding(4) var noiseT: texture_3d<f32>;

fn ss(a: f32, b: f32, x: f32) -> f32 { let t = saturate((x - a) / (b - a)); return t * t * (3. - 2. * t); }
fn md(a: f32, b: f32) -> f32 { return a - b * floor(a / b); }
fn grey(c: vec3f) -> f32 { return dot(c, vec3f(.3, .6, .1)); }
fn sat(c: vec3f, k: f32) -> vec3f { return mix(vec3f(grey(c)), c, k); }
fn top(c: vec3f) -> f32 { return max(c.r, max(c.g, c.b)); }
fn lin(c: vec3f) -> vec3f { return pow(c, vec3f(2.2)); }
fn h1(p: vec3f) -> f32 { return hash13(p); }
// Value noise, 0..1. The lattice was filled by Blood's `noise` package; the sampler does the blending.
fn vn(x: vec3f) -> f32 { let i = floor(x); let f = x - i; return textureSampleLevel(noiseT, lr, (i + f * f * (3. - 2. * f) + .5) / 64., 0.).r; }
fn wobble(px: vec2f) -> f32 { return ign(px + V.opt.z * 5.588); }

// The ground. Physics runs on a flat plane; this lifts what is drawn. The same sum is HILL.at in hill.js.
fn hill(p: vec2f) -> f32 {
  let t = saturate((-p.y - V.ha) * V.hb); let a = dot(V.hc, t * t * (3. - 2. * t)) + V.hk.x;
  var s = saturate((vec2f(p.x, -p.x) - V.hx.xy) * V.hx.zw); s *= s * (3. - 2. * s);
  return a * (1. - V.hk.w * s.y) + s.x * V.hk.y + s.y * V.hk.z;
}
fn turnq(q: vec4f, v: vec3f) -> vec3f { return v + 2. * cross(q.xyz, cross(q.xyz, v) + q.w * v); }
// Clip position, or the same point below the road when drawing the wet reflection.
fn clip(w: vec3f, g: f32) -> vec4f { return V.vp * vec4f(w.x, select(w.y, 2. * g - w.y, V.eye.w > .5), w.z, 1.); }
// The direction through a point on the screen (0..1, top left first), one metre deep.
fn ray(uv: vec2f) -> vec3f { let p = vec2f(uv.x * 2. - 1., 1. - uv.y * 2.); return V.cf.xyz + V.cs.xyz * (p.x - V.tan.z) * V.tan.x + V.cu.xyz * p.y * V.tan.y; }

// What a light does: orange for fire, blue and red for responders, packed into the sign and size of its power.
struct Lamp { col: vec3f, w: f32 }
fn lamp_at(i: i32) -> Lamp {
  let w = V.lamp[i].w;
  if (w < -100.) { return Lamp(vec3f(.08, .22, 1.25), -w - 100.); }
  if (w < 0.) { return Lamp(vec3f(1.3, .05, .03), -w); }
  return Lamp(vec3f(1., .42, .12), w);
}
