<script setup lang="ts">
/**
 * Pose un contenu dessine pour une largeur fixe (width, en px) dans la place qui reste, en le reduisant
 * d'un bloc si besoin (transform : les infobulles suivent). Remplit la hauteur restante de son parent.
 */
const props = withDefaults(defineProps<{ width: number }>(), {})
const root = ref<HTMLElement | null>(null)
const inner = ref<HTMLElement | null>(null)
const scale = ref(1)
function measure() {
  if (!root.value || !inner.value) return
  const h = inner.value.offsetHeight
  scale.value = Math.min(1.25, root.value.clientWidth / props.width, h ? root.value.clientHeight / h : 1)
}
useResizeObserver(root, measure)
useResizeObserver(inner, measure)
</script>

<template>
  <div ref="root" class="fit">
    <div ref="inner" class="fit-inner" :style="{ width: `${width}px`, transform: `scale(${scale})` }">
      <slot />
    </div>
  </div>
</template>

<style scoped>
.fit { position: relative; flex: 1; min-height: 0; display: flex; justify-content: center; }
.fit-inner { flex-shrink: 0; transform-origin: 50% 0; height: max-content; }
</style>
