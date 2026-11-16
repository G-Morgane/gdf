<script setup lang="ts">
/** Attribution du butin en raid : on tape l'objet tombe, on obtient le classement, on attribue. */
const { me } = useMe()
const { formatDate } = useWow()
const toast = useToast()
const itemId = ref<number | null>(null)
const creating = ref<string | null>(null)
const { data: allAwards, refresh: refreshJournal } = useFetch('/api/loot', { key: 'loot-journal', default: () => [] })
const journal = computed(() => allAwards.value.filter(a => a.status === 'confirmed'))
const pending = computed(() => allAwards.value.filter(a => a.status === 'pending'))
const equipPending = ref(true)
const busy = ref<number | null>(null)

async function confirm(id: number) {
  busy.value = id
  try {
    await $fetch(`/api/loot/${id}/confirm`, { method: 'POST', body: { equip: equipPending.value } })
    await refreshJournal(); await refreshNuxtData('items-catalog')
  } catch (e) { toast.add({ title: errorMessage(e), color: 'error' }) } finally { busy.value = null }
}
async function confirmAll() {
  for (const p of [...pending.value]) await confirm(p.id)
  toast.add({ title: 'Butin validé', color: 'success' })
}
async function reject(id: number) {
  busy.value = id
  try {
    await $fetch(`/api/loot/${id}`, { method: 'DELETE' })
    await refreshJournal()
  } catch (e) { toast.add({ title: errorMessage(e), color: 'error' }) } finally { busy.value = null }
}

async function cancel(id: number) {
  try {
    await $fetch(`/api/loot/${id}`, { method: 'DELETE' })
    toast.add({ title: 'Attribution annulée (le BiS est rouvert, le stuff de la fiche reste tel quel)', color: 'neutral' })
    await refreshJournal()
    await refreshNuxtData('items-catalog')
  } catch (e) { toast.add({ title: errorMessage(e), color: 'error' }) }
}
</script>

<template>
  <div class="space-y-4">
    <div class="flex items-center gap-4">
      <h1 class="text-2xl font-semibold">Attribution du butin</h1>
      <UButton to="/items" variant="ghost" color="neutral" icon="i-game-icons-swap-bag" label="Objets en tension" class="ml-auto" />
    </div>

    <UCard v-if="pending.length">
      <template #header>
        <div class="flex flex-wrap items-center gap-3">
          <span>Détecté en jeu, à valider</span>
          <UBadge color="warning" variant="subtle">{{ pending.length }}</UBadge>
          <UCheckbox v-if="me?.isOfficer" v-model="equipPending" label="Équiper sur la fiche" class="ml-auto normal-case" />
          <UButton v-if="me?.isOfficer" size="sm" icon="i-lucide-check-check" label="Tout valider" @click="confirmAll" />
        </div>
      </template>
      <p class="mb-2 text-xs text-neutral-500">Objets épiques distribués en raid, lus par l'addon. Valide pour les enregistrer comme attributions (BiS coché, objet équipé), ou rejette une erreur.</p>
      <table class="w-full text-sm">
        <tbody>
          <tr v-for="a in pending" :key="a.id" class="border-t border-[#3d2f1c] first:border-t-0">
            <td class="py-1.5 whitespace-nowrap text-neutral-400">{{ formatDate(a.awardedAt) }}<span class="block text-xs">{{ a.eventTitle ?? a.zone }}</span></td>
            <td><ItemName :id="a.itemId" :name="a.itemName" :quality="a.quality" :item-level="a.itemLevel" /></td>
            <td><NuxtLink :to="`/roster/${a.characterName}?tab=butin`" class="hover:underline">{{ a.characterName }}</NuxtLink> <ClassBadge :class-name="a.className" label="" /></td>
            <td><UBadge size="sm" variant="outline" :color="a.kind === 'bis' ? 'primary' : 'neutral'">{{ a.kind === 'bis' ? 'Dans son BiS' : 'Hors BiS' }}</UBadge></td>
            <td class="whitespace-nowrap text-right">
              <UButton size="xs" variant="ghost" color="neutral" icon="i-lucide-scale" title="Voir la recommandation pour cet objet" @click="itemId = a.itemId; creating = null" />
              <template v-if="me?.isOfficer">
                <UButton size="xs" icon="i-lucide-check" label="Valider" :loading="busy === a.id" @click="confirm(a.id)" />
                <UButton size="xs" variant="ghost" color="error" icon="i-lucide-x" title="Rejeter" :disabled="busy === a.id" @click="reject(a.id)" />
              </template>
            </td>
          </tr>
        </tbody>
      </table>
    </UCard>

    <UCard>
      <template #header><span>Quel objet est tombé ?</span></template>
      <div class="space-y-4">
        <ItemPicker size="xl" placeholder="Tape le nom de l'objet" @select="i => { itemId = i.id; creating = null }" @create="n => { creating = n; itemId = null }" />
        <div v-if="creating !== null" class="rounded border border-[#3d2f1c] p-3">
          <p class="mb-3 text-sm text-neutral-400">Objet absent du catalogue, ajoute-le :</p>
          <NewItemForm :name="creating" @created="i => { itemId = i.id; creating = null }" @cancel="creating = null" />
        </div>
        <LootRecommendation v-if="itemId" :item-id="itemId" @awarded="refreshJournal" />
      </div>
    </UCard>

    <UCard>
      <template #header><span>Historique des attributions</span><span class="ml-2 text-neutral-500">{{ journal.length }}</span></template>
      <table v-if="journal.length" class="w-full text-sm">
        <thead class="text-left"><tr><th class="py-1">Date</th><th>Objet</th><th>Joueur</th><th>Type</th><th class="text-right">Score</th><th>Par</th><th /></tr></thead>
        <tbody>
          <tr v-for="a in journal" :key="a.id" class="border-t border-[#3d2f1c]">
            <td class="py-1.5 whitespace-nowrap text-neutral-400">{{ formatDate(a.awardedAt) }}<span v-if="a.eventTitle" class="block text-xs">{{ a.eventTitle }}</span></td>
            <td><ItemName :id="a.itemId" :name="a.itemName" :quality="a.quality" :item-level="a.itemLevel" /></td>
            <td><NuxtLink :to="`/roster/${a.characterName}?tab=butin`" class="hover:underline">{{ a.characterName }}</NuxtLink> <ClassBadge :class-name="a.className" label="" /></td>
            <td>{{ AWARD_KINDS[a.kind] ?? a.kind }}</td>
            <td class="text-right tabular-nums">{{ a.score != null ? Math.round(a.score) : '' }}</td>
            <td class="text-neutral-500">{{ a.awardedBy }}</td>
            <td class="text-right"><UButton v-if="me?.isOfficer" icon="i-lucide-undo-2" size="xs" variant="ghost" color="neutral" title="Annuler l'attribution" @click="cancel(a.id)" /></td>
          </tr>
        </tbody>
      </table>
      <p v-else class="text-sm text-neutral-500">Aucune attribution enregistrée.</p>
    </UCard>
  </div>
</template>
