// Inline the wasm and scripts into the page; meshes and textures are copied beside it.
import fs from 'fs';
fs.mkdirSync(new URL('../dist/', import.meta.url), { recursive: true });
const at = p => new URL(p, import.meta.url), read = p => fs.readFileSync(at(p), 'utf8');
const js = ['sim', 'assets', 'hill', 'mesh', 'world', 'city', 'blocks', 'rooms', 'district', 'people', 'glsl', 'gl', 'audio', 'input', 'levels', 'main'].map(n => `// ---- ${n}.js\n` + read(`src/${n}.js`)).join('\n');
const wasm = fs.readFileSync(at('pileup.wasm')).toString('base64');
fs.writeFileSync(at('../dist/index.html'), read('index.src.html').replace('/*SOURCE*/', () => `const WASM_B64="${wasm}";\n${js}\nboot();`));
fs.cpSync(at('assets'), at('../dist/assets'), { recursive: true });
