// Inline the wasm and scripts into the page; meshes and textures are copied beside it.
import fs from 'fs';
fs.mkdirSync(new URL('../dist/', import.meta.url), { recursive: true });
const at = p => new URL(p, import.meta.url), read = p => fs.readFileSync(at(p), 'utf8');
const js = ['layout', 'sim', 'assets', 'hill', 'mesh', 'world', 'city', 'blocks', 'rooms', 'district', 'people', 'gpu', 'audio', 'input', 'levels', 'main'].map(n => `// ---- ${n}.js\n` + read(`src/${n}.js`)).join('\n');
const wgsl = Object.fromEntries(fs.readdirSync(at('src/wgsl')).filter(f => f.endsWith('.wgsl')).map(f => [f.slice(0, -5), read('src/wgsl/' + f)]));
const b64 = f => fs.readFileSync(at(f)).toString('base64');
fs.writeFileSync(at('../dist/index.html'), read('index.src.html').replace('/*SOURCE*/', () => `const WASM_B64="${b64('pileup.wasm')}", SOUND_B64="${b64('sounds.wasm')}";\nconst WGSL = ${JSON.stringify(wgsl).replace(/</g, "\\u003c")};\n${js}\nboot();`));
fs.cpSync(at('assets'), at('../dist/assets'), { recursive: true });
