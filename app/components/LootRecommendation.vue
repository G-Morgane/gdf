<script setup lang="ts">
/** Recommandation d'attribution pour un objet : candidats classes, detail du score, bouton Attribuer. */
const props = defineProps<{ itemId: number, compact?: boolean }>()
const emit = defineEmits<{ awarded: [] }>()
const { me } = useMe()
const toast = useToast()
const { data, refresh, status } = useFetch(() => `/api/items/${props.itemId}`, { watch: [() => props.itemId] })
defineExpose({ refresh })

const equip = ref(true)
const showAll = ref(false)
const recos = computed(() => data.value?.recommendations ?? [])
const shown = computed(() => showAll.value ? recos.value : recos.value.slice(0, 5))
const awarding = ref<number | null>(null)

async function award(characterId: number, name: string) {
  awarding.value = characterId
  try {
    await $fetch('/api/loot', { method: 'POST', body: { itemId: props.itemId, characterId, equip: equip.value } })
    toast.add({ title: `${data.value?.item.name} attribué à ${name}`, color: 'success', icon: 'i-game-icons-open-treasure-chest' })
    await refresh()
    await refreshNuxtData(['items-catalog', 'loot-journal'])
    emit('awarded')
  } catch (e) { toast.add({ title: errorMessage(e), color: 'error' }) } finally { awarding.value = null }
}
</script>

<template>
  <div v-if="data" class="space-y-3">
    <div class="flex flex-wrap items-center gap-3">
      <ItemName :id="data.item.id" :name="data.item.name" :quality="data.item.quality" :item-level="data.item.itemLevel" class="text-lg" />
      <span v-if="data.item.slot" class="text-sm text-neutral-400">{{ ITEM_SLOT_LABELS[data.item.slot] }}</span>
      <span v-if="data.item.source" class="text-sm text-neutral-500">{{ data.item.source }}</span>
      <TensionBadge :level="data.tension" :count="data.wishers.filter(w => !w.obtainedAt).length" />
      <span v-if="statLines(data.item.stats).length" class="text-xs text-neutral-300">{{ statLines(data.item.stats).map(l => formatStat(l.key, l.value)).join(', ') }}</span>
      <UCheckbox v-if="me?.isOfficer" v-model="equip" label="Équiper sur la fiche du joueur" class="ml-auto" />
    </div>
    <p v-if="!data.item.slot || !data.item.itemLevel" class="text-xs text-amber-400">
      Emplacement ou niveau d'objet manquant : la comparaison avec le stuff actuel est désactivée.
      <NuxtLink :to="`/items/${data.item.id}`" class="underline">Compléter la fiche</NuxtLink>
    </p>

    <p v-if="!recos.length" class="text-sm text-neutral-500">
      Personne ne l'a dans sa liste BiS et aucun joueur d'une classe concernée n'y gagne. Ajoute-le dans la liste BiS d'un joueur pour obtenir une recommandation.
    </p>
    <ol v-else class="space-y-2">
      <li v-for="(r, i) in shown" :key="r.characterId" class="flex flex-wrap items-center gap-3 rounded border p-2.5" :class="i === 0 ? 'border-gold-600 bg-gold-950/40' : 'border-[#3d2f1c] bg-black/20'">
        <span class="flex size-7 shrink-0 items-center justify-center rounded-full border font-[family-name:var(--font-display)] text-sm font-bold" :class="i === 0 ? 'border-gold-500 text-gold-300' : 'border-neutral-700 text-neutral-400'">{{ i + 1 }}</span>
        <div class="min-w-40">
          <NuxtLink :to="`/roster/${r.name}?tab=butin`" class="font-semibold hover:underline">{{ r.name }}</NuxtLink>
          <div class="flex items-center gap-2 text-xs text-neutral-400"><ClassBadge :class-name="r.className" :label="r.specName ?? undefined" /><UBadge size="sm" variant="outline" :color="r.kind === 'bis' ? 'primary' : 'neutral'">{{ AWARD_KINDS[r.kind] }}</UBadge></div>
        </div>
        <div v-if="!compact" class="flex flex-1 flex-wrap gap-1">
          <span v-for="p in r.parts" :key="p.label" class="rounded px-1.5 py-0.5 text-xs" :class="p.points >= 0 ? 'bg-green-950/60 text-green-300' : 'bg-red-950/60 text-red-300'">{{ p.label }} {{ p.points >= 0 ? '+' : '' }}{{ p.points }}</span>
        </div>
        <span class="ml-auto text-xl font-bold tabular-nums" :class="i === 0 ? 'text-gold-300' : 'text-neutral-300'">{{ r.score }}</span>
        <UButton v-if="me?.isOfficer" size="sm" :variant="i === 0 ? 'solid' : 'outline'" label="Attribuer" :loading="awarding === r.characterId" @click="award(r.characterId, r.name)" />
      </li>
    </ol>
    <UButton v-if="recos.length > 5" variant="link" color="neutral" size="sm" :label="showAll ? 'Voir moins' : `Voir les ${recos.length} candidats`" @click="showAll = !showAll" />
  </div>
  <div v-else-if="status === 'pending'" class="text-sm text-neutral-500">Calcul de la recommandation...</div>
</template>
