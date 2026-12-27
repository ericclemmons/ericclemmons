// Two phones, real touch events. Usage: node test/e2e.mjs [baseURL] [screenshotDir]
import assert from 'node:assert/strict';
import { chromium, devices } from 'playwright';
import jsQR from 'jsqr';
import { PNG } from 'pngjs';
import * as G from '../src/shared.js';

const base = process.argv[2] || 'http://localhost:8787/quarter-turn/';
const dir = process.argv[3];
const browser = await chromium.launch({ channel: 'chrome' });
const wait = (ms) => new Promise((r) => setTimeout(r, ms));
const errors = [];

async function phone(name, opts = devices['iPhone 13']) {
  const ctx = await browser.newContext({ ...opts, defaultBrowserType: undefined });
  const page = await ctx.newPage();
  page.on('pageerror', (e) => errors.push(`${name}: ${e.message}`));
  page.on('console', (m) => m.type() === 'error' && errors.push(`${name}: ${m.text()}`));
  const cdp = await ctx.newCDPSession(page);
  const touch = (type, ...pts) => cdp.send('Input.dispatchTouchEvent', { type, touchPoints: pts.map(([x, y], id) => ({ x, y, id })) });
  const at = (slot) => page.evaluate((s) => window.__game.board.screen(s), slot);
  const px = () => page.evaluate(() => window.__game.board.blockPx);
  const shot = (f) => dir && page.screenshot({ path: `${dir}/${f}.png` });
  const p = {
    name, page, shot, ctx,
    state: () => page.evaluate(() => ({ board: window.__game.board.state, s: window.__game.s, on: window.__game.board.enabled })),
    async swipe(slot, dx, dy) {
      const { x, y } = await at(slot), L = (await px()) * 0.95;
      await touch('touchStart', [x, y]);
      for (let i = 1; i <= 5; i++) await touch('touchMove', [x + (dx * L * i) / 5, y + (dy * L * i) / 5]);
      await touch('touchEnd'); await wait(60);
    },
    async tap(slot) { const { x, y } = await at(slot); await touch('touchStart', [x, y]); await touch('touchEnd'); await wait(60); },
    async twist(slot) {
      const { x, y } = await at(slot), r = 30;
      const f = (a) => [[x + r * Math.cos(a), y + r * Math.sin(a)], [x - r * Math.cos(a), y - r * Math.sin(a)]];
      await touch('touchStart', f(0)[0]); await touch('touchStart', ...f(0));
      for (let i = 1; i <= 6; i++) await touch('touchMove', ...f((i / 6) * 1.5));
      await touch('touchEnd'); await wait(60);
    },
    async carry(a, b, mid) {
      const A = await at(a), B = await at(b);
      await touch('touchStart', [A.x, A.y]); await wait(330);
      for (let i = 1; i <= 6; i++) await touch('touchMove', [A.x + ((B.x - A.x) * i) / 6, A.y + ((B.y - A.y) * i) / 6 - 20]);
      if (mid) { await wait(250); await shot(mid); }
      await touch('touchEnd'); await wait(60);
    },
  };
  return p;
}

const MOVES = { L: ['z', 1], R: ['z', -1], U: ['x', -1], D: ['x', 1], T: ['y', -1] };
function path(block, from, target) {
  const q = [[from, '']], seen = new Set([from]);
  for (const [o, way] of q) {
    if (G.same(G.top(block, o), target)) return way;
    for (const [k, [a, n]] of Object.entries(MOVES)) { const o2 = G.turn(o, a, n); if (!seen.has(o2)) { seen.add(o2); q.push([o2, way + k]); } }
  }
  return null;
}
async function solve(p, { cells = Infinity, midShot } = {}) {
  let { board, s } = await p.state();
  const t = s.puzzle.target, n = t.length;
  const fits = (slot, b) => path(b, 0, t[slot]) !== null;
  const assign = (k, used) => { if (k === n) return used; for (const b of board.blocks) if (!used.includes(b) && fits(k, b)) { const r = assign(k + 1, [...used, b]); if (r) return r; } return null; };
  const want = assign(0, []);
  for (let i = 0; i < n; i++) {
    const have = (await p.state()).board.blocks;
    if (have[i] !== want[i]) { await p.carry(have.indexOf(want[i]), i, midShot); midShot = null; assert.equal((await p.state()).board.blocks[i], want[i], 'swap worked'); }
  }
  for (let i = 0; i < Math.min(n, cells); i++) {
    const b = (await p.state()).board;
    for (const m of path(b.blocks[i], b.orients[i], t[i])) {
      if (m === 'T') await p.tap(i); else await p.swipe(i, m === 'R' ? 1 : m === 'L' ? -1 : 0, m === 'D' ? 1 : m === 'U' ? -1 : 0);
    }
  }
}

const eric = await phone('host');
await eric.page.goto(base); await wait(900); await eric.shot('1-home');
await eric.page.tap('#create'); await eric.page.waitForSelector('[data-screen=lobby]'); await wait(300); await eric.shot('2-qr');
const png = PNG.sync.read(await eric.page.screenshot());
const link = jsQR(new Uint8ClampedArray(png.data), png.width, png.height)?.data;
assert.equal(link, eric.page.url(), 'QR on screen decodes to the room link');
console.log('QR ok', link);

const wife = await phone('guest', devices['Pixel 7']);
await wife.page.goto(link);
await eric.page.waitForSelector('#start:has-text("Start the race")'); await wait(300); await wife.shot('3-lobby');
await wife.page.fill('#people input', 'Guest'); await wife.page.press('#people input', 'Enter');
await eric.page.waitForSelector('#people >> text=Guest');

const go = async (sel) => {
  await eric.page.tap(sel);
  for (const p of [eric, wife]) await p.page.waitForFunction(() => window.__game.s?.phase === 'playing' && window.__game.board.enabled, null, { timeout: 9000 });
};
await eric.page.tap('#start'); await wait(1200); await eric.shot('4-countdown');
for (const p of [eric, wife]) await p.page.waitForFunction(() => window.__game.board.enabled, null, { timeout: 9000 });
const [a, b] = [await eric.state(), await wife.state()];
assert.deepEqual(a.s.puzzle, b.s.puzzle); assert.deepEqual(a.board, b.board); console.log('same puzzle ok');

// Every gesture does exactly what the rules say.
const check = async (name, axis, n, act) => { const o = (await eric.state()).board.orients[0]; await act(); assert.equal((await eric.state()).board.orients[0], G.turn(o, axis, n), name); };
await check('swipe right', 'z', -1, () => eric.swipe(0, 1, 0));
await check('swipe left', 'z', 1, () => eric.swipe(0, -1, 0));
await check('swipe down', 'x', 1, () => eric.swipe(0, 0, 1));
await check('swipe up', 'x', -1, () => eric.swipe(0, 0, -1));
await check('tap', 'y', -1, () => eric.tap(0));
await check('two-finger twist', 'y', -1, () => eric.twist(0));
console.log('gestures ok');

await solve(wife, { cells: 2 }); await wait(400); await eric.shot('5-race');
assert.equal((await eric.state()).s.players.find((p) => p.name === 'Guest').done.filter(Boolean).length >= 2, true);
await solve(eric); 
for (const p of [eric, wife]) await p.page.waitForSelector('[data-screen=won]');
await wait(1500); await eric.shot('6-won'); await wife.shot('7-lost');
assert.match(await eric.page.textContent('#verdict'), /You got it/); console.log('round win ok');

// Dropped phone comes back to the same board and score.
await go('#next'); await wife.tap(1);
const before = (await wife.state()).board; await wait(200);
await wife.page.reload(); await wife.page.waitForFunction(() => window.__game?.board.enabled);
assert.deepEqual((await wife.state()).board, before); console.log('reconnect ok');

// Both skip -> new card.
const r = (await eric.state()).s.round;
await wife.page.tap('#skip'); await eric.page.waitForSelector('#skip:has-text("Skip it too")'); await eric.page.tap('#skip');
await eric.page.waitForFunction((r) => window.__game.s.round > r && window.__game.board.enabled, r, { timeout: 9000 }); console.log('skip ok');

// Finish the match, then replay on the harder levels.
await solve(eric); await eric.page.waitForSelector('[data-screen=won]'); await go('#next');
await solve(eric); await eric.page.waitForSelector('#verdict:has-text("You win the match!")');
await wait(200);
for (const [lvl, shot] of [[1, null], [2, '8-hard'], [3, '9-wild']]) {
  await eric.page.tap(lvl === 1 ? '#next' : '#change'); await eric.page.waitForSelector('[data-screen=lobby]');
  await eric.page.tap(`#levels button:nth-child(${lvl + 1})`); await go('#start');
  if (shot) { await wait(500); await eric.shot(shot); }
  await solve(wife, { midShot: lvl === 3 && 'a-carry' });
  await wife.page.waitForSelector('[data-screen=won]'); await wait(1200);
  if (shot) await wife.shot(`${shot}-won`);
  console.log(G.LEVELS[lvl].name, 'solved by touch ok');
}
if (dir) {
  const small = await phone('small', { ...devices['iPhone SE'], viewport: { width: 320, height: 568 } }); await small.page.goto(base); await wait(700); await small.shot('b-se-home');
  await small.page.tap('#create'); await wait(800); await small.shot('c-se-qr');
  await small.page.tap('#start'); await small.page.waitForFunction(() => window.__game.board.enabled); await wait(300); await small.shot('d-se-play');
  const land = await phone('land', devices['iPhone 13 landscape']); await land.page.goto(base); await wait(700); await land.shot('e-land-home');
  await land.page.tap('#create'); await wait(800); await land.shot('f-land-qr');
  await land.page.tap('#start'); await land.page.waitForFunction(() => window.__game.board.enabled); await wait(300); await land.shot('g-land-play');
  const desk = await phone('desk', { viewport: { width: 1280, height: 800 } }); await desk.page.goto(base); await wait(700); await desk.shot('h-desk');
}
assert.deepEqual(errors, []);
console.log('ALL OK');
await browser.close();
