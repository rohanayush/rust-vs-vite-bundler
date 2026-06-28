import { defineConfig } from 'vite'
import vue from '@vitejs/plugin-vue'

// Vite uses esbuild (Go) to transpile during dev, and Rollup (JS) to
// produce the optimized production bundle. We pin the output dir so the
// benchmark script can find it.
export default defineConfig({
  plugins: [vue()],
  build: {
    outDir: 'dist',
    // Emit a stats-friendly, reproducible build.
    reportCompressedSize: true,
  },
})
