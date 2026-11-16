<script setup lang="ts">
const props = defineProps<{ value?: number | null }>()
// Couleurs Warcraft Logs : gris < 25, vert < 50, bleu < 75, violet < 95, orange < 99, rose 99+
const color = computed(() => {
  const v = props.value ?? 0
  if (v >= 99) return '#e268a8'
  if (v >= 95) return '#ff8000'
  if (v >= 75) return '#a335ee'
  if (v >= 50) return '#0070ff'
  if (v >= 25) return '#1eff00'
  return '#9d9d9d'
})
</script>

<template>
  <span class="font-semibold tabular-nums" :style="{ color }">{{ props.value ?? '' }}</span>
</template>
