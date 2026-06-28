// Tiny benchmark: runs each app's production build N times from a clean
// state and reports build time + total bundle size. No deps, just Node.
//
//   node bench.mjs            # 3 runs each (default)
//   node bench.mjs 5          # 5 runs each
//
import { execSync } from 'node:child_process'
import { rmSync, readdirSync, statSync, existsSync } from 'node:fs'
import { join } from 'node:path'

const RUNS = Number(process.argv[2]) || 3

const APPS = [
  { name: 'app-vite', label: 'Vite (Rollup/esbuild)' },
  { name: 'app-rspack', label: 'Rsbuild (Rspack/Rust)' },
]

function dirSize(dir) {
  let total = 0
  for (const entry of readdirSync(dir)) {
    const p = join(dir, entry)
    const s = statSync(p)
    total += s.isDirectory() ? dirSize(p) : s.size
  }
  return total
}

function clean(appDir) {
  // Remove output + any incremental build cache so every run is cold.
  for (const p of ['dist', 'node_modules/.cache', 'node_modules/.rspack']) {
    rmSync(join(appDir, p), { recursive: true, force: true })
  }
}

function ms(n) {
  return `${n.toFixed(0)} ms`
}

const results = []

for (const app of APPS) {
  const appDir = join(process.cwd(), app.name)
  if (!existsSync(join(appDir, 'node_modules'))) {
    console.error(`! ${app.name}: run "npm install" in it first. Skipping.`)
    continue
  }

  const times = []
  let sizeBytes = 0

  for (let i = 0; i < RUNS; i++) {
    clean(appDir)
    const start = performance.now()
    execSync('npm run build', { cwd: appDir, stdio: 'ignore' })
    times.push(performance.now() - start)
    sizeBytes = dirSize(join(appDir, 'dist'))
  }

  const min = Math.min(...times)
  const avg = times.reduce((a, b) => a + b, 0) / times.length
  results.push({ label: app.label, min, avg, kb: sizeBytes / 1024 })
  console.log(
    `${app.label.padEnd(24)} avg ${ms(avg).padStart(8)}  min ${ms(min).padStart(8)}  dist ${(sizeBytes / 1024).toFixed(1)} kB`
  )
}

if (results.length === 2) {
  const [a, b] = results
  const faster = a.avg < b.avg ? a : b
  const slower = a.avg < b.avg ? b : a
  const x = (slower.avg / faster.avg).toFixed(1)
  console.log(`\n→ ${faster.label} was ${x}x faster on average (cold builds, ${RUNS} runs).`)
}
