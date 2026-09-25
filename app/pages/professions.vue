<script setup lang="ts">
const { data: professions } = await useFetch('/api/professions')
const q = ref('')
const debounced = refDebounced(q, 300)
const { data: recipes } = await useFetch('/api/recipes', { query: { q: debounced } })
</script>

<template>
  <div class="space-y-6">
    <h1 class="text-2xl font-semibold">Métiers</h1>

    <UCard>
      <template #header><span class="font-medium">Qui sait fabriquer ?</span></template>
      <UInput v-model="q" placeholder="Nom de recette (2 lettres minimum)" icon="i-lucide-search" class="w-full max-w-lg" />
      <ul v-if="recipes?.length" class="mt-4 divide-y divide-neutral-100 dark:divide-neutral-800">
        <li v-for="r in recipes" :key="r.professionName + r.recipeName" class="py-2 flex flex-wrap items-center gap-2">
          <span class="font-medium">{{ r.recipeName }}</span>
          <span class="text-xs text-neutral-500">{{ r.professionName }}</span>
          <span class="ml-auto flex flex-wrap gap-2">
            <NuxtLink v-for="c in r.crafters" :key="c.name" :to="`/roster/${c.name}`"><ClassBadge :class-name="c.className" :label="c.name" /></NuxtLink>
          </span>
        </li>
      </ul>
      <p v-else-if="debounced.length >= 2" class="mt-4 text-neutral-500">Personne ne connaît cette recette.</p>
    </UCard>

    <div class="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
      <UCard v-for="(list, name) in professions" :key="name">
        <template #header><span class="font-medium">{{ name }}</span><span class="ml-2 text-neutral-500">{{ list.length }}</span></template>
        <ul class="text-sm space-y-1">
          <li v-for="p in list" :key="p.characterName" class="flex items-center gap-2">
            <NuxtLink :to="`/roster/${p.characterName}`"><ClassBadge :class-name="p.className" :label="p.characterName" /></NuxtLink>
            <span class="ml-auto tabular-nums">{{ p.skill }} / {{ p.maxSkill }}</span>
          </li>
        </ul>
      </UCard>
    </div>
    <p v-if="!professions || !Object.keys(professions).length" class="text-neutral-500">Aucun métier importé.</p>
  </div>
</template>
