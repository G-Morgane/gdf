<script setup lang="ts">
/**
 * Donjons a faire en priorite pour un personnage, d'apres la liste BiS Wowhead de sa spe et son stuff porte.
 * Ecrit sur une double page du livre (deux colonnes) ; chaque objet se compare au survol avec celui porte.
 */
const props = defineProps<{ name: string, characterId: number, canEdit: boolean, specName: string | null }>()
const emit = defineEmits<{ changed: [] }>()
const toast = useToast()
const { formatDate } = useWow()
const { data, pending } = useFetch(() => `/api/dungeons/${props.name}`, { watch: [() => props.specName] })

type Upgrade = NonNullable<typeof data.value>['upgrades'][number]
const top = computed(() => data.value?.dungeons ?? [])
const others = computed(() => {
  const out: Record<string, Upgrade[]> = {}
  for (const u of (data.value?.others ?? []) as Upgrade[]) (out[u.sourceType] ??= []).push(u)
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
/** Objet propose (fiche Wowhead en francais si importee) et objet porte, pour l'infobulle de comparaison */
const proposed = (u: Upgrade) => ({
  name: u.info?.name ?? u.item.name, quality: u.item.quality ?? u.info?.quality, itemLevel: u.info?.itemLevel ?? null, stats: u.info?.stats ?? null,
  binding: u.info?.binding ?? null, source: u.info?.source ?? null, itemId: u.item.wowItemId
})
/** Source ecrite par le guide Wowhead (anglais, parfois vide : « Zone Drop ( ) ») */
function guideSource(text: string | null | undefined) {
  const t = (text ?? '').replace(/\(\s*\)/g, '').replace(/\s{2,}/g, ' ').trim()
  if (!t) return ''
  return ({ 'Zone Drop': 'Butin de zone', 'Quest': 'Quête', 'World Drop': 'Butin du monde', 'Crafted': 'Artisanat' } as Record<string, string>)[t] ?? t
}
const worn = (u: Upgrade) => u.current && { name: u.current.name, quality: u.current.quality, itemLevel: u.current.itemLevel, stats: u.current.stats, itemId: u.current.itemId }
</script>

<template>
  <div class="dp">
    <p v-if="pending && !data" class="dp-muted">Chargement...</p>

    <p v-else-if="!data?.spec" class="dp-muted">
      <template v-if="!specName">Choisis ta spécialisation sous ton nom, dans l'Aperçu, pour voir les donjons à faire.</template>
      <template v-else>Wowhead n'a pas encore de liste BiS WoW: Forever pour « {{ specName }} ».</template>
    </p>

    <p v-else-if="!data.imported" class="dp-muted">Les listes Wowhead ne sont pas encore importées. Un officier peut les importer depuis la page Donjons.</p>

    <template v-else>
      <p class="dp-intro">
        D'après la liste BiS Wowhead de ta spé et ton équipement actuel. Survole un objet pour le comparer à ce que tu portes.
        <a :href="data.url!" target="_blank" rel="noopener" class="dp-link">Voir le guide<UIcon name="i-lucide-external-link" class="size-3" /></a>
        <span v-if="data.syncedAt" class="dp-muted"> Liste du {{ formatDate(data.syncedAt) }}.</span>
        <button v-if="canEdit" type="button" class="dp-link" :disabled="importing" @click="importBis">
          <UIcon :name="importing ? 'i-lucide-loader-circle' : 'i-lucide-list-plus'" :class="importing && 'animate-spin'" />Ajouter la liste Wowhead à mes BiS
        </button>
      </p>

      <p v-if="!top.length" class="dp-muted">Aucun objet de donjon ne t'améliore encore. Bien joué !</p>

      <section v-for="(d, i) in top" :key="d.zoneId" class="dp-zone">
        <h3 class="dp-zone-title">
          <span class="dp-rank">{{ i + 1 }}</span>{{ d.zoneName }}
          <span class="dp-zone-meta">{{ d.slots }} case(s) améliorée(s), intérêt {{ d.score }}</span>
        </h3>
        <ul class="dp-list">
          <li v-for="u in d.upgrades" :key="u.item.id">
            <span class="dp-slot">{{ slotLabel(u.slot) }}</span>
            <ItemCompareHover :item="proposed(u)" :current="worn(u)" :slot-label="slotLabel(u.slot)" />
            <span class="dp-rank-label" :class="{ 'is-bis': /bis/i.test(u.rankLabel) }">{{ u.rankLabel }}</span>
            <span class="dp-muted">{{ u.info?.bossFr ?? guideSource(u.sourceName) }}</span>
          </li>
        </ul>
      </section>

      <section v-if="others.length" class="dp-zone">
        <h3 class="dp-zone-title">Hors donjon <span class="dp-zone-meta">{{ data.others.length }} objet(s)</span></h3>
        <div v-for="[type, list] in others" :key="type" class="dp-other">
          <p class="dp-other-type">{{ SOURCE_TYPE_LABELS[type] ?? type }}</p>
          <ul class="dp-list">
            <li v-for="u in list" :key="u.item.id">
              <span class="dp-slot">{{ slotLabel(u.slot) }}</span>
              <ItemCompareHover :item="proposed(u)" :current="worn(u)" :slot-label="slotLabel(u.slot)" />
              <span class="dp-muted">{{ u.info?.source ?? [guideSource(u.sourceName), u.zoneName].filter(Boolean).join(', ') }}</span>
            </li>
          </ul>
        </div>
      </section>
    </template>
  </div>
</template>

<style scoped>
/* Deux colonnes, une par page : l'ecart enjambe la reliure (BookPage « both » : 1322 de large, reliure de 98) */
.dp { columns: 2; column-gap: 7.4%; column-fill: balance; font-size: max(1.15cqw, 12px); }
.dp-intro { break-inside: avoid; margin-bottom: 1.2cqw; font-style: italic; color: #4a2a14; line-height: 1.45; }
.dp-link { display: inline-flex; align-items: center; gap: 0.3cqw; margin-left: 0.4cqw; font-style: normal; font-weight: 700; color: #8b2a22; }
.dp-link:hover { text-decoration: underline; }
.dp-muted { font-style: italic; color: #6a4a2a; }
.dp-zone { break-inside: avoid; margin-bottom: 1.3cqw; }
.dp-zone-title {
  display: flex;
  align-items: baseline;
  gap: 0.6cqw;
  font-family: 'Almendra', 'Alegreya', Georgia, serif;
  font-size: max(1.75cqw, 14px);
  font-weight: 700;
  color: #3a2212;
  padding-bottom: 0.25cqw;
  border-bottom: 1px solid rgb(139 42 34 / 0.55);
  margin-bottom: 0.5cqw;
}
.dp-rank { font-size: 0.85em; color: #8b2a22; }
.dp-rank::after { content: '.'; }
.dp-zone-meta { margin-left: auto; font-family: 'Alegreya', Georgia, serif; font-size: max(0.95cqw, 10px); font-weight: 500; font-style: italic; color: #6a4a2a; white-space: nowrap; }
.dp-list { display: flex; flex-direction: column; gap: 0.25cqw; }
.dp-list li { display: flex; flex-wrap: wrap; align-items: baseline; column-gap: 0.6cqw; }
.dp-slot { width: 5.6cqw; flex-shrink: 0; font-size: 0.85em; color: #6a4a2a; }
.dp-rank-label { font-size: 0.75em; font-weight: 700; text-transform: uppercase; letter-spacing: 0.05em; color: #7a5a3a; }
.dp-rank-label.is-bis { color: #a8741f; }
.dp-other { margin-top: 0.5cqw; }
.dp-other-type { font-size: 0.8em; font-weight: 700; text-transform: uppercase; letter-spacing: 0.08em; color: #8b2a22; }
</style>
