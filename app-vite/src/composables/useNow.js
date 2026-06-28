import { ref, onMounted, onUnmounted } from 'vue'

// A tiny composable so the bundle includes more than just components:
// it keeps a reactive clock string updated every second.
export function useNow() {
  const now = ref(new Date().toLocaleTimeString())
  let id

  onMounted(() => {
    id = setInterval(() => {
      now.value = new Date().toLocaleTimeString()
    }, 1000)
  })

  onUnmounted(() => clearInterval(id))

  return now
}
