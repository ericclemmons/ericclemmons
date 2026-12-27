import { defineConfig, exports, triggers } from 'cf/config'

// Runs in front of the arcade for this one path.
export default defineConfig({
  worker: {
    name: 'quarter-turn',
    compatibilityDate: '2026-12-01',
    entrypoint: 'src/worker.js',
    workersDev: false,
    triggers: [
      triggers.fetch({ pattern: 'arcade.ericclemmons.com/quarter-turn/*', zone: 'ericclemmons.com' }),
    ],
    assets: {
      basePath: '/quarter-turn',
      notFoundHandling: 'single-page-application',
      runWorkerFirst: ['/quarter-turn/api/*'],
    },
    exports: {
      // One per game room.
      Room: exports.durableObject({ storage: 'sqlite' }),
    },
  },
})
