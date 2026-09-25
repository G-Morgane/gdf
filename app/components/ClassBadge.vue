<script setup lang="ts">
const props = defineProps<{ className?: string | null, label?: string }>()
const { classLabel, classColor } = useWow()
</script>

<template>
  <span class="inline-flex items-center gap-1.5 text-sm">
    <span class="inline-block size-2.5 rounded-full" :style="{ background: classColor(props.className) }" />
    {{ props.label ?? classLabel(props.className) }}
  </span>
</template>
