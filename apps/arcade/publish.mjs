// Puts dist/ live, after any game that runs its own Worker.
import { execFileSync } from 'node:child_process'
import { games } from './games.mjs'

const deploy = (cwd, ...args) => execFileSync('pnpm', ['exec', 'cf', 'deploy', ...args], { cwd, stdio: 'inherit' })
for (const game of games.filter((g) => g.server)) {
  console.log(`Publishing ${game.slug}`)
  deploy(game.dir)
}
deploy(new URL('.', import.meta.url), './dist')
