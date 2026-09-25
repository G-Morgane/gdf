<script setup lang="ts">
const route = useRoute()
const { data, error } = await useFetch(`/api/characters/${route.params.name}`)
const { classLabel, formatDate } = useWow()
if (error.value) throw createError({ statusCode: 404, statusMessage: 'Personnage inconnu' })
const c = computed(() => data.value!.character)
const byProfession = computed(() => {
  const out: Record<string, string[]> = {}
  for (const r of data.value?.recipes ?? []) (out[r.professionName] ??= []).push(r.recipeName)
  for (const list of Object.values(out)) list.sort()
  return out
})
</script>

<template>
  <div v-if="data" class="space-y-6">
    <div class="flex items-baseline gap-4">
      <h1 class="text-2xl font-semibold">{{ c.name }}</h1>
      <ClassBadge :class-name="c.className" />
      <span class="text-neutral-500">Niveau {{ c.level ?? '?' }}, {{ c.guildRank ?? 'rang inconnu' }}</span>
      <span class="ml-auto text-sm text-neutral-500">Mis à jour {{ formatDate(c.updatedAt) }} ({{ c.source }})</span>
    </div>

    <div class="grid gap-4 lg:grid-cols-2">
      <UCard>
        <template #header><span class="font-medium">Équipement</span><span v-if="c.averageItemLevel" class="ml-2 text-neutral-500">iLvl {{ Math.round(c.averageItemLevel) }}</span></template>
        <table v-if="c.equipment.length" class="w-full text-sm">
          <tr v-for="it in c.equipment" :key="it.slot" class="border-b border-neutral-100 dark:border-neutral-800">
            <td class="py-1 text-neutral-500 w-32">{{ it.slot }}</td>
            <td class="py-1">{{ it.name }}</td>
            <td class="py-1 text-right">{{ it.itemLevel ?? '' }}</td>
          </tr>
        </table>
        <p v-else class="text-neutral-500">Pas d'équipement importé.</p>
      </UCard>

      <UCard>
        <template #header><span class="font-medium">Métiers</span></template>
        <ul v-if="data.professions.length" class="space-y-2">
          <li v-for="p in data.professions" :key="p.id">
            <div class="flex justify-between text-sm"><span>{{ p.name }}</span><span>{{ p.skill }} / {{ p.maxSkill }}</span></div>
            <UProgress :model-value="p.skill" :max="p.maxSkill || 1" size="sm" />
          </li>
        </ul>
        <p v-else class="text-neutral-500">Pas de métier importé.</p>
      </UCard>
    </div>

    <UCard v-if="Object.keys(byProfession).length">
      <template #header><span class="font-medium">Recettes connues</span></template>
      <div class="grid gap-4 md:grid-cols-2">
        <div v-for="(list, prof) in byProfession" :key="prof">
          <h3 class="font-medium mb-1">{{ prof }} ({{ list.length }})</h3>
          <ul class="text-sm columns-2 gap-4">
            <li v-for="r in list" :key="r">{{ r }}</li>
          </ul>
        </div>
      </div>
    </UCard>

    <UCard v-if="data.snapshots.length > 1">
      <template #header><span class="font-medium">Évolution</span></template>
      <table class="w-full text-sm">
        <thead><tr class="text-left text-neutral-500"><th>Date</th><th>Niveau</th><th>iLvl</th><th>Source</th></tr></thead>
        <tbody>
          <tr v-for="s in data.snapshots" :key="s.id" class="border-t border-neutral-100 dark:border-neutral-800">
            <td class="py-1">{{ formatDate(s.takenAt) }}</td><td>{{ s.level ?? '' }}</td><td>{{ s.averageItemLevel ? Math.round(s.averageItemLevel) : '' }}</td><td>{{ s.source }}</td>
          </tr>
        </tbody>
      </table>
    </UCard>
  </div>
</template>
