<script setup lang="ts">
/** Parse WCL colore par palier. ink : teintes foncees lisibles sur parchemin (les couleurs WCL sont faites pour fond sombre). */
const props = defineProps<{ value?: number | null, ink?: boolean }>()
// Couleurs Warcraft Logs : gris < 25, vert < 50, bleu < 75, violet < 95, orange < 99, rose 99+
const TIERS: Array<[number, string, string]> = [
  [99, '#e268a8', '#a8286b'],
  [95, '#ff8000', '#b45200'],
  [75, '#a335ee', '#6f23ad'],
  [50, '#0070ff', '#1b56b0'],
  [25, '#1eff00', '#2f7a1c'],
  [0, '#9d9d9d', '#6e6255']
]
const color = computed(() => {
  const v = props.value ?? 0
  const t = TIERS.find(([min]) => v >= min) ?? TIERS[TIERS.length - 1]!
  return props.ink ? t[2] : t[1]
})
</script>

<template>
  <span class="font-semibold tabular-nums" :style="{ color }">{{ props.value ?? '' }}</span>
</template>
