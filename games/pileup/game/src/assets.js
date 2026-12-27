// Fetches meshes and textures that sit beside the page.
const assets = {
  cars: null, bytes: 0, done: 0,
  async get(name) { const r = await fetch('assets/' + name); if (!r.ok) throw new Error(name + ' did not load'); const b = await r.blob(); this.done++; this.onstep && this.onstep(this.done / this.total); return b; },
  async img(name, opt = {}) { const b = await this.get(name); try { return await createImageBitmap(b, { premultiplyAlpha: 'default', colorSpaceConversion: 'none', ...opt }); } catch { return createImageBitmap(b); } },
  // cars.json: base64 (hosts serve it as plain data) of gzip of [u32 json length][json][vertex and index blocks].
  async load(quality) {
    const col = 14, nrm = 11; this.total = 2 + col + nrm + 3 + 3;
    const names = [...Array.from({ length: col }, (_, i) => `c${i}.webp`), ...Array.from({ length: nrm }, (_, i) => `n${i}.webp`)];
    const [bin, tiles, boom, blast, smoke, ...rest] = await Promise.all([this.get('cars.json'), this.img('cars.webp'), this.img('boom.webp'), this.img('blast.webp'), this.img('smoke.webp'), ...['sky0', 'sky1', 'sky2'].map(n => this.img(n + '.webp')), ...names.map(n => this.img(n))]);
    let buf = Uint8Array.from(atob(JSON.parse(await bin.text())), c => c.charCodeAt(0)).buffer; const head = new Uint8Array(buf, 0, 2); if (head[0] === 0x1f && head[1] === 0x8b) buf = await new Response(new Blob([buf]).stream().pipeThrough(new DecompressionStream('gzip'))).arrayBuffer();
    const n = new Uint32Array(buf, 0, 1)[0], meta = JSON.parse(new TextDecoder().decode(new Uint8Array(buf, 8, n))); this.cars = { meta, buf, base: 8 + n };
    Object.assign(this, { tiles, boom, blast, smoke, sky: rest.slice(0, 3), col: rest.slice(3, 3 + col), nrm: rest.slice(3 + col) });
  },
};
