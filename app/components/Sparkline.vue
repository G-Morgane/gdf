<script setup lang="ts">
/** Mini courbe des parses (0 a 100), un point par combat. */
const props = withDefaults(defineProps<{ values: number[], width?: number, height?: number }>(), { width: 120, height: 28 })
const points = computed(() => {
  const n = props.values.length
  return props.values.map((v, i) => [n === 1 ? props.width / 2 : 3 + i * (props.width - 6) / (n - 1), props.height - 3 - v / 100 * (props.height - 6)] as const)
})
</script>

<template>
  <svg :width="width" :height="height" class="overflow-visible">
    <line :x1="0" :x2="width" :y1="height - 3 - 0.5 * (height - 6)" :y2="height - 3 - 0.5 * (height - 6)" class="stroke-neutral-300 dark:stroke-neutral-700" stroke-dasharray="2 3" />
    <polyline v-if="points.length > 1" :points="points.map(p => p.join(',')).join(' ')" fill="none" class="stroke-primary-500" stroke-width="1.5" stroke-linejoin="round" />
    <circle v-for="(p, i) in points" :key="i" :cx="p[0]" :cy="p[1]" r="2.2" class="fill-primary-500" />
  </svg>
</template>
