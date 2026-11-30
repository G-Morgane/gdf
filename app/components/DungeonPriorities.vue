<script setup lang="ts">
/** Donjons a faire en priorite pour un personnage, d'apres la liste BiS Wowhead de sa spe et son stuff porte. */
const props = defineProps<{ name: string, characterId: number, canEdit: boolean, specName: string | null }>()
const emit = defineEmits<{ changed: [] }>()
const toast = useToast()
const { formatDate } = useWow()
const { data, pending } = useFetch(() => `/api/dungeons/${props.name}`, { watch: [() => props.specName] })

const top = computed(() => data.value?.dungeons ?? [])
const others = computed(() => {
  type Other = NonNullable<typeof data.value>['upgrades'][number]
  const out: Record<string, Other[]> = {}
  for (const u of (data.value?.others ?? []) as Other[]) (out[u.sourceType] ??= []).push(u)
  return Object.entries(out).sort((a, b) => b[1].length - a[1].length)
})
const importing = ref(false)
async function importBis() {
  importing.value = true
  try {
    const r = await $fetch('/api/bis/import-wowhead', { method: 'POST', body: { characterId: props.characterId } })
    toast.add({ title: r.added ? `${r.added} objet(s) ajouté(s) à ta liste BiS` : 'Ta liste BiS contient déjà ces objets', color: 'success' })
    emit('changed')
  } catch (e) { toast.add({ title: errorMessage(e), color: 'error' }) } finally { importing.value = false }
}
const slotLabel = (s: string) => ITEM_SLOT_LABELS[s] ?? s
</script>

<template>
  <div class="space-y-4">
    <div v-if="pending && !data" class="text-sm text-neutral-500">Chargement...</div>

    <UCard v-else-if="!data?.spec">
      <p class="text-sm text-neutral-300">
        <template v-if="!specName">Choisis ta spécialisation dans l'onglet « BiS et butin » pour voir les donjons à faire.</template>
        <template v-else>Wowhead n'a pas encore de liste BiS WoW: Forever pour « {{ specName }} ».</template>
      </p>
    </UCard>

    <UCard v-else-if="!data.imported">
      <p class="text-sm text-neutral-300">Les listes Wowhead ne sont pas encore importées. Un officier peut les importer depuis la page Donjons.</p>
    </UCard>

    <template v-else>
      <div class="wow-panel flex flex-wrap items-center gap-3 rounded-lg px-4 py-3 text-sm">
        <span class="text-neutral-300">D'après la liste BiS Wowhead de ta spé et ton équipement actuel.</span>
        <a :href="data.url!" target="_blank" rel="noopener" class="text-gold-300 hover:underline">Voir le guide <UIcon name="i-lucide-external-link" class="size-3" /></a>
        <span v-if="data.syncedAt" class="text-xs text-neutral-500">Liste importée le {{ formatDate(data.syncedAt) }}</span>
        <UButton v-if="canEdit" class="ml-auto" size="sm" variant="outline" icon="i-lucide-list-plus" label="Ajouter la liste Wowhead à mes BiS" :loading="importing" @click="importBis" />
      </div>

      <UCard v-if="!top.length">
        <p class="text-sm text-neutral-300">Aucun objet de donjon ne t'améliore encore. Bien joué !</p>
      </UCard>

      <div v-else class="grid gap-4 lg:grid-cols-2">
        <UCard v-for="(d, i) in top" :key="d.zoneId" :class="i === 0 && 'lg:col-span-2 ring-1 ring-gold-400/40'">
          <template #header>
            <div class="flex flex-wrap items-baseline gap-3">
              <span class="text-lg font-bold tabular-nums text-gold-300">#{{ i + 1 }}</span>
              <span class="text-base">{{ d.zoneName }}</span>
              <span class="text-xs normal-case text-neutral-400">{{ d.slots }} emplacement(s) amélioré(s), {{ d.upgrades.length }} objet(s)</span>
              <UBadge class="ml-auto" color="primary" variant="subtle">Intérêt {{ d.score }}</UBadge>
            </div>
          </template>
          <ul class="space-y-1.5 text-sm">
            <li v-for="u in d.upgrades" :key="u.item.id" class="flex flex-wrap items-baseline gap-x-2">
              <span class="w-20 shrink-0 text-xs text-neutral-500">{{ slotLabel(u.slot) }}</span>
              <ItemName :id="u.item.id" :name="u.item.name" :quality="u.item.quality" />
              <UBadge size="sm" :color="/bis/i.test(u.rankLabel) ? 'primary' : 'neutral'" variant="subtle">{{ u.rankLabel }}</UBadge>
              <span class="text-xs text-neutral-400">{{ u.sourceName }}</span>
              <span class="text-xs text-neutral-600">{{ u.current ? `remplace ${u.current.name}` : 'case vide' }}</span>
            </li>
          </ul>
        </UCard>
      </div>

      <UCard v-if="others.length">
        <template #header><span>Hors donjon</span><span class="ml-2 text-neutral-500">{{ data.others.length }}</span></template>
        <div class="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
          <div v-for="[type, list] in others" :key="type">
            <p class="mb-1 text-[11px] uppercase tracking-wider text-neutral-500">{{ SOURCE_TYPE_LABELS[type] ?? type }}</p>
            <ul class="space-y-1 text-sm">
              <li v-for="u in list" :key="u.item.id">
                <span class="mr-1 text-xs text-neutral-500">{{ slotLabel(u.slot) }}</span>
                <ItemName :id="u.item.id" :name="u.item.name" :quality="u.item.quality" />
                <span v-if="u.sourceName" class="ml-1 text-xs text-neutral-500">{{ u.sourceName }}<template v-if="u.zoneName">, {{ u.zoneName }}</template></span>
              </li>
            </ul>
          </div>
        </div>
      </UCard>
    </template>
  </div>
</template>
