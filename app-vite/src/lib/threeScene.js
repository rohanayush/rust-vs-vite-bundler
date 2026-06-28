import * as THREE from 'three'

// Build one chart's scene as a row of 3D bars. No renderer here — a single
// shared WebGLRenderer (in Charts.vue) draws every scene into its own slice
// of one canvas, so the number of charts isn't capped by the browser's
// WebGL-context limit.
export function buildBarScene({ values, color }) {
  const scene = new THREE.Scene()

  const camera = new THREE.PerspectiveCamera(45, 1, 0.1, 100)
  camera.position.set(0, 6, 17)
  camera.lookAt(0, 1.2, 0)

  // Soft, low-contrast lighting so the bars sit quietly on the page.
  scene.add(new THREE.AmbientLight(0xffffff, 0.9))
  const dir = new THREE.DirectionalLight(0xffffff, 0.6)
  dir.position.set(4, 9, 6)
  scene.add(dir)

  const group = new THREE.Group()
  const bars = []
  const min = Math.min(...values)
  const max = Math.max(...values)
  const span = max - min || 1
  const n = values.length
  const spacing = 12 / n
  const base = new THREE.Color(color)

  const geom = new THREE.BoxGeometry(spacing * 0.62, 1, 0.5)
  values.forEach((v, i) => {
    const t = (v - min) / span
    const h = 0.12 + t * 4
    const mat = new THREE.MeshStandardMaterial({
      color: base.clone(),
      roughness: 0.55,
      emissive: base.clone().multiplyScalar(0.06),
    })
    const bar = new THREE.Mesh(geom, mat)
    bar.scale.y = h
    bar.position.set(i * spacing - (n * spacing) / 2 + spacing / 2, h / 2, 0)
    bar.userData = { value: v }
    group.add(bar)
    bars.push(bar)
  })
  scene.add(group)

  return { scene, camera, group, bars }
}

export function disposeScene(s) {
  s.scene.traverse((o) => {
    if (o.geometry) o.geometry.dispose()
    if (o.material) o.material.dispose()
  })
}
