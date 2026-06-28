# I Built the Same App Twice to Race a Rust Bundler — Here's the Twist I Didn't See Coming

*What I thought was a build-speed experiment turned into a lesson about who "fast" is actually for.*

![Light trails — speed you can see, but going where?](https://images.unsplash.com/photo-1741096931391-54a1717b44e0?auto=format&fit=crop&w=1600&q=80)

<sub>Photo by [Egor Litvinov](https://unsplash.com/@litvinov) on [Unsplash](https://unsplash.com/photos/nighttime-traffic-light-trails-captured-with-long-exposure-6-QINjM3DSM).</sub>

**My belief:** a Rust bundler (Rspack) should beat Vite. **So I tested it** — same Vue app, built two ways, then grown into a real product. Here are the straight results.

---

### 30-second context

- **Bundler** — a tool that turns your many source files (components, `import`s, libraries) into a few optimized files a browser can load fast.
- **The Vue app** — a small dashboard: a counter, a debounced user-filter, and a *3D Charts* tab with **21 live WebGL charts** (three.js) pulled from free APIs.
- **Vite** — created by Evan You (Vue's creator) in 2020; uses esbuild (Go) + Rollup. Today's default build tool for Vue/React.
- **Rspack** — built by ByteDance and open-sourced in 2023; a **Rust** rewrite of webpack, made for speed. (I drove it via **Rsbuild**, its app-level toolchain — the Rust answer to Vite.)

---

### What I did

- **Two identical Vue apps**, byte-for-byte same `src/`. One built by **Vite** (Rollup/esbuild), one by **Rspack** (Rust).
- Grew it into a real app: **three.js + 21 live 3D charts** from 4 free no-key APIs (Open-Meteo, Frankfurter, USGS).
- Measured **cold build time** (5 runs, averaged) and **bundle output**.

---

### Result 1 — Build speed (21-chart app, avg of 5 cold builds)

```
Vite (Rollup/esbuild)   4,149 ms
Rspack (Rust)           1,474 ms   ← 2.8× faster
```

---

### Result 2 — Bundle output (same app, same code)

**Vite — one chunk:**
```
index.css       1.48 kB   gzip   0.68 kB
index.js      541.85 kB   gzip 146.73 kB   ⚠ ">500 kB" warning
```

**Rspack — auto-split into cacheable files:**
```
index.css       1.6 kB    gzip   0.75 kB
index.js       10.9 kB    gzip   4.6  kB   ← app code
lib-vue.js     60.7 kB    gzip  23.6  kB   ← Vue
602.js        488.4 kB    gzip 120.6  kB   ← three.js (own file)
Total         562.1 kB    gzip 149.9  kB
```

Same total size (~150 kB gzip — three.js dominates either way). Different **shape**: Rspack isolates three.js, so a code change only re-downloads the 4.6 kB app chunk.

---

### Result 3 — Making it fast for *users* (one line of code)

three.js loads only when you open the charts tab:

```js
const Charts = defineAsyncComponent(() => import('./components/Charts.vue'))
```

```
Initial JS (gzip)   before 146.7 kB  →  after 28.4 kB   (~5× smaller)
```

Both bundlers split it identically — because this is *my code*, not the bundler.

---

### The takeaway

```
Faster builds / CI      ✅  Rspack ~2.8×
Smaller bundle          ❌  tie (your deps decide, not the bundler)
Faster for users        ❌  identical — until I lazy-loaded (5× less JS)
```

**The bundler makes *you* fast. Your architecture makes *users* fast.**

---

### Bottom line

**Bundle size stays the same → your users get the exact same experience.** What changes is *your* side: **development and build times drop significantly** (~2.8× here, and more on big codebases + CI).

So:

- **Want faster builds & CI?** Switch to a Rust bundler — Rspack / Rsbuild.
- **Want a faster app for users?** The bundler won't do it. Instead:
  1. **Lazy-load** heavy code (`import()`) — cut my initial JS ~5×.
  2. **Drop what you don't need** — lighter libraries over heavy ones.
  3. **Compress (Brotli) + cache** with hashed chunks on a CDN.
  4. **Render strategy** — SSR/SSG for a faster first paint.

---

### Run it yourself

```bash
git clone https://github.com/rohanayush/rust-vs-vite-bundler
cd rust-vs-vite-bundler

# install both apps
cd app-vite   && npm install && cd ..
cd app-rspack && npm install && cd ..

# benchmark both bundlers (cold builds, averaged over 4 runs)
node bench.mjs 4

# or run either app and compare in the browser
cd app-vite   && npm run dev     # Vite
cd app-rspack && npm run dev     # Rspack
```

---

*Both apps, the benchmark, and the 21-chart dashboard live here:*
**[github.com/rohanayush/rust-vs-vite-bundler](https://github.com/rohanayush/rust-vs-vite-bundler)**
