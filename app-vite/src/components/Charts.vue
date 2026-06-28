<script setup>
import { ref, reactive, onMounted, onUnmounted, nextTick } from 'vue'
import * as THREE from 'three'
import { loadAllCharts } from '../lib/data.js'
import { buildBarScene, disposeScene } from '../lib/threeScene.js'

const state = ref('loading') // loading | ready | error
const errorMsg = ref('')
const charts = ref([])
const tip = reactive({ show: false, x: 0, y: 0, text: '' })

const bgCanvas = ref(null)
const viewEls = []
const setViewEl = (i, el) => { viewEls[i] = el }

let renderer
let scenes = []
let frameId
const raycaster = new THREE.Raycaster()
const ndc = new THREE.Vector2()
let highlighted = null

function fmt(v) {
  return Number(v.toFixed(2)).toString()
}

function clearHighlight() {
  if (!highlighted) return
  highlighted.material.emissive
    .copy(highlighted.material.color)
    .multiplyScalar(0.06)
  highlighted = null
}

function initRenderer() {
  renderer = new THREE.WebGLRenderer({
    canvas: bgCanvas.value,
    alpha: true, // transparent → blends with the page background
    antialias: true,
  })
  renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2))
  renderer.setClearColor(0x000000, 0)
  resize()

  scenes = charts.value.map((c, i) => ({
    ...buildBarScene(c),
    el: viewEls[i],
    unit: c.unit,
    paused: false,
  }))

  animate()
}

function resize() {
  renderer.setSize(window.innerWidth, window.innerHeight, false)
}

// One renderer, many scissor regions: each chart is drawn into the screen
// rectangle of its placeholder <div>. This is the three.js "multiple scenes,
// one canvas" pattern — it scales to any number of charts with ONE WebGL
// context (the browser caps contexts at ~16).
function animate() {
  frameId = requestAnimationFrame(animate)
  const canvasH = renderer.domElement.clientHeight
  renderer.setScissorTest(true)

  for (const s of scenes) {
    if (!s.el) continue
    const r = s.el.getBoundingClientRect()
    if (r.bottom < 0 || r.top > window.innerHeight || r.width === 0) continue

    const bottom = canvasH - r.bottom
    renderer.setViewport(r.left, bottom, r.width, r.height)
    renderer.setScissor(r.left, bottom, r.width, r.height)

    s.camera.aspect = r.width / r.height
    s.camera.updateProjectionMatrix()
    if (!s.paused) s.group.rotation.y += 0.0035
    renderer.render(s.scene, s.camera)
  }
}

function onPointerMove(e) {
  if (!scenes.length) return

  let found = null
  for (const s of scenes) {
    if (!s.el) continue
    const r = s.el.getBoundingClientRect()
    if (e.clientX >= r.left && e.clientX <= r.right &&
        e.clientY >= r.top && e.clientY <= r.bottom) {
      found = { s, r }
      break
    }
  }

  for (const s of scenes) s.paused = false
  clearHighlight()

  if (!found) { tip.show = false; return }

  // Pause the hovered chart's spin so the value under the cursor holds still.
  found.s.paused = true
  ndc.x = ((e.clientX - found.r.left) / found.r.width) * 2 - 1
  ndc.y = -((e.clientY - found.r.top) / found.r.height) * 2 + 1
  raycaster.setFromCamera(ndc, found.s.camera)

  const hits = raycaster.intersectObjects(found.s.bars, false)
  if (hits.length) {
    const bar = hits[0].object
    bar.material.emissive.copy(bar.material.color).multiplyScalar(0.5)
    highlighted = bar
    tip.text = `${fmt(bar.userData.value)} ${found.s.unit}`.trim()
    tip.x = e.clientX
    tip.y = e.clientY
    tip.show = true
  } else {
    tip.show = false
  }
}

function onPointerLeave() {
  for (const s of scenes) s.paused = false
  clearHighlight()
  tip.show = false
}

onMounted(async () => {
  try {
    charts.value = await loadAllCharts()
    if (!charts.value.length) throw new Error('no data returned from any API')
    state.value = 'ready'
    await nextTick()
    initRenderer()
    window.addEventListener('resize', resize)
  } catch (e) {
    errorMsg.value = String(e)
    state.value = 'error'
  }
})

onUnmounted(() => {
  cancelAnimationFrame(frameId)
  window.removeEventListener('resize', resize)
  scenes.forEach(disposeScene)
  renderer?.dispose()
})
</script>

<template>
  <div class="charts">
    <p v-if="state === 'loading'" class="muted">Loading live data from 4 open APIs…</p>
    <p v-else-if="state === 'error'" class="muted error">Could not load data: {{ errorMsg }}</p>

    <template v-else>
      <canvas ref="bgCanvas" class="bg"></canvas>

      <div class="grid" @pointermove="onPointerMove" @pointerleave="onPointerLeave">
        <div v-for="(c, i) in charts" :key="c.id" class="cell">
          <div class="head">
            <span class="title">{{ c.title }}</span>
            <span v-if="c.unit" class="unit">{{ c.unit }}</span>
          </div>
          <div class="view" :ref="(el) => setViewEl(i, el)"></div>
          <span class="src">{{ c.source }}</span>
        </div>
      </div>

      <div v-show="tip.show" class="tip" :style="{ left: tip.x + 'px', top: tip.y + 'px' }">
        {{ tip.text }}
      </div>
    </template>
  </div>
</template>

<style scoped>
/* Transparent full-viewport canvas sitting behind the content, so every
   chart blends with whatever the page background is. */
.bg {
  position: fixed;
  inset: 0;
  width: 100vw;
  height: 100vh;
  z-index: -1;
  pointer-events: none;
}

.grid {
  display: grid;
  grid-template-columns: repeat(auto-fill, minmax(220px, 1fr));
  gap: 1.5rem 1rem;
}

/* Minimal: no cards, no borders — just a quiet label over the 3D area. */
.cell {
  display: flex;
  flex-direction: column;
}
.head {
  display: flex;
  align-items: baseline;
  justify-content: space-between;
  font-size: 0.75rem;
  letter-spacing: 0.02em;
}
.title {
  color: #444;
  text-transform: uppercase;
}
.unit {
  color: #aaa;
}
.view {
  height: 180px;
}
.src {
  font-size: 0.65rem;
  color: #c4c4c4;
}

.muted { color: #888; }
.error { color: #e03131; }

/* Tooltip: a faint, unobtrusive pill that follows the cursor. */
.tip {
  position: fixed;
  transform: translate(12px, -50%);
  pointer-events: none;
  padding: 2px 8px;
  font-size: 0.75rem;
  font-variant-numeric: tabular-nums;
  color: #222;
  background: rgba(255, 255, 255, 0.85);
  border: 1px solid rgba(0, 0, 0, 0.08);
  border-radius: 999px;
  backdrop-filter: blur(4px);
  white-space: nowrap;
}
</style>
