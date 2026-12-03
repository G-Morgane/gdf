<script setup lang="ts">
import type { BisCompare } from '~/components/PaperdollSlot.vue'
import { equipSlots } from '~~/server/utils/loot'

const route = useRoute()
const { data, error, refresh } = await useFetch(`/api/characters/${route.params.name}`)
const avatarOpen = ref(false)
const toast = useToast()
const { formatDate } = useWow()
if (error.value) throw createError({ statusCode: 404, statusMessage: 'Personnage inconnu' })
const c = computed(() => data.value!.character)

// Chaque onglet est une double page du livre (pages/roster.vue), l'onglet est garde dans l'URL (?tab=combats).
// Les coins tournent d'un onglet a l'autre ; avant l'Apercu, on revient au registre.
const tab = computed<BookTab>(() => BOOK_TABS.find(t => t.id === route.query.tab)?.id ?? 'apercu')
const nav = useBookNav()
const registrePage = useRegistrePage()
const tabTo = (id: BookTab) => ({ path: `/roster/${route.params.name}`, query: id === 'apercu' ? {} : { tab: id } })
watchEffect(() => {
  const i = BOOK_TABS.findIndex(t => t.id === tab.value)
  const prev = BOOK_TABS[i - 1]
  const next = BOOK_TABS[i + 1]
  nav.value = {
    prev: prev ? tabTo(prev.id) : { path: '/roster', query: registrePage.value ? { p: registrePage.value } : {} },
    prevLabel: prev ? prev.label : 'Registre de la guilde',
    next: next ? tabTo(next.id) : null,
    nextLabel: next?.label,
    foot: [c.value.name, BOOK_TABS[i]!.label]
  }
})
useHead({ title: () => c.value.name })

const byProfession = computed(() => {
  const out: Record<string, string[]> = {}
  for (const r of data.value?.recipes ?? []) (out[r.professionName] ??= []).push(r.recipeName)
  for (const list of Object.values(out)) list.sort()
  return out
})
const perfs = computed(() => data.value?.performances ?? [])
const lastRaid = computed(() => perfs.value[0] ?? null)
const avgParse = computed(() => perfs.value.length ? Math.round(perfs.value.reduce((s, p) => s + p.avgParse, 0) / perfs.value.length) : null)
const bestParse = computed(() => perfs.value.length ? Math.max(...perfs.value.map(p => p.bestParse)) : null)
const trend = computed(() => perfs.value.length >= 2 ? perfs.value[0]!.avgParse - perfs.value[1]!.avgParse : null)

const a = computed(() => data.value?.analysis ?? null)
const bosses = computed(() => Object.entries(data.value?.bossHistory ?? {}).map(([name, list]) => ({
  name, values: list.map(l => l.parse), last: list.at(-1)!.parse, best: Math.max(...list.map(l => l.parse)),
  avg: Math.round(list.reduce((s, l) => s + l.parse, 0) / list.length)
})))
const fightsByReport = computed(() => {
  type Fight = NonNullable<typeof data.value>['recentFights'][number]
  const out: Array<{ reportCode: string, title: string | null, startAt: string | null, fights: Fight[] }> = []
  for (const f of data.value?.recentFights ?? []) {
    let g = out.find(x => x.reportCode === f.reportCode)
    if (!g) out.push(g = { reportCode: f.reportCode, title: f.title, startAt: f.startAt, fights: [] })
    g.fights.push(f)
  }
  return out
})
// Profil de raid (sous le nom, dans l'Apercu) : spe et main ou reroll
async function patchProfile(body: Record<string, unknown>) {
  try { await $fetch(`/api/characters/${c.value.name}`, { method: 'PATCH', body }); await refresh() } catch (e) { toast.add({ title: errorMessage(e), color: 'error' }) }
}

// BiS ranges par case du personnage. Anneaux et bijoux : un BiS deja porte reste sur sa case,
// les autres vont par priorite sur les cases les plus faibles ; les surplus s'affichent sur les deux.
const selectedSlot = ref<string | null>(null)
const bisDone = computed(() => data.value!.bis.filter(b => b.obtainedAt || b.equipped).length)
// Remplissage de la liste BiS depuis un guide (remplace l'import precedent, garde les ajouts a la main)
const filling = ref<'wowhead' | 'wowtbc' | null>(null)
// Liste de reference du joueur : celle du dernier remplissage (note des objets importes)
const bisSource = computed(() => {
  const notes = data.value!.bis.map(b => b.note ?? '')
  return notes.some(n => n.startsWith('wowtbc')) ? 'wowtbc' : notes.some(n => n.startsWith('Wowhead')) ? 'wowhead' : null
})
async function fillBis(source: 'wowhead' | 'wowtbc') {
  filling.value = source
  try {
    const r = await $fetch(`/api/bis/import-${source}`, { method: 'POST', body: { characterId: c.value.id } })
    toast.add({ title: `Liste ${source === 'wowhead' ? 'Wowhead' : 'wowtbc.gg'} appliquée : ${r.added} objet(s) ajouté(s)`, color: 'success' })
    await refresh()
  } catch (e) { toast.add({ title: errorMessage(e), color: 'error' }) } finally { filling.value = null }
}
type BisRow = NonNullable<typeof data.value>['bis'][number]
const bisBySlot = computed(() => {
  const out: Record<string, BisCompare[]> = {}
  const eq = c.value.equipment
  const toCompare = (b: BisRow, slot: string): BisCompare => {
    const worn = eq.find(e => e.slot === slot)
    return { id: b.item.id, wowItemId: b.item.wowItemId, name: b.item.name, itemLevel: b.item.itemLevel, quality: b.item.quality, source: b.item.source, rank: b.rank, obtained: !!b.obtainedAt || b.equipped, worn: b.equippedSlot === slot, stats: b.item.stats,
      gain: b.item.itemLevel != null ? b.item.itemLevel - (worn?.itemLevel ?? 0) : null }
  }
  const groups: Record<string, BisRow[]> = {}
  for (const b of data.value!.bis) (groups[b.item.slot ?? ''] ??= []).push(b)
  for (const [itemSlot, list] of Object.entries(groups)) {
    const slots = equipSlots(itemSlot)
    if (!slots.length) continue
    // Deux mains et main droite visent la meme case : on ajoute, sans ecraser
    if (slots.length === 1) { (out[slots[0]!] ??= []).push(...list.sort((a, b) => a.rank - b.rank).map(b => toCompare(b, slots[0]!))); continue }
    const free = [...slots].sort((a, b) => (eq.find(e => e.slot === a)?.itemLevel ?? 0) - (eq.find(e => e.slot === b)?.itemLevel ?? 0))
    const rest: BisRow[] = []
    for (const b of list) {
      const wornIn = slots.find(s => s === b.equippedSlot)
      if (wornIn) { (out[wornIn] ??= []).push(toCompare(b, wornIn)); free.splice(free.indexOf(wornIn), 1) } else rest.push(b)
    }
    rest.sort((a, b) => Number(!!a.obtainedAt || a.equipped) - Number(!!b.obtainedAt || b.equipped) || a.rank - b.rank)
    rest.forEach((b, i) => {
      const targets = free[i] ? [free[i]!] : slots
      for (const s of targets) (out[s] ??= []).push(toCompare(b, s))
    })
  }
  return out
})
const slotEntries = computed(() => {
  if (!selectedSlot.value) return []
  const ids = new Set((bisBySlot.value[selectedSlot.value] ?? []).map(b => b.id))
  return data.value!.bis.filter(b => ids.has(b.item.id))
})

// Dernier scan du stuff (snapshot le plus recent) : date, origine et fraicheur
const lastScan = computed(() => {
  const s = data.value?.snapshots[0]
  if (!s) return null
  const days = (Date.now() - new Date(s.takenAt).getTime()) / 86_400_000
  return {
    at: s.takenAt,
    ago: timeAgo(s.takenAt),
    source: SCAN_SOURCE_LABELS[s.source] ?? s.source,
    freshness: days < 2 ? 'fresh' : days < 7 ? 'ok' : 'stale',
    title: `Stuff scanné le ${formatDate(s.takenAt)}, ${SCAN_SOURCE_LABELS[s.source] ?? s.source}. Fiche mise à jour le ${formatDate(c.value.updatedAt)}.`
  }
})

const fmtSec =(s?: number | null) => s == null ? '' : `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`
const ok = (v?: boolean | null) => v == null ? 'text-neutral-600' : v ? 'text-green-500' : 'text-red-500'
</script>

<template>
  <div v-if="data">
    <!-- ===== Apercu ===== -->
    <CharacterBook
      v-if="tab === 'apercu'"
      :equipment="c.equipment" :name="c.name" :class-name="c.className" :race="c.race" :avatar="c.avatar" :level="c.level" :average-item-level="c.averageItemLevel"
      :professions="data.professions" :fights="data.recentFights" :snapshots="data.snapshots" :awards="data.awards"
      :scan="lastScan" :sources="data.equipmentSources" :bindings="data.equipmentBindings" :ranks="data.gearRanks"
        :spec-name="c.specName" :is-main="c.isMain" :can-edit-profile="data.canEdit" @profile="patchProfile" :can-edit-avatar="data.canEdit" @avatar="avatarOpen = true"
    />

    <!-- ===== BiS et butin : fenetre de personnage avec comparaison BiS au survol ===== -->
    <template v-else-if="tab === 'butin'">
      <!-- Meme page gauche que l'Apercu, cases comparees a la liste BiS -->
      <CharacterBook
        left-only
        :equipment="c.equipment" :name="c.name" :class-name="c.className" :race="c.race" :avatar="c.avatar" :level="c.level" :average-item-level="c.averageItemLevel"
        :professions="[]" :fights="[]" :snapshots="[]" :awards="[]" :scan="lastScan" :sources="data.equipmentSources" :bindings="data.equipmentBindings" :ranks="data.gearRanks"
        :spec-name="c.specName" :is-main="c.isMain" :can-edit-profile="data.canEdit" @profile="patchProfile"
        :compare="bisBySlot" :selected="selectedSlot" @select="s => selectedSlot = selectedSlot === s ? null : s"
      />
      <BookPage side="right">
        <div class="bk-bis-count">
          <p class="bk-hint">Pastille verte : BiS de ta liste ou du guide. Bleu presque BiS, orange loin dans le guide, rouge absent.<br>Survole une case pour comparer, clique pour la gérer.</p>
          <span class="bk-big">{{ bisDone }} / {{ data.bis.length }}</span>
          <span class="bk-label">BiS obtenus</span>
        </div>
        <section v-if="selectedSlot" class="bk-sec">
          <h3 class="bk-h">
            {{ GEAR_SLOT_LABELS[selectedSlot] }}
            <UButton icon="i-lucide-x" size="xs" variant="ghost" color="neutral" class="ml-auto" title="Toutes les cases" @click="selectedSlot = null" />
          </h3>
          <p class="bk-label">Équipé</p>
          <GearEditor :name="c.name" :equipment="c.equipment" :can-edit="data.canEdit" :slots="[selectedSlot]" @changed="refresh" />
          <p class="bk-label mt-3">BiS pour cette case</p>
          <BisEditor :character-id="c.id" :entries="slotEntries" :can-edit="data.canEdit" compact hide-progress @changed="refresh" />
        </section>
        <section v-else class="bk-sec">
          <h3 class="bk-h">Liste BiS</h3>
          <div v-if="data.canEdit" class="bk-fill">
            <span>{{ bisSource ? 'Basée sur' : 'Remplir avec la liste de' }}</span>
            <button v-for="src in (['wowhead', 'wowtbc'] as const)" :key="src" type="button" :class="bisSource === src && 'is-on'" :disabled="!!filling" :title="bisSource === src ? 'Réappliquer cette liste' : 'Remplacer par cette liste (garde les ajouts à la main)'" @click="fillBis(src)">
              <UIcon :name="filling === src ? 'i-lucide-loader-circle' : 'i-lucide-list-plus'" :class="filling === src && 'animate-spin'" />{{ src === 'wowhead' ? 'Wowhead' : 'wowtbc.gg' }}
            </button>
          </div>
          <BisEditor :character-id="c.id" :entries="data.bis" :can-edit="data.canEdit" compact @changed="refresh" />
        </section>
        <section class="bk-sec">
          <h3 class="bk-h">Butin reçu <span class="bk-count">{{ data.awards.length }}</span></h3>
          <ul v-if="data.awards.length" class="space-y-1">
            <li v-for="aw in data.awards" :key="aw.id" class="flex justify-between gap-2">
              <span><ItemName :id="aw.item.id" :name="aw.item.name" :quality="aw.item.quality" /> <span class="bk-muted">{{ AWARD_KINDS[aw.kind] ?? aw.kind }}</span></span>
              <span class="bk-muted whitespace-nowrap">{{ formatDate(aw.awardedAt) }}</span>
            </li>
          </ul>
          <p v-else class="bk-muted">Rien reçu pour l'instant.</p>
        </section>
      </BookPage>
    </template>

    <!-- ===== Donjons : les donjons a faire, sur la double page ===== -->
    <template v-else-if="tab === 'donjons'">
      <BookPage side="both" title="Donjons à faire">
        <DungeonPriorities :name="c.name" :character-id="c.id" :can-edit="data.canEdit" :spec-name="c.specName" @changed="refresh" />
      </BookPage>
    </template>

    <!-- ===== Combats : analyse a gauche, detail des raids a droite ===== -->
    <template v-else-if="tab === 'combats'">
      <BookPage side="left" title="Pour progresser">
        <p v-if="!a" class="bk-muted">Aucun combat loggé pour l'instant.</p>
        <template v-else>
          <p class="bk-muted mb-2">Sur les {{ a.reports }} derniers raids ({{ a.fights }} combats).</p>
          <ol v-if="a.top.length" class="space-y-3">
            <li v-for="(t, i) in a.top" :key="t.rule" class="bk-advice">
              <div class="flex items-center gap-2">
                <span class="bk-num">{{ i + 1 }}</span>
                <SeverityBadge :severity="t.severity" />
                <span class="bk-muted ml-auto" title="Gain estimé à corriger ce point">impact {{ t.impact }}</span>
              </div>
              <p class="font-bold">{{ t.message }}</p>
              <p>{{ t.tip }}</p>
            </li>
          </ol>
          <p v-else class="bk-muted">Rien de majeur à corriger sur la période, continuer comme ça.</p>

          <section class="bk-sec">
            <h3 class="bk-h">Consommables</h3>
            <div class="space-y-3">
              <RateBar label="Flacon ou élixirs" :value="a.summary.consumables.elixirs" />
              <RateBar label="Nourriture" :value="a.summary.consumables.food" />
              <RateBar label="Huile, pierre ou poison" :value="a.summary.consumables.weapon" />
              <RateBar label="Potion sur les kills longs" :value="a.summary.consumables.potionOnLongKills" :good="0.75" :warn="0.5" :hint="`${a.summary.consumables.potionsUsed} potion(s) ou rune(s) sur ${a.summary.consumables.longKills} kill(s) de plus de 90 s`" />
            </div>
          </section>
          <section class="bk-sec">
            <h3 class="bk-h">Gameplay</h3>
            <div class="space-y-3">
              <RateBar v-if="perfs[0]?.metric === 'dps'" label="Temps d'activité" :value="a.summary.avgActive == null ? null : a.summary.avgActive / 100" :good="0.85" :warn="0.75" />
              <RateBar v-for="cd in a.summary.cooldowns" :key="cd.name" :label="cd.label" :value="cd.usage" :good="0.85" :warn="0.65" :hint="`${cd.casts} utilisation(s) sur ${cd.possible} possibles`" />
              <p v-if="!a.summary.cooldowns.length" class="bk-muted">Aucun cooldown majeur suivi pour cette classe.</p>
              <div v-if="a.summary.avoidable" class="flex justify-between">
                <span>Dégâts évitables</span>
                <span class="tabular-nums" :class="a.summary.avoidable.ratio >= 1.5 ? 'text-red-500' : a.summary.avoidable.ratio > 1.1 ? 'text-amber-700' : 'text-green-500'">{{ a.summary.avoidable.ratio.toFixed(1).replace('.', ',') }} × la médiane du raid</span>
              </div>
              <div v-if="a.summary.overheal != null" class="flex justify-between">
                <span>Overheal moyen</span>
                <span class="tabular-nums" :class="a.summary.overheal > 35 && 'text-amber-700'">{{ Math.round(a.summary.overheal) }} %</span>
              </div>
            </div>
          </section>
          <section class="bk-sec">
            <h3 class="bk-h">Morts <span class="bk-count">{{ a.summary.deaths }} sur {{ a.summary.fights }} combats</span></h3>
            <p v-if="!a.summary.deaths" class="bk-muted">Aucune mort, bravo.</p>
            <template v-else>
              <p class="mb-2">{{ a.summary.earlyDeaths }} avant la moitié du combat</p>
              <ul class="space-y-1">
                <li v-for="d in a.summary.deathsByAbility" :key="d.ability" class="flex justify-between"><span>{{ d.ability }}</span><span class="tabular-nums text-red-500">{{ d.count }}</span></li>
              </ul>
            </template>
          </section>
        </template>
      </BookPage>

      <BookPage side="right" title="Raids loggés">
        <p v-if="!a" class="bk-muted">Rien à montrer pour l'instant.</p>
        <template v-else>
          <section v-if="bosses.length" class="bk-sec">
            <h3 class="bk-h">Parses par boss</h3>
            <table class="bk-table">
              <thead><tr><th>Boss</th><th>Évolution</th><th class="text-right">Moy.</th><th class="text-right">Dernier</th><th class="text-right">Meilleur</th></tr></thead>
              <tbody>
                <tr v-for="b in bosses" :key="b.name">
                  <td>{{ b.name }}</td>
                  <td><Sparkline :values="b.values" /></td>
                  <td class="text-right"><ParseBadge :value="b.avg" /></td>
                  <td class="text-right"><ParseBadge :value="b.last" /></td>
                  <td class="text-right"><ParseBadge :value="b.best" /></td>
                </tr>
              </tbody>
            </table>
          </section>

          <section v-for="g in fightsByReport" :key="g.reportCode" class="bk-sec">
            <h3 class="bk-h">
              <NuxtLink :to="`/logs/${g.reportCode}`" class="hover:underline">{{ g.title }}</NuxtLink>
              <span class="bk-count">{{ formatDate(g.startAt) }}</span>
            </h3>
            <div class="overflow-x-auto">
              <table class="bk-table">
                <thead>
                  <tr>
                    <th>Boss</th><th>Issue</th><th class="text-right">Durée</th><th class="text-right">Parse</th><th class="text-right">Actif</th>
                    <th class="text-right" title="Usage des cooldowns majeurs">CD</th><th class="text-right" title="Dégâts évitables vs médiane du raid">Évit.</th>
                    <th class="text-center" title="Flacon ou élixirs, nourriture, arme, potions">Conso</th><th>Morts</th>
                  </tr>
                </thead>
                <tbody>
                  <tr v-for="f in g.fights" :key="f.id">
                    <td class="whitespace-nowrap">{{ f.encounterName }}</td>
                    <td :class="f.kill ? 'text-green-500' : 'text-red-500'">{{ f.kill ? 'Kill' : 'Wipe' }}</td>
                    <td class="text-right tabular-nums">{{ fmtSec(f.durationSec) }}</td>
                    <td class="text-right"><ParseBadge :value="f.parsePercent" /></td>
                    <td class="text-right tabular-nums" :class="f.activePercent != null && f.activePercent < 85 && 'text-amber-700'">{{ f.activePercent ?? '' }}{{ f.activePercent != null ? ' %' : '' }}</td>
                    <td class="text-right tabular-nums" :class="f.cooldownUsage != null && f.cooldownUsage < 70 && 'text-amber-700'">{{ f.cooldownUsage != null ? `${f.cooldownUsage} %` : '' }}</td>
                    <td class="text-right tabular-nums" :class="f.avoidRatio != null && f.avoidRatio >= 1.5 && 'text-red-500'">{{ f.avoidRatio != null ? `${String(f.avoidRatio).replace('.', ',')}×` : '' }}</td>
                    <td class="text-center whitespace-nowrap">
                      <template v-if="f.consumables">
                        <UIcon name="i-game-icons-potion-ball" class="size-4 align-middle" :class="ok(f.consumables.flask || (f.consumables.battleElixir && f.consumables.guardianElixir))" title="Flacon ou élixirs" />
                        <UIcon name="i-game-icons-meat" class="ml-1 size-4 align-middle" :class="ok(f.consumables.food)" title="Nourriture" />
                        <UIcon name="i-game-icons-stone-sphere" class="ml-1 size-4 align-middle" :class="ok(f.consumables.weapon)" title="Huile, pierre ou poison" />
                        <span class="bk-muted ml-1 tabular-nums" title="Potions et runes utilisées">{{ f.consumables.potions + f.consumables.protection }}</span>
                      </template>
                    </td>
                    <td>
                      <span v-for="(d, i) in f.deathEvents" :key="i" class="block whitespace-nowrap text-red-500">{{ fmtSec(d.atSec) }} {{ d.ability }}</span>
                    </td>
                  </tr>
                </tbody>
              </table>
            </div>
          </section>

          <section class="bk-sec">
            <h3 class="bk-h">Historique des conseils</h3>
            <ul v-if="data.advice.length" class="space-y-2">
              <li v-for="ad in data.advice" :key="ad.id" class="flex gap-2"><SeverityBadge :severity="ad.severity" /><span>{{ ad.message }}</span></li>
            </ul>
            <p v-else class="bk-muted">Rien à signaler.</p>
          </section>
        </template>
      </BookPage>
    </template>

    <!-- ===== Carnet : resultats en raid, historique, releves et recettes ===== -->
    <template v-else-if="tab === 'carnet'">
      <BookPage side="left" title="Résultats en raid">
        <template v-if="lastRaid">
          <div class="grid grid-cols-2 gap-3 text-center">
            <div class="bk-box">
              <p class="bk-label">Dernier raid</p>
              <p class="bk-big"><ParseBadge :value="lastRaid.avgParse" /></p>
              <p class="bk-muted">meilleur <ParseBadge :value="lastRaid.bestParse" /></p>
              <p v-if="trend != null" class="mt-1" :class="trend >= 0 ? 'text-green-500' : 'text-red-500'">{{ trend >= 0 ? '▲' : '▼' }} {{ Math.abs(trend) }} vs raid précédent</p>
            </div>
            <div class="bk-box">
              <p class="bk-label">Moyenne</p>
              <p class="bk-big"><ParseBadge :value="avgParse" /></p>
              <p class="bk-muted">record <ParseBadge :value="bestParse" /></p>
              <p class="bk-muted mt-1">sur {{ perfs.length }} raid(s)</p>
            </div>
          </div>
          <p class="mt-3">
            <NuxtLink :to="`/logs/${lastRaid.reportCode}`" class="font-bold hover:underline">{{ lastRaid.title }}</NuxtLink>
            <span class="bk-muted">, {{ formatDate(lastRaid.startAt) }}</span>
            <span v-if="data.lastRaidRank" class="block bk-muted">
              {{ data.lastRaidRank.rank }}<sup>{{ data.lastRaidRank.rank === 1 ? 'er' : 'e' }}</sup> sur {{ data.lastRaidRank.of }} {{ data.lastRaidRank.metric === 'hps' ? 'soigneurs' : 'joueurs DPS' }} de la guilde
            </span>
          </p>
          <section v-if="perfs.length > 1" class="bk-sec">
            <h3 class="bk-h">Historique des raids</h3>
            <table class="bk-table">
              <thead><tr><th>Raid</th><th class="text-right">Parse</th><th class="text-right">Meilleur</th><th class="text-right">Morts</th></tr></thead>
              <tbody>
                <tr v-for="p in perfs" :key="p.reportCode">
                  <td><NuxtLink :to="`/logs/${p.reportCode}`" class="hover:underline">{{ p.title }}</NuxtLink><p class="bk-muted">{{ formatDate(p.startAt) }}</p></td>
                  <td class="text-right"><ParseBadge :value="p.avgParse" /></td>
                  <td class="text-right"><ParseBadge :value="p.bestParse" /></td>
                  <td class="text-right tabular-nums">{{ p.deaths }}</td>
                </tr>
              </tbody>
            </table>
          </section>
        </template>
        <p v-else class="bk-muted">Aucun raid loggé pour l'instant.</p>
      </BookPage>

      <BookPage side="right" title="Relevés et recettes">
        <section class="bk-sec mt-0">
          <h3 class="bk-h">Relevés de l'équipement</h3>
          <table v-if="data.snapshots.length" class="bk-table">
            <thead><tr><th>Date</th><th>Niveau</th><th>iLvl</th><th>Source</th></tr></thead>
            <tbody>
              <tr v-for="s in data.snapshots" :key="s.id">
                <td>{{ formatDate(s.takenAt) }}</td><td>{{ s.level ?? '' }}</td><td>{{ s.averageItemLevel ? Math.round(s.averageItemLevel) : '' }}</td><td>{{ SCAN_SOURCE_LABELS[s.source] ?? s.source }}</td>
              </tr>
            </tbody>
          </table>
          <p v-else class="bk-muted">Pas encore de relevé.</p>
        </section>
        <section class="bk-sec">
          <h3 class="bk-h">Recettes connues</h3>
          <div v-if="Object.keys(byProfession).length" class="space-y-3">
            <div v-for="(list, prof) in byProfession" :key="prof">
              <h4 class="font-bold">{{ prof }} ({{ list.length }})</h4>
              <ul class="columns-2 gap-4">
                <li v-for="r in list" :key="r">{{ r }}</li>
              </ul>
            </div>
          </div>
          <p v-else class="bk-muted">Aucune recette importée.</p>
        </section>
      </BookPage>
    </template>

    <AvatarPicker v-if="data.canEdit" v-model:open="avatarOpen" :character="c" @select="avatar => patchProfile({ avatar })" />
  </div>
</template>

<style scoped>
/* Sections ecrites a l'encre sur les pages du livre */
.bk-sec { margin-top: 1.4cqw; }
.bk-sec.mt-0 { margin-top: 0; }
.bk-h {
  display: flex;
  align-items: baseline;
  gap: 0.6cqw;
  font-family: 'Almendra', 'Alegreya', Georgia, serif;
  font-size: max(1.55cqw, 13px);
  font-weight: 700;
  padding-bottom: 0.25cqw;
  border-bottom: 1px solid rgb(139 42 34 / 0.55);
  margin-bottom: 0.6cqw;
}
.bk-count { font-size: 0.8em; font-weight: 600; font-style: italic; color: #6a4a2a; }
.bk-muted { font-style: italic; color: #6a4a2a; }
.bk-fill { display: flex; flex-wrap: wrap; align-items: center; gap: 0.4cqw 0.8cqw; margin-bottom: 0.8cqw; font-size: max(1cqw, 11px); font-style: italic; color: #6a4a2a; }
.bk-fill button { display: inline-flex; align-items: center; gap: 0.3cqw; font-weight: 700; font-style: normal; color: #8b2a22; border-bottom: 1px dashed rgb(139 42 34 / 0.5); }
.bk-fill button:hover:not(:disabled) { border-bottom-style: solid; }
.bk-fill button:disabled { opacity: 0.6; }
.bk-fill button.is-on { color: #f1dcb4; background: #6b3424; border-radius: 0.3cqw; padding: 0 0.4cqw; border-bottom-color: transparent; }
.bk-hint { margin-bottom: 0.8cqw; font-size: max(1cqw, 11px); font-style: italic; color: #6a4a2a; }
.bk-label { font-size: max(0.85cqw, 10px); font-weight: 700; letter-spacing: 0.08em; text-transform: uppercase; color: #6a4a2a; }
.bk-big { font-size: max(2.6cqw, 22px); font-weight: 800; line-height: 1.1; font-variant-numeric: tabular-nums; }
.bk-bis-count { display: flex; align-items: baseline; gap: 0.8cqw; }
.bk-bis-count .bk-hint { flex: 1; margin: 0; }
.bk-box { padding: 0.8cqw; border: 1px solid rgb(90 55 25 / 0.3); border-radius: 0.4cqw; background: rgb(120 80 40 / 0.06); }
.bk-advice { padding: 0.7cqw 0.8cqw; border-left: max(0.25cqw, 3px) solid #8b2a22; background: rgb(120 80 40 / 0.07); }
.bk-num { display: flex; width: 1.7cqw; height: 1.7cqw; min-width: 18px; min-height: 18px; align-items: center; justify-content: center; border-radius: 9999px; font-weight: 800; color: #f1dcb4; background: #6b3424; }
.bk-table { width: 100%; border-collapse: collapse; font-size: 0.95em; }
.bk-table th { padding: 0.2cqw 0.4cqw; text-align: left; font-weight: 800; white-space: nowrap; border-bottom: 1px solid rgb(90 55 25 / 0.45); }
.bk-table td { padding: 0.3cqw 0.4cqw; border-bottom: 1px solid rgb(90 55 25 / 0.2); }
</style>
