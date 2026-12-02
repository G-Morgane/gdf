<script setup lang="ts">
/** Portrait d'un personnage : celui choisi, sinon celui attribue selon sa classe (et sa race si possible). */
const props = withDefaults(defineProps<{
  character: { name: string, avatar?: string | null, className?: string | null, race?: string | null }
  size?: number
}>(), { size: 40 })

const src = computed(() => avatarUrl(characterAvatar(props.character)))
</script>

<template>
  <img
    :src="src" :alt="`Avatar de ${character.name}`" :width="size" :height="size" loading="lazy"
    class="shrink-0 rounded-md object-cover ring-1 ring-black/40" :style="{ width: `${size}px`, height: `${size}px` }"
  >
</template>
