import { faceKind, faceColor } from '../src/shared.js';

export const PAINT = ['#2333c9', '#f0442b', '#ff9ec2'];
export const GROUND = '#fffdf7';

/** Draw one block face, `r` clockwise quarter turns from upright. */
export function drawFace(ctx, { f, r }, x, y, s) {
  const paint = PAINT[faceColor(f)];
  ctx.save();
  ctx.beginPath();
  ctx.rect(x, y, s, s);
  ctx.clip();
  ctx.fillStyle = GROUND;
  ctx.fillRect(x, y, s, s);
  ctx.translate(x + s / 2, y + s / 2);
  ctx.rotate((r * Math.PI) / 2);
  ctx.scale(s, s);
  ctx.fillStyle = paint;
  ctx.beginPath();
  const poly = (...p) => { p.forEach(([a, b], i) => (i ? ctx.lineTo(a, b) : ctx.moveTo(a, b))); ctx.closePath(); };
  switch (faceKind(f)) {
    case 'solid': ctx.rect(-0.51, -0.51, 1.02, 1.02); break;
    case 'dot': ctx.arc(0, 0, 0.32, 0, 7); break;
    case 'half': ctx.rect(-0.51, 0, 1.02, 0.51); break;
    case 'tri': poly([-0.5, -0.5], [0.5, 0.5], [-0.5, 0.5]); break;
    case 'arc': ctx.moveTo(-0.5, 0.5); ctx.arc(-0.5, 0.5, 1, -Math.PI / 2, 0); ctx.closePath(); break;
    case 'bar': ctx.rect(-0.18, -0.51, 0.36, 1.02); break;
    case 'bow': poly([-0.5, -0.5], [0.5, -0.5], [0, 0]); poly([-0.5, 0.5], [0.5, 0.5], [0, 0]); break;
    case 'leaf':
      ctx.moveTo(-0.5, 0.5);
      ctx.arc(0.5, 0.5, 1, Math.PI, -Math.PI / 2);
      ctx.arc(-0.5, -0.5, 1, 0, Math.PI / 2);
      break;
  }
  ctx.fill();
  ctx.restore();
}

/** Paint the challenge card into a canvas sized by CSS. */
export function drawCard(canvas, puzzle) {
  const box = canvas.getBoundingClientRect();
  const dpr = Math.min(devicePixelRatio || 1, 3);
  canvas.width = box.width * dpr;
  canvas.height = box.height * dpr;
  const ctx = canvas.getContext('2d');
  const xs = puzzle.cells.map((c) => c[0]), zs = puzzle.cells.map((c) => c[1]);
  const w = Math.max(...xs) - Math.min(...xs) + 1, h = Math.max(...zs) - Math.min(...zs) + 1;
  const s = Math.floor(Math.min(canvas.width / w, canvas.height / h) - 2 * dpr);
  const ox = canvas.width / 2 - ((Math.max(...xs) + Math.min(...xs)) / 2) * s;
  const oy = canvas.height / 2 - ((Math.max(...zs) + Math.min(...zs)) / 2) * s;
  puzzle.cells.forEach(([cx, cz], i) => {
    const x = Math.round(ox + (cx - 0.5) * s), y = Math.round(oy + (cz - 0.5) * s);
    drawFace(ctx, puzzle.target[i], x, y, s);
    ctx.strokeStyle = '#161a5e';
    ctx.lineWidth = 1.5 * dpr;
    ctx.strokeRect(x, y, s, s);
  });
}
