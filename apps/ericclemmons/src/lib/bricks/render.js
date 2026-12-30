// Draws the bricks with plain WebGL2. The plastic is the part of Three.js's MeshPhysicalMaterial
// (MIT, three.js authors) that these bricks use: two lights, a clear coat and a studio reflection.
const UNIT = 2048 // as in bricks/bake.mjs
const FLOATS = 8 // per brick, per frame: position, size, rotation

const COMMON = `#version 300 es
precision highp float;
uniform vec4 view; // width, bottom, height, slope
vec4 project(vec3 p) { // Oblique view from above: depth is visible on each section's ground plane.
  return vec4(2. * p.x / view.x - 1., 2. * (p.y - view.w * p.z - view.y) / view.z - 1., (1199.9 - p.z) / 1499.95 - 1., 1.);
}
`
const BRICK = COMMON + `
layout(location=0) in vec3 position; layout(location=1) in vec3 normal;
layout(location=2) in vec4 place; layout(location=3) in vec4 spin;
layout(location=4) in vec4 fit; layout(location=5) in vec3 paint; // fit: turn about z (cos, sin), stretch in x and y
vec3 turn(vec3 v) { return v + 2. * cross(spin.xyz, cross(spin.xyz, v) + spin.w * v); }
vec3 fitted(vec3 v) { return vec3((v.x * fit.x - v.y * fit.y) * fit.z, (v.x * fit.y + v.y * fit.x) * fit.w, v.z); }
vec3 world() { return place.xyz + turn(fitted(position / ${UNIT}.) * place.w); }
`
const FULL = `#version 300 es
precision highp float;
out vec2 uv;
void main() { uv = vec2(gl_VertexID & 1, gl_VertexID >> 1) * 2.; gl_Position = vec4(uv * 2. - 1., 0., 1.); }`
const FRAG = `#version 300 es
precision highp float;
out vec4 color;
`
const SHADERS = {
  brick: [BRICK + `out vec3 n, c;
    void main() { n = turn(fitted(normal)); c = paint; gl_Position = project(world()); }`,
  FRAG + `in vec3 n, c; uniform sampler2D studio; uniform vec3 sun, fill, level; // level: sun, fill, ambient
    float ggx(float nl, float nv, float nh, float vh, float f0, float r) {
      float a = r * r, a2 = a * a, d = nh * nh * (a2 - 1.) + 1.;
      float f = exp2((-5.55473 * vh - 6.98316) * vh);
      return (f0 * (1. - f) + f) * .31830989 * a2 / (d * d)
        * .5 / max(nl * sqrt(a2 + (1. - a2) * nv * nv) + nv * sqrt(a2 + (1. - a2) * nl * nl), 1e-6);
    }
    vec2 dfg(float r, float nv) {
      vec4 k = r * vec4(-1., -.0275, -.572, .022) + vec4(1., .0425, 1.04, -.04);
      return vec2(-1.04, 1.04) * (min(k.x * k.x, exp2(-9.28 * nv)) * k.x + k.y) + k.zw;
    }
    vec3 env(vec3 d) { vec3 s = texture(studio, vec2(atan(d.z, d.x) * .15915494 + .5, asin(clamp(d.y, -1., 1.)) * .31830989 + .5)).rgb; return s * s * 1.05; }
    void main() {
      vec3 N = normalize(n), V = vec3(0., 0., 1.), D = max(abs(dFdx(N)), abs(dFdy(N)));
      float bend = max(max(D.x, D.y), D.z), r = min(.17 + bend, 1.), rc = min(.12 + bend, 1.), nv = clamp(N.z, 0., 1.);
      float lit = level.z * .31830989, gloss = 0., coat = 0.;
      for (int i = 0; i < 2; i++) {
        vec3 L = i == 0 ? sun : fill, H = normalize(L + V);
        float nl = clamp(dot(N, L), 0., 1.), nh = clamp(dot(N, H), 0., 1.), vh = clamp(H.z, 0., 1.), e = nl * level[i];
        lit += e * .31830989;
        gloss += e * ggx(nl, nv, nh, vh, .034966, r);
        coat += e * ggx(nl, nv, nh, vh, .04, rc);
      }
      vec3 R = env(reflect(-V, N));
      float soft = env(N).b;
      vec2 k = dfg(r, nv), kc = dfg(rc, nv);
      float once = .034966 * k.x + k.y, ems = 1. - k.x - k.y, avg = .034966 + .965034 * .047619, more = once * avg / (1. - ems * avg) * ems;
      gloss += R.g * once + soft * more;
      coat += R.r * (.04 * kc.x + kc.y);
      float f = exp2((-5.55473 * nv - 6.98316) * nv);
      vec3 o = (c * (lit + soft * (1. - once - more)) + gloss) * (1. - .85 * (.04 + .96 * f)) + .85 * coat;
      color = vec4(mix(pow(o, vec3(.41666)) * 1.055 - .055, o * 12.92, lessThanEqual(o, vec3(.0031308))), 1.);
    }`],
  edge: [BRICK + `void main() { gl_Position = project(world()); gl_Position.z -= .000005; }`,
    FRAG + `void main() { color = vec4(.22, .24, .23, .055); }`],
  silhouette: [BRICK + `uniform float floorY; out float high;
    void main() {
      vec3 p = world();
      high = max(0., p.y - floorY);
      // Broad overhead softbox: keep the footprint centered below its source.
      gl_Position = project(vec3(p.x, floorY, p.z + high * .25));
    }`,
  FRAG + `in float high; void main() { color = vec4(clamp(high / 700., 0., 1.), 0., 0., 1.); }`],
  // Give thin ground footprints a small contact penumbra before the blur.
  // This preserves a visible soft rim instead of averaging a narrow mask away.
  contact: [FULL, FRAG + `in vec2 uv; uniform sampler2D source; uniform vec2 pixel;
    void main() {
      vec2 most = vec2(0.);
      for (int x = -1; x <= 1; x++) for (int y = -1; y <= 1; y++) most = max(most, texture(source, uv + vec2(x, y) * pixel * 2.4).ra);
      color = vec4(most.x, 0., 0., most.y);
    }`],
  blur: [FULL, FRAG + `in vec2 uv; uniform sampler2D source; uniform vec2 pixel, axis;
    void main() {
      // Extend the height field across the silhouette edge before filtering.
      // Even grounded bricks have a soft contact kernel; suspended ones diffuse further.
      float high = texture(source, uv).r, alpha = 0., total = 0.;
      for (int i = -2; i <= 2; i++) {
        high = max(high, texture(source, uv + pixel * vec2(float(i) * 24., 0.)).r);
        high = max(high, texture(source, uv + pixel * vec2(0., float(i) * 24.)).r);
      }
      float radius = 20. + high * 50.;
      for (int i = -12; i <= 12; i++) {
        float x = float(i), weight = exp(-x * x / 49.5);
        alpha += texture(source, uv + axis * pixel * x * radius / 12.).a * weight;
        total += weight;
      }
      color = vec4(high, 0., 0., alpha / total);
    }`],
  composite: [FULL, FRAG + `in vec2 uv; uniform sampler2D source; uniform float dark;
    void main() { color = vec4(mix(vec3(.32, .34, .32), vec3(.012, .016, .022), dark), texture(source, uv).a * mix(.28, .52, dark)); }`],
  // One continuous recessed silhouette per sculpture, with no tile seams.
  recess: [COMMON + `uniform vec4 place, spin; uniform vec2 size; out vec2 uv;
    void main() {
      uv = vec2(gl_VertexID & 1, gl_VertexID >> 1);
      vec3 v = vec3((uv - .5) * size, 0.);
      gl_Position = project(place.xyz + (v + 2. * cross(spin.xyz, cross(spin.xyz, v) + spin.w * v)) * place.w);
    }`,
  FRAG + `in vec2 uv; uniform float dark; uniform sampler2D source; uniform vec2 edgeStep;
    float gap(vec2 d) { return 1. - texture(source, uv + d).a; }
    void main() {
      float coverage = texture(source, uv).a;
      if (coverage < .001) discard;
      // Darken the whole socket by 5%, with a tight upper-left inner lip.
      float right = gap(vec2(edgeStep.x, 0.)), bottom = gap(vec2(0., -edgeStep.y));
      float edge = max(max(gap(vec2(-edgeStep.x, 0.)), right), max(gap(vec2(0., edgeStep.y)), bottom));
      vec2 inset = edgeStep * vec2(-1., 1.);
      float shade = gap(inset * .75) * .5 + gap(inset * 1.5) * .3 + gap(inset * 2.25) * .2;
      float shadow = .05 + shade * .18 + edge * .025;
      float light = max(right, bottom) * (1. - shade) * mix(.08, .018, dark);
      float alpha = light + shadow * (1. - light);
      // Composite the faint lower-right reflection over the black inset.
      color = vec4(vec3(light / alpha), coverage * alpha);
    }`],
  // A studio reflection strip gives the plastic a readable highlight. This blurs it once at
  // start-up, as seen by the coat (r), the plastic (g) and the diffuse light (b).
  studio: [FULL, FRAG + `in vec2 uv;
    float light(vec3 d) {
      vec2 p = vec2(atan(d.z, d.x) * .15915494 + .5, .5 - asin(clamp(d.y, -1., 1.)) * .31830989) * vec2(512., 256.);
      float t = p.y / 256., s = t < .45 ? mix(.8667, .5882, t / .45) : mix(.5882, .3333, (t - .45) / .55);
      if (p.x > 70. && p.x < 135. && p.y > 25. && p.y < 115.) s = 1.;
      if (p.x > 355. && p.x < 390. && p.y > 35. && p.y < 150.) s = .9059;
      return pow((s + .055) / 1.055, 2.4);
    }
    float blurred(vec3 n, float a) {
      vec3 u = normalize(cross(abs(n.y) < .9 ? vec3(0., 1., 0.) : vec3(1., 0., 0.), n)), v = cross(n, u);
      float sum = 0., total = 0.;
      for (int i = 0; i < 512; i++) {
        float x = (float(i) + .5) / 512., phi = float(i) * 2.39996323, c = sqrt((1. - x) / (1. + (a * a - 1.) * x)), s = sqrt(1. - c * c);
        vec3 h = u * cos(phi) * s + v * sin(phi) * s + n * c, l = 2. * c * h - n;
        float w = dot(n, l);
        if (w > 0.) { sum += light(l) * w; total += w; }
      }
      return sqrt(sum / total);
    }
    void main() {
      vec2 a = (uv - .5) * vec2(6.2831853, 3.14159265);
      vec3 n = vec3(cos(a.x) * cos(a.y), sin(a.y), sin(a.x) * cos(a.y));
      color = vec4(blurred(n, .0144), blurred(n, .0289), blurred(n, 1.), 1.);
    }`],
}

// Undo bake.mjs's packing: columns of differences, then an index that mostly counts up.
function unpack({ parts, data }) {
  const shapes = {}
  let at = 0
  const read = (columns, count, indices) => {
    const vertices = new Int16Array(count * columns), index = new Uint16Array(indices)
    for (let c = 0; c < columns; c++) for (let i = 0, v = 0; i < count; i++) vertices[i * columns + c] = v += data[at++]
    for (let i = 0, next = 0; i < indices; i++) { index[i] = next - data[at++]; if (index[i] === next) next++ }
    return { vertices, index }
  }
  for (const [size, [v, i, lv, li]] of Object.entries(parts)) shapes[size] = { faces: read(6, v, i), lines: read(3, lv, li) }
  return shapes
}

const linear = c => c <= .04045 ? c / 12.92 : ((c + .055) / 1.055) ** 2.4
const unit = v => { const l = Math.hypot(...v); return v.map(x => x / l) }

export function createRenderer(models, groups, pieces) {
  const canvas = document.createElement('canvas')
  const gl = canvas.getContext('webgl2', { antialias: true, alpha: true })
  if (!gl) throw new Error('WebGL2 is unavailable')

  const programs = {}
  for (const [name, sources] of Object.entries(SHADERS)) {
    const id = gl.createProgram()
    sources.forEach((source, i) => { const s = gl.createShader(i ? gl.FRAGMENT_SHADER : gl.VERTEX_SHADER); gl.shaderSource(s, source); gl.compileShader(s); gl.attachShader(id, s) })
    gl.linkProgram(id)
    programs[name] = { id, at: {} }
  }
  // Start every compile before asking for a result, so the browser can do them side by side.
  for (const [name, p] of Object.entries(programs)) if (!gl.getProgramParameter(p.id, gl.LINK_STATUS)) throw new Error(name + ' shader: ' + gl.getAttachedShaders(p.id).map(s => gl.getShaderInfoLog(s)).join('') + gl.getProgramInfoLog(p.id))
  function use(name, values = {}) {
    const { id, at } = programs[name]
    gl.useProgram(id)
    for (const [key, v] of Object.entries(values)) {
      const u = at[key] ??= gl.getUniformLocation(id, key)
      if (v.length) gl['uniform' + v.length + 'fv'](u, v); else gl.uniform1f(u, v)
    }
  }

  const buffer = (data, target = gl.ARRAY_BUFFER, usage = gl.STATIC_DRAW) => { const b = gl.createBuffer(); gl.bindBuffer(target, b); gl.bufferData(target, data, usage); return b }
  const moving = new Float32Array(pieces.length * FLOATS), fixed = new Float32Array(pieces.length * 7)
  const shapes = unpack(models)
  gl.bindVertexArray(null)
  for (const s of Object.values(shapes)) for (const part of [s.faces, s.lines]) {
    part.count = part.index.length
    part.vertices = buffer(part.vertices); part.index = buffer(part.index, gl.ELEMENT_ARRAY_BUFFER)
  }

  // Each sculpture's bricks sit together in one buffer, sorted by part, so a part is one draw.
  let next = 0
  for (const g of groups) {
    const parts = new Map()
    g.first = next
    for (const id of g.ids) {
      const p = pieces[id], long = Math.max(p.nx, p.ny), size = p.curveRadius ? 'curve' + p.curveRadius : long + 'x' + Math.min(p.nx, p.ny)
      if (!parts.has(size)) parts.set(size, [])
      parts.get(size).push(p)
    }
    g.draws = []
    for (const [size, list] of parts) {
      g.draws.push({ shape: shapes[size], first: next, count: list.length })
      for (const p of list) {
        const angle = p.curveRadius ? p.curveAngle * Math.PI / 2 : p.nx < p.ny ? Math.PI / 2 : 0
        fixed.set([Math.cos(angle), Math.sin(angle), (p.nx - .006) / p.nx, (p.ny - .006) / p.ny, ...[16, 8, 0].map(b => linear((p.color >> b & 255) / 255))], next * 7)
        p.slot = next++
      }
    }
  }
  const fixedBuffer = buffer(fixed), movingBuffer = buffer(moving, gl.ARRAY_BUFFER, gl.DYNAMIC_DRAW)
  function attribute(at, size, type, normalized, stride, offset, each) {
    gl.enableVertexAttribArray(at); gl.vertexAttribPointer(at, size, type, normalized, stride, offset); gl.vertexAttribDivisor(at, each)
  }
  for (const g of groups) for (const d of g.draws) for (const kind of ['faces', 'lines']) {
    const part = d.shape[kind], stride = kind === 'faces' ? 12 : 6
    gl.bindVertexArray(d[kind] = gl.createVertexArray())
    gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, part.index)
    gl.bindBuffer(gl.ARRAY_BUFFER, part.vertices)
    attribute(0, 3, gl.SHORT, false, stride, 0, 0)
    if (kind === 'faces') attribute(1, 3, gl.SHORT, false, stride, 6, 0)
    gl.bindBuffer(gl.ARRAY_BUFFER, movingBuffer)
    attribute(2, 4, gl.FLOAT, false, FLOATS * 4, d.first * FLOATS * 4, 1)
    attribute(3, 4, gl.FLOAT, false, FLOATS * 4, d.first * FLOATS * 4 + 16, 1)
    gl.bindBuffer(gl.ARRAY_BUFFER, fixedBuffer)
    attribute(4, 4, gl.FLOAT, false, 28, d.first * 28, 1)
    attribute(5, 3, gl.FLOAT, false, 28, d.first * 28 + 16, 1)
  }
  const none = gl.createVertexArray()

  function texture(wrapS = gl.CLAMP_TO_EDGE) {
    const t = gl.createTexture()
    gl.bindTexture(gl.TEXTURE_2D, t)
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR)
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, wrapS)
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE)
    return t
  }
  function target(depth, wrapS) {
    const t = { texture: texture(wrapS), frame: gl.createFramebuffer(), depth: depth && gl.createRenderbuffer(), width: 0, height: 0 }
    t.size = (width, height) => {
      if (t.width === width && t.height === height) return
      t.width = width; t.height = height
      gl.bindTexture(gl.TEXTURE_2D, t.texture)
      gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA8, width, height, 0, gl.RGBA, gl.UNSIGNED_BYTE, null)
      gl.bindFramebuffer(gl.FRAMEBUFFER, t.frame)
      gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, t.texture, 0)
      if (!depth) return
      gl.bindRenderbuffer(gl.RENDERBUFFER, t.depth)
      gl.renderbufferStorage(gl.RENDERBUFFER, gl.DEPTH_COMPONENT24, width, height)
      gl.framebufferRenderbuffer(gl.FRAMEBUFFER, gl.DEPTH_ATTACHMENT, gl.RENDERBUFFER, t.depth)
    }
    return t
  }
  function into(t) {
    gl.bindFramebuffer(gl.FRAMEBUFFER, t ? t.frame : null)
    gl.viewport(0, 0, t ? t.width : canvas.width, t ? t.height : canvas.height)
  }
  function fullscreen(name, values, source) {
    use(name, values)
    if (source) gl.bindTexture(gl.TEXTURE_2D, source)
    gl.bindVertexArray(none)
    gl.drawArrays(gl.TRIANGLES, 0, 3)
  }

  gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, true)
  for (const g of groups) {
    g.maskTexture = texture()
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA8, gl.RGBA, gl.UNSIGNED_BYTE, g.mask)
    gl.generateMipmap(gl.TEXTURE_2D)
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR)
  }
  const studio = target(false, gl.REPEAT), mask = target(true), blur = target(false)
  gl.clearColor(0, 0, 0, 0)
  gl.blendFuncSeparate(gl.SRC_ALPHA, gl.ONE_MINUS_SRC_ALPHA, gl.ONE, gl.ONE_MINUS_SRC_ALPHA)
  gl.depthFunc(gl.LEQUAL); gl.cullFace(gl.BACK)
  studio.size(256, 128); into(studio); fullscreen('studio')

  return {
    canvas,
    light: { sun: [0, 0, 1], fill: [0, 0, 1], level: [2, 1.8, .7], dark: 1 },
    aim(sun, fill) { this.light.sun = unit(sun); this.light.fill = unit(fill) },
    place(p, x, y, z, scale, q) {
      const o = p.slot * FLOATS
      moving[o] = x; moving[o + 1] = y; moving[o + 2] = z; moving[o + 3] = scale
      moving[o + 4] = q.x; moving[o + 5] = q.y; moving[o + 6] = q.z; moving[o + 7] = q.w
    },
    // Draw one sculpture's row: `bottom` and `height` in page pixels, y up.
    draw(g, { width, bottom, height, ratio, floorY, slope, recess }) {
      const w = Math.floor(width * ratio), h = Math.floor(height * ratio), { sun, fill, level, dark } = this.light
      if (canvas.width !== w || canvas.height !== h) { canvas.width = w; canvas.height = h }
      mask.size(Math.ceil(width * .75), Math.ceil(height * .75)); blur.size(mask.width, mask.height)
      const view = [width, bottom, height, slope], pixel = [1 / width, 1 / height]
      gl.bindBuffer(gl.ARRAY_BUFFER, movingBuffer)
      gl.bufferSubData(gl.ARRAY_BUFFER, g.first * FLOATS * 4, moving, g.first * FLOATS, g.ids.length * FLOATS)
      const bricks = (kind, mode) => {
        for (const d of g.draws) { gl.bindVertexArray(d[kind]); gl.drawElementsInstanced(mode, d.shape[kind].count, gl.UNSIGNED_SHORT, 0, d.count) }
      }
      // Rasterize the union of the real tile geometry, with opaque writes.
      // Overlapping LEGO parts therefore never multiply the shadow's opacity.
      gl.disable(gl.BLEND); gl.disable(gl.CULL_FACE); gl.enable(gl.DEPTH_TEST); gl.depthMask(true)
      into(mask); gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT)
      use('silhouette', { view, floorY }); bricks('faces', gl.TRIANGLES)
      gl.disable(gl.DEPTH_TEST)
      into(blur); fullscreen('contact', { pixel }, mask.texture)
      into(mask); fullscreen('blur', { pixel, axis: [1, 0] }, blur.texture)
      into(blur); fullscreen('blur', { pixel, axis: [0, 1] }, mask.texture)
      into(null); gl.depthMask(true); gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT)
      gl.enable(gl.BLEND); fullscreen('composite', { dark }, blur.texture)
      gl.disable(gl.BLEND); gl.enable(gl.DEPTH_TEST); gl.enable(gl.CULL_FACE)
      gl.bindTexture(gl.TEXTURE_2D, studio.texture)
      use('brick', { view, sun, fill, level }); bricks('faces', gl.TRIANGLES)
      gl.enable(gl.BLEND); gl.depthMask(false)
      if (recess) {
        gl.bindTexture(gl.TEXTURE_2D, g.maskTexture); gl.bindVertexArray(none)
        use('recess', { view, dark, ...recess }); gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4)
      }
      use('edge', { view }); bricks('lines', gl.LINES)
      gl.depthMask(true)
    },
  }
}
