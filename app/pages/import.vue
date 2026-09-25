<script setup lang="ts">
const text = ref('')
const loading = ref(false)
const result = ref<{ roster: number, characters: number } | null>(null)
const toast = useToast()
async function upload() {
  loading.value = true
  try {
    result.value = await $fetch<{ roster: number, characters: number }>('/api/addon/upload', { method: 'POST', body: JSON.parse(text.value) })
    toast.add({ title: 'Import réussi', description: `${result.value!.roster} membres, ${result.value!.characters} personnages` })
    text.value = ''
  } catch (e: any) {
    toast.add({ title: 'Erreur', description: e?.data?.statusMessage ?? e.message, color: 'error' })
  } finally { loading.value = false }
}
</script>

<template>
  <div class="space-y-4 max-w-3xl">
    <h1 class="text-2xl font-semibold">Import addon</h1>
    <ol class="list-decimal ml-5 text-sm space-y-1 text-neutral-600 dark:text-neutral-300">
      <li>Installe l'addon <code>ForeverGuildExport</code> (dossier <code>addon/</code> du projet).</li>
      <li>En jeu, ouvre la fenêtre de guilde et chaque fenêtre de métier pour que l'addon scanne.</li>
      <li>Tape <code>/fge</code> : une fenêtre affiche l'export, Ctrl+A puis Ctrl+C.</li>
      <li>Colle ici et envoie.</li>
    </ol>
    <UTextarea v-model="text" :rows="12" placeholder="Colle l'export JSON ici" class="w-full font-mono text-xs" />
    <UButton label="Envoyer" icon="i-lucide-upload" :loading="loading" :disabled="!text" @click="upload" />
  </div>
</template>
