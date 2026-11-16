<script setup lang="ts">
const props = defineProps<{ level: string, count?: number }>()
const style = computed(() => TENSION_STYLE[props.level] ?? TENSION_STYLE.aucune!)
</script>

<template>
  <UBadge :color="style.color" variant="subtle" size="sm">{{ style.label }}<template v-if="count != null"> ({{ count }})</template></UBadge>
</template>
