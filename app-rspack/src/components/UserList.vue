<script setup>
import { ref, computed } from 'vue'
// Named import from lodash-es: a deliberate test of tree-shaking.
// Only `debounce` should end up in the bundle, not all of lodash.
import { debounce } from 'lodash-es'

const ALL_USERS = [
  'Ada Lovelace', 'Alan Turing', 'Grace Hopper', 'Linus Torvalds',
  'Margaret Hamilton', 'Dennis Ritchie', 'Barbara Liskov', 'Ken Thompson',
]

const query = ref('')
const applied = ref('')

const apply = debounce((value) => {
  applied.value = value
}, 200)

function onInput(e) {
  query.value = e.target.value
  apply(e.target.value)
}

const filtered = computed(() =>
  ALL_USERS.filter((u) => u.toLowerCase().includes(applied.value.toLowerCase()))
)
</script>

<template>
  <div class="card">
    <h2>Users</h2>
    <input
      :value="query"
      placeholder="filter (debounced 200ms)"
      @input="onInput"
    />
    <ul>
      <li v-for="user in filtered" :key="user">{{ user }}</li>
    </ul>
  </div>
</template>

<style scoped>
.card {
  padding: 1rem;
  border: 1px solid #ddd;
  border-radius: 8px;
}
input {
  width: 100%;
  padding: 0.4rem;
  margin-bottom: 0.5rem;
}
</style>
