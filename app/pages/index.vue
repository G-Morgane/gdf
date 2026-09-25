<script setup lang="ts">
const { data: roster } = await useFetch('/api/roster')
const { data: raids } = await useFetch('/api/raids')
const { formatDate } = useWow()
const nextRaid = computed(() => (raids.value ?? []).find(r => new Date(r.startAt) > new Date()))
const level60 = computed(() => (roster.value ?? []).filter(c => (c.level ?? 0) >= 60).length)
</script>

<template>
  <div class="grid gap-4 md:grid-cols-3">
    <UCard>
      <template #header><span class="font-medium">Membres</span></template>
      <p class="text-3xl font-semibold">{{ roster?.length ?? 0 }}</p>
      <p class="text-sm text-neutral-500">dont {{ level60 }} au niveau max</p>
    </UCard>
    <UCard>
      <template #header><span class="font-medium">Prochain raid</span></template>
      <template v-if="nextRaid">
        <NuxtLink :to="`/raids/${nextRaid.id}`" class="text-lg font-medium hover:underline">{{ nextRaid.title }}</NuxtLink>
        <p class="text-sm text-neutral-500">{{ formatDate(nextRaid.startAt) }}, {{ nextRaid.signups }} inscrit(s)</p>
      </template>
      <p v-else class="text-neutral-500">Aucun raid planifié</p>
    </UCard>
    <UCard>
      <template #header><span class="font-medium">Sources</span></template>
      <ul class="text-sm space-y-1">
        <li>Roster et métiers : addon ForeverGuildExport</li>
        <li>Raids : Raid-Helper (sync toutes les 15 min)</li>
        <li>Blizzard API : en attente du namespace Forever</li>
        <li>Warcraft Logs : en attente de l'ouverture des raids</li>
      </ul>
    </UCard>
  </div>
</template>
