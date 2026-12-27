import { DurableObject, exports } from 'cloudflare:workers';
import { LEVELS, MAX_PLAYERS, WINS, makePuzzle, progress, validBoard } from './shared.js';

const COUNTDOWN = 3600;
const DAY = 86400000;

export default {
  async fetch(req) {
    const m = new URL(req.url).pathname.match(/^\/quarter-turn\/api\/room\/([A-Z]{4})$/);
    if (!m) return new Response('Not found', { status: 404 });
    if (req.headers.get('Upgrade') !== 'websocket') return new Response('Expected a WebSocket', { status: 426 });
    return exports.Room.get(exports.Room.idFromName(m[1])).fetch(req);
  },
};

/** One Durable Object per room. It is the referee: whichever solved board reaches it first wins. */
export class Room extends DurableObject {
  constructor(ctx, env) {
    super(ctx, env);
    ctx.setWebSocketAutoResponse(new WebSocketRequestResponsePair('ping', 'pong'));
    ctx.blockConcurrencyWhile(async () => {
      this.s = (await ctx.storage.get('s')) ?? {
        phase: 'lobby', level: 0, round: 0, players: [], puzzle: null, startAt: 0, win: null,
      };
    });
  }

  async fetch() {
    const { 0: client, 1: server } = new WebSocketPair();
    this.ctx.acceptWebSocket(server);
    return new Response(null, { status: 101, webSocket: client });
  }

  me(ws) {
    const id = ws.deserializeAttachment();
    return id && this.s.players.find((p) => p.id === id);
  }

  async webSocketMessage(ws, raw) {
    let m;
    try { m = JSON.parse(raw); } catch { return; }
    const s = this.s;
    if (m.t === 'join') return this.join(ws, m);
    const me = this.me(ws);
    if (!me) return;

    if (m.t === 'name') me.name = cleanName(m.name) || me.name;
    else if (m.t === 'level' && s.phase === 'lobby' && LEVELS[m.level]) s.level = m.level;
    else if (m.t === 'start' && (s.phase === 'lobby' || (s.phase === 'won' && !s.win.final))) this.deal();
    else if (m.t === 'lobby' && (s.phase === 'won' || s.players.filter((p) => p.on).length < 2)) this.toLobby();
    else if (m.t === 'skip' && s.phase === 'playing') {
      me.skip = !me.skip;
      if (s.players.every((p) => p.skip || !p.on)) this.deal();
    } else if (m.t === 'board') {
      if (s.phase !== 'playing' || m.round !== s.round || Date.now() < s.startAt - 150 || !validBoard(s.puzzle, m.board)) return;
      me.board = { blocks: m.board.blocks, orients: m.board.orients };
      if (progress(s.puzzle, me.board).every(Boolean)) {
        me.score++;
        s.phase = 'won';
        s.win = { id: me.id, ms: Date.now() - s.startAt, board: me.board, final: me.score >= WINS };
      }
    } else return;
    await this.commit();
  }

  async join(ws, m) {
    const s = this.s;
    const id = String(m.id || '').slice(0, 40);
    if (!id) return;
    let p = s.players.find((p) => p.id === id);
    if (!p) {
      if (s.players.length >= MAX_PLAYERS) s.players = s.players.filter((p) => p.on);
      if (s.players.length >= MAX_PLAYERS) return ws.close(4001, 'full');
      const taken = s.players.map((p) => p.name);
      const n = [1, 2, 3, 4].find((n) => !taken.includes(`Player ${n}`));
      p = { id, name: cleanName(m.name) || `Player ${n}`, score: 0, board: s.puzzle?.start ?? null, skip: false };
      s.players.push(p);
    }
    p.on = true;
    for (const other of this.ctx.getWebSockets())
      if (other !== ws && other.deserializeAttachment() === id) other.close(4000, 'replaced');
    ws.serializeAttachment(id);
    ws.send(JSON.stringify({ t: 'you', id, board: p.board }));
    await this.commit();
  }

  deal() {
    const s = this.s;
    s.puzzle = makePuzzle(s.level);
    s.round++;
    s.phase = 'playing';
    s.win = null;
    s.startAt = Date.now() + COUNTDOWN;
    for (const p of s.players) Object.assign(p, { board: s.puzzle.start, skip: false });
  }

  toLobby() {
    Object.assign(this.s, { phase: 'lobby', puzzle: null, win: null });
    this.s.players = this.s.players.filter((p) => p.on);
    for (const p of this.s.players) Object.assign(p, { score: 0, skip: false, board: null });
  }

  async commit() {
    const s = this.s;
    await this.ctx.storage.put('s', s);
    await this.ctx.storage.setAlarm(Date.now() + DAY);
    const msg = JSON.stringify({
      t: 'state', phase: s.phase, level: s.level, round: s.round, puzzle: s.puzzle, win: s.win,
      clock: Date.now() - s.startAt, // negative while counting down
      players: s.players.map((p) => ({
        id: p.id, name: p.name, score: p.score, on: p.on, skip: p.skip,
        done: s.puzzle && p.board ? progress(s.puzzle, p.board) : [],
      })),
    });
    for (const ws of this.ctx.getWebSockets())
      if (ws.deserializeAttachment()) try { ws.send(msg); } catch {}
  }

  async webSocketClose(ws) {
    const p = this.me(ws);
    const elsewhere = this.ctx.getWebSockets().some((o) => o !== ws && o.readyState === 1 && o.deserializeAttachment() === p?.id);
    if (!p || elsewhere) return;
    p.on = false;
    if (this.s.phase === 'lobby') this.s.players = this.s.players.filter((o) => o !== p);
    // Someone who left cannot hold up a skip everyone else agreed to.
    const here = this.s.players.filter((o) => o.on);
    if (this.s.phase === 'playing' && here.length && here.every((o) => o.skip)) this.deal();
    await this.commit();
  }
  webSocketError(ws) { return this.webSocketClose(ws); }

  async alarm() {
    if (this.ctx.getWebSockets().length) return this.ctx.storage.setAlarm(Date.now() + DAY);
    await this.ctx.storage.deleteAll();
  }
}

const cleanName = (n) => String(n ?? '').replace(/\s+/g, ' ').trim().slice(0, 14);
