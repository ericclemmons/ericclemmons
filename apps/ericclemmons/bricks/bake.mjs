// Turn the LDraw parts and logo pixels into src/lib/bricks/models.json, which is all the page loads.
// Run it after changing ldraw.json, logos.json or a palette: pnpm build:bricks
import { readFileSync, writeFileSync } from 'node:fs'
import { gzipSync } from 'node:zlib'
import * as T from 'three'
import { LDrawLoader } from 'three/examples/jsm/loaders/LDrawLoader.js'
import { PALETTES } from '../src/lib/bricks/palettes.js'

const read = name => JSON.parse(readFileSync(new URL(name, import.meta.url)))
const { files } = read('ldraw.json'), logos = read('logos.json')
const PARTS = { '1x1': '3070b.dat', '2x1': '3069b.dat', '3x1': '63864.dat', '4x1': '2431.dat', '2x2': '3068b.dat', '3x2': '26603.dat', '4x2': '87079.dat', curve4: '27507.dat', curve3: '79393.dat', curve2: '27925.dat', curve1: '25269.dat' }
const UNIT = 2048 // as in render.js

// Official LDraw studless tiles, with 3x tile body depth for a more tangible rotating profile.
const library = Object.entries(files).map(([name, text]) => '0 FILE ' + (name.startsWith('s/') ? 'parts/' + name : name.startsWith('48/') ? 'p/' + name : name) + '\n' + text + '\n').join('')
const upright = new T.Matrix4().set(.05, 0, 0, 0, 0, 0, .05, 0, 0, -.15, 0, .6, 0, 0, 0, 1)
const loader = new LDrawLoader()

async function part(size, file) {
  const model = await loader.partsCache.parseModel('0 FILE model.ldr\n0 !LDRAW_ORG Model\n1 16 0 0 0 1 0 0 0 1 0 0 0 1 ' + file + '\n' + library)
  model.updateMatrixWorld(true)
  const positions = [], normals = [], edges = []
  model.traverse(node => {
    if (!node.isMesh && (!node.isLineSegments || node.isConditionalLine)) return
    let geometry = node.geometry.clone()
    if (geometry.index) geometry = geometry.toNonIndexed()
    geometry.applyMatrix4(node.matrixWorld).applyMatrix4(upright)
    const points = geometry.attributes.position.array
    if (node.isMesh) { positions.push(...points); normals.push(...geometry.attributes.normal.array) }
    else edges.push(...points)
  })
  const faces = new T.BufferGeometry(), lines = new T.BufferGeometry()
  faces.setAttribute('position', new T.Float32BufferAttribute(positions, 3))
  faces.setAttribute('normal', new T.Float32BufferAttribute(normals, 3))
  lines.setAttribute('position', new T.Float32BufferAttribute(edges, 3))
  faces.computeBoundingBox()
  const box = faces.boundingBox
  if (!positions.length || Math.abs(box.max.z - .6) > .01 || box.min.z > -.59) throw new Error('Incomplete LDraw geometry: ' + file)
  if (size.startsWith('curve')) {
    // LDraw parts use different origins, so find the arc's centre and turn
    // every curve into a quarter circle towards +X/+Y.
    const radius = +size.slice(5), centre = box.getCenter(new T.Vector3())
    for (const shape of [faces, lines]) shape.translate(-centre.x, -centre.y, 0)
    const at = faces.attributes.position, found = []
    for (const cx of [-radius / 2, radius / 2]) for (const cy of [-radius / 2, radius / 2]) {
      let score = 0
      for (let i = 0; i < at.count; i++) if (at.getZ(i) > .59 && Math.abs(Math.hypot(at.getX(i) - cx, at.getY(i) - cy) - radius) < .035) score++
      found.push({ cx, cy, score })
    }
    const arc = found.sort((a, b) => b.score - a.score)[0]
    const angle = arc.cx < 0 ? (arc.cy < 0 ? 0 : Math.PI / 2) : (arc.cy < 0 ? -Math.PI / 2 : Math.PI)
    for (const shape of [faces, lines]) shape.rotateZ(angle)
  }
  return { faces, lines }
}

// Share identical corners, then store each column as differences: tiny numbers compress well.
// The page undoes this in `unpack` (src/lib/bricks/render.js).
const data = []
function pack(shape) {
  const { position: p, normal: n } = shape.attributes, seen = new Map(), vertices = [], index = []
  for (let i = 0; i < p.count; i++) {
    const v = [p.getX(i), p.getY(i), p.getZ(i)].map(x => Math.round(x * UNIT))
    if (n) v.push(...[n.getX(i), n.getY(i), n.getZ(i)].map(x => Math.round(x * 127)))
    const key = v.join()
    if (!seen.has(key)) { seen.set(key, vertices.length); vertices.push(v) }
    index.push(seen.get(key))
  }
  for (let c = 0; c < vertices[0].length; c++) for (let i = 0, last = 0; i < vertices.length; last = vertices[i++][c]) data.push(vertices[i][c] - last)
  let next = 0
  for (const i of index) { data.push(next - i); if (i === next) next++ }
  return [vertices.length, index.length]
}

function nearest(rgb, palette) {
  const d = c => ((rgb >> 16) - (c >> 16)) ** 2 + (((rgb >> 8) & 255) - ((c >> 8) & 255)) ** 2 + ((rgb & 255) - (c & 255)) ** 2
  return palette.reduce((best, c, i) => d(c) < d(palette[best]) ? i : best, 0)
}

const parts = {}, cells = {}
for (const [size, file] of Object.entries(PARTS)) {
  const { faces, lines } = await part(size, file)
  parts[size] = [...pack(faces), ...pack(lines)]
}
// Logos: rows of 0 (empty) or 1 + palette index.
for (const [key, logo] of Object.entries(logos)) {
  const xs = logo.cells.map(c => c[0]), ys = logo.cells.map(c => c[1]), x0 = Math.min(...xs), y0 = Math.min(...ys)
  const w = Math.max(...xs) - x0 + 1, h = Math.max(...ys) - y0 + 1, grid = Array.from({ length: h }, () => Array(w).fill(0))
  for (const [x, y, c] of logo.cells) grid[y - y0][x - x0] = 1 + nearest(c, PALETTES[key])
  cells[key] = grid.map(row => row.join(''))
}
const json = JSON.stringify({ parts, data, logos: cells })
writeFileSync(new URL('../src/lib/bricks/models.json', import.meta.url), json + '\n')
console.log('models.json', json.length, 'gzip', gzipSync(json).length)
