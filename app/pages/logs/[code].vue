<script setup lang="ts">
const route = useRoute()
const { data, error } = await useFetch(`/api/logs/${route.params.code}`)
if (error.value) throw createError({ statusCode: 404, statusMessage: 'Rapport inconnu' })
const { formatDate } = useWow()
const metric = ref<'dps' | 'hps'>('dps')
const players = computed(() => (data.value?.players ?? []).filter(p => p.metric === metric.value))
const selected = ref<string | null>(null)
const selectedFights = computed(() => selected.value ? (data.value?.perfs ?? []).filter(p => p.characterName === selected.value) : [])
const selectedAdvice = computed(() => selected.value ? (data.value?.advice ?? []).filter(a => a.characterName === selected.value) : [])
const adviceByPlayer = computed(() => {
  const out: Record<string, NonNullable<typeof data.value>['advice']> = {}
  for (const a of data.value?.advice ?? []) (out[a.characterName] ??= []).push(a)
  return Object.entries(out).sort((a, b) => b[1].length - a[1].length)
})
const rateClass = (v: number | null | undefined, good = 0.9, warn = 0.7) => v == null ? 'text-neutral-400' : v >= good ? 'text-green-600' : v >= warn ? 'text-amber-500' : 'text-red-500'
const rateText = (v: number | null | undefined) => v == null ? 'n.d.' : `${Math.round(v * 100)}`
const fmtDuration = (s: number) => `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`
</script>

<template>
  <div v-if="data" class="space-y-6">
    <div>
      <NuxtLink to="/logs" class="text-sm text-neutral-500 hover:underline">← Logs</NuxtLink>
      <h1 class="text-2xl font-semibold">{{ data.report.title }}</h1>
      <p class="text-neutral-500">{{ data.report.zoneName }}, {{ formatDate(data.report.startAt) }}<span v-if="data.report.eventId">, <NuxtLink :to="`/raids/${data.report.eventId}`" class="hover:underline">voir le raid</NuxtLink></span></p>
    </div>

    <UCard>
      <template #header><span class="font-medium">Combats</span></template>
      <div class="flex flex-wrap gap-2">
        <div v-for="f in data.fights" :key="f.id" class="rounded border px-3 py-2 text-sm min-w-36" :class="f.kill ? 'border-green-600/40 bg-green-600/5' : 'border-red-500/40 bg-red-500/5'">
          <p class="font-medium">{{ f.name }}</p>
          <p class="text-xs text-neutral-500">{{ f.kill ? 'Kill' : 'Wipe' }} en {{ fmtDuration(f.durationSec) }}, {{ f.deaths }} mort(s)</p>
          <p v-if="f.avgParse != null" class="text-xs">Parse moyen <ParseBadge :value="f.avgParse" /></p>
        </div>
      </div>
    </UCard>

    <div class="grid gap-4 lg:grid-cols-3">
      <UCard class="lg:col-span-2">
        <template #header>
          <div class="flex items-center gap-3">
            <span class="font-medium">Joueurs</span>
            <div class="ml-auto flex gap-1">
              <UButton :variant="metric === 'dps' ? 'solid' : 'ghost'" size="xs" label="DPS" @click="metric = 'dps'" />
              <UButton :variant="metric === 'hps' ? 'solid' : 'ghost'" size="xs" label="Soins" @click="metric = 'hps'" />
            </div>
          </div>
        </template>
        <div class="overflow-x-auto">
        <table class="w-full text-sm [&_td]:px-1.5 [&_th]:px-1.5 [&_th]:whitespace-nowrap">
          <thead class="text-left text-neutral-500">
            <tr><th class="py-1">Joueur</th><th>Spé</th><th class="text-right">Parse</th><th class="text-right">Meilleur</th><th class="text-right">{{ metric.toUpperCase() }}</th><th class="text-right">Actif</th><th class="text-right">Morts</th><th class="text-right" title="Usage des cooldowns majeurs">CD</th><th class="text-right" title="Dégâts évitables, en multiple de la médiane du raid">Évit.</th><th class="text-center" title="Flacon ou élixirs, nourriture, arme, potions (en % des combats)">Conso</th></tr>
          </thead>
          <tbody>
            <tr v-for="p in players" :key="p.characterName" class="border-t border-neutral-100 dark:border-neutral-800 cursor-pointer hover:bg-neutral-50 dark:hover:bg-neutral-800/50" :class="selected === p.characterName && 'bg-primary-50 dark:bg-primary-950/30'" @click="selected = selected === p.characterName ? null : p.characterName">
              <td class="py-1.5"><ClassBadge :class-name="p.className" :label="p.characterName" /></td>
              <td class="text-neutral-500">{{ p.specName }}</td>
              <td class="text-right"><ParseBadge :value="p.avgParse" /></td>
              <td class="text-right"><ParseBadge :value="p.bestParse" /></td>
              <td class="text-right tabular-nums">{{ p.avgAmount }}</td>
              <td class="text-right tabular-nums" :class="p.activePercent < 85 && p.role !== 'Healer' && 'text-amber-500'">{{ p.activePercent }} %</td>
              <td class="text-right tabular-nums" :class="p.deaths >= 2 && 'text-red-500'">{{ p.deaths }}</td>
              <td class="text-right tabular-nums" :class="p.cooldownUsage != null && p.cooldownUsage < 70 && 'text-amber-500'">{{ p.cooldownUsage == null ? '' : `${p.cooldownUsage} %` }}</td>
              <td class="text-right tabular-nums" :class="p.avoidRatio != null && p.avoidRatio >= 1.5 && 'text-red-500'">{{ p.avoidRatio == null ? '' : `${String(p.avoidRatio).replace('.', ',')}×` }}</td>
              <td class="text-center text-xs tabular-nums whitespace-nowrap">
                <span title="Flacon ou élixirs" :class="rateClass(p.consumables.elixirs, 0.8)">🧪{{ rateText(p.consumables.elixirs) }}</span>
                <span title="Nourriture" class="ml-1.5" :class="rateClass(p.consumables.food, 0.75)">🍖{{ rateText(p.consumables.food) }}</span>
                <span title="Huile, pierre ou poison" class="ml-1.5" :class="rateClass(p.consumables.weapon)">🗡{{ rateText(p.consumables.weapon) }}</span>
                <span title="Potions et runes utilisées" class="ml-1.5 text-neutral-500">⚗{{ p.consumables.potionsUsed }}</span>
              </td>
            </tr>
          </tbody>
        </table>
        </div>
      </UCard>

      <UCard>
        <template #header><span class="font-medium">{{ selected ? `Détail ${selected}` : 'Conseils' }}</span></template>
        <template v-if="selected">
          <ul v-if="selectedAdvice.length" class="space-y-2 mb-4">
            <li v-for="a in selectedAdvice" :key="a.id" class="text-sm"><SeverityBadge :severity="a.severity" /> {{ a.message }}<p v-if="a.tip" class="text-neutral-500 mt-0.5">{{ a.tip }}</p></li>
          </ul>
          <p v-else class="text-sm text-neutral-500 mb-4">Rien à signaler, bonne soirée.</p>
          <table class="w-full text-xs">
            <thead class="text-left text-neutral-500"><tr><th>Boss</th><th class="text-right">Parse</th><th class="text-right">Actif</th><th class="text-right">Morts</th></tr></thead>
            <tbody>
              <tr v-for="f in selectedFights" :key="f.id" class="border-t border-neutral-100 dark:border-neutral-800">
                <td class="py-1">{{ f.encounterName }}</td><td class="text-right"><ParseBadge :value="f.parsePercent" /></td><td class="text-right">{{ f.activePercent }} %</td><td class="text-right">{{ f.deaths }}</td>
              </tr>
            </tbody>
          </table>
        </template>
        <ul v-else class="space-y-3">
          <li v-for="[name, list] in adviceByPlayer" :key="name" class="text-sm">
            <button class="font-medium hover:underline" @click="selected = name">{{ name }}</button>
            <span class="ml-1 text-neutral-500">{{ list.length }} point(s), les 3 principaux</span>
            <ul class="mt-1 space-y-1">
              <li v-for="a in list.slice(0, 3)" :key="a.id" class="flex gap-2"><SeverityBadge :severity="a.severity" /><span class="text-neutral-600 dark:text-neutral-300">{{ a.message }}</span></li>
            </ul>
          </li>
        </ul>
      </UCard>
    </div>
  </div>
</template>
