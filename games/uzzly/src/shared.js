// Rules shared by the server (referee) and the client.
export const KINDS = ['solid', 'dot', 'half', 'tri', 'arc', 'bar', 'bow', 'leaf'];
const PERIOD = [1, 1, 4, 4, 4, 2, 2, 2]; // quarter turns before a face looks the same again
export const WINS = 3;
export const MAX_PLAYERS = 4;

// A face is 0..23 = kind * 3 + colour.
export const faceKind = (f) => KINDS[Math.floor(f / 3)];
export const faceColor = (f) => f % 3;
const period = (f) => PERIOD[Math.floor(f / 3)];

function seeded(seed) {
  return () => {
    seed = (seed + 0x6d2b79f5) | 0;
    let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
export function shuffle(a, rng = Math.random) {
  a = [...a];
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(rng() * (i + 1));
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a;
}
const range = (n) => [...Array(n).keys()];

// Nine permanent blocks. Each run of four blocks uses all 24 faces exactly once,
// so the four beginner blocks never share a face; the bigger sets do (false leads!).
export const BLOCKS = (() => {
  const rng = seeded(20261225);
  const deck = [0, 1, 2].flatMap(() => shuffle(range(24), rng));
  return range(9).map((i) => deck.slice(i * 6, i * 6 + 6));
})();

// Orientation maths: 24 integer rotation matrices (row-major).
const mul = (a, b) =>
  range(9).map((i) => {
    const r = Math.floor(i / 3), c = i % 3;
    return a[r * 3] * b[c] + a[r * 3 + 1] * b[c + 3] + a[r * 3 + 2] * b[c + 6] + 0;
  });
const apply = (m, v) => [0, 1, 2].map((r) => m[r * 3] * v[0] + m[r * 3 + 1] * v[1] + m[r * 3 + 2] * v[2] + 0);
const RX = [1, 0, 0, 0, 0, -1, 0, 1, 0]; // top rolls toward the player
const RY = [0, 0, 1, 0, 1, 0, -1, 0, 0]; // counter-clockwise seen from above
const RZ = [0, -1, 0, 1, 0, 0, 0, 0, 1]; // top rolls left
export const ORIENTS = (() => {
  const seen = [[1, 0, 0, 0, 1, 0, 0, 0, 1]];
  for (let i = 0; i < seen.length; i++)
    for (const g of [RX, RY, RZ]) {
      const m = mul(g, seen[i]);
      if (!seen.some((s) => s.join() === m.join())) seen.push(m);
    }
  return seen;
})();
const index = new Map(ORIENTS.map((m, i) => [m.join(), i]));
const GEN = { x: RX, y: RY, z: RZ };
/** Turn orientation `o` by `n` positive quarter turns about a world axis. */
export function turn(o, axis, n) {
  let m = ORIENTS[o];
  for (let i = 0; i < ((n % 4) + 4) % 4; i++) m = mul(GEN[axis], m);
  return index.get(m.join());
}

// Block sides in three.js group order, with the picture's right (u) and up (v).
export const SIDES = [
  { n: [1, 0, 0], u: [0, 0, -1], v: [0, 1, 0] },
  { n: [-1, 0, 0], u: [0, 0, 1], v: [0, 1, 0] },
  { n: [0, 1, 0], u: [1, 0, 0], v: [0, 0, -1] },
  { n: [0, -1, 0], u: [1, 0, 0], v: [0, 0, 1] },
  { n: [0, 0, 1], u: [1, 0, 0], v: [0, 1, 0] },
  { n: [0, 0, -1], u: [-1, 0, 0], v: [0, 1, 0] },
];
const TOPS = ORIENTS.map((m) => {
  const side = SIDES.findIndex((s) => apply(m, s.n)[1] === 1);
  const up = apply(m, SIDES[side].v);
  const rot = up[2] === -1 ? 0 : up[0] === 1 ? 1 : up[2] === 1 ? 2 : 3; // clockwise quarter turns
  return { side, rot };
});
/** What the player sees on top: { f: face, r: clockwise quarter turns }. */
export function top(block, o) {
  const f = BLOCKS[block][TOPS[o].side];
  return { f, r: TOPS[o].rot % period(f) };
}
export const same = (a, b) => a.f === b.f && a.r === b.r;

export const LEVELS = [
  { name: 'Easy', note: '4 blocks, already in place. Just turn them.' },
  { name: 'Medium', note: '4 blocks. Work out which one goes where.' },
  { name: 'Hard', note: '5 or 6 blocks in odd shapes.' },
  { name: 'Wild', note: '9 blocks. Good luck.' },
];
const grid = (w, h) => range(w * h).map((i) => [(i % w) - (w - 1) / 2, Math.floor(i / w) - (h - 1) / 2]);
const LAYOUTS = [
  [grid(2, 2)],
  [grid(2, 2), [[-1, -0.5], [0, -0.5], [1, -0.5], [0, 0.5]], [[0, -1], [-0.5, 0], [0.5, 0], [0, 1]]],
  [
    [[0, -1], [-1, 0], [0, 0], [1, 0], [0, 1]],
    [[-0.5, -0.5], [0.5, -0.5], [-1, 0.5], [0, 0.5], [1, 0.5]],
    grid(3, 2),
    [[0, -1], [-0.5, 0], [0.5, 0], [-1, 1], [0, 1], [1, 1]],
  ],
  [grid(3, 3)],
];
const POOL = [4, 4, 6, 9];

export function makePuzzle(level, rng = Math.random) {
  const pick = (n) => Math.floor(rng() * n);
  const cells = LAYOUTS[level][pick(LAYOUTS[level].length)];
  const solution = shuffle(range(POOL[level]), rng).slice(0, cells.length);
  let target;
  do target = solution.map((b) => top(b, pick(24)));
  while (target.filter((t) => t.f < 6).length > Math.floor(cells.length / 3)); // few faces that look the same any way up
  let blocks = solution;
  if (level > 0) do blocks = shuffle(solution, rng); while (blocks.join() === solution.join());
  const orients = blocks.map((b, i) => {
    let o;
    do o = pick(24); while (same(top(b, o), target[i]));
    return o;
  });
  return { cells, target, start: { blocks, orients } };
}
/** Which cells match the card. */
export const progress = (p, board) => p.target.map((t, i) => same(t, top(board.blocks[i], board.orients[i])));

export function validBoard(p, b) {
  const n = p.cells.length;
  const sorted = (a) => [...a].sort((x, y) => x - y).join();
  return (
    Array.isArray(b?.blocks) && Array.isArray(b?.orients) && b.blocks.length === n && b.orients.length === n &&
    b.orients.every((o) => Number.isInteger(o) && o >= 0 && o < 24) &&
    b.blocks.every(Number.isInteger) && sorted(b.blocks) === sorted(p.start.blocks)
  );
}
