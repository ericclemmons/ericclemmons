// Turns the struct layouts that Blood printed (src/wgsl/layout.wgsl) into word offsets for the JavaScript side: src/layout.js.
import fs from 'fs';
const at = p => new URL(p, import.meta.url), text = fs.readFileSync(at('src/wgsl/layout.wgsl'), 'utf8'), out = {}, camel = s => s.replace(/_(\w)/g, (_, c) => c.toUpperCase());
for (const [, size, name, body] of text.matchAll(/\/\/ abi: size=(\d+)[^\n]*\nstruct (\w+) \{\n([\s\S]*?)\n\};/g)) { const o = { words: size / 4 }; for (const [, field, off] of body.matchAll(/(\w+): [^\n]*\/\/ offset (\d+)/g)) o[camel(field)] = off / 4; out[name] = o; }
fs.writeFileSync(at('src/layout.js'), `// Made by layout.mjs from the structs in sim/. Word offsets (4 bytes each); \`words\` is the whole struct.\nconst LAYOUT = {\n${Object.entries(out).map(([k, o]) => `  ${k}: ${JSON.stringify(o).replace(/"(\w+)":/g, '$1: ').replace(/,/g, ', ')},`).join('\n')}\n};\n`);
