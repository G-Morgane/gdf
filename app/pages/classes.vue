<script setup lang="ts">
/** Vue par classe : joueurs, spe, avancement de la liste BiS, butin recu. */
const { classLabel, classColor, formatDate } = useWow()
const { data: roster } = useFetch('/api/roster', { default: () => [] })
const showAlts = ref(false)
const groups = computed(() => {
  const players = (roster.value ?? []).filter(c => c.className && (showAlts.value || c.isMain))
  return Object.keys(CLASS_LABELS).map(cls => {
    const list = players.filter(p => p.className === cls).sort((a, b) => (a.specName ?? '').localeCompare(b.specName ?? '') || a.name.localeCompare(b.name))
    const bisTotal = list.reduce((t, p) => t + p.bisTotal, 0)
    const bisObtained = list.reduce((t, p) => t + p.bisObtained, 0)
    return { cls, list, bisTotal, bisObtained, awards: list.reduce((t, p) => t + p.awards, 0) }
  }).filter(g => g.list.length)
})
const pct = (a: number, b: number) => b ? Math.round(100 * a / b) : 0
</script>

<template>
  <div class="space-y-4">
    <div class="flex items-center gap-4">
      <h1 class="text-2xl font-semibold">Classes</h1>
      <USwitch v-model="showAlts" label="Inclure les rerolls" class="ml-auto" />
    </div>
    <div class="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
      <UCard v-for="g in groups" :key="g.cls" :style="{ borderTop: `3px solid ${classColor(g.cls)}` }">
        <template #header>
          <div class="flex items-baseline gap-2">
            <span class="text-lg font-semibold" :style="{ color: classColor(g.cls) }">{{ classLabel(g.cls) }}</span>
            <span class="text-sm text-neutral-500">{{ g.list.length }} joueur(s)</span>
            <span class="ml-auto text-xs text-neutral-400">{{ g.awards }} objet(s) reçu(s)</span>
          </div>
        </template>
        <div class="mb-3">
          <div class="flex justify-between text-xs text-neutral-400"><span>BiS de la classe</span><span>{{ g.bisObtained }} / {{ g.bisTotal }}</span></div>
          <UProgress :model-value="pct(g.bisObtained, g.bisTotal)" size="sm" />
        </div>
        <table class="w-full text-sm">
          <tbody>
            <tr v-for="p in g.list" :key="p.id" class="border-t border-[#3d2f1c]">
              <td class="py-1.5"><NuxtLink :to="`/roster/${p.name}?tab=butin`" class="font-medium hover:underline">{{ p.name }}</NuxtLink><span v-if="!p.isMain" class="ml-1 text-xs text-neutral-500">reroll</span></td>
              <td class="text-neutral-400">{{ p.specName ?? 'spé ?' }}</td>
              <td class="w-24"><UProgress v-if="p.bisTotal" :model-value="pct(p.bisObtained, p.bisTotal)" size="xs" /><span v-else class="text-xs text-neutral-600">pas de BiS</span></td>
              <td class="text-right text-xs tabular-nums text-neutral-400" :title="p.lastAwardAt ? `Dernier objet le ${formatDate(p.lastAwardAt)}` : 'Aucun objet reçu'">{{ p.bisObtained }}/{{ p.bisTotal }}</td>
            </tr>
          </tbody>
        </table>
      </UCard>
    </div>
    <p v-if="!groups.length" class="text-neutral-500">Aucun joueur avec une classe renseignée.</p>
  </div>
</template>
