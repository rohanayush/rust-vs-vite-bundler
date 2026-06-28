

# I Built the Same App Twice to Race a Rust Bundler — Here's the Twist I Didn't See Coming

*What I thought was a build-speed experiment turned into a lesson about who "fast" is actually for.*

![Long-exposure light trails streaking through the dark — speed you can see, but going where?](https://images.unsplash.com/photo-1741096931391-54a1717b44e0?auto=format&fit=crop&w=1600&q=80)

<sub>Photo by [Egor Litvinov](https://unsplash.com/@litvinov) on [Unsplash](https://unsplash.com/photos/nighttime-traffic-light-trails-captured-with-long-exposure-6-QINjM3DSM) — free to use under the Unsplash License.</sub>

---

It started with a small itch.

Every frontend dev throws around the word **"bundling"** — Webpack this, Vite that, "just run the build." But I realized I couldn't explain, in plain words, what *actually* happens when my pile of `.vue` files becomes something a browser can run. And lately the internet has been loud about a new generation of **Rust-based bundlers** promising to be brutally fast.

So I did the only thing that ever really teaches me anything: I built it. Twice.

This is the story of that experiment — and the three plot twists that flipped what I thought I was measuring.

---

## The setup: one app, two engines

The rule I gave myself was simple, almost stubborn:

> **Same source code. Same framework. Change *only* the bundler.**

If the two apps differed in any other way, I'd be comparing noise. So I scaffolded **two identical Vue apps** in one folder:

- **`app-vite`** — built by **Vite** (which uses esbuild, written in Go, plus Rollup, written in JavaScript)
- **`app-rspack`** — built by **Rsbuild**, the app-level toolchain powered by **Rspack**, a bundler written in **Rust**

The `src/` folders were *byte-for-byte identical*. The only differences were the config files and `package.json`. (Quick aside on why Vue and not Angular: Angular is welded to its own builder and won't let you swap the bundler underneath it cleanly. Vue and React are bundler-agnostic — exactly what a fair fight needs.)

First, I made sure I actually understood the thing I was racing. A bundler, stripped to its essence, does five jobs:

1. **Resolves the module graph** — starts at `main.js`, follows every `import`, maps every file the app touches (including the ones hiding in `node_modules`).
2. **Transforms** — compiles `.vue` files into JavaScript, strips TypeScript, down-levels modern syntax.
3. **Bundles & splits** — concatenates hundreds of modules into a handful of `.js` chunks instead of hundreds of network requests.
4. **Optimizes** — tree-shakes unused code, minifies, content-hashes filenames for caching.
5. **Emits** — spits out a `dist/` folder of static files any server can host.

"A bundled app" is just *your many readable source files, compiled and squeezed into a few cache-friendly files the browser can load fast.* That's it. That's the magic.

Now — which engine does it faster?

---

## Round 1: the Rust bundler wins, and it isn't close

I wrote a tiny benchmark script that wipes every cache and times a cold production build, five times each, and averages. No cherry-picking a lucky run.

For the first version — a toy app, just a counter and a debounced filter — here's what came back:

```
Bundler                 |  Avg cold build
------------------------+-----------------
Vite (Rollup/esbuild)   |  2,984 ms
Rspack (Rust)           |  1,276 ms   ← 2.3× faster
```

**2.3× faster.** The Rust bundler didn't just win — it won calmly, with almost no variance between runs.

I sat back, satisfied. Rust is fast. Headline confirmed. Article basically writes itself.

And then I opened both apps in the browser, side by side, to admire my work.

---

## Twist #1: the two apps were completely, perfectly… identical

Of course they were.

I stared at two browser windows showing the *exact same counter*, behaving the *exact same way*, and the obvious truth landed on me like a bucket of water:

> **The bundler changes nothing about what the user sees.**

Same pixels. Same clicks. Same everything. If I'd shipped either one to a user, they could never tell which bundler built it. The 2.3× speedup I was so proud of lived entirely in **my terminal** — in *my* build time — not in anyone's browser.

That reframed the whole experiment. The difference between these two apps wasn't visible in the *app* at all. It was visible in exactly two places:

- **The terminal** (build speed)
- **The Network tab** (how the code is chopped into files)

So I went looking in the Network tab. And to see anything interesting there, I needed to make the app *heavy* — like a real one.

---

## Twist #2: I added three.js, and the "tie" broke open

Real apps don't stay toys. They pick up a charting library, a map, a date picker, a 3D engine — and suddenly your bundle isn't 60 kB, it's half a megabyte.

So I added the heaviest realistic dependency I could justify: **three.js** (~600 kB), and used it to render live **3D bar charts** fed by the **Open-Meteo** weather API (free, no API key, loads of data). Six charts, spinning in WebGL.

I rebuilt. The total bundle size? Basically a **tie** — three.js dominates the bytes no matter who bundles it (~146 kB gzipped either way). The bundler can't shrink a 600 kB dependency.

But the *shape* of the output? Wildly different — and **this** is where it got interesting:

**Vite** packed everything into **one 536 kB chunk** and literally printed a warning:
```
(!) Some chunks are larger than 500 kB after minification.
```

**Rspack** quietly split three.js into **its own separate, content-hashed file**, leaving my app code in a tiny chunk of its own.

Why does that matter? **Caching.** With Vite's single blob, if I change one line of my app, returning visitors re-download the *entire* 536 kB — three.js and all. With Rspack's split, they re-download only the tiny app chunk; the giant three.js file stays cached in their browser from last time.

Two bundlers, same input, same total size — but a meaningfully different experience for a returning user, purely from **default chunking strategy**.

The Network tab had finally given me my difference. And I got greedy.

---

## Twist #3: 21 charts, and a wall called "WebGL context limit"

Six charts felt thin. I wanted a *dashboard*. So I decided to add **15 more charts** — pulling from four totally different keyless APIs to make it feel like a real product:

- **Open-Meteo Forecast** — temperature, humidity, wind, pressure… (6)
- **Open-Meteo Air Quality** — PM2.5, ozone, CO, NO₂, UV index… (8)
- **Open-Meteo Marine** — wave height, swell, wave period (3)
- **Frankfurter** — 120 days of EUR→USD/GBP/JPY exchange rates (3)
- **USGS** — the magnitude of every earthquake on Earth in the last 24 hours (1)

**21 live charts.** I also wanted hover-to-read-the-value tooltips, and a minimal look — transparent canvas, no borders, charts that just *blend into the page*.

And then I hit a wall I'd never thought about.

> **A browser only allows about 16 live WebGL contexts at once.**

My naive design — one renderer per chart — meant **21 WebGL contexts**. Past the 16th, the browser silently kills the oldest ones, and charts start going **blank**. My beautiful dashboard was eating itself.

This is the kind of problem that *only* appears when an app gets real. The fix was an architectural one straight out of the three.js playbook: **a single shared renderer** that draws all 21 charts into one canvas, slicing it into rectangles with the *scissor/viewport* technique. One context. Unlimited charts.

It worked. Twenty-one charts, one WebGL context, smooth hover tooltips, blending quietly into the background. (And yes — I re-ran the benchmark. Even with all that weight, Rspack still built **~2.8× faster** than Vite, rock-steady run to run.)

But by now the *real* question had fully formed in my head, and it wasn't about bundlers anymore.

---

## The realization: "faster" was three different words wearing one coat

I'd been chasing "faster" for the whole experiment. And somewhere around chart #19, I realized I'd been conflating three completely separate things:

```
When I say "faster," I mean…          |  Does the Rust bundler help?
--------------------------------------+------------------------------------
My builds / CI / deploys              |  ✅  Yes — ~2.8×
My dev loop (server start + reload)   |  ✅  Modest now, more as it grows
My users' load time & runtime         |  ❌  No — basically identical
```

That last row is the one that humbles you. The Rust bundler made *my* life faster — faster builds, snappier dev. But it shipped the **same bytes**, running the **same JavaScript**, at the **same runtime speed**, to the **same users**.

> The bundler decides how fast *I* build. My **architecture** decides how fast *users* load.

Which left one honest question hanging: if the bundler can't make the app faster for users… **what can?**

---

## So how *do* you make it fast for the user?

Here's the good news: a *lot*. The app's user-facing speed was never fixed — I just hadn't touched the levers that control it. Ranked by impact for my app:

1. **Lazy-load the heavy stuff** ← the big one
2. **Don't ship what you don't need** — if I only needed 2D charts, swapping three.js (~600 kB) for a ~30 kB library deletes the problem entirely
3. **Compress** (Brotli) and **cache** aggressively (hashed chunks + a CDN)
4. **Render strategy** — SSR/SSG for a faster first paint

So I did #1, live, to prove it.

The insight: **three.js is only needed when someone opens the charts tab.** Why force the counter page to download 600 kB of 3D engine it may never use? In Vue, the fix is almost insultingly small:

```js
// Before: three.js is welded into the main bundle
import Charts from './components/Charts.vue'

// After: three.js loads ONLY when the charts tab is opened
const Charts = defineAsyncComponent(() => import('./components/Charts.vue'))
```

That single `import()` tells the bundler: *split this into its own chunk and fetch it on demand.* I rebuilt and checked the initial download:

```
                      |  Initial JS (gzipped)
----------------------+----------------------
Before lazy-loading   |  146.7 kB
After  lazy-loading   |   28.4 kB   ← ~5× smaller
```

**~5× less JavaScript before the user can interact.** The 120 kB of three.js now downloads only for visitors who actually open the dashboard.

And the punchline that ties the whole story together? **Both bundlers split it identically.** Because this wasn't a bundler feature — it was *my code's* `import()`. The bundler choice never changed. My architecture did.

---

## What I actually walked away with

I started this wanting to know "which bundler is faster." I ended it understanding that I'd been asking a question with three different answers:

- **Rust bundlers are genuinely, measurably faster to build with** — ~2.3–2.8× here, and the gap only widens on big codebases and CI. If your team deploys constantly, that's real time and real money.
- **But a faster bundler does not make a faster app.** Same bytes, same runtime, same user experience. Build speed and user speed are different sports.
- **User speed is yours to control** — through code-splitting, lighter dependencies, compression, caching, and render strategy. One `import()` cut my initial load 5×.

Two identical apps. One Rust bundler. Half a megabyte of charts. A WebGL wall. And the quiet lesson underneath all of it:

> **Tools make *you* fast. Architecture makes your *users* fast. Don't confuse the two.**

If you take one thing from this: next time something feels slow for your users, don't go shopping for a new bundler. Open the Network tab, find the heaviest thing loading before first interaction, and ask — *does this need to load right now?*

Usually, it doesn't.

---

*Both apps — the Vite build, the Rspack build, the 21-chart dashboard, and the benchmark script — live in a single folder. Same source, two engines, and a README documenting every number above. Go build it twice. It's the only thing that ever really teaches me anything.*
