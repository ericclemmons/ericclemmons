import assert from 'node:assert/strict';
import * as G from '../src/shared.js';
assert.equal(G.ORIENTS.length, 24);
assert.equal(G.BLOCKS.length, 9);
for (const b of G.BLOCKS) assert.equal(new Set(b).size, 6);
for (const a of 'xyz') for (let o = 0; o < 24; o++) assert.equal(G.turn(G.turn(o, a, 1), a, 3), o);
for (let l = 0; l < 4; l++) for (let i = 0; i < 2000; i++) {
  const p = G.makePuzzle(l);
  assert(G.validBoard(p, p.start));
  assert(!G.progress(p, p.start).some(Boolean));
  // solvable: some assignment of blocks to cells matches
  const n = p.cells.length, can = p.target.map((t) => p.start.blocks.filter((b) => [...Array(24).keys()].some((o) => G.same(G.top(b, o), t))));
  const go = (k, used) => k === n || can[k].some((b) => !used.has(b) && go(k + 1, new Set([...used, b])));
  assert(go(0, new Set()));
}
assert(!G.validBoard(G.makePuzzle(1), { blocks: [0, 0, 1, 2], orients: [0, 0, 0, 0] }));
console.log('rules ok');
