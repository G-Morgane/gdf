<script setup lang="ts">
/** Salle des trophees : cinq titres d'honneur et cinq titres pour rire, calcules sur les logs de la saison. */
const { data } = await useFetch('/api/trophies')
const { classColor } = useWow()
// Titres affiches, dans l'ordre (l'API en calcule 20 : remplacer un id pour en changer)
const FEATURED = {
  gold: ['strongest', 'healer', 'giantslayer', 'dragonslayer', 'assiduous'],
  funny: ['floor', 'lava', 'sleepwalker', 'forgetful', 'sober']
}
const pick = (ids: string[]) => ids.map(id => data.value?.trophies.find(t => t.id === id)).filter(t => t != null)
const groups = computed(() => [
  { kind: 'gold', label: 'Titres d\'honneur', list: pick(FEATURED.gold) },
  { kind: 'funny', label: 'Titres de la honte', list: pick(FEATURED.funny) }
])
</script>

<template>
  <UCard v-if="data?.trophies.length">
    <template #header>
      <div class="flex flex-wrap items-baseline gap-2">
        <UIcon name="i-game-icons-trophy-cup" class="size-5 self-center text-gold-400" />
        <span>Salle des trophées</span>
        <span class="text-sm text-neutral-500">titres de la saison, sur {{ data.reports }} raid(s) loggé(s)</span>
      </div>
    </template>
    <div class="space-y-4">
      <section v-for="g in groups" :key="g.kind">
        <h3 class="group-title mb-2" :class="g.kind === 'funny' && 'group-title-funny'">{{ g.label }}</h3>
        <ul class="grid grid-cols-1 gap-2 sm:grid-cols-3 lg:grid-cols-5">
          <li v-for="t in g.list" :key="t.id" class="trophy" :class="g.kind === 'funny' && 'trophy-funny'" :title="t.description">
            <div class="medallion"><UIcon :name="t.icon" class="size-5" /></div>
            <div class="min-w-0">
              <NuxtLink v-if="t.winner" :to="`/roster/${t.winner.name}`" class="block line-clamp-2 text-sm leading-tight hover:underline">
                <span v-if="t.placement === 'prefix'" class="title-text">{{ `${t.title} ` }}</span>
                <span class="font-semibold" :style="{ color: classColor(t.winner.className) }">{{ t.winner.name }}</span>
                <span v-if="t.placement === 'suffix'" class="title-text">{{ t.title.startsWith('l') || t.title.startsWith('à') ? ' ' : ', ' }}{{ t.title }}</span>
              </NuxtLink>
              <p v-else class="title-text truncate text-sm">{{ t.title }}</p>
              <p class="truncate text-xs text-neutral-400">{{ t.winner ? t.value : 'Titre à prendre' }}</p>
            </div>
          </li>
        </ul>
      </section>
    </div>
  </UCard>
</template>

<style scoped>
.group-title {
  font-size: 0.6875rem;
  font-weight: 500;
  letter-spacing: 0.06em;
  text-transform: uppercase;
  color: var(--ui-text-dimmed);
}
.group-title-funny {
  color: var(--ui-text-dimmed);
}
.trophy {
  display: flex;
  align-items: center;
  gap: 0.6rem;
  padding: 0.45rem 0.6rem;
  border: 1px solid var(--ui-border);
  border-radius: var(--ui-radius);
  background: var(--ui-bg-muted);
  transition: border-color 0.15s;
}
.trophy:hover {
  border-color: var(--ui-border-accented);
}
.medallion {
  display: flex;
  flex-shrink: 0;
  align-items: center;
  justify-content: center;
  width: 2rem;
  height: 2rem;
  border-radius: 9999px;
  color: var(--color-gold-400);
  background: var(--ui-bg-accented);
}
.title-text {
  font-weight: 600;
  color: var(--ui-text-highlighted);
}
.trophy-funny .medallion {
  color: #8fb3ff;
}
</style>
