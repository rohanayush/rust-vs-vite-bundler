import { defineConfig } from '@rsbuild/core'
import { pluginVue } from '@rsbuild/plugin-vue'

// Rsbuild is the app-level build tool powered by Rspack (Rust) —
// the same relationship Vite has to Rollup. Both dev and production
// builds are done by the Rust core; there is no separate JS bundler.
export default defineConfig({
  plugins: [pluginVue()],
  source: {
    entry: { index: './src/main.js' },
  },
  html: {
    template: './index.html',
  },
  output: {
    distPath: { root: 'dist' },
  },
})
