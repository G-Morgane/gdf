<script setup lang="ts">
import type { EquipmentItem } from '~~/server/db/schema'

/** Stuff actuel case par case, editable a la main (quand l'addon n'a pas encore ete importe ou pour corriger). */
const props = defineProps<{ name: string, equipment: EquipmentItem[], canEdit: boolean, slots?: string[] }>()
const rows = computed(() => Object.entries(GEAR_SLOT_LABELS).filter(([slot]) => !props.slots || props.slots.includes(slot)))
const emit = defineEmits<{ changed: [] }>()
const toast = useToast()
const bySlot = computed(() => Object.fromEntries(props.equipment.map(e => [e.slot, e])))
const editing = ref<string | null>(null)
const draft = reactive({ name: '', itemLevel: undefined as number | undefined, quality: 4 })
const qualityItems = [{ value: 2, label: 'Inhabituel' }, { value: 3, label: 'Rare' }, { value: 4, label: 'Épique' }, { value: 5, label: 'Légendaire' }]

function start(slot: string) {
  const cur = bySlot.value[slot]
  Object.assign(draft, { name: cur?.name ?? '', itemLevel: cur?.itemLevel, quality: cur?.quality ?? 4 })
  editing.value = slot
}
async function save(slot: string, clear = false) {
  try {
    const item = clear || !draft.name.trim() ? null : { name: draft.name.trim(), itemLevel: draft.itemLevel, quality: draft.quality, itemId: bySlot.value[slot]?.name === draft.name.trim() ? bySlot.value[slot]!.itemId : 0 }
    await $fetch(`/api/characters/${props.name}`, { method: 'PATCH', body: { gear: { slot, item } } })
    editing.value = null
    emit('changed')
  } catch (e) { toast.add({ title: errorMessage(e), color: 'error' }) }
}
</script>

<template>
  <table class="w-full text-sm">
    <tbody>
      <tr v-for="[slot, label] in rows" :key="slot" class="border-t border-[#3d2f1c] first:border-t-0">
        <td class="w-28 py-1.5 text-neutral-400">{{ label }}</td>
        <template v-if="editing === slot">
          <td colspan="2">
            <form class="flex flex-wrap items-center gap-2" @submit.prevent="save(slot)">
              <UInput v-model="draft.name" size="xs" placeholder="Nom de l'objet" class="min-w-48 flex-1" autofocus />
              <UInputNumber v-model="draft.itemLevel" size="xs" placeholder="iLvl" :min="1" class="w-24" />
              <USelect v-model="draft.quality" :items="qualityItems" size="xs" class="w-28" />
              <UButton type="submit" icon="i-lucide-check" size="xs" />
              <UButton icon="i-lucide-x" size="xs" variant="ghost" color="neutral" @click="editing = null" />
              <UButton v-if="bySlot[slot]" icon="i-lucide-eraser" size="xs" variant="ghost" color="error" title="Vider la case" @click="save(slot, true)" />
            </form>
          </td>
        </template>
        <template v-else>
          <td>
            <span v-if="bySlot[slot]" :style="{ color: QUALITY_COLORS[bySlot[slot]!.quality ?? 1] }">{{ bySlot[slot]!.name }}</span>
            <span v-else class="text-neutral-600">vide</span>
          </td>
          <td class="w-24 text-right">
            <span class="mr-1 tabular-nums text-neutral-400">{{ bySlot[slot]?.itemLevel ?? '' }}</span>
            <UButton v-if="canEdit" icon="i-lucide-pencil" size="xs" variant="ghost" color="neutral" @click="start(slot)" />
          </td>
        </template>
      </tr>
    </tbody>
  </table>
</template>
