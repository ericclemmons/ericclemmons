import { defineConfig, exports, triggers } from 'cf/config'

// Runs in front of the arcade for this one path.
export default defineConfig({
  worker: {
    name: 'uzzly',
    compatibilityDate: '2026-12-01',
    entrypoint: 'src/worker.js',
    workersDev: false,
    triggers: [
      triggers.fetch({ pattern: 'arcade.ericclemmons.com/uzzly/*', zone: 'ericclemmons.com' }),
    ],
    assets: {
      basePath: '/uzzly',
      notFoundHandling: 'single-page-application',
      runWorkerFirst: ['/uzzly/api/*'],
    },
    exports: {
      // One per game room.
      Room: exports.durableObject({ storage: 'sqlite' }),
    },
  },
})
