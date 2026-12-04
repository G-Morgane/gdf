<script setup lang="ts">
/**
 * Recherche d'objet dans le catalogue. Si le nom n'existe pas, propose de le creer :
 * l'evenement `create` remonte le nom saisi, au parent de demander slot et iLvl.
 */
interface CatalogItem { id: number, name: string, slot: string | null, itemLevel: number | null, quality: number | null }
const props = defineProps<{ placeholder?: string, size?: 'sm' | 'md' | 'lg' | 'xl', exclude?: number[], /** Seulement ces emplacements d'objet */ slots?: string[] }>()
const emit = defineEmits<{ select: [item: CatalogItem], create: [name: string] }>()

const { data: catalog, refresh } = useFetch<CatalogItem[]>('/api/items', { key: 'items-catalog', default: () => [] })
const options = computed(() => (catalog.value ?? []).filter(i => !props.exclude?.includes(i.id) && (!props.slots || (!!i.slot && props.slots.includes(i.slot)))).map(i => ({
  ...i, label: i.name, suffix: [i.slot ? ITEM_SLOT_LABELS[i.slot] : null, i.itemLevel].filter(Boolean).join(' ')
})))
const selected = ref<typeof options.value[number] | undefined>()
watch(selected, (v) => { if (v) { emit('select', v); nextTick(() => { selected.value = undefined }) } })
defineExpose({ refresh })
</script>

<template>
  <UInputMenu
    v-model="selected" :items="options" :placeholder="placeholder ?? 'Nom de l\'objet'" :size="size ?? 'md'"
    icon="i-lucide-search" create-item class="w-full" :ui="{ content: 'min-w-80' }"
    @create="name => emit('create', name)"
  >
    <template #item-label="{ item }">
      <span :style="{ color: QUALITY_COLORS[item.quality ?? 4] }">{{ item.name }}</span>
      <span class="ml-2 text-xs text-neutral-500">{{ item.suffix }}</span>
    </template>
  </UInputMenu>
</template>
