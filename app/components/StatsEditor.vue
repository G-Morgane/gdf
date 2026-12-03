<script setup lang="ts">
/** Saisie des stats d'un objet : stats principales toujours visibles, les autres ajoutees a la demande. */
const model = defineModel<ItemStats>({ required: true })
const primary = STAT_DEFS.filter(d => 'primary' in d && d.primary)
const extraShown = ref<StatKey[]>(STAT_DEFS.filter(d => !('primary' in d) && model.value[d.key]).map(d => d.key))
const extraOptions = computed(() => STAT_DEFS.filter(d => !('primary' in d) && !extraShown.value.includes(d.key)).map(d => ({ value: d.key, label: d.label })))
const toAdd = ref<StatKey | undefined>()
watch(toAdd, (k) => { if (k) { extraShown.value.push(k); nextTick(() => { toAdd.value = undefined }) } })
const label = (k: StatKey) => STAT_DEFS.find(d => d.key === k)!.label
// Toucher, critique... se saisissent en % mais se stockent en score, comme le jeu les donne
const rating = (k: StatKey) => (STAT_DEFS.find(d => d.key === k) as { rating?: number }).rating ?? 1
const shown = (k: StatKey) => model.value[k] != null ? Math.round((model.value[k]! / rating(k)) * 10) / 10 : undefined
function set(k: StatKey, v: number | null | undefined) {
  const next = { ...model.value }
  if (v) next[k] = Math.round(v * rating(k))
  else delete next[k]
  model.value = next
}
function removeExtra(k: StatKey) { set(k, 0); extraShown.value = extraShown.value.filter(x => x !== k) }
</script>

<template>
  <div class="space-y-2">
    <div class="grid grid-cols-2 gap-2 sm:grid-cols-3">
      <UFormField v-for="d in primary" :key="d.key" :label="d.label" size="xs">
        <UInputNumber :model-value="model[d.key]" size="xs" class="w-full" @update:model-value="v => set(d.key, v)" />
      </UFormField>
    </div>
    <div v-for="k in extraShown" :key="k" class="flex items-end gap-2">
      <UFormField :label="label(k)" size="xs" class="flex-1"><UInputNumber :model-value="shown(k)" :step="rating(k) > 1 ? 0.1 : 1" size="xs" class="w-full" @update:model-value="v => set(k, v)" /></UFormField>
      <UButton icon="i-lucide-x" size="xs" variant="ghost" color="neutral" @click="removeExtra(k)" />
    </div>
    <USelect v-model="toAdd" :items="extraOptions" placeholder="Ajouter une stat" size="xs" class="w-full" />
  </div>
</template>
