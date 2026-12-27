// Tilt (gravity along the screen's right edge), touch, mouse and keys. While driving, a finger on the screen is the
// accelerator and steers; lift it and the car brakes.
// After the crash the scene belongs to the camera: one finger turns it, two pinch and slide. The wreck is only
// moved by the blast. Hold the blast button, drag to aim the throw, let go to fire.
const input = {
  steer: 0, push: 0, blast: false, aim: null, wheel: null, tilt: false, keys: {}, pts: new Map(), up: null, zero: 0, gas: false, k: 0, t: 0, tp: 0, look: false,
  coarse: matchMedia('(pointer: coarse)').matches,
  init(el) {
    addEventListener('keydown', e => { if (e.repeat) { if (/Arrow|Space/.test(e.code)) e.preventDefault(); return; } this.keys[e.code] = 1; if (e.code === 'Space') this.blast = true; if (/Arrow|Space/.test(e.code)) e.preventDefault(); this.onkey && this.onkey(e.code); });
    addEventListener('keyup', e => { delete this.keys[e.code]; }); addEventListener('blur', () => { this.keys = {}; this.pts.clear(); this.aim = null; });
    this.el = el; el.addEventListener('pointerdown', e => { this.grab(e, false); try { el.setPointerCapture(e.pointerId); } catch { /* synthetic pointer */ } this.ontap && this.ontap(); });
    el.addEventListener('pointermove', e => {
      const p = this.pts.get(e.pointerId); if (!p) return; const dx = e.clientX - p.x, dy = e.clientY - p.y, L = [...this.pts.values()].filter(q => q.look);
      if (p.look && this.oncam) { if (L.length === 1) p.pan ? this.oncam('pan', dx, dy) : this.oncam('orbit', dx, dy); else if (L.length === 2 && this.look) { const o = L[0] === p ? L[1] : L[0], a = Math.hypot(p.x - o.x, p.y - o.y), b = Math.hypot(e.clientX - o.x, e.clientY - o.y); if (a > 12 && b > 12) this.oncam('zoom', a / b); this.oncam('pan', dx / 2, dy / 2); } }
      p.x = e.clientX; p.y = e.clientY;
    });
    for (const k of ['pointerup', 'pointercancel']) el.addEventListener(k, e => this.pts.delete(e.pointerId));
    el.addEventListener('wheel', e => { if (this.look && this.oncam) { e.preventDefault(); this.oncam('zoom', Math.exp(Math.max(-80, Math.min(80, e.deltaY)) * (e.ctrlKey ? 0.012 : 0.0022))); } }, { passive: false });
    addEventListener('contextmenu', e => e.preventDefault()); for (const k of ['gesturestart', 'gesturechange']) addEventListener(k, e => e.preventDefault());
    addEventListener('deviceorientation', e => {
      if (e.beta == null || e.gamma == null) return; const b = e.beta * Math.PI / 180, g = e.gamma * Math.PI / 180, a = ((screen.orientation && screen.orientation.angle) ?? window.orientation ?? 0) * Math.PI / 180;
      const x = -Math.cos(b) * Math.sin(g), y = Math.sin(b), z = Math.cos(b) * Math.cos(g); this.up = [x * Math.cos(a) - y * Math.sin(a), x * Math.sin(a) + y * Math.cos(a), z];
      if (!this.tilt) { this.tilt = true; this.ontilt && this.ontilt(); }
    });
  },
  // Must run inside a tap. iOS asks here; a hosted page may first need its own grant. After a Cancel, iOS answers
  // "denied" without asking until the browser is quit, so `blocked` means the player needs the steps in #tiltHelp.
  async askTilt() {
    const D = window.DeviceOrientationEvent; let ok = !!D;
    if (D && D.requestPermission) { try { ok = (await D.requestPermission()) === 'granted'; } catch { ok = false; } }
    if (!this.tilt && this.perms) { try { if (!this.perms.state || (await this.perms.state('motion')) !== 'granted') await this.perms.request(['motion']); } catch { ok = false; } }
    for (let i = 0; ok && !this.tilt && i < 12; i++) await new Promise(r => setTimeout(r, 100));
    this.blocked = !this.tilt; return this.tilt;
  },
  grab(e) { this.pts.set(e.pointerId, { x0: e.clientX, y0: e.clientY, x: e.clientX, y: e.clientY, pan: e.shiftKey || e.button === 2, look: this.look }); },
  // Touches held through the crash stop steering and wait to be lifted.
  level() { for (const p of this.pts.values()) if (!p.look) p.dead = true; },
  // The blast button: a stick while held.
  trigger(el) {
    const R = 52; let id = null, x0 = 0, y0 = 0; const knob = el.querySelector('#knob');
    el.addEventListener('pointerdown', e => { e.stopPropagation(); e.preventDefault(); if (id !== null || !/ready/.test(el.className)) return; id = e.pointerId; const b = el.getBoundingClientRect(); x0 = b.left + b.width / 2; y0 = b.top + b.height / 2; this.aim = { x: 0, y: 0 }; knob.style.transform = ''; try { el.setPointerCapture(id); } catch { /* synthetic pointer */ } });
    el.addEventListener('pointermove', e => { if (e.pointerId !== id || !this.aim) return; let dx = e.clientX - x0, dy = e.clientY - y0; const l = Math.hypot(dx, dy), k = l > R ? R / l : 1; dx *= k; dy *= k; knob.style.transform = `translate(${dx}px,${dy}px)`; const m = Math.min(1, Math.max(0, l - 10) / (R - 10)) / (Math.min(l, R) || 1); this.aim = { x: dx * m, y: -dy * m }; });
    el.addEventListener('pointerup', e => { if (e.pointerId !== id) return; id = null; if (this.aim) this.blast = true; }); el.addEventListener('pointercancel', e => { if (e.pointerId === id) { id = null; this.aim = null; } });
  },
  // Lean to -1..1. An upright phone barely moves sideways gravity when twisted, so scale by how upright it is:
  // the same wrist movement steers the same amount in portrait and landscape.
  lean() { const [x, , z] = this.up, v = -x / Math.max(innerHeight > innerWidth ? 0.5 : 0.95, Math.hypot(x, z)), a = Math.max(0, Math.abs(v) - 0.03) / 0.4; return Math.sign(v) * Math.min(1, a) ** 1.25; },
  frame(dt, crashed) {
    const K = this.keys, c1 = v => Math.max(-1, Math.min(1, v)), want = (K.ArrowRight || K.KeyD ? 1 : 0) - (K.ArrowLeft || K.KeyA ? 1 : 0), wp = (K.ArrowUp || K.KeyW ? 1 : 0) - (K.ArrowDown || K.KeyS ? 1 : 0);
    this.k += Math.max(-dt * 6, Math.min(dt * 6, want - this.k)); let s = this.k, p = wp;
    this.gas = !crashed && (window.PILEUP_TEST === 1 || !!(K.ArrowUp || K.KeyW) || [...this.pts.values()].some(t => !t.look && !t.dead)); if (crashed) { this.wheel = null; this.t = 0; const l = Math.max(1, Math.hypot(want, wp)); this.steer = this.aim ? this.aim.x : want / l; this.push = this.aim ? this.aim.y : wp / l; return; }
    if (this.tilt && this.up) s += this.lean();
    // Touch is a wheel: nothing happens until the thumb pulls sideways from where it landed. Past full lock the
    // centre follows the thumb, so pulling back answers at once.
    const span = Math.max(56, Math.min(110, Math.min(innerWidth, innerHeight) * 0.22)); let to = 0, tp = 0, q = null, far = -1;
    for (const t of this.pts.values()) {
      if (t.look || t.dead) continue; t.y0 = t.y; const dx = t.x - t.x0, dy = t.y - t.y0, l = Math.hypot(dx, dy); if (l > span) { t.x0 += dx * (1 - span / l); t.y0 += dy * (1 - span / l); }
      if (l > far) { far = l; q = t; const m = Math.min(1, Math.max(0, l - 5) / (span - 5)) ** 1.35 / (l || 1); to = dx * m; tp = -dy * m; }
    }
    this.t += (to - this.t) * Math.min(1, dt * 14); this.tp += (tp - this.tp) * Math.min(1, dt * 14); s += this.t; p += this.tp; this.wheel = q && this.coarse ? { x: q.x0, y: q.y0, turn: this.t, dx: q.x - q.x0, dy: q.y - q.y0 } : null;
    this.steer = c1(s); this.push = c1(p);
  },
};
