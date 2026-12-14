<script setup lang="ts">
/** Fiche courte d'un donjon : niveaux, lieu, duree, boss, ailes. */
defineProps<{ dungeon: DungeonInfo }>()
</script>

<template>
  <div class="df">
    <span><UIcon name="i-game-icons-upgrade" class="size-4" /> Niveaux {{ dungeon.minLevel }} à {{ dungeon.maxLevel }}</span>
    <span><UIcon name="i-game-icons-treasure-map" class="size-4" /> {{ dungeon.location }}</span>
    <span><UIcon name="i-game-icons-sands-of-time" class="size-4" /> Environ {{ dungeonDuration(dungeon.minutes) }}</span>
    <span><UIcon name="i-game-icons-crowned-skull" class="size-4" /> {{ dungeon.bosses }} boss</span>
    <p v-if="dungeon.wings" class="df-note">{{ dungeon.wings }}</p>
  </div>
</template>

<style scoped>
.df { display: flex; flex-wrap: wrap; gap: 0.3rem 1.2rem; margin-top: 0.3rem; font-family: 'Alegreya', Georgia, serif; font-weight: 700; color: #4a2a12; }
.df span { display: inline-flex; align-items: center; gap: 0.35rem; }
.df span :deep(svg), .df span .iconify { color: #8b2a22; }
.df-note { flex-basis: 100%; font-size: 0.85rem; font-style: italic; font-weight: 400; color: #6a4426; }
</style>
