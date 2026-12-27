// pnpm new-game <folder>: a game you can publish straight away, then change.
import fs from 'node:fs'

const slug = process.argv[2]
if (!/^[a-z0-9][a-z0-9-]*$/.test(slug ?? '')) {
  console.error('Give it a folder name in lowercase, like: pnpm new-game space-rocks')
  process.exit(1)
}
const dir = new URL(`../../games/${slug}/`, import.meta.url)
if (fs.existsSync(dir)) {
  console.error(`games/${slug} already exists.`)
  process.exit(1)
}

const title = slug.replace(/-/g, ' ').replace(/\b\w/g, (c) => c.toUpperCase())
const now = new Date()
const added = [now.getFullYear(), now.getMonth() + 1, now.getDate()].map((n) => String(n).padStart(2, '0')).join('-')
const json = (value) => JSON.stringify(value, null, 2) + '\n'

fs.mkdirSync(new URL('src/', dir), { recursive: true })
fs.writeFileSync(new URL('game.json', dir), json({ title, line: 'Say what you do in one sentence.', added }))
fs.writeFileSync(
  new URL('package.json', dir),
  json({
    name: `@games/${slug}`,
    version: '1.0.0',
    private: true,
    type: 'module',
    scripts: { build: `node -e "fs.cpSync('src','dist',{recursive:true})"` },
  }),
)
fs.writeFileSync(
  new URL('src/index.html', dir),
  `<!doctype html>
<html lang="en">
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1, viewport-fit=cover">
<title>${title}</title>
<style>html, body { margin: 0; height: 100%; background: #111; color: #fff; font: 700 20px system-ui; display: grid; place-items: center }</style>
<button onclick="this.textContent = ++this.value">Tap me</button>
</html>
`,
)
console.log(`Made games/${slug}. Edit src/index.html, then run: pnpm arcade`)
