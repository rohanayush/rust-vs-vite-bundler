<script setup>
import { ref, computed } from 'vue'

const count = ref(0)
const doubled = computed(() => count.value * 2)
</script>

<template>
  <div class="card">
    <h2>Counter</h2>
    <p>count: {{ count }} (doubled: {{ doubled }})</p>
    <button @click="count++">increment</button>
    <button @click="count = 0">reset</button>
  </div>
</template>

<style scoped>
.card {
  padding: 1rem;
  border: 1px solid #ddd;
  border-radius: 8px;
}
button {
  margin-right: 0.5rem;
}
</style>
