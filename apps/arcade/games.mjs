// Every folder in /games that has a game.json.
import fs from 'node:fs'

const root = new URL('../../games/', import.meta.url)

export const games = fs
  .readdirSync(root, { withFileTypes: true })
  .filter((d) => d.isDirectory() && fs.existsSync(new URL(`${d.name}/game.json`, root)))
  .map(({ name: slug }) => {
    const dir = new URL(`${slug}/`, root)
    // A game with its own Cloudflare config is its own Worker, on a route at /<folder>/.
    const server = fs.existsSync(new URL('cloudflare.config.ts', dir))
    return { slug, dir, server, ...JSON.parse(fs.readFileSync(new URL('game.json', dir), 'utf8')) }
  })
