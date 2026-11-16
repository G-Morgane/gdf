<script setup lang="ts">
/** Nom d'objet colore selon sa qualite, lien vers sa fiche. */
const props = defineProps<{ id?: number | null, name: string, quality?: number | null, itemLevel?: number | null, link?: boolean }>()
const color = computed(() => QUALITY_COLORS[props.quality ?? 4] ?? QUALITY_COLORS[4])
</script>

<template>
  <NuxtLink v-if="link !== false && id" :to="`/items/${id}`" class="font-medium hover:underline" :style="{ color }">[{{ name }}]</NuxtLink>
  <span v-else class="font-medium" :style="{ color }">[{{ name }}]</span>
  <span v-if="itemLevel" class="ml-1 text-xs tabular-nums text-neutral-500">{{ itemLevel }}</span>
</template>
