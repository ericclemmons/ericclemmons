import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/examples/jsm/geometries/RoundedBoxGeometry.js';
import { BLOCKS, ORIENTS, SIDES, turn } from '../src/shared.js';
import { drawFace } from './faces.js';

const GAP = 1.24; // room for a block to roll without hitting its neighbours
const HOLD_MS = 260;
const SLOP = 9;
const QUARTER = Math.PI / 2;
const AXES = { x: new THREE.Vector3(1, 0, 0), y: new THREE.Vector3(0, 1, 0), z: new THREE.Vector3(0, 0, 1) };
const calm = matchMedia('(prefers-reduced-motion: reduce)').matches;

const quats = ORIENTS.map((m) => {
  const M = new THREE.Matrix4().set(m[0], m[1], m[2], 0, m[3], m[4], m[5], 0, m[6], m[7], m[8], 0, 0, 0, 0, 1);
  return new THREE.Quaternion().setFromRotationMatrix(M);
});

/** The 3D blocks and everything fingers do to them. */
export class Board {
  constructor(canvas, onChange) {
    this.canvas = canvas;
    this.onChange = onChange;
    this.enabled = false;
    this.items = [];
    this.slots = [];
    this.pitch = this.pitchTo = GAP;

    const r = (this.renderer = new THREE.WebGLRenderer({ canvas, alpha: true, antialias: true }));
    r.setPixelRatio(Math.min(devicePixelRatio || 1, 2));
    r.shadowMap.enabled = true;
    r.shadowMap.type = THREE.PCFShadowMap;
    this.scene = new THREE.Scene();
    this.camera = new THREE.PerspectiveCamera(26, 1, 0.1, 100);
    this.scene.add(new THREE.HemisphereLight('#ffffff', '#ffd873', 2.1));
    const sun = new THREE.DirectionalLight('#ffffff', 1.7);
    sun.position.set(-3.5, 9, 3);
    sun.castShadow = true;
    sun.shadow.mapSize.set(1024, 1024);
    sun.shadow.radius = 5;
    Object.assign(sun.shadow.camera, { left: -4, right: 4, top: 4, bottom: -4, near: 1, far: 20 });
    this.scene.add(sun);
    const floor = new THREE.Mesh(
      new THREE.PlaneGeometry(30, 30).rotateX(-QUARTER),
      new THREE.ShadowMaterial({ color: '#7a3c00', opacity: 0.3 }),
    );
    floor.position.y = -0.495;
    floor.receiveShadow = true;
    this.scene.add(floor);

    this.box = new RoundedBoxGeometry(1, 1, 1, 4, 0.07);
    this.mapPictures(this.box);
    this.materials = new Map();
    const pad = new THREE.Shape();
    const a = 0.54, c = 0.12;
    pad.moveTo(-a + c, -a); pad.lineTo(a - c, -a); pad.quadraticCurveTo(a, -a, a, -a + c);
    pad.lineTo(a, a - c); pad.quadraticCurveTo(a, a, a - c, a); pad.lineTo(-a + c, a);
    pad.quadraticCurveTo(-a, a, -a, a - c); pad.lineTo(-a, -a + c); pad.quadraticCurveTo(-a, -a, -a + c, -a);
    this.padGeo = new THREE.ShapeGeometry(pad).rotateX(-QUARTER);
    this.padMat = new THREE.MeshBasicMaterial({ color: '#eba900', transparent: true });

    this.ray = new THREE.Raycaster();
    this.pointers = new Map();
    canvas.addEventListener('pointerdown', (e) => this.down(e));
    canvas.addEventListener('pointermove', (e) => this.move(e));
    for (const t of ['pointerup', 'pointercancel', 'lostpointercapture']) canvas.addEventListener(t, (e) => this.up(e));
    // iOS still scrolls and magnifies in places touch-action does not reach.
    for (const t of ['touchstart', 'touchmove']) canvas.addEventListener(t, (e) => e.preventDefault(), { passive: false });
    canvas.addEventListener('contextmenu', (e) => e.preventDefault());

    new ResizeObserver(() => this.resize()).observe(canvas.parentElement);
    this.last = performance.now();
    this.dirty = true;
    r.setAnimationLoop((t) => this.frame(t));
  }

  // Put each side's picture on using the same frame the rules use.
  mapPictures(geo) {
    const pos = geo.attributes.position, uv = geo.attributes.uv;
    for (const g of geo.groups) {
      const { u, v } = SIDES[g.materialIndex];
      for (let i = g.start; i < g.start + g.count; i++) {
        const p = [pos.getX(i), pos.getY(i), pos.getZ(i)];
        const dot = (d) => p[0] * d[0] + p[1] * d[1] + p[2] * d[2] + 0.5;
        uv.setXY(i, dot(u), dot(v));
      }
    }
  }

  material(f) {
    if (!this.materials.has(f)) {
      const c = document.createElement('canvas');
      c.width = c.height = 512;
      const ctx = c.getContext('2d');
      ctx.fillStyle = '#e9c48f'; // bare wood at the worn edges
      ctx.fillRect(0, 0, 512, 512);
      drawFace(ctx, { f, r: 0 }, 13, 13, 486);
      const map = new THREE.CanvasTexture(c);
      map.colorSpace = THREE.SRGBColorSpace;
      map.anisotropy = this.renderer.capabilities.getMaxAnisotropy();
      this.materials.set(f, new THREE.MeshStandardMaterial({ map, roughness: 0.62 }));
    }
    return this.materials.get(f);
  }

  /** board: { blocks: [block in each cell], orients: [...] } */
  set(cells, board) {
    this.drag = null;
    this.pointers.clear();
    for (const o of [...this.items.map((i) => i.mesh), ...this.slots]) this.scene.remove(o);
    this.cells = cells;
    this.pitch = this.pitchTo = GAP;
    this.solved = false;
    this.slots = cells.map(() => {
      const m = new THREE.Mesh(this.padGeo, this.padMat);
      this.scene.add(m);
      return m;
    });
    this.items = board.blocks.map((block, slot) => {
      const mesh = new THREE.Mesh(this.box, BLOCKS[block].map((f) => this.material(f)));
      mesh.castShadow = mesh.receiveShadow = true;
      mesh.quaternion.copy(quats[board.orients[slot]]);
      this.scene.add(mesh);
      const it = { mesh, block, slot, o: board.orients[slot], hop: 0, lift: 0 };
      mesh.userData.it = it;
      mesh.position.copy(this.spot(slot));
      return it;
    });
    this.resize();
  }

  get state() {
    const by = [...this.items].sort((a, b) => a.slot - b.slot);
    return { blocks: by.map((i) => i.block), orients: by.map((i) => i.o) };
  }

  /** Slide the finished picture together. */
  reveal(board) {
    this.enabled = false;
    this.release();
    this.solved = true;
    this.resize();
    board.blocks.forEach((b, slot) => {
      const it = this.items.find((i) => i.block === b);
      it.slot = slot;
      it.o = board.orients[slot];
      if (!calm) it.hop = -0.35 - slot * 0.07;
    });
    this.pitchTo = 1.0;
    this.dirty = true;
  }

  spot(slot) {
    const [x, z] = this.cells[slot];
    return new THREE.Vector3(x * this.pitch, 0, z * this.pitch);
  }

  // ---- camera -------------------------------------------------------------
  resize() {
    const { clientWidth: w, clientHeight: h } = this.canvas.parentElement;
    if (!w || !h || !this.cells) return;
    this.renderer.setSize(w, h, false);
    const cam = this.camera;
    cam.aspect = w / h;
    cam.updateProjectionMatrix();
    const gap = this.solved ? 1.06 : GAP;
    const pts = this.cells.flatMap(([x, z]) =>
      [-0.6, 0.6].flatMap((a) => [-0.6, 0.6].flatMap((b) => [-0.5, 0.5].map((y) => new THREE.Vector3(x * gap + a, y, z * gap + b)))));
    const tilt = 0.5; // enough to peek at the front sides
    const place = (d, dz) => {
      cam.position.set(0, Math.cos(tilt) * d, Math.sin(tilt) * d + dz);
      cam.lookAt(0, 0, dz);
      cam.updateMatrixWorld();
      const n = pts.map((p) => p.clone().project(cam));
      const ys = n.map((p) => p.y);
      return { x: Math.max(...n.map((p) => Math.abs(p.x))), hi: Math.max(...ys), lo: Math.min(...ys) };
    };
    let dz = 0, d = 10;
    for (let k = 0; k < 4; k++) {
      let near = 2, far = 60;
      for (let i = 0; i < 24; i++) {
        d = (near + far) / 2;
        const b = place(d, dz);
        if (Math.max(b.x, (b.hi - b.lo) / 2) > 0.94) near = d; else far = d;
      }
      // Blocks bigger than ~170px stop feeling like something you can flick.
      d = Math.max(d, h / (2 * Math.tan((cam.fov * Math.PI) / 360) * 170));
      const b = place(d, dz);
      dz -= ((b.hi + b.lo) / 2) * d * Math.tan((cam.fov * Math.PI) / 360) / Math.cos(tilt);
    }
    place(d, dz);
    const a = new THREE.Vector3(-0.5, 0, 0).project(cam), b = new THREE.Vector3(0.5, 0, 0).project(cam);
    this.blockPx = ((b.x - a.x) / 2) * w;
    this.dirty = true;
  }

  /** Centre of a cell in page pixels. */
  screen(slot) {
    const p = this.spot(slot).project(this.camera), r = this.canvas.getBoundingClientRect();
    return { x: r.left + ((p.x + 1) / 2) * r.width, y: r.top + ((1 - p.y) / 2) * r.height };
  }

  aim(e) {
    const r = this.canvas.getBoundingClientRect();
    this.ray.setFromCamera(new THREE.Vector2(((e.clientX - r.left) / r.width) * 2 - 1, 1 - ((e.clientY - r.top) / r.height) * 2), this.camera);
    return this.ray;
  }

  // ---- fingers ------------------------------------------------------------
  // pending -> roll (swipe) | twist (second finger) | carry (hold) | tap (quick release)
  down(e) {
    if (!this.enabled || (e.pointerType === 'mouse' && e.button)) return;
    this.pointers.set(e.pointerId, { x: e.clientX, y: e.clientY });
    try { this.canvas.setPointerCapture(e.pointerId); } catch {}
    const d = this.drag;
    if (d) {
      if (this.pointers.size === 2 && d.mode !== 'carry') {
        clearTimeout(d.timer);
        d.item.mesh.quaternion.copy(quats[d.item.o]);
        Object.assign(d, { mode: 'twist', axis: 'y', angle: 0, ids: [...this.pointers.keys()] });
        d.a0 = this.fingerAngle(d.ids);
      }
      return;
    }
    const hit = this.aim(e).intersectObjects(this.items.map((i) => i.mesh))[0];
    // Near misses still count: fall back to the closest block under the fingertip.
    const item = hit?.object.userData.it ?? this.items
      .map((it) => ({ it, s: this.screen(it.slot) }))
      .map(({ it, s }) => ({ it, d: Math.hypot(s.x - e.clientX, s.y - e.clientY) }))
      .filter((c) => c.d < this.blockPx * 0.8)
      .sort((a, b) => a.d - b.d)[0]?.it;
    if (!item) return;
    this.drag = { id: e.pointerId, item, mode: 'pending', x: e.clientX, y: e.clientY, angle: 0, v: 0, t: e.timeStamp };
    this.drag.timer = setTimeout(() => this.pickUp(), HOLD_MS);
  }

  fingerAngle([a, b]) {
    const p = this.pointers.get(a), q = this.pointers.get(b);
    return Math.atan2(q.y - p.y, q.x - p.x);
  }

  pickUp() {
    const d = this.drag;
    if (!d || d.mode !== 'pending') return;
    d.mode = 'carry';
    d.over = d.item.slot;
    navigator.vibrate?.(12);
    this.dirty = true;
  }

  move(e) {
    const p = this.pointers.get(e.pointerId), d = this.drag;
    if (!p) return;
    p.x = e.clientX; p.y = e.clientY;
    if (!d) return;
    this.dirty = true;
    if (d.mode === 'twist') {
      if (!d.ids.every((i) => this.pointers.has(i))) return;
      let a = this.fingerAngle(d.ids) - d.a0;
      while (a - d.angle > Math.PI) a -= 2 * Math.PI;
      while (a - d.angle < -Math.PI) a += 2 * Math.PI;
      d.angle = a;
      return this.pose(d, -a);
    }
    if (e.pointerId !== d.id) return;
    const dx = e.clientX - d.x, dy = e.clientY - d.y;
    if (d.mode === 'pending') {
      if (Math.hypot(dx, dy) < SLOP) return;
      clearTimeout(d.timer);
      d.mode = 'roll';
      d.axis = Math.abs(dx) > Math.abs(dy) ? 'z' : 'x';
    }
    if (d.mode === 'roll') {
      const angle = ((d.axis === 'z' ? -dx : dy) / this.blockPx) * QUARTER;
      const dt = Math.max(e.timeStamp - d.t, 1);
      d.v = d.v * 0.6 + ((angle - d.angle) / dt) * 0.4;
      d.t = e.timeStamp;
      d.angle = angle;
      return this.pose(d, angle);
    }
    if (d.mode === 'carry') {
      const at = this.aim(e).ray.intersectPlane(new THREE.Plane(AXES.y, -0.6), new THREE.Vector3());
      if (!at) return;
      d.at = at;
      const near = this.cells.map((_, i) => ({ i, d: this.spot(i).distanceTo(at.clone().setY(0)) })).sort((a, b) => a.d - b.d)[0];
      d.over = near.d < 0.85 ? near.i : d.item.slot;
    }
  }

  pose(d, angle) {
    d.shown = angle;
    d.item.mesh.quaternion.setFromAxisAngle(AXES[d.axis], angle).multiply(quats[d.item.o]);
  }

  up(e) {
    if (!this.pointers.delete(e.pointerId)) return;
    const d = this.drag;
    if (!d || (e.pointerId !== d.id && d.mode !== 'twist')) return;
    clearTimeout(d.timer);
    this.drag = null;
    this.dirty = true;
    const it = d.item;
    if (e.type === 'pointercancel') return;
    if (d.mode === 'pending') this.commitTurn(it, 'y', -1);
    else if (d.mode === 'roll') {
      const stale = e.timeStamp - d.t > 90;
      const turns = d.angle / QUARTER;
      let n = Math.round(turns);
      // A short flick should complete the quarter turn it started.
      if (n === 0 && !stale && Math.abs(turns) > 0.12 && d.v * turns > 0 && Math.abs(d.v) > 0.0025) n = Math.sign(turns);
      this.commitTurn(it, d.axis, n);
    } else if (d.mode === 'twist') this.commitTurn(it, 'y', Math.round(-d.angle / QUARTER));
    else if (d.mode === 'carry' && d.over !== it.slot) {
      const other = this.items.find((o) => o.slot === d.over);
      [other.slot, it.slot] = [it.slot, other.slot];
      this.changed();
    }
  }

  commitTurn(it, axis, n) {
    if (((n % 4) + 4) % 4 === 0) return;
    it.o = turn(it.o, axis, n);
    this.changed();
  }
  changed() {
    knock();
    this.dirty = true;
    this.onChange?.(this.state);
  }
  release() {
    if (this.drag) clearTimeout(this.drag.timer);
    this.drag = null;
    this.pointers.clear();
  }

  // ---- drawing ------------------------------------------------------------
  frame(t) {
    const dt = Math.min((t - this.last) / 1000, 0.05);
    this.last = t;
    if (!this.dirty) return;
    let moving = !!this.drag;
    const ease = 1 - Math.exp(-dt * (calm ? 60 : 17));
    this.pitch += (this.pitchTo - this.pitch) * (1 - Math.exp(-dt * 7));
    if (Math.abs(this.pitch - this.pitchTo) > 0.002) moving = true;
    this.padMat.opacity = THREE.MathUtils.clamp((this.pitch - 1) / (GAP - 1), 0, 1);
    this.slots.forEach((s, i) => s.position.copy(this.spot(i)).setY(-0.497));

    const d = this.drag;
    for (const it of this.items) {
      const m = it.mesh;
      let slot = it.slot, y = 0;
      const held = d?.item === it;
      if (d?.mode === 'carry') {
        if (held) y = 0.6;
        else if (it.slot === d.over) slot = d.item.slot; // step aside to show the swap
      }
      const goal = held && d.at ? d.at.clone() : this.spot(slot);
      if (it.hop) {
        const before = it.hop;
        it.hop += dt * 2.1;
        if (it.hop >= 1) it.hop = 0;
        else if (it.hop > 0) y = Math.sin(it.hop * Math.PI) * 0.45;
        else if (before < 0 && it.hop === 0) it.hop = 0.001;
        moving = true;
      }
      const turning = held && (d.mode === 'roll' || d.mode === 'twist');
      if (!turning) {
        const left = m.quaternion.angleTo(quats[it.o]);
        if (left > 0.002) { m.quaternion.slerp(quats[it.o], ease); moving = true; } else m.quaternion.copy(quats[it.o]);
      }
      it.lift += (y - it.lift) * (it.hop > 0 ? 1 : ease);
      // Keep corners above the table while tipping.
      const e = new THREE.Matrix4().makeRotationFromQuaternion(m.quaternion).elements;
      const reach = (Math.abs(e[1]) + Math.abs(e[5]) + Math.abs(e[9])) / 2;
      m.position.x += (goal.x - m.position.x) * ease;
      m.position.z += (goal.z - m.position.z) * ease;
      m.position.y = it.lift + reach - 0.5;
      if (Math.abs(goal.x - m.position.x) + Math.abs(goal.z - m.position.z) + Math.abs(y - it.lift) > 0.002) moving = true;
      m.scale.setScalar(1 + Math.max(0, it.lift) * (held ? 0.1 : 0));
    }
    this.renderer.render(this.scene, this.camera);
    this.dirty = moving;
  }
}

// ---- sound: a dry wooden knock, and a small run of them for a win -----------
let audio;
export function knock(pitch = 1, delay = 0) {
  try {
    audio ??= new AudioContext();
    if (audio.state === 'suspended') audio.resume();
    const t = audio.currentTime + delay;
    const o = audio.createOscillator(), g = audio.createGain();
    o.type = 'triangle';
    o.frequency.setValueAtTime(620 * pitch, t);
    o.frequency.exponentialRampToValueAtTime(250 * pitch, t + 0.05);
    g.gain.setValueAtTime(0.22, t);
    g.gain.exponentialRampToValueAtTime(0.001, t + 0.09);
    o.connect(g).connect(audio.destination);
    o.start(t);
    o.stop(t + 0.1);
  } catch {}
}
