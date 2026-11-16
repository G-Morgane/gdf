<script setup lang="ts">
const { data } = await useFetch('/api/dashboard')
const { formatDate } = useWow()
</script>

<template>
  <div v-if="data" class="space-y-6">
    <div class="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
      <UCard><p class="text-sm text-neutral-500">Membres</p><p class="text-3xl font-semibold">{{ data.roster.members }}</p><p class="text-xs text-neutral-500">{{ data.roster.activeWeek }} vus cette semaine</p></UCard>
      <UCard><p class="text-sm text-neutral-500">Niveau 60</p><p class="text-3xl font-semibold">{{ data.roster.level60 }}</p><p class="text-xs text-neutral-500">iLvl moyen {{ data.roster.avgIlvl }}</p></UCard>
      <UCard>
        <p class="text-sm text-neutral-500">Dernier raid loggé</p>
        <template v-if="data.lastReport">
          <p class="text-3xl font-semibold"><ParseBadge :value="data.lastReport.avgParse" /><span class="text-base font-normal text-neutral-500"> parse moyen</span></p>
          <p class="text-xs text-neutral-500">{{ data.lastReport.kills }} boss, {{ data.lastReport.wipes }} wipe, {{ data.lastReport.deaths }} morts</p>
        </template>
        <p v-else class="text-neutral-500">Aucun log</p>
      </UCard>
      <UCard>
        <p class="text-sm text-neutral-500">Prochain raid</p>
        <template v-if="data.nextRaids[0]">
          <NuxtLink :to="`/raids/${data.nextRaids[0].id}`" class="text-lg font-semibold hover:underline block truncate">{{ data.nextRaids[0].title }}</NuxtLink>
          <p class="text-xs text-neutral-500">{{ formatDate(data.nextRaids[0].startAt) }}, {{ data.nextRaids[0].signups }} présents</p>
        </template>
        <p v-else class="text-neutral-500">Rien de planifié</p>
      </UCard>
    </div>

    <TrophyHall />

    <div class="grid gap-4 lg:grid-cols-3">
      <UCard>
        <template #header><span class="font-medium">Raids à venir</span></template>
        <ul class="space-y-2 text-sm">
          <li v-for="r in data.nextRaids" :key="r.id" class="flex items-center gap-2">
            <div><NuxtLink :to="`/raids/${r.id}`" class="font-medium hover:underline">{{ r.title }}</NuxtLink><p class="text-xs text-neutral-500">{{ formatDate(r.startAt) }}, {{ r.leaderName }}</p></div>
            <UBadge class="ml-auto" variant="subtle" color="neutral">{{ r.signups }}</UBadge>
          </li>
        </ul>
        <p v-if="!data.nextRaids.length" class="text-neutral-500 text-sm">Aucun raid planifié</p>
      </UCard>

      <UCard>
        <template #header><span class="font-medium">Top parses du dernier raid</span><NuxtLink v-if="data.lastReport" :to="`/logs/${data.lastReport.code}`" class="ml-2 text-xs text-neutral-500 hover:underline">voir le rapport</NuxtLink></template>
        <ol class="space-y-1.5 text-sm">
          <li v-for="(p, i) in data.topPlayers" :key="p.characterName" class="flex items-center gap-2">
            <span class="w-4 text-neutral-500 tabular-nums">{{ i + 1 }}</span>
            <NuxtLink :to="`/roster/${p.characterName}`"><ClassBadge :class-name="p.className" :label="p.characterName" /></NuxtLink>
            <ParseBadge class="ml-auto" :value="p.avgParse" />
          </li>
        </ol>
      </UCard>

      <UCard>
        <template #header><span class="font-medium">À corriger avant le prochain raid</span></template>
        <ul class="space-y-2 text-sm">
          <li v-for="(a, i) in data.advice" :key="i" class="flex gap-2">
            <SeverityBadge :severity="a.severity" />
            <span><NuxtLink :to="`/roster/${a.characterName}`" class="font-medium hover:underline">{{ a.characterName }}</NuxtLink> <span class="text-neutral-600 dark:text-neutral-300">{{ a.message }}</span></span>
          </li>
        </ul>
        <p v-if="!data.advice.length" class="text-neutral-500 text-sm">Rien à signaler</p>
      </UCard>
    </div>

    <UCard>
      <template #header><span class="font-medium">Couverture métiers</span><span class="ml-2 text-xs text-neutral-500">artisans au niveau max / total</span></template>
      <div class="flex flex-wrap gap-2">
        <NuxtLink v-for="p in data.professionCoverage" :key="p.name" to="/professions" class="rounded border border-neutral-200 dark:border-neutral-800 px-3 py-1.5 text-sm hover:bg-neutral-50 dark:hover:bg-neutral-800">
          {{ p.name }} <b>{{ p.crafters }}</b><span class="text-neutral-500"> / {{ p.total }}</span>
        </NuxtLink>
      </div>
    </UCard>
  </div>
</template>
