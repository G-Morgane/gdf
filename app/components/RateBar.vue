<script setup lang="ts">
/** Taux 0..1 affiche en barre : vert si >= good, orange si >= warn, rouge sinon. */
const props = withDefaults(defineProps<{ label: string, value?: number | null, good?: number, warn?: number, hint?: string }>(), { good: 0.9, warn: 0.7 })
const color = computed(() => props.value == null ? 'neutral' : props.value >= props.good ? 'success' : props.value >= props.warn ? 'warning' : 'error')
</script>

<template>
  <div>
    <div class="flex justify-between text-sm">
      <span>{{ label }}</span>
      <span class="tabular-nums" :class="value == null && 'text-neutral-500'">{{ value == null ? 'n.d.' : `${Math.round(value * 100)} %` }}</span>
    </div>
    <UProgress :model-value="value == null ? 0 : Math.round(value * 100)" :max="100" size="sm" :color="color" />
    <p v-if="hint" class="text-xs text-neutral-500 mt-0.5">{{ hint }}</p>
  </div>
</template>
