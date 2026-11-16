<script setup lang="ts">
const props = defineProps<{ severity: string }>()
const map: Record<string, { color: 'error' | 'warning' | 'info', label: string }> = {
  critical: { color: 'error', label: 'Critique' }, warning: { color: 'warning', label: 'À corriger' }, info: { color: 'info', label: 'Info' }
}
const m = computed(() => map[props.severity] ?? map.info!)
</script>

<template>
  <UBadge :color="m.color" variant="subtle" size="sm">{{ m.label }}</UBadge>
</template>
