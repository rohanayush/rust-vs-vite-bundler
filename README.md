# Understanding Frontend Bundling — Vue with Vite vs Rspack

A hands-on experiment to understand **how a web app gets bundled** and **what changes when you swap the bundler** — specifically when you move from a Go/JS-based bundler (Vite) to a **Rust-based one (Rspack)**.

Both apps in this repo are **the exact same Vue source code**. The *only* thing that differs is the build tool. That makes the bundler the single variable in the comparison.

The app is deliberately built in two "weights" so you can see how the
comparison shifts as a toy grows into a real product:

- a **light** part: a counter + a debounced user filter (`lodash-es`), and
- a **heavy** part: a **3D charts** view that pulls live data from **four
  free, no-key APIs** and renders **21 WebGL bar charts** with **three.js**
  (~600 kB) — a realistic stand-in for the heavy dependency a production app
  inevitably picks up (charts, maps, 3D, editors, etc.). Hover any chart to
  read the value under the cursor; the charts are intentionally chrome-less
  and render on a transparent canvas so they blend into the page.

The four data sources (all keyless):

| Source | Charts | Data |
|---|---|---|
| Open-Meteo · Forecast | 6 | temp, humidity, wind, precip, pressure, cloud |
| Open-Meteo · Air Quality | 8 | PM10, PM2.5, CO, NO₂, SO₂, O₃, dust, UV |
| Open-Meteo · Marine | 3 | wave height, wave period, swell height |
| Frankfurter · FX | 3 | EUR→USD, EUR→GBP, EUR→JPY (120 days) |
| USGS · Seismic | 1 | magnitudes of every quake in the past 24h |

### One WebGL context, not 21

A browser only allows ~16 live WebGL contexts, so "one `<canvas>`/renderer per
chart" breaks past ~16 charts (older ones go blank). Instead the grid uses a
**single shared `WebGLRenderer`** that draws each chart into its own screen
rectangle via the **scissor/viewport** technique
([three.js multiple-scenes pattern](https://threejs.org/manual/#en/multiple-scenes)).
See [app-vite/src/components/Charts.vue](app-vite/src/components/Charts.vue)
and [app-vite/src/lib/threeScene.js](app-vite/src/lib/threeScene.js). This is
the kind of architectural decision that only shows up once an app gets real.

```
understanding-frontend/
├── app-vite/      # Vue app, built by Vite   (esbuild + Rollup)
│   └── src/
│       ├── components/  Counter, UserList, Charts (single shared three.js renderer)
│       └── lib/         data.js (4 no-key APIs) + threeScene.js (bar builder)
├── app-rspack/    # Vue app, built by Rsbuild (Rspack, Rust) — identical src/
├── bench.mjs      # cold-build benchmark (build time + bundle size)
└── README.md
```

> The `src/` folders of both apps are byte-for-byte identical. Only the
> config (`vite.config.js` vs `rsbuild.config.js`), the `index.html`
> template, and `package.json` differ.

---

## Part 1 — How does a web app "work when bundled"?

When you write a modern frontend app (Vue, React, Angular, or plain modern JS) you write **many small files**: components, composables, helpers, CSS, and `import`s from `node_modules`. The browser can't efficiently load hundreds of separate ES modules over the network, and it doesn't understand `.vue` files, JSX, or TypeScript at all.

A **bundler** is the tool that bridges that gap. It does roughly five jobs:

1. **Resolve the module graph.** Start at an entry point (`src/main.js`),
   follow every `import`, and build a graph of every file the app needs —
   including `vue` and `lodash-es` pulled from `node_modules`.

   ```
   main.js → App.vue → Counter.vue
                    → UserList.vue → lodash-es (debounce)
                    → composables/useNow.js
            → vue (runtime)
   ```
   In our build this graph is **656 modules**.

2. **Transform** each file into something the browser understands.
   `.vue` single-file components are compiled into JS render functions,
   TypeScript/JSX is stripped to JS, modern syntax may be down-leveled.
   *This is the step where the Rust vs JS difference shows up most.*

3. **Bundle & split.** Concatenate modules into a small number of `.js`
   files ("chunks") instead of hundreds of HTTP requests. Often the
   framework/vendor code is split into its own chunk (it changes rarely,
   so the browser can cache it across deploys).

4. **Optimize.** **Tree-shaking** drops code you never use (we import only
   `debounce` from `lodash-es`, so the other ~600 lodash functions never
   reach the bundle). Then minification renames variables and removes
   whitespace; assets get content-hashed filenames (`index-CX8WGGDv.js`)
   for long-term caching.

5. **Emit** the final `dist/` folder: an `index.html` that points at the
   hashed JS/CSS — a fully static site you can host anywhere.

So "a bundled app" is just: **your many source files, compiled and squeezed into a handful of cache-friendly static files the browser can load fast.**

### Dev mode is a different story

In **production** every bundler bundles. In **development** they differ:

- **Vite** does *not* bundle in dev. It serves your source as native ES
  modules and only transforms files the browser asks for (using **esbuild**,
  written in Go). This is why Vite dev startup is near-instant.
- **Rspack/Rsbuild** *does* bundle in dev too, but the bundler is written
  in **Rust**, so it's fast enough that bundling-in-dev isn't a problem.
  It also gives more production-accurate dev behavior.

### Why Angular isn't in this comparison

Angular is tied to its own builder (the Angular CLI, now esbuild-based) and
doesn't let you cleanly swap the underlying bundler. Vue and React are
**bundler-agnostic**, so the same app can be driven by Vite, Rspack,
Rolldown, Farm, webpack, etc. — which is exactly what a bundler comparison
needs. That's why this experiment uses Vue.

---

## Part 2 — The two bundlers

| | **Vite** (`app-vite`) | **Rspack** via Rsbuild (`app-rspack`) |
|---|---|---|
| Core written in | esbuild (**Go**) + Rollup (**JS**) | **Rust** |
| Dev server | unbundled native ESM | bundled (Rust, fast) |
| Prod bundler | Rollup | Rspack |
| App-level tool | Vite | Rsbuild |
| Config file | `vite.config.js` | `rsbuild.config.js` |
| Webpack-compatible | no | yes (drop-in-ish) |

**Why "Rsbuild" and not raw Rspack?** Rspack is the low-level bundler
engine (the Rust webpack alternative). **Rsbuild** is the batteries-included
app tool built *on top of* Rspack — exactly the relationship **Vite** has to
**Rollup**. Comparing Vite to Rsbuild is the fair, apples-to-apples
comparison (tool-vs-tool), rather than comparing a finished tool to a raw
engine. The Rust work is all done by Rspack underneath.

---

## Part 3 — Results

Measured on this machine with `node bench.mjs 4` (4 cold builds each — `dist/`
and build caches wiped before every run). Numbers will vary by machine;
**re-run it yourself** to get your own. Two scenarios are reported:

- **Light app** — counter + `lodash-es` only (a toy).
- **Production-ish app** — the same app **plus three.js + 6 WebGL charts**
  fed by the Open-Meteo API. This is the scenario you asked about: what
  happens once the app picks up a heavyweight dependency.

### Build speed (production, cold)

| Scenario | Vite (Rollup/esbuild) | Rsbuild (Rspack/Rust) | Rust speedup |
|---|---|---|---|
| Light app | 2984 ms | 1276 ms | **2.3× faster** |
| + three.js, 21 charts | 3815 ms | 1627 ms | **2.3× faster** |

Adding three.js + 21 charts made Vite's build ~28% slower and Rspack's ~28%
slower too — and the **Rust bundler stays ~2.3× ahead**. On a real codebase
with many such dependencies and on CI (where every build is cold), that
multiplier is the difference between a 30s and a 70s build.

### Bundle output — the heavy dependency is where it gets interesting

**Light app:** total shipped size is a near-tie (~66 kB raw / ~26 kB gzip)
for both tools. The bundler doesn't change *how big* a small app is — your
dependencies do. The only visible difference is chunking: Rsbuild splits the
Vue runtime into its own `lib-vue` chunk by default; Vite ships one combined
chunk until you configure `manualChunks`.

**Production-ish app (+ three.js, 21 charts):** the chunking *strategy* now
matters a lot.

**Vite** — everything in ONE 542 kB chunk, plus a warning:
```
dist/assets/index-*.css     1.48 kB │ gzip:   0.68 kB
dist/assets/index-*.js    541.85 kB │ gzip: 146.73 kB   ← Vue + three.js + app, all together
(!) Some chunks are larger than 500 kB after minification. Consider code-splitting…
```

**Rsbuild/Rspack** — three.js auto-split into its own cacheable chunk:
```
dist/static/css/index-*.css     1.6  kB │ gzip:   0.75 kB
dist/static/js/index-*.js      10.9  kB │ gzip:   4.60 kB   ← your app code
dist/static/js/lib-vue-*.js    60.7  kB │ gzip:  23.60 kB   ← Vue framework
dist/static/js/602-*.js       488.4  kB │ gzip: 120.60 kB   ← three.js (its own file)
```

Total bytes are again similar (~525–545 kB raw, ~145 kB gzip — **three.js is
~95% of it**). But the *shape* differs in a way that matters in production:

- Vite ships **one big file**: change one line of your app and returning
  visitors re-download the **whole 542 kB**, three.js included.
- Rspack ships **three.js as a separate, content-hashed file**: ship a new
  app version and visitors only re-fetch the **~11 kB app chunk** — the
  488 kB three.js chunk stays cached. Far better repeat-visit performance,
  out of the box.

(Vite can match this with `build.rollupOptions.output.manualChunks`, and you
*should* configure it for any real app — but the point is the **default**
behavior diverges exactly when the app gets heavy.)

### Takeaways

- **Build speed**: clear, consistent win for the **Rust** bundler (~2.3×),
  and it holds as the app grows. This compounds hardest on CI and on big
  monorepos.
- **Total output size**: mostly a tie — driven by *your dependencies*
  (three.js dwarfs everything), not by the choice of bundler. Both tree-shake
  and minify comparably.
- **Chunking defaults**: the real production difference. Rspack splits heavy
  vendors into separately-cacheable files by default; Vite needs config to do
  the same once you cross ~500 kB.
- **Dev experience**: Vite wins cold-start on tiny apps (it doesn't bundle in
  dev); Rspack scales better as the module graph grows because its Rust core
  keeps bundling fast.
- **For a production app**: the bundler choice mainly buys you **faster
  builds** and **smarter default chunking** — it won't shrink a 600 kB
  dependency. To actually ship less three.js you'd reach for code-splitting
  (lazy-load the charts route via dynamic `import()`), which both tools
  support equally.

---

## Part 4 — Run it yourself

Requires Node 18+ (tested on Node 24).

```bash
# install both apps
cd app-vite   && npm install && cd ..
cd app-rspack && npm install && cd ..

# dev servers (open the printed URL)
cd app-vite   && npm run dev      # Vite
cd app-rspack && npm run dev      # Rsbuild/Rspack

# production builds → each app's dist/
cd app-vite   && npm run build
cd app-rspack && npm run build

# benchmark both (cold builds, default 3 runs; pass a number for more)
node bench.mjs 4
```

### Things to try to deepen the experiment

- **Lazy-load the charts route** with a dynamic `import()` so three.js lands
  in an on-demand chunk that only downloads when you open the 3D Charts tab.
  Re-run the build and watch the initial bundle shrink back to ~26 kB gzip —
  the single most effective production fix, and both tools support it.
- Configure `build.rollupOptions.output.manualChunks` in `vite.config.js` to
  split three.js into its own file, matching Rspack's default — then compare.
- Add `import _ from 'lodash-es'` (default/namespace import) in one app and
  see tree-shaking break — the bundle balloons. A great way to *see*
  tree-shaking working.
- Add a third app using **Rolldown** (`rolldown-vite`) or **Farm** — both
  Rust — and extend the table to a three-way shootout.
- Inspect the `dist/` files directly to see minified, bundled output vs your
  readable source.
