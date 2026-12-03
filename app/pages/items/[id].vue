<script setup lang="ts">
const route = useRoute()
const { me } = useMe()
const { formatDate } = useWow()
const toast = useToast()
const { data, refresh, error } = await useFetch(() => `/api/items/${route.params.id}`)
if (error.value) throw createError({ statusCode: 404, statusMessage: 'Objet inconnu' })
const reco = ref<{ refresh: () => Promise<void> } | null>(null)

const slotItems = Object.entries(ITEM_SLOT_LABELS).map(([value, label]) => ({ value, label }))
const edit = reactive({
  slot: data.value?.item.slot ?? undefined, itemLevel: data.value?.item.itemLevel ?? undefined, source: data.value?.item.source ?? '',
  wowItemId: data.value?.item.wowItemId ?? undefined, stats: { ...(data.value?.item.stats ?? {}) } as ItemStats
})
const fetching = ref(false)
async function fromBlizzard() {
  fetching.value = true
  try {
    await save()
    const row = await $fetch(`/api/items/${route.params.id}/blizzard`, { method: 'POST' })
    if (row) Object.assign(edit, { slot: row.slot ?? undefined, itemLevel: row.itemLevel ?? undefined, stats: { ...row.stats } })
    toast.add({ title: 'Fiche complétée depuis Blizzard', color: 'success' })
    await refresh(); await reco.value?.refresh()
  } catch (e) { toast.add({ title: errorMessage(e), color: 'error' }) } finally { fetching.value = false }
}
async function save() {
  try {
    await $fetch(`/api/items/${route.params.id}`, { method: 'PATCH', body: { slot: edit.slot ?? null, itemLevel: edit.itemLevel ?? null, source: edit.source || null, wowItemId: edit.wowItemId ?? null, stats: edit.stats } })
    toast.add({ title: 'Objet mis à jour', color: 'success' })
    await refresh(); await reco.value?.refresh(); await refreshNuxtData('items-catalog')
  } catch (e) { toast.add({ title: errorMessage(e), color: 'error' }) }
}
const open = computed(() => (data.value?.wishers ?? []).filter(w => !w.obtainedAt && !w.equipped))
const served = computed(() => (data.value?.wishers ?? []).filter(w => w.obtainedAt || w.equipped))
</script>

<template>
  <div v-if="data" class="space-y-4">
    <div class="flex items-center gap-2 text-sm"><NuxtLink to="/items" class="text-neutral-400 hover:underline">Objets</NuxtLink><span class="text-neutral-600">/</span><span>{{ data.item.name }}</span></div>

    <div class="grid gap-4 lg:grid-cols-3">
      <UCard class="lg:col-span-2">
        <template #header><span>Recommandation d'attribution</span></template>
        <LootRecommendation ref="reco" :item-id="data.item.id" @awarded="refresh" />
      </UCard>

      <div class="space-y-4">
        <UCard v-if="me?.isOfficer">
          <template #header><span>Fiche objet</span></template>
          <form class="space-y-3" @submit.prevent="save">
            <UFormField label="Emplacement"><USelect v-model="edit.slot" :items="slotItems" placeholder="Choisir" class="w-full" /></UFormField>
            <UFormField label="Niveau d'objet"><UInputNumber v-model="edit.itemLevel" :min="1" class="w-full" /></UFormField>
            <UFormField label="Source (boss)"><UInput v-model="edit.source" class="w-full" /></UFormField>
            <UFormField label="Id WoW" help="Permet de récupérer les stats depuis Blizzard">
              <div class="flex gap-2">
                <UInputNumber v-model="edit.wowItemId" :min="1" class="flex-1" />
                <UButton icon="i-lucide-download" variant="outline" :loading="fetching" :disabled="!edit.wowItemId" title="Récupérer depuis Blizzard" @click="fromBlizzard" />
              </div>
            </UFormField>
            <div>
              <p class="mb-1 text-sm font-medium">Stats</p>
              <StatsEditor v-model="edit.stats" />
            </div>
            <UButton type="submit" label="Enregistrer" block />
          </form>
        </UCard>

        <UCard>
          <template #header><span>Dans la liste BiS de</span><span class="ml-2 text-neutral-500">{{ open.length }} en attente</span></template>
          <ul v-if="data.wishers.length" class="space-y-1 text-sm">
            <li v-for="w in [...open, ...served]" :key="w.id" class="flex items-center gap-2" :class="(w.obtainedAt || w.equipped) && 'opacity-50'">
              <NuxtLink :to="`/roster/${w.name}?tab=butin`" class="hover:underline">{{ w.name }}</NuxtLink>
              <ClassBadge :class-name="w.className" :label="w.specName ?? undefined" />
              <span class="ml-auto text-xs text-neutral-500">{{ w.equipped ? 'porté' : w.obtainedAt ? 'obtenu' : `priorité ${w.rank}` }}</span>
            </li>
          </ul>
          <p v-else class="text-sm text-neutral-500">Personne pour l'instant.</p>
        </UCard>

        <UCard>
          <template #header><span>Attributions</span></template>
          <ul v-if="data.awards.length" class="space-y-1 text-sm">
            <li v-for="a in data.awards" :key="a.id" class="flex justify-between gap-2"><span>{{ a.name }} <span class="text-xs text-neutral-500">({{ AWARD_KINDS[a.kind] ?? a.kind }})</span></span><span class="text-neutral-500">{{ formatDate(a.awardedAt) }}</span></li>
          </ul>
          <p v-else class="text-sm text-neutral-500">Jamais attribué.</p>
        </UCard>
      </div>
    </div>
  </div>
</template>
