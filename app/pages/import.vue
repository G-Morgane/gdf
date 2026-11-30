<script setup lang="ts">
const text = ref('')
const loading = ref(false)
interface UploadResult { roster: number, characters: number, members: number, loot: { created: number, duplicates: number, unknownPlayers: string[] } }
const result = ref<UploadResult | null>(null)
const toast = useToast()
async function upload() {
  loading.value = true
  try {
    result.value = await $fetch<UploadResult>('/api/addon/upload', { method: 'POST', body: JSON.parse(text.value) })
    toast.add({ title: 'Import réussi', description: `${result.value!.roster} membres, ${result.value!.characters} personnages, ${result.value!.members} stuff(s) de membres, ${result.value!.loot.created} butin(s) à valider` })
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
      <li>En raid, l'addon note aussi le butin épique distribué (<code>/fge butin</code> pour le compteur). Il arrive sur la page Butin, à valider. Après l'envoi, <code>/fge purge</code> vide la liste (les doublons sont de toute façon ignorés).</li>
    </ol>
    <UTextarea v-model="text" :rows="12" placeholder="Colle l'export JSON ici" class="w-full font-mono text-xs" />
    <UButton label="Envoyer" icon="i-lucide-upload" :loading="loading" :disabled="!text" @click="upload" />
    <UAlert v-if="result && (result.loot.created || result.loot.duplicates || result.loot.unknownPlayers.length)" color="primary" variant="subtle" icon="i-game-icons-chest" title="Butin détecté">
      <template #description>
        <p>{{ result.loot.created }} objet(s) à valider, {{ result.loot.duplicates }} doublon(s) ignoré(s).</p>
        <p v-if="result.loot.unknownPlayers.length">Joueurs inconnus du roster (ignorés) : {{ result.loot.unknownPlayers.join(', ') }}</p>
        <NuxtLink v-if="result.loot.created" to="/loot" class="underline">Valider sur la page Butin</NuxtLink>
      </template>
    </UAlert>
  </div>
</template>
