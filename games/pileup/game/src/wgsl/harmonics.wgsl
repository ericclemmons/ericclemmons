// Ambient light from every direction, boiled down to nine colours.
@group(0) @binding(1) var lc: sampler;
@group(0) @binding(5) var cubeT: texture_2d_array<f32>;
@group(0) @binding(6) var<storage, read_write> SH: array<vec4f, 9>;
@group(0) @binding(7) var<uniform> amb: vec4f;
@compute @workgroup_size(1) fn main() {
  let N = 16; var S: array<vec3f, 9>; var sum = 0.;
  for (var f = 0; f < 6; f++) { for (var y = 0; y < N; y++) { for (var x = 0; x < N; x++) {
    let a = (f32(x) + .5) / f32(N) * 2. - 1.; let b = (f32(y) + .5) / f32(N) * 2. - 1.; var D = array<vec3f, 6>(vec3f(1., -b, -a), vec3f(-1., -b, a), vec3f(a, 1., b), vec3f(a, -1., -b), vec3f(a, -b, 1.), vec3f(-a, -b, -1.));
    let l = length(D[f]); let w = 4. / (l * l * l); let v = D[f] / l; let c = min(textureLoad(cubeT, vec2i(x, y), f, 4).rgb, vec3f(12.)) * w; sum += w;
    S[0] += c; S[1] += c * v.y; S[2] += c * v.z; S[3] += c * v.x; S[4] += c * v.x * v.y; S[5] += c * v.y * v.z; S[6] += c * (3. * v.z * v.z - 1.); S[7] += c * v.x * v.z; S[8] += c * (v.x * v.x - v.y * v.y);
  } } }
  let K = array<f32, 9>(.0795775, .159155, .159155, .159155, .298416, .298416, .024868, .298416, .0746039); for (var k = 0; k < 9; k++) { SH[k] = vec4f(S[k] * K[k] * 12.56637 / sum * amb.x, 0.); }
}
