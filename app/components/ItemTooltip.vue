<script setup lang="ts">
/** Infobulle d'objet facon jeu. `header` affiche un bandeau au-dessus (Equipe, BiS priorite 1...). */
const props = defineProps<{
  name?: string | null
  itemLevel?: number | null
  quality?: number | null
  slotLabel: string
  enchant?: string | null
  source?: string | null
  /** « Lié quand ramassé »... (fiche Wowhead) ; sans info, la ligne n'est pas affichee */
  binding?: string | null
  /** Place de l'objet dans le guide de la spe (BiS, proche, a remplacer) */
  rank?: { level: 'bis' | 'near' | 'meh' | 'bad', label: string } | null
  itemId?: number | null
  header?: string
  headerTone?: 'neutral' | 'gold' | 'green'
  gain?: number | null
  note?: string | null
  stats?: ItemStats | null
  /** Stats de l'objet porte : affiche l'ecart facon jeu (« Si vous remplacez cet objet ») */
  compareTo?: ItemStats | null
}>()
const RANK_TEXT = { bis: 'text-[#3fd46b]', near: 'text-[#5aa9ff]', meh: 'text-[#f0973a]', bad: 'text-[#ff5a45]' }
const QUALITY_LABELS = ['Médiocre', 'Commun', 'Inhabituel', 'Rare', 'Épique', 'Légendaire']
const lines = computed(() => statLines(props.stats))
const base = computed(() => lines.value.filter(l => 'primary' in l && l.primary))
const bonus = computed(() => lines.value.filter(l => !('primary' in l)))
const diff = computed(() => props.compareTo !== undefined && props.stats ? statDiff(props.stats, props.compareTo) : [])
</script>

<template>
  <div class="wow-tooltip w-60 rounded p-2.5 text-left text-xs">
    <p v-if="header" class="mb-1 text-[11px] uppercase tracking-wider" :class="headerTone === 'gold' ? 'text-gold-400' : headerTone === 'green' ? 'text-green-400' : 'text-neutral-400'">{{ header }}</p>
    <template v-if="name">
      <p class="text-sm font-semibold" :style="{ color: QUALITY_COLORS[quality ?? 1] }">{{ name }}</p>
      <p v-if="itemLevel" class="text-amber-300">Niveau d'objet {{ itemLevel }}</p>
      <p v-if="binding" class="text-neutral-200">{{ binding }}</p>
      <div class="flex justify-between text-neutral-200"><span>{{ slotLabel }}</span><span>{{ QUALITY_LABELS[quality ?? 1] }}</span></div>
      <p v-for="l in base" :key="l.key" class="text-neutral-100">{{ formatStat(l.key, l.value) }}</p>
      <p v-if="enchant" class="text-[#1eff00]">{{ enchant }}</p>
      <p v-for="l in bonus" :key="l.key" class="text-[#1eff00]">{{ formatStat(l.key, l.value) }}</p>
      <p v-if="gain != null" class="mt-1 font-semibold" :class="gain > 0 ? 'text-[#1eff00]' : gain < 0 ? 'text-red-400' : 'text-neutral-300'">{{ gain > 0 ? '+' : '' }}{{ gain }} niveau d'objet</p>
      <div v-if="diff.length" class="mt-1.5 border-t border-[#5c6b8a]/40 pt-1">
        <p class="text-neutral-400">Si vous remplacez cet objet :</p>
        <p v-for="d in diff" :key="d.key" :class="d.value > 0 ? 'text-[#1eff00]' : 'text-red-400'">{{ formatStat(d.key, d.value, true) }}</p>
      </div>
      <p v-if="rank" class="mt-1 font-semibold" :class="RANK_TEXT[rank.level]">{{ rank.label }}</p>
      <p v-if="source" class="mt-1 text-gold-300">Provenance : {{ source }}</p>
      <p v-if="note" class="mt-1 text-neutral-400">{{ note }}</p>
      <a
        v-if="itemId" :href="`https://www.wowhead.com/forever/fr/item=${itemId}`" target="_blank" rel="noopener"
        class="wh-link mt-1.5 inline-flex items-center gap-1 text-[#9ec5ff] hover:underline" @click.stop
      >
        Voir sur Wowhead<UIcon name="i-lucide-external-link" class="size-3" />
      </a>
    </template>
    <p v-else class="text-neutral-500">{{ slotLabel }} : emplacement vide</p>
  </div>
</template>

<style scoped>
.wow-tooltip {
  background: rgb(8 12 32 / 0.96);
  border: 1px solid #5c6b8a;
  box-shadow: 0 4px 14px rgb(0 0 0 / 0.6);
}
</style>
