<script setup lang="ts">
/** Liste BiS d'un joueur : ajout par recherche, priorite, obtenu, gain attendu selon le stuff actuel. */
interface Entry {
  id: number, rank: number, note: string | null, obtainedAt: string | null, equipped: boolean, ilvlGain: number | null
  current: { name: string, itemLevel?: number } | null
  item: { id: number, name: string, slot: string | null, itemLevel: number | null, quality: number | null, source: string | null }
}
const props = defineProps<{ characterId: number, entries: Entry[], canEdit: boolean, compact?: boolean, hideProgress?: boolean }>()
const emit = defineEmits<{ changed: [] }>()
const toast = useToast()
const creating = ref<string | null>(null)
const rankItems = [1, 2, 3].map(v => ({ value: v, label: `Priorité ${v}` }))

// Un BiS porte au dernier scan compte comme obtenu, sans rien enregistrer
const isDone = (e: Entry) => !!e.obtainedAt || e.equipped
const sorted = computed(() => [...props.entries].sort((a, b) => Number(isDone(a)) - Number(isDone(b)) || a.rank - b.rank || (ITEM_ORDER[a.item.slot ?? ''] ?? 99) - (ITEM_ORDER[b.item.slot ?? ''] ?? 99)))
const ITEM_ORDER = Object.fromEntries(Object.keys(ITEM_SLOT_LABELS).map((k, i) => [k, i]))
const done = computed(() => props.entries.filter(isDone).length)

async function call(fn: () => Promise<unknown>) {
  try { await fn(); emit('changed'); await refreshNuxtData('items-catalog') } catch (e) { toast.add({ title: errorMessage(e), color: 'error' }) }
}
const add = (itemId: number) => call(() => $fetch('/api/bis', { method: 'POST', body: { characterId: props.characterId, itemId, rank: 1 } }))
const setRank = (id: number, rank: number) => call(() => $fetch(`/api/bis/${id}`, { method: 'PATCH', body: { rank } }))
const toggle = (e: Entry) => call(() => $fetch(`/api/bis/${e.id}`, { method: 'PATCH', body: { obtained: !e.obtainedAt } }))
const remove = (id: number) => call(() => $fetch(`/api/bis/${id}`, { method: 'DELETE' }))
</script>

<template>
  <div class="space-y-3">
    <div v-if="!hideProgress" class="flex items-center gap-3">
      <span class="text-sm text-neutral-400">{{ done }} / {{ entries.length }} obtenus</span>
      <UProgress :model-value="entries.length ? 100 * done / entries.length : 0" size="sm" class="max-w-48" />
    </div>
    <div v-if="canEdit" class="space-y-3">
      <ItemPicker placeholder="Ajouter un objet à la liste BiS" :exclude="entries.map(e => e.item.id)" @select="i => add(i.id)" @create="n => creating = n" />
      <div v-if="creating !== null" class="rounded border border-default p-3">
        <NewItemForm :name="creating" @created="i => { creating = null; add(i.id) }" @cancel="creating = null" />
      </div>
    </div>
    <table v-if="entries.length" class="w-full text-sm">
      <thead class="text-left text-neutral-400"><tr><th class="py-1">Objet</th><th v-if="!compact">Emplacement</th><th v-if="!compact">Porté actuellement</th><th class="text-right">Gain</th><th>Priorité</th><th /></tr></thead>
      <tbody>
        <tr v-for="e in sorted" :key="e.id" class="border-t border-default" :class="isDone(e) && 'opacity-50'">
          <td class="py-1.5"><ItemName :id="e.item.id" :name="e.item.name" :quality="e.item.quality" :item-level="e.item.itemLevel" /><span v-if="e.item.source" class="block text-xs text-neutral-500">{{ e.item.source }}</span></td>
          <td v-if="!compact" class="text-neutral-400">{{ e.item.slot ? ITEM_SLOT_LABELS[e.item.slot] : '' }}</td>
          <td v-if="!compact" class="text-neutral-400">
            <span v-if="e.equipped" class="text-green-400">Déjà porté</span>
            <span v-else-if="e.current">{{ e.current.name }} <span class="text-xs tabular-nums">{{ e.current.itemLevel }}</span></span>
            <span v-else-if="e.item.slot" class="text-amber-400">Case vide</span>
          </td>
          <td class="text-right tabular-nums" :class="e.ilvlGain == null ? '' : e.ilvlGain > 0 ? 'text-green-400' : 'text-red-400'">{{ e.ilvlGain == null ? '' : `${e.ilvlGain > 0 ? '+' : ''}${e.ilvlGain}` }}</td>
          <td>
            <USelect v-if="canEdit && !isDone(e)" :model-value="e.rank" :items="rankItems" size="xs" class="w-28" @update:model-value="v => setRank(e.id, v as number)" />
            <span v-else class="text-neutral-400">{{ e.equipped ? 'Porté' : e.obtainedAt ? 'Obtenu' : `Priorité ${e.rank}` }}</span>
          </td>
          <td class="whitespace-nowrap text-right">
            <template v-if="canEdit">
              <UButton v-if="!e.equipped" :icon="e.obtainedAt ? 'i-lucide-rotate-ccw' : 'i-lucide-check'" size="xs" variant="ghost" color="neutral" :title="e.obtainedAt ? 'Remettre en attente' : 'Marquer obtenu'" @click="toggle(e)" />
              <UButton icon="i-lucide-trash-2" size="xs" variant="ghost" color="error" title="Retirer de la liste" @click="remove(e.id)" />
            </template>
          </td>
        </tr>
      </tbody>
    </table>
    <p v-else class="text-sm text-neutral-500">Liste BiS vide.</p>
  </div>
</template>
