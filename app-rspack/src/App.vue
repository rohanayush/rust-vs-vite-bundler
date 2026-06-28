<script setup>
import { ref, defineAsyncComponent } from 'vue'
import Counter from './components/Counter.vue'
import UserList from './components/UserList.vue'
import { useNow } from './composables/useNow.js'

// Lazy: the Charts component (and its ~600 kB three.js dependency) is only
// fetched when the user actually opens the 3D Charts tab — a dynamic import()
// tells the bundler to split it into a separate, on-demand chunk. The counter
// page no longer waits for three.js to download.
const Charts = defineAsyncComponent(() => import('./components/Charts.vue'))

const tab = ref('counter')
const now = useNow()
</script>

<template>
  <main class="app">
    <header>
      <h1>Bundler Demo</h1>
      <p class="clock">It is {{ now }}</p>
    </header>

    <nav>
      <button :class="{ active: tab === 'counter' }" @click="tab = 'counter'">
        Counter
      </button>
      <button :class="{ active: tab === 'users' }" @click="tab = 'users'">
        Users
      </button>
      <button :class="{ active: tab === 'charts' }" @click="tab = 'charts'">
        3D Charts
      </button>
    </nav>

    <section>
      <Counter v-if="tab === 'counter'" />
      <UserList v-else-if="tab === 'users'" />
      <Charts v-else />
    </section>
  </main>
</template>

<style>
:root {
  font-family: system-ui, sans-serif;
}
.app {
  max-width: 640px;
  margin: 2rem auto;
  padding: 0 1rem;
}
nav button {
  margin-right: 0.5rem;
  padding: 0.4rem 0.9rem;
  cursor: pointer;
}
nav button.active {
  background: #213547;
  color: white;
}
.clock {
  color: #888;
}
</style>
