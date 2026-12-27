import { defineConfig } from 'cf/config'

// Read by `cf deploy ./dist`, which uploads the folder that build.mjs makes.
export default defineConfig({
  worker: {
    name: 'arcade',
    compatibilityDate: '2025-12-19',
    assets: { notFoundHandling: '404-page' },
    domains: ['arcade.ericclemmons.com'],
    workersDev: true,
    previewUrls: true,
  },
})
