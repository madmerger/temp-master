import { defineConfig } from '@playwright/test'

const baseURL = 'http://127.0.0.1:4174'
const outDir = '../dist-e2e'

export default defineConfig({
  testDir: './e2e',
  use: { baseURL, trace: 'retain-on-failure' },
  webServer: {
    command: `npm run build -- --outDir ${outDir} && npm run preview -- --outDir ${outDir} --host 127.0.0.1 --port 4174 --strictPort`,
    env: { VITE_API_URL: '/' },
    url: baseURL,
  },
})
