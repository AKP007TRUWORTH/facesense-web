import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'

export default defineConfig({
  plugins: [react()],
  test: {
    environment: 'node',
  },
  optimizeDeps: {
    // vitallens.browser.js has a lazy require('node-fetch') that vite 6 tries
    // to resolve at pre-bundle time. Excluding it skips that step entirely —
    // the ESM import still works fine at runtime in the browser.
    exclude: ['vitallens'],
  },
  build: {
    rollupOptions: {
      // node-fetch is never actually called in browser context (vitallens uses
      // fetch natively), so mark it external so rollup never tries to bundle it.
      external: ['node-fetch'],
    },
  },
})
