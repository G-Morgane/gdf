<script setup lang="ts">
const { data: reports } = await useFetch('/api/logs')
const { formatDate } = useWow()
</script>

<template>
  <div class="space-y-4">
    <div class="flex items-center gap-4">
      <h1 class="text-2xl font-semibold">Logs</h1>
      <UBadge v-if="!reports?.some(r => !r.code.startsWith('demo'))" class="ml-auto" color="neutral" variant="subtle">Données de démonstration, Warcraft Logs branché en décembre</UBadge>
    </div>
    <ul class="divide-y divide-neutral-200 dark:divide-neutral-800 rounded-lg border border-neutral-200 dark:border-neutral-800 bg-white dark:bg-neutral-900">
      <li v-for="r in reports" :key="r.code" class="p-4 flex flex-wrap items-center gap-4">
        <div class="min-w-64">
          <NuxtLink :to="`/logs/${r.code}`" class="font-medium hover:underline">{{ r.title }}</NuxtLink>
          <p class="text-sm text-neutral-500">{{ r.zoneName }}, {{ formatDate(r.startAt) }}</p>
        </div>
        <div class="flex items-center gap-6 text-sm ml-auto">
          <span><span class="text-neutral-500">Boss</span> <b class="text-green-600">{{ r.kills }}</b><span v-if="r.wipes"> / <b class="text-red-500">{{ r.wipes }} wipe</b></span></span>
          <span><span class="text-neutral-500">Joueurs</span> {{ r.players }}</span>
          <span><span class="text-neutral-500">Morts</span> {{ r.deaths }}</span>
          <span><span class="text-neutral-500">Parse moyen</span> <ParseBadge :value="Math.round(r.avgParse)" /></span>
        </div>
      </li>
    </ul>
    <p v-if="!reports?.length" class="text-neutral-500">Aucun rapport.</p>
  </div>
</template>
