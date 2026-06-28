![Light trails — speed you can see, but going where?](https://images.unsplash.com/photo-1741096931391-54a1717b44e0?auto=format&fit=crop&w=1600&q=80)

<sub>Photo by [Egor Litvinov](https://unsplash.com/@litvinov) on [Unsplash](https://unsplash.com/photos/nighttime-traffic-light-trails-captured-with-long-exposure-6-QINjM3DSM).</sub>

# Does a Rust Bundler Make Your App Faster? I Built the Same App Twice to Find Out.

**My belief:** a Rust bundler (Rspack) should beat Vite. **So I tested it** — same Vue app, built two ways, then grown into a real product. Here are the straight results.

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

*Two apps, one Rust bundler, 21 charts, full benchmark — all in one repo.*
