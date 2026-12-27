import qrcode from 'qrcode-generator';
import { LEVELS, WINS, makePuzzle, progress } from '../src/shared.js';
import { Board, knock } from './board.js';
import { drawCard } from './faces.js';
import { connect } from './net.js';

const $ = (id) => document.getElementById(id);
const el = (tag, props = {}, ...kids) => {
  const n = Object.assign(document.createElement(tag), props);
  n.append(...kids.filter((k) => k != null));
  return n;
};
const store = (s) => ({
  get: (k) => { try { return s().getItem(k); } catch { return null; } },
  set: (k, v) => { try { s().setItem(k, v); } catch {} },
});
const forever = store(() => localStorage), tab = store(() => sessionStorage);

const base = import.meta.env.BASE_URL; // '/quarter-turn/'
const code = location.pathname.match(/\/r\/([a-z]{4})\/?$/i)?.[1].toUpperCase();
let board;
try {
  board = new Board($('canvas'), (b) => onTurn(b));
} catch (e) {
  $('nogl').hidden = false;
  throw e;
}
let onTurn = () => {};
const screen = (name) => { document.body.dataset.screen = name; };
document.addEventListener('gesturestart', (e) => e.preventDefault()); // iOS pinch zoom

if (code) room(code); else home();

// ---- home: the blocks are live, so the first thing you do is play with them ----
function home() {
  screen('home');
  const demo = makePuzzle(1);
  board.set([[-0.5, -0.5], [0.5, -0.5], [-0.5, 0.5], [0.5, 0.5]], demo.start);
  board.enabled = true;
  $('create').onclick = () => {
    const letters = 'BCDFGHJKLMNPQRSTVWXZ';
    const pick = crypto.getRandomValues(new Uint32Array(4));
    location.href = `${base}r/${[...pick].map((n) => letters[n % letters.length]).join('')}`;
  };
  $('codeform').onsubmit = (e) => {
    e.preventDefault();
    const c = $('code').value.trim();
    if (/^[a-z]{4}$/i.test(c)) location.href = `${base}r/${c.toUpperCase()}`;
    else { $('code').setCustomValidity('Room codes are 4 letters.'); $('code').reportValidity(); }
  };
  $('code').oninput = () => $('code').setCustomValidity('');
}

// ---- room ----
function room(code) {
  const url = `${location.origin}${base}r/${code}`;
  let id = tab.get('id');
  if (!id) tab.set('id', (id = [...crypto.getRandomValues(new Uint8Array(12))].map((b) => b.toString(16)).join('')));

  let s = null, zero = 0, shownRound = null, resume = null, invite = false, wasSolo = true;
  const send = connect(code, {
    hello: () => ({ id, name: forever.get('name') || '' }),
    onStatus: (st) => {
      $('net').hidden = st === 'ok';
      $('net').textContent =
        st === 'full' ? 'This room already has 4 players.' :
        st === 'replaced' ? 'This game is open in another tab.' : 'Reconnecting…';
    },
    onMessage: (m) => {
      if (m.t === 'you') { resume = m.board; shownRound = null; return; }
      s = m;
      zero = performance.now() - m.clock;
      render();
    },
  });
  onTurn = (b) => {
    if (s?.phase !== 'playing') return;
    drawMine(b);
    send({ t: 'board', round: s.round, board: b });
  };

  // QR
  const qr = qrcode(0, 'M');
  qr.addData(url);
  qr.make();
  const n = qr.getModuleCount();
  let path = '';
  for (let r = 0; r < n; r++) for (let c = 0; c < n; c++) if (qr.isDark(r, c)) path += `M${c},${r}h1v1h-1z`;
  $('qr').innerHTML = `<svg viewBox="-3 -3 ${n + 6} ${n + 6}" shape-rendering="crispEdges" role="img" aria-label="QR code to join this game"><path d="${path}"/></svg>`;
  $('roomcode').textContent = code;
  $('share').onclick = async () => {
    if (navigator.share) return navigator.share({ title: 'Quarter Turn', text: 'Race me', url }).catch(() => {});
    try { await navigator.clipboard.writeText(url); $('share').textContent = 'Link copied'; }
    catch { prompt('Copy this link', url); }
  };
  $('invite').onclick = () => { invite = !invite; render(); };

  $('levels').append(...LEVELS.map((l, i) => el('button', { type: 'button', textContent: l.name, onclick: () => send({ t: 'level', level: i }) })));
  $('start').onclick = () => { knock(); send({ t: 'start' }); };
  $('next').onclick = () => { knock(); send({ t: s.win.final ? 'lobby' : 'start' }); };
  $('change').onclick = () => send({ t: 'lobby' });
  $('skip').onclick = () => send({ t: 'skip' });

  // Keep the phone awake while someone is lining up the QR code or thinking.
  const awake = () => document.visibilityState === 'visible' && navigator.wakeLock?.request('screen').catch(() => {});
  awake();
  document.addEventListener('visibilitychange', awake);

  const me = () => s.players.find((p) => p.id === id);
  const rivals = () => s.players.filter((p) => p.id !== id);

  function render() {
    if (!me()) return;
    if (s.phase === 'lobby') return lobby();
    if (shownRound !== s.round) deal();
    screen(s.phase === 'won' ? 'won' : 'play');
    chips();
    drawCard($('card'), s.puzzle);
    tick();
    if (s.phase === 'won') finish(); else asks();
  }

  function lobby() {
    screen('lobby');
    shownRound = null;
    const solo = s.players.length < 2;
    if (wasSolo && !solo) { invite = false; knock(1.3); knock(1.8, 0.09); }
    wasSolo = solo;
    $('lobby').dataset.solo = solo || invite;
    $('invite').hidden = solo;
    $('invite').textContent = invite ? 'Hide QR code' : 'Invite someone else';

    // Leave the name field alone while it is being typed in.
    if (!$('people').contains(document.activeElement)) {
      const input = el('input', {
        value: me().name, maxLength: 14, enterKeyHint: 'done', autocomplete: 'off', ariaLabel: 'Your name',
        onfocus: (e) => e.target.select(),
        onkeydown: (e) => e.key === 'Enter' && e.target.blur(),
        onchange: (e) => {
          const name = e.target.value.trim();
          if (name) { forever.set('name', name); send({ t: 'name', name }); }
        },
        onblur: () => setTimeout(() => s.phase === 'lobby' && render()),
      });
      $('people').replaceChildren(
        el('li', {}, input, el('span', { textContent: 'You' })),
        ...rivals().map((p) => el('li', {}, el('b', { textContent: p.name }), el('span', { textContent: 'Here' }))),
      );
    }
    [...$('levels').children].forEach((b, i) => b.setAttribute('aria-pressed', i === s.level));
    $('levelnote').textContent = LEVELS[s.level].note;
    $('start').textContent = solo ? 'Practice while you wait' : 'Start the race';
    $('start').classList.toggle('quiet', solo);
  }

  function deal() {
    shownRound = s.round;
    board.set(s.puzzle.cells, resume ?? s.puzzle.start);
    resume = null;
    clearInterval(deal.timer);
    let shown;
    const step = () => {
      const left = Math.ceil((zero - performance.now()) / 1000);
      if (left > 0 && s.phase === 'playing') {
        board.enabled = false;
        if (left !== shown) { knock(0.8); $('count').textContent = shown = left > 3 ? 3 : left; }
        $('count').hidden = false;
        document.body.classList.add('waiting');
        return;
      }
      if (shown) knock(1.6);
      shown = 0;
      $('count').hidden = true;
      document.body.classList.remove('waiting');
      board.enabled = s.phase === 'playing';
      tick();
      if (s.phase !== 'playing') clearInterval(deal.timer);
    };
    step();
    deal.timer = setInterval(step, 100);
  }

  const clock = (ms) => `${Math.floor(ms / 60000)}:${String(Math.floor(ms / 1000) % 60).padStart(2, '0')}`;
  function tick() {
    $('time').textContent = clock(s.phase === 'won' ? s.win.ms : Math.max(0, performance.now() - zero));
  }

  // A tiny map of the card for each player, filled in where their blocks already match.
  const map = (cells, done) => {
    const xs = cells.map((c) => c[0]), zs = cells.map((c) => c[1]);
    const x0 = Math.min(...xs), z0 = Math.min(...zs), w = Math.max(...xs) - x0 + 1, h = Math.max(...zs) - z0 + 1;
    const box = el('span', { className: 'map', ariaLabel: `${done.filter(Boolean).length} of ${cells.length} blocks match` });
    box.setAttribute('role', 'img');
    box.innerHTML = `<svg viewBox="0 0 ${w} ${h}" style="aspect-ratio:${w}/${h}">${cells.map((c, i) =>
      `<rect x="${c[0] - x0 + 0.07}" y="${c[1] - z0 + 0.07}" width=".86" height=".86" rx=".12" class="${done[i] ? 'on' : ''}"/>`).join('')}</svg>`;
    return box;
  };
  const wins = (p) => {
    const w = el('span', { className: 'wins', ariaLabel: `${p.score} of ${WINS} cards won` });
    w.setAttribute('role', 'img');
    for (let i = 0; i < WINS; i++) w.append(el('i', { className: i < p.score ? 'on' : '' }));
    return w;
  };
  function chips(mine) {
    $('chips').replaceChildren(...[me(), ...rivals()].map((p) =>
      el('li', { className: p.on ? '' : 'away' },
        map(s.puzzle.cells, p.id === id && mine ? mine : p.done),
        el('div', {}, el('b', { textContent: p.id === id ? 'You' : p.name }), p.on ? wins(p) : el('small', { textContent: 'Lost connection' })))));
  }
  const drawMine = (b) => chips(progress(s.puzzle, b));

  function asks() {
    const wanting = rivals().filter((p) => p.skip && p.on);
    const waiting = rivals().filter((p) => !p.skip && p.on);
    $('skip').textContent = me().skip ? `Waiting for ${waiting.map((p) => p.name).join(', ')} to skip` : wanting.length ? 'Skip it too' : 'Skip this card';
    $('hint').textContent = wanting.length && !me().skip
      ? `${wanting.map((p) => p.name).join(' and ')} wants to skip this card.`
      : s.level === 0 ? 'Swipe a block to roll it. Tap to spin it.' : 'Swipe to roll. Tap to spin. Hold, then drag to swap.';
  }

  function finish() {
    if (!board.solved) {
      board.reveal(s.win.board);
      if (s.win.id === id) { [1, 1.25, 1.5, 2].forEach((p, i) => knock(p, 0.35 + i * 0.1)); navigator.vibrate?.([30, 60, 30]); }
      else knock(0.6, 0.2);
    }
    const winner = s.players.find((p) => p.id === s.win.id);
    const mine = s.win.id === id, name = winner?.name ?? 'Someone';
    const solo = s.players.length < 2;
    $('verdict').textContent = s.win.final && !solo
      ? mine ? 'You win the match!' : `${name} wins the match!`
      : mine ? 'You got it!' : `${name} got it first`;
    const lead = Math.max(...s.players.map((p) => p.score));
    $('detail').textContent = `Solved in ${(s.win.ms / 1000).toFixed(1)} seconds. ` +
      (s.win.final ? '' : solo ? `${winner.score} of ${WINS} cards.` : `First to ${WINS} cards wins, and ${mine && winner.score === lead ? 'you have' : `${name} has`} ${winner?.score}.`);
    $('next').textContent = s.win.final ? 'Play again' : 'Next card';
    $('change').hidden = s.win.final;
    $('change').textContent = solo ? 'Back to QR code' : 'Change level';
  }

  addEventListener('resize', () => s?.puzzle && drawCard($('card'), s.puzzle));
  window.__game = { board, get s() { return s; } }; // for the end-to-end test
}
