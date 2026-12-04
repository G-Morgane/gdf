<script setup lang="ts">
/** Formulaire de creation d'objet (catalogue). */
const props = defineProps<{ name?: string, initialSlot?: string }>()
const emit = defineEmits<{ created: [item: { id: number, name: string, slot: string | null, itemLevel: number | null, quality: number | null }], cancel: [] }>()
const toast = useToast()
const form = reactive({ name: props.name ?? '', slot: props.initialSlot as string | undefined, itemLevel: undefined as number | undefined, source: '', quality: 4 })
watch(() => props.name, v => { form.name = v ?? '' })
const slotItems = Object.entries(ITEM_SLOT_LABELS).map(([value, label]) => ({ value, label }))
const qualityItems = [{ value: 3, label: 'Rare' }, { value: 4, label: 'Épique' }, { value: 5, label: 'Légendaire' }]
const saving = ref(false)
async function save() {
  saving.value = true
  try {
    const item = await $fetch('/api/items', { method: 'POST', body: { ...form, source: form.source || null, slot: form.slot ?? null, itemLevel: form.itemLevel ?? null } })
    await refreshNuxtData('items-catalog')
    emit('created', item as any)
  } catch (e) { toast.add({ title: errorMessage(e), color: 'error' }) } finally { saving.value = false }
}
</script>

<template>
  <form class="grid gap-3 sm:grid-cols-2" @submit.prevent="save">
    <UFormField label="Nom" class="sm:col-span-2"><UInput v-model="form.name" class="w-full" required /></UFormField>
    <UFormField label="Emplacement"><USelect v-model="form.slot" :items="slotItems" placeholder="Choisir" class="w-full" /></UFormField>
    <UFormField label="Niveau d'objet"><UInputNumber v-model="form.itemLevel" :min="1" class="w-full" /></UFormField>
    <UFormField label="Source (boss)"><UInput v-model="form.source" placeholder="Ragnaros" class="w-full" /></UFormField>
    <UFormField label="Qualité"><USelect v-model="form.quality" :items="qualityItems" class="w-full" /></UFormField>
    <div class="flex justify-end gap-2 sm:col-span-2">
      <UButton label="Annuler" variant="ghost" color="neutral" @click="emit('cancel')" />
      <UButton type="submit" label="Ajouter au catalogue" :loading="saving" :disabled="!form.name" />
    </div>
  </form>
</template>
