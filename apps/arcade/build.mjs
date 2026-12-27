// Builds every game in /games, copies each to dist/<folder>/, and writes the page that lists them.
import { execFileSync } from 'node:child_process'
import fs from 'node:fs'

const games = new URL('../../games/', import.meta.url)
const dist = new URL('dist/', import.meta.url)
const origin = process.env.ARCADE_ORIGIN ?? 'https://arcade.ericclemmons.workers.dev'

const esc = (s = '') =>
  String(s).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c])

const preview = ({ title, line, path, image }) => `<meta property="og:title" content="${esc(title)}">
<meta property="og:description" content="${esc(line)}">
<meta property="og:url" content="${origin}${path}">
${image ? `<meta property="og:image" content="${origin}${image}">\n` : ''}<meta name="twitter:card" content="summary_large_image">`

fs.rmSync(dist, { recursive: true, force: true })
fs.mkdirSync(new URL('art/', dist), { recursive: true })
fs.cpSync(new URL('public/', import.meta.url), dist, { recursive: true })

const list = []
for (const { name: slug } of fs.readdirSync(games, { withFileTypes: true }).filter((d) => d.isDirectory())) {
  const dir = new URL(`${slug}/`, games)
  const file = new URL('game.json', dir)
  if (!fs.existsSync(file)) continue
  const game = { slug, ...JSON.parse(fs.readFileSync(file, 'utf8')) }
  if (!game.title || !game.line) throw new Error(`games/${slug}/game.json needs a title and a line`)

  const art = (key) => {
    if (!game[key]) return undefined
    const to = `art/${slug}-${game[key].split('/').pop()}`
    fs.copyFileSync(new URL(game[key], dir), new URL(to, dist))
    return '/' + to
  }
  game.poster = art('poster')
  game.clip = art('clip')
  game.href = game.url ?? `/${slug}/`

  if (!game.url) {
    console.log(`Building ${slug}`)
    execFileSync('pnpm', ['run', 'build'], { cwd: dir, stdio: 'inherit' })
    const page = new URL('dist/index.html', dir)
    if (!fs.existsSync(page)) throw new Error(`games/${slug} did not build a dist/index.html`)
    fs.cpSync(new URL('dist/', dir), new URL(`${slug}/`, dist), { recursive: true })
    const html = fs.readFileSync(page, 'utf8')
    const tags = preview({ title: game.title, line: game.line, path: game.href, image: game.poster })
    const at = html.search(/<title/i)
    fs.writeFileSync(
      new URL(`${slug}/index.html`, dist),
      html.includes('og:title') || at < 0 ? html : html.slice(0, at) + tags + '\n' + html.slice(at),
    )
  }
  if (!game.hidden) list.push(game)
}
list.sort((a, b) => String(b.added).localeCompare(String(a.added)))

const css = (value) => (/^#[0-9a-f]{3,8}$/i.test(value ?? '') ? value : undefined)
const screen = (g) => {
  const style = Object.entries({ bg: g.background, ink: g.ink, btn: g.button, 'btn-ink': g.buttonInk })
    .filter(([, v]) => css(v))
    .map(([k, v]) => `--${k}:${v}`)
    .join(';')
  const art = g.clip
    ? `<video src="${g.clip}"${g.poster ? ` poster="${g.poster}"` : ''} muted loop playsinline preload="metadata"></video>`
    : g.poster
      ? `<img src="${g.poster}" alt="" loading="lazy">`
      : ''
  return `<section id="${g.slug}" style="${style}" aria-labelledby="${g.slug}-name">
  <a class="art" href="${esc(g.href)}" tabindex="-1" aria-hidden="true">${art}</a>
  <div class="text">
    <h2 id="${g.slug}-name">${esc(g.title)}</h2>
    <p>${esc(g.line)}</p>
    <a class="play" href="${esc(g.href)}" aria-label="Play ${esc(g.title)}">Play</a>
  </div>
</section>`
}

const html = fs
  .readFileSync(new URL('index.html', import.meta.url), 'utf8')
  .replace(
    '<!--PREVIEW-->',
    preview({ title: "Eric's arcade", line: 'Small games by Eric Clemmons. Scroll to find one, tap to play.', path: '/', image: list.find((g) => g.poster)?.poster }),
  )
  .replace('<!--GAMES-->', () => list.map(screen).join('\n'))
fs.writeFileSync(new URL('index.html', dist), html)
fs.writeFileSync(
  new URL('404.html', dist),
  '<!doctype html><meta charset="utf-8"><meta name="viewport" content="width=device-width"><title>Not here</title><style>body{font:18px system-ui;padding:15vh 24px;background:#1b1c1e;color:#fff}a{color:#ffd23d}</style><p>There is no game at this address. <a href="/">See all the games</a></p>',
)
console.log(`${list.length} games in the arcade: ${list.map((g) => g.title).join(', ')}`)
