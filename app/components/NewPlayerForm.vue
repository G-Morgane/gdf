<script setup lang="ts">
const emit = defineEmits<{ created: [name: string], cancel: [] }>()
const toast = useToast()
const form = reactive({ name: '', className: undefined as string | undefined, specName: undefined as string | undefined, isMain: true })
const classItems = Object.entries(CLASS_LABELS).map(([value, label]) => ({ value, label }))
const specItems = computed(() => form.className ? CLASS_SPECS[form.className] ?? [] : [])
watch(() => form.className, () => { form.specName = undefined })
const saving = ref(false)
async function save() {
  saving.value = true
  try {
    await $fetch('/api/characters', { method: 'POST', body: form })
    emit('created', form.name.trim())
  } catch (e) { toast.add({ title: errorMessage(e), color: 'error' }) } finally { saving.value = false }
}
</script>

<template>
  <form class="grid gap-3 sm:grid-cols-2" @submit.prevent="save">
    <UFormField label="Nom du personnage" class="sm:col-span-2"><UInput v-model="form.name" class="w-full" required autofocus /></UFormField>
    <UFormField label="Classe"><USelect v-model="form.className" :items="classItems" placeholder="Choisir" class="w-full" /></UFormField>
    <UFormField label="Spécialisation"><USelect v-model="form.specName" :items="specItems" :disabled="!form.className" placeholder="Choisir" class="w-full" /></UFormField>
    <UCheckbox v-model="form.isMain" label="Personnage principal (décocher pour un reroll)" class="sm:col-span-2" />
    <div class="flex justify-end gap-2 sm:col-span-2">
      <UButton label="Annuler" variant="ghost" color="neutral" @click="emit('cancel')" />
      <UButton type="submit" label="Ajouter" :loading="saving" :disabled="form.name.trim().length < 2" />
    </div>
  </form>
</template>
