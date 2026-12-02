<script setup lang="ts">
/** Icone peinte du role (public/roles/<role>.webp) : Tank, Healer, Melee, Ranged. Rien pour un role inconnu. */
const props = withDefaults(defineProps<{ role?: string | null, size?: number }>(), { size: 20 })
const known = computed(() => !!props.role && props.role in ROLE_LABELS)
</script>

<template>
  <img
    v-if="known" :src="`/roles/${role!.toLowerCase()}.webp`" :alt="ROLE_LABELS[role!]" :title="ROLE_LABELS[role!]"
    :width="size" :height="size" class="inline-block shrink-0 select-none" draggable="false"
  >
</template>
