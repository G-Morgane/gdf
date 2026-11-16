<script setup lang="ts">
/** Vue cote objets : demande, tension, attributions. */
const { formatDate } = useWow()
const { data: items } = useFetch('/api/items', { key: 'items-catalog', default: () => [] })
const search = ref('')
const slot = ref<string | null>(null)
const onlyTension = ref(false)
const openNew = ref(false)

const ORDER: Record<string, number> = { forte: 0, moyenne: 1, faible: 2, aucune: 3 }
const rows = computed(() => (items.value ?? [])
  .filter(i => i.name.toLowerCase().includes(search.value.toLowerCase()) && (!slot.value || i.slot === slot.value) && (!onlyTension.value || i.tension === 'forte' || i.tension === 'moyenne'))
  .sort((a, b) => ORDER[a.tension]! - ORDER[b.tension]! || b.wishers - a.wishers || a.name.localeCompare(b.name)))
const top = computed(() => [...(items.value ?? [])].filter(i => i.wishers > 0).sort((a, b) => b.wishers - a.wishers || b.topWishers - a.topWishers).slice(0, 5))
const slots = computed(() => [...new Set((items.value ?? []).map(i => i.slot).filter(Boolean))] as string[])
const stats = computed(() => ({
  forte: (items.value ?? []).filter(i => i.tension === 'forte').length,
  wishes: (items.value ?? []).reduce((t, i) => t + i.wishers, 0),
  awards: (items.value ?? []).reduce((t, i) => t + i.awards, 0)
}))
</script>

<template>
  <div class="space-y-4">
    <div class="flex flex-wrap items-center gap-4">
      <h1 class="text-2xl font-semibold">Objets</h1>
      <span class="text-sm text-neutral-500">{{ items.length }} au catalogue</span>
      <div class="ml-auto flex gap-2">
        <UButton to="/loot" icon="i-game-icons-open-treasure-chest" label="Attribuer" variant="outline" />
        <UButton icon="i-lucide-plus" label="Nouvel objet" @click="openNew = true" />
      </div>
    </div>

    <div class="grid gap-4 md:grid-cols-4">
      <UCard><p class="text-[11px] uppercase tracking-wider text-neutral-500">En forte tension</p><p class="text-3xl font-bold text-red-400">{{ stats.forte }}</p><p class="text-xs text-neutral-500">6 demandeurs ou plus en attente</p></UCard>
      <UCard><p class="text-[11px] uppercase tracking-wider text-neutral-500">Demandes BiS ouvertes</p><p class="text-3xl font-bold text-gold-300">{{ stats.wishes }}</p></UCard>
      <UCard><p class="text-[11px] uppercase tracking-wider text-neutral-500">Objets attribués</p><p class="text-3xl font-bold">{{ stats.awards }}</p></UCard>
      <UCard>
        <p class="mb-1 text-[11px] uppercase tracking-wider text-neutral-500">Les plus demandés</p>
        <ol class="space-y-0.5 text-sm">
          <li v-for="i in top" :key="i.id" class="flex justify-between gap-2"><ItemName :id="i.id" :name="i.name" :quality="i.quality" class="truncate" /><span class="tabular-nums text-neutral-400">{{ i.wishers }}</span></li>
        </ol>
      </UCard>
    </div>

    <div class="flex flex-wrap items-center gap-2">
      <UInput v-model="search" placeholder="Rechercher" icon="i-lucide-search" class="w-64" />
      <USwitch v-model="onlyTension" label="En tension seulement" />
      <div class="ml-auto flex flex-wrap gap-1">
        <UButton size="xs" :variant="slot === null ? 'solid' : 'ghost'" color="neutral" label="Tous" @click="slot = null" />
        <UButton v-for="s in slots" :key="s" size="xs" :variant="slot === s ? 'solid' : 'ghost'" color="neutral" :label="ITEM_SLOT_LABELS[s] ?? s" @click="slot = slot === s ? null : s" />
      </div>
    </div>

    <UCard :ui="{ body: 'p-0 sm:p-0' }">
      <table class="w-full text-sm">
        <thead class="text-left text-neutral-400"><tr class="[&>th]:px-3 [&>th]:py-2"><th>Objet</th><th>Emplacement</th><th>Source</th><th>Tension</th><th class="text-right">En attente</th><th class="text-right" title="Joueurs qui l'ont en priorité 1">Prio 1</th><th class="text-right">Servis</th><th>Dernière attribution</th></tr></thead>
        <tbody>
          <tr v-for="i in rows" :key="i.id" class="border-t border-[#3d2f1c] [&>td]:px-3 [&>td]:py-1.5">
            <td><ItemName :id="i.id" :name="i.name" :quality="i.quality" :item-level="i.itemLevel" /></td>
            <td class="text-neutral-400">{{ i.slot ? ITEM_SLOT_LABELS[i.slot] : '' }}</td>
            <td class="text-neutral-400">{{ i.source }}</td>
            <td><TensionBadge :level="i.tension" /></td>
            <td class="text-right tabular-nums font-semibold">{{ i.wishers }}</td>
            <td class="text-right tabular-nums">{{ i.topWishers }}</td>
            <td class="text-right tabular-nums text-neutral-400">{{ i.served }}</td>
            <td class="text-neutral-500">{{ i.lastAwardAt ? formatDate(i.lastAwardAt) : '' }}</td>
          </tr>
        </tbody>
      </table>
      <p v-if="!rows.length" class="p-4 text-sm text-neutral-500">Aucun objet. Ajoute des objets via les listes BiS des joueurs ou le bouton Nouvel objet.</p>
    </UCard>

    <UModal v-model:open="openNew" title="Nouvel objet">
      <template #body><NewItemForm @created="i => { openNew = false; navigateTo(`/items/${i.id}`) }" @cancel="openNew = false" /></template>
    </UModal>
  </div>
</template>
