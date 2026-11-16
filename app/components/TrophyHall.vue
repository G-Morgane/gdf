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
  font-family: var(--font-display);
  font-size: 0.8rem;
  letter-spacing: 0.08em;
  text-transform: uppercase;
  color: #c79c3e;
}
.group-title-funny {
  color: #7d9fd0;
}
.trophy {
  display: flex;
  align-items: center;
  gap: 0.6rem;
  padding: 0.45rem 0.6rem;
  border: 1px solid #4a3920;
  border-radius: 4px;
  background: linear-gradient(90deg, rgb(255 209 0 / 0.07), transparent 60%), rgb(0 0 0 / 0.3);
  transition: border-color 0.15s, transform 0.15s;
}
.trophy:hover {
  transform: translateY(-1px);
  border-color: #c79c3e;
}
.medallion {
  display: flex;
  flex-shrink: 0;
  align-items: center;
  justify-content: center;
  width: 2.25rem;
  height: 2.25rem;
  border-radius: 9999px;
  color: #ffe58a;
  background: radial-gradient(circle at 35% 30%, #8f6a12, #3a2a0c 70%);
  border: 2px solid #c79c3e;
  box-shadow: 0 0 0 1px #000, 0 0 10px rgb(255 190 40 / 0.3), inset 0 2px 3px rgb(255 240 180 / 0.35);
}
.title-text {
  font-family: var(--font-display);
  color: #ffd100;
  text-shadow: 0 1px 0 #000;
}
.trophy-funny {
  border-color: #2e3a52;
  background: linear-gradient(90deg, rgb(120 160 255 / 0.07), transparent 60%), rgb(0 0 0 / 0.3);
}
.trophy-funny:hover {
  border-color: #7d8fb0;
}
.trophy-funny .medallion {
  color: #cfe8ff;
  background: radial-gradient(circle at 35% 30%, #4a5a7a, #141b2a 70%);
  border-color: #7d8fb0;
  box-shadow: 0 0 0 1px #000, 0 0 10px rgb(120 160 255 / 0.25), inset 0 2px 3px rgb(220 235 255 / 0.3);
}
.trophy-funny .title-text {
  color: #9fc3ff;
}
</style>
