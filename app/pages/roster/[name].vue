<script setup lang="ts">
import type { BisCompare } from '~/components/PaperdollSlot.vue'
import { equipSlots } from '~~/server/utils/loot'

const route = useRoute()
const router = useRouter()
const { data, error, refresh } = await useFetch(`/api/characters/${route.params.name}`)
const avatarOpen = ref(false)
const toast = useToast()
const { formatDate } = useWow()
if (error.value) throw createError({ statusCode: 404, statusMessage: 'Personnage inconnu' })
const c = computed(() => data.value!.character)

// Onglets facon fenetre de personnage, l'onglet actif est garde dans l'URL (?tab=combats)
const TABS = [
  { id: 'apercu', label: 'Aperçu', icon: 'i-game-icons-visored-helm' },
  { id: 'butin', label: 'BiS et butin', icon: 'i-game-icons-chest' },
  { id: 'donjons', label: 'Donjons', icon: 'i-game-icons-dungeon-gate' },
  { id: 'combats', label: 'Combats', icon: 'i-game-icons-crossed-swords' }
] as const
const tab = computed({
  get: () => TABS.some(t => t.id === route.query.tab) ? route.query.tab as string : 'apercu',
  set: v => router.replace({ query: { ...route.query, tab: v === 'apercu' ? undefined : v } })
})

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
// Profil de raid : classe, spe, main ou reroll
const classItems = Object.entries(CLASS_LABELS).map(([value, label]) => ({ value, label }))
const specItems = computed(() => c.value.className ? CLASS_SPECS[c.value.className] ?? [] : [])
async function patchProfile(body: Record<string, unknown>) {
  try { await $fetch(`/api/characters/${c.value.name}`, { method: 'PATCH', body }); await refresh() } catch (e) { toast.add({ title: errorMessage(e), color: 'error' }) }
}

// BiS ranges par case du personnage. Anneaux et bijoux : un BiS deja porte reste sur sa case,
// les autres vont par priorite sur les cases les plus faibles ; les surplus s'affichent sur les deux.
const selectedSlot = ref<string | null>(null)
const bisDone = computed(() => data.value!.bis.filter(b => b.obtainedAt).length)
type BisRow = NonNullable<typeof data.value>['bis'][number]
const bisBySlot = computed(() => {
  const out: Record<string, BisCompare[]> = {}
  const eq = c.value.equipment
  const toCompare = (b: BisRow, slot: string): BisCompare => {
    const worn = eq.find(e => e.slot === slot)
    return { id: b.item.id, name: b.item.name, itemLevel: b.item.itemLevel, quality: b.item.quality, source: b.item.source, rank: b.rank, obtained: !!b.obtainedAt || b.equipped, stats: b.item.stats,
      gain: b.item.itemLevel != null ? b.item.itemLevel - (worn?.itemLevel ?? 0) : null }
  }
  const groups: Record<string, BisRow[]> = {}
  for (const b of data.value!.bis) (groups[b.item.slot ?? ''] ??= []).push(b)
  for (const [itemSlot, list] of Object.entries(groups)) {
    const slots = equipSlots(itemSlot)
    if (!slots.length) continue
    if (slots.length === 1) { out[slots[0]!] = list.sort((a, b) => a.rank - b.rank).map(b => toCompare(b, slots[0]!)); continue }
    const free = [...slots].sort((a, b) => (eq.find(e => e.slot === a)?.itemLevel ?? 0) - (eq.find(e => e.slot === b)?.itemLevel ?? 0))
    const rest: BisRow[] = []
    for (const b of list) {
      const wornIn = slots.find(s => eq.find(e => e.slot === s)?.name.toLowerCase() === b.item.name.toLowerCase())
      if (wornIn) { (out[wornIn] ??= []).push(toCompare(b, wornIn)); free.splice(free.indexOf(wornIn), 1) } else rest.push(b)
    }
    rest.sort((a, b) => Number(!!a.obtainedAt) - Number(!!b.obtainedAt) || a.rank - b.rank)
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
    freshness: days < 2 ? 'fresh' : days < 7 ? 'ok' : 'stale'
  }
})

const fmtSec =(s?: number | null) => s == null ? '' : `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`
const ok = (v?: boolean | null) => v == null ? 'text-neutral-600' : v ? 'text-green-500' : 'text-red-500'
</script>

<template>
  <div v-if="data" class="space-y-4">
    <div class="flex flex-wrap items-baseline gap-x-4 gap-y-1">
      <!-- Avatar : cliquable pour le changer si on peut modifier le perso -->
      <button v-if="data.canEdit" type="button" class="group relative self-center" aria-label="Changer d'avatar" @click="avatarOpen = true">
        <CharacterAvatar :character="c" :size="64" />
        <span class="absolute inset-0 flex items-center justify-center rounded-md bg-black/55 opacity-0 transition-opacity group-hover:opacity-100">
          <UIcon name="i-lucide-image-plus" class="size-5 text-white" />
        </span>
      </button>
      <CharacterAvatar v-else :character="c" :size="64" class="self-center" />
      <AvatarPicker v-model:open="avatarOpen" :character="c" @select="avatar => patchProfile({ avatar })" />
      <h1 class="text-3xl font-bold">{{ c.name }}</h1>
      <ClassBadge :class-name="c.className" />
      <span v-if="c.specName" class="text-neutral-300">{{ c.specName }}</span>
      <UBadge v-if="!c.isMain" color="neutral" variant="subtle">Reroll</UBadge>
      <span class="text-neutral-500">Niveau {{ c.level ?? '?' }}, {{ c.guildRank ?? 'rang inconnu' }}</span>
      <span
        class="scan-info ml-auto self-center" :class="`is-${lastScan?.freshness ?? 'never'}`"
        :title="lastScan ? `Stuff scanné le ${formatDate(lastScan.at)}, ${lastScan.source}. Fiche mise à jour le ${formatDate(c.updatedAt)}.` : `Fiche mise à jour le ${formatDate(c.updatedAt)}.`"
      >
        <UIcon name="i-game-icons-magnifying-glass" class="size-4 shrink-0" />
        <template v-if="lastScan">Dernier scan <b>{{ lastScan.ago }}</b> <span class="scan-source">{{ lastScan.source }}</span></template>
        <template v-else>Stuff jamais scanné</template>
      </span>
    </div>

    <div class="flex gap-1 border-b border-accented">
      <button
        v-for="t in TABS" :key="t.id" type="button"
        class="wow-tab flex items-center gap-2 px-4 py-2 text-sm"
        :class="tab === t.id && 'wow-tab-active'"
        @click="tab = t.id"
      >
        <UIcon :name="t.icon" class="size-5" />{{ t.label }}
      </button>
    </div>

    <!-- Apercu : equipement, metiers, resultats -->
    <!-- @container : le livre s'affiche des que la fiche a 700 px de large (textes en cqw, avec un plancher de lisibilite) -->
    <div v-show="tab === 'apercu'" class="@container space-y-4">
      <!-- Assez de place : livre ouvert sur une table de la taverne -->
      <CharacterBook
        class="hidden @min-[700px]:block"
        :equipment="c.equipment" :name="c.name" :class-name="c.className" :race="c.race" :avatar="c.avatar" :level="c.level" :average-item-level="c.averageItemLevel"
        :professions="data.professions" :fights="data.recentFights" :snapshots="data.snapshots" :awards="data.awards"
      />
      <!-- Sinon : fenetre de personnage et cartes -->
      <div class="grid gap-4 @min-[700px]:hidden">
        <UCard class="xl:col-span-3" :ui="{ body: 'p-0 sm:p-0' }">
          <template #header>
            <div class="flex items-baseline justify-between gap-3">
              <span>Équipement</span>
              <span v-if="lastScan" class="font-sans text-xs font-normal text-neutral-400" :title="formatDate(lastScan.at)">scanné le {{ formatDate(lastScan.at) }}</span>
            </div>
          </template>
          <Paperdoll :equipment="c.equipment" :name="c.name" :class-name="c.className" :race="c.race" :avatar="c.avatar" :level="c.level" :average-item-level="c.averageItemLevel" />
        </UCard>

        <div class="xl:col-span-2 space-y-4">
          <UCard>
            <template #header><span>Résultats en raid</span></template>
            <div v-if="lastRaid" class="grid grid-cols-2 gap-3 text-center">
              <div class="rounded-md border border-default bg-muted p-3">
                <p class="text-[11px] uppercase tracking-wider text-neutral-500">Dernier raid</p>
                <p class="text-4xl font-bold"><ParseBadge :value="lastRaid.avgParse" /></p>
                <p class="text-xs text-neutral-500">meilleur <ParseBadge :value="lastRaid.bestParse" /></p>
                <p v-if="trend != null" class="mt-1 text-xs" :class="trend >= 0 ? 'text-green-500' : 'text-red-500'">{{ trend >= 0 ? '▲' : '▼' }} {{ Math.abs(trend) }} vs raid précédent</p>
              </div>
              <div class="rounded-md border border-default bg-muted p-3">
                <p class="text-[11px] uppercase tracking-wider text-neutral-500">Moyenne</p>
                <p class="text-4xl font-bold"><ParseBadge :value="avgParse" /></p>
                <p class="text-xs text-neutral-500">record <ParseBadge :value="bestParse" /></p>
                <p class="mt-1 text-xs text-neutral-500">sur {{ perfs.length }} raid(s)</p>
              </div>
              <p class="col-span-2 text-sm">
                <NuxtLink :to="`/logs/${lastRaid.reportCode}`" class="text-gold-300 hover:underline">{{ lastRaid.title }}</NuxtLink>
                <span class="text-neutral-500">, {{ formatDate(lastRaid.startAt) }}</span>
                <span v-if="data.lastRaidRank" class="block text-neutral-400">
                  {{ data.lastRaidRank.rank }}<sup>{{ data.lastRaidRank.rank === 1 ? 'er' : 'e' }}</sup> sur {{ data.lastRaidRank.of }} {{ data.lastRaidRank.metric === 'hps' ? 'soigneurs' : 'joueurs DPS' }} de la guilde
                </span>
              </p>
            </div>
            <p v-else class="text-sm text-neutral-500">Aucun raid loggé pour l'instant.</p>
            <table v-if="perfs.length > 1" class="mt-4 w-full text-sm">
              <thead class="text-left"><tr><th class="py-1">Raid</th><th class="text-right">Parse</th><th class="text-right">Meilleur</th><th class="text-right">Morts</th></tr></thead>
              <tbody>
                <tr v-for="p in perfs" :key="p.reportCode" class="border-t border-default">
                  <td class="py-1"><NuxtLink :to="`/logs/${p.reportCode}`" class="hover:underline">{{ p.title }}</NuxtLink><p class="text-xs text-neutral-500">{{ formatDate(p.startAt) }}</p></td>
                  <td class="text-right"><ParseBadge :value="p.avgParse" /></td>
                  <td class="text-right"><ParseBadge :value="p.bestParse" /></td>
                  <td class="text-right tabular-nums">{{ p.deaths }}</td>
                </tr>
              </tbody>
            </table>
          </UCard>

          <UCard>
            <template #header><span>Métiers</span></template>
            <ul v-if="data.professions.length" class="space-y-2">
              <li v-for="p in data.professions" :key="p.id">
                <div class="flex justify-between text-sm"><span>{{ p.name }}</span><span class="tabular-nums">{{ p.skill }} / {{ p.maxSkill }}</span></div>
                <UProgress :model-value="p.skill" :max="p.maxSkill || 1" size="sm" />
              </li>
            </ul>
            <p v-else class="text-neutral-500">Pas de métier importé.</p>
          </UCard>
        </div>
      </div>

      <!-- Avec le livre : il ne montre que les deux derniers raids, l'historique complet vient ici -->
      <UCard v-if="perfs.length > 1" class="hidden @min-[700px]:block">
        <template #header><span>Historique des raids</span></template>
        <table class="w-full text-sm">
          <thead class="text-left"><tr><th class="py-1">Raid</th><th class="text-right">Parse</th><th class="text-right">Meilleur</th><th class="text-right">Morts</th></tr></thead>
          <tbody>
            <tr v-for="p in perfs" :key="p.reportCode" class="border-t border-default">
              <td class="py-1"><NuxtLink :to="`/logs/${p.reportCode}`" class="hover:underline">{{ p.title }}</NuxtLink><span class="ml-2 text-xs text-neutral-500">{{ formatDate(p.startAt) }}</span></td>
              <td class="text-right"><ParseBadge :value="p.avgParse" /></td>
              <td class="text-right"><ParseBadge :value="p.bestParse" /></td>
              <td class="text-right tabular-nums">{{ p.deaths }}</td>
            </tr>
          </tbody>
        </table>
      </UCard>

      <UCard v-if="Object.keys(byProfession).length">
        <template #header><span>Recettes connues</span></template>
        <div class="grid gap-4 md:grid-cols-2">
          <div v-for="(list, prof) in byProfession" :key="prof">
            <h3 class="mb-1 text-sm font-semibold text-highlighted">{{ prof }} ({{ list.length }})</h3>
            <ul class="text-sm columns-2 gap-4">
              <li v-for="r in list" :key="r">{{ r }}</li>
            </ul>
          </div>
        </div>
      </UCard>

      <UCard v-if="data.snapshots.length > 1" :class="data.snapshots.length <= 3 && '@min-[700px]:hidden'">
        <template #header><span>Évolution</span></template>
        <table class="w-full text-sm">
          <thead><tr class="text-left"><th>Date</th><th>Niveau</th><th>iLvl</th><th>Source</th></tr></thead>
          <tbody>
            <tr v-for="s in data.snapshots" :key="s.id" class="border-t border-default">
              <td class="py-1">{{ formatDate(s.takenAt) }}</td><td>{{ s.level ?? '' }}</td><td>{{ s.averageItemLevel ? Math.round(s.averageItemLevel) : '' }}</td><td>{{ s.source }}</td>
            </tr>
          </tbody>
        </table>
      </UCard>
    </div>

    <!-- BiS et butin : fenetre de personnage avec comparaison BiS au survol -->
    <div v-if="tab === 'butin'" class="space-y-4">
      <div class="wow-panel flex flex-wrap items-end gap-4 rounded-lg px-4 py-3">
        <UFormField label="Classe"><USelect :model-value="c.className ?? undefined" :items="classItems" :disabled="!data.canEdit" placeholder="Choisir" class="w-44" @update:model-value="v => patchProfile({ className: v, specName: null })" /></UFormField>
        <UFormField label="Spécialisation"><USelect :model-value="c.specName ?? undefined" :items="specItems" :disabled="!data.canEdit || !c.className" placeholder="Choisir" class="w-48" @update:model-value="v => patchProfile({ specName: v })" /></UFormField>
        <UCheckbox :model-value="c.isMain" :disabled="!data.canEdit" label="Personnage principal" class="pb-2" @update:model-value="v => patchProfile({ isMain: !!v })" />
        <div class="ml-auto pb-1 text-right">
          <p class="text-2xl font-bold tabular-nums text-gold-300">{{ bisDone }} / {{ data.bis.length }}</p>
          <p class="text-[11px] uppercase tracking-wider text-neutral-500">BiS obtenus</p>
        </div>
      </div>

      <div class="grid gap-4 xl:grid-cols-5">
        <UCard class="xl:col-span-3" :ui="{ body: 'p-0 sm:p-0' }">
          <template #header>
            <div class="flex flex-wrap items-center gap-3">
              <span>Équipement et BiS</span>
              <span class="text-xs normal-case text-neutral-400"><span class="text-gold-300">★</span> BiS à obtenir <span class="ml-2 text-green-400">✓</span> BiS porté</span>
            </div>
          </template>
          <Paperdoll :equipment="c.equipment" :name="c.name" :class-name="c.className" :race="c.race" :avatar="c.avatar" :level="c.level" :average-item-level="c.averageItemLevel" :compare="bisBySlot" :selected="selectedSlot" @select="s => selectedSlot = selectedSlot === s ? null : s">
            <p class="mt-3 max-w-44 text-[11px] text-neutral-500">Survole une case pour comparer ton objet à ton BiS, clique pour la gérer.</p>
          </Paperdoll>
        </UCard>

        <div class="space-y-4 xl:col-span-2">
          <UCard v-if="selectedSlot">
            <template #header>
              <div class="flex items-center gap-2">
                <span>{{ GEAR_SLOT_LABELS[selectedSlot] }}</span>
                <UButton icon="i-lucide-x" size="xs" variant="ghost" color="neutral" class="ml-auto" title="Toutes les cases" @click="selectedSlot = null" />
              </div>
            </template>
            <div class="space-y-4">
              <div>
                <p class="mb-1 text-[11px] uppercase tracking-wider text-neutral-500">Équipé</p>
                <GearEditor :name="c.name" :equipment="c.equipment" :can-edit="data.canEdit" :slots="[selectedSlot]" @changed="refresh" />
              </div>
              <div>
                <p class="mb-1 text-[11px] uppercase tracking-wider text-neutral-500">BiS pour cette case</p>
                <BisEditor :character-id="c.id" :entries="slotEntries" :can-edit="data.canEdit" compact hide-progress @changed="refresh" />
              </div>
            </div>
          </UCard>
          <UCard v-else>
            <template #header><span>Liste BiS</span></template>
            <BisEditor :character-id="c.id" :entries="data.bis" :can-edit="data.canEdit" compact @changed="refresh" />
          </UCard>

          <UCard>
            <template #header><span>Butin reçu</span><span class="ml-2 text-neutral-500">{{ data.awards.length }}</span></template>
            <ul v-if="data.awards.length" class="space-y-1 text-sm">
              <li v-for="aw in data.awards" :key="aw.id" class="flex justify-between gap-2">
                <span><ItemName :id="aw.item.id" :name="aw.item.name" :quality="aw.item.quality" /> <span class="text-xs text-neutral-500">{{ AWARD_KINDS[aw.kind] ?? aw.kind }}</span></span>
                <span class="text-neutral-500">{{ formatDate(aw.awardedAt) }}</span>
              </li>
            </ul>
            <p v-else class="text-sm text-neutral-500">Rien reçu pour l'instant.</p>
          </UCard>
        </div>
      </div>
    </div>

    <DungeonPriorities v-if="tab === 'donjons'" :name="c.name" :character-id="c.id" :can-edit="data.canEdit" :spec-name="c.specName" @changed="refresh" />

    <!-- Combats : analyses detaillees -->
    <div v-show="tab === 'combats'" class="space-y-4">
      <p v-if="!a" class="text-neutral-500">Aucun combat loggé pour l'instant.</p>
      <template v-else>
        <UCard>
          <template #header>
            <div class="flex flex-wrap items-baseline gap-2">
              <span>Top 3 pour progresser</span>
              <span class="text-sm text-neutral-500">sur les {{ a.reports }} derniers raids ({{ a.fights }} combats)</span>
            </div>
          </template>
          <ol v-if="a.top.length" class="grid gap-4 md:grid-cols-3">
            <li v-for="(t, i) in a.top" :key="t.rule" class="space-y-2 rounded-md border border-default bg-muted p-3">
              <div class="flex items-center gap-2">
                <span class="flex size-6 items-center justify-center rounded-full bg-accented text-xs font-semibold text-highlighted">{{ i + 1 }}</span>
                <SeverityBadge :severity="t.severity" />
                <span class="ml-auto text-xs text-neutral-500" title="Gain estimé à corriger ce point">impact {{ t.impact }}</span>
              </div>
              <p class="text-sm font-semibold text-gold-200">{{ t.message }}</p>
              <p class="text-sm text-neutral-300">{{ t.tip }}</p>
            </li>
          </ol>
          <p v-else class="text-sm text-neutral-500">Rien de majeur à corriger sur la période, continuer comme ça.</p>
        </UCard>

        <div class="grid gap-4 lg:grid-cols-3">
          <UCard>
            <template #header><span>Consommables</span></template>
            <div class="space-y-3">
              <RateBar label="Flacon ou élixirs" :value="a.summary.consumables.elixirs" />
              <RateBar label="Nourriture" :value="a.summary.consumables.food" />
              <RateBar label="Huile, pierre ou poison" :value="a.summary.consumables.weapon" />
              <RateBar label="Potion sur les kills longs" :value="a.summary.consumables.potionOnLongKills" :good="0.75" :warn="0.5" :hint="`${a.summary.consumables.potionsUsed} potion(s) ou rune(s) sur ${a.summary.consumables.longKills} kill(s) de plus de 90 s`" />
            </div>
          </UCard>

          <UCard>
            <template #header><span>Gameplay</span></template>
            <div class="space-y-3">
              <RateBar v-if="perfs[0]?.metric === 'dps'" label="Temps d'activité" :value="a.summary.avgActive == null ? null : a.summary.avgActive / 100" :good="0.85" :warn="0.75" />
              <RateBar v-for="cd in a.summary.cooldowns" :key="cd.name" :label="cd.label" :value="cd.usage" :good="0.85" :warn="0.65" :hint="`${cd.casts} utilisation(s) sur ${cd.possible} possibles`" />
              <p v-if="!a.summary.cooldowns.length" class="text-sm text-neutral-500">Aucun cooldown majeur suivi pour cette classe.</p>
              <div v-if="a.summary.avoidable" class="flex justify-between text-sm">
                <span>Dégâts évitables</span>
                <span class="tabular-nums" :class="a.summary.avoidable.ratio >= 1.5 ? 'text-red-500' : a.summary.avoidable.ratio > 1.1 ? 'text-amber-500' : 'text-green-500'">{{ a.summary.avoidable.ratio.toFixed(1).replace('.', ',') }} × la médiane du raid</span>
              </div>
              <div v-if="a.summary.overheal != null" class="flex justify-between text-sm">
                <span>Overheal moyen</span>
                <span class="tabular-nums" :class="a.summary.overheal > 35 && 'text-amber-500'">{{ Math.round(a.summary.overheal) }} %</span>
              </div>
            </div>
          </UCard>

          <UCard>
            <template #header><span>Morts</span><span class="ml-2 text-neutral-500">{{ a.summary.deaths }} sur {{ a.summary.fights }} combats</span></template>
            <p v-if="!a.summary.deaths" class="text-sm text-neutral-500">Aucune mort, bravo.</p>
            <template v-else>
              <p class="mb-2 text-sm">{{ a.summary.earlyDeaths }} avant la moitié du combat</p>
              <ul class="space-y-1 text-sm">
                <li v-for="d in a.summary.deathsByAbility" :key="d.ability" class="flex justify-between"><span>{{ d.ability }}</span><span class="tabular-nums text-red-400">{{ d.count }}</span></li>
              </ul>
            </template>
          </UCard>
        </div>

        <UCard v-if="bosses.length">
          <template #header><span>Parses par boss</span></template>
          <table class="w-full text-sm">
            <thead class="text-left"><tr><th class="py-1">Boss</th><th>Évolution</th><th class="text-right">Moyenne</th><th class="text-right">Dernier</th><th class="text-right">Meilleur</th></tr></thead>
            <tbody>
              <tr v-for="b in bosses" :key="b.name" class="border-t border-default">
                <td class="py-1.5">{{ b.name }}</td>
                <td><Sparkline :values="b.values" /></td>
                <td class="text-right"><ParseBadge :value="b.avg" /></td>
                <td class="text-right"><ParseBadge :value="b.last" /></td>
                <td class="text-right"><ParseBadge :value="b.best" /></td>
              </tr>
            </tbody>
          </table>
        </UCard>

        <UCard v-for="g in fightsByReport" :key="g.reportCode">
          <template #header>
            <div class="flex flex-wrap items-baseline gap-2">
              <NuxtLink :to="`/logs/${g.reportCode}`" class="hover:underline">{{ g.title }}</NuxtLink>
              <span class="text-sm text-neutral-500">{{ formatDate(g.startAt) }}</span>
            </div>
          </template>
          <div class="overflow-x-auto">
            <table class="w-full text-sm [&_td]:px-1.5 [&_th]:px-1.5 [&_th]:whitespace-nowrap">
              <thead class="text-left">
                <tr>
                  <th class="py-1">Boss</th><th>Issue</th><th class="text-right">Durée</th><th class="text-right">Parse</th><th class="text-right">Actif</th>
                  <th class="text-right" title="Usage des cooldowns majeurs">CD</th><th class="text-right" title="Dégâts évitables vs médiane du raid">Évit.</th>
                  <th class="text-center" title="Flacon ou élixirs, nourriture, arme, potions">Conso</th><th>Morts</th>
                </tr>
              </thead>
              <tbody>
                <tr v-for="f in g.fights" :key="f.id" class="border-t border-default">
                  <td class="py-1.5 whitespace-nowrap">{{ f.encounterName }}</td>
                  <td :class="f.kill ? 'text-green-500' : 'text-red-500'">{{ f.kill ? 'Kill' : 'Wipe' }}</td>
                  <td class="text-right tabular-nums">{{ fmtSec(f.durationSec) }}</td>
                  <td class="text-right"><ParseBadge :value="f.parsePercent" /></td>
                  <td class="text-right tabular-nums" :class="f.activePercent != null && f.activePercent < 85 && 'text-amber-500'">{{ f.activePercent ?? '' }}{{ f.activePercent != null ? ' %' : '' }}</td>
                  <td class="text-right tabular-nums" :class="f.cooldownUsage != null && f.cooldownUsage < 70 && 'text-amber-500'">{{ f.cooldownUsage != null ? `${f.cooldownUsage} %` : '' }}</td>
                  <td class="text-right tabular-nums" :class="f.avoidRatio != null && f.avoidRatio >= 1.5 && 'text-red-500'">{{ f.avoidRatio != null ? `${String(f.avoidRatio).replace('.', ',')}×` : '' }}</td>
                  <td class="text-center whitespace-nowrap">
                    <template v-if="f.consumables">
                      <UIcon name="i-game-icons-potion-ball" class="size-4 align-middle" :class="ok(f.consumables.flask || (f.consumables.battleElixir && f.consumables.guardianElixir))" title="Flacon ou élixirs" />
                      <UIcon name="i-game-icons-meat" class="ml-1 size-4 align-middle" :class="ok(f.consumables.food)" title="Nourriture" />
                      <UIcon name="i-game-icons-stone-sphere" class="ml-1 size-4 align-middle" :class="ok(f.consumables.weapon)" title="Huile, pierre ou poison" />
                      <span class="ml-1 text-xs tabular-nums text-neutral-400" title="Potions et runes utilisées">{{ f.consumables.potions + f.consumables.protection }}</span>
                    </template>
                  </td>
                  <td class="text-xs">
                    <span v-for="(d, i) in f.deathEvents" :key="i" class="block whitespace-nowrap text-red-400">{{ fmtSec(d.atSec) }} {{ d.ability }}</span>
                  </td>
                </tr>
              </tbody>
            </table>
          </div>
        </UCard>

        <UCard>
          <template #header><span>Historique des conseils</span></template>
          <ul v-if="data.advice.length" class="space-y-2 text-sm">
            <li v-for="ad in data.advice" :key="ad.id" class="flex gap-2"><SeverityBadge :severity="ad.severity" /><span>{{ ad.message }}</span></li>
          </ul>
          <p v-else class="text-sm text-neutral-500">Rien à signaler.</p>
        </UCard>
      </template>
    </div>
  </div>
</template>

<style scoped>
/* Dernier scan du stuff : petite etiquette, couleur selon la fraicheur */
.scan-info {
  display: inline-flex;
  align-items: center;
  gap: 0.4rem;
  padding: 0.2rem 0.6rem;
  font-size: 0.8125rem;
  color: var(--ui-text-muted);
  border: 1px solid var(--color-wood-600);
  border-radius: 9999px;
  background: rgb(0 0 0 / 0.25);
}
.scan-info b { color: var(--color-parchment); font-weight: 700; }
.scan-source { color: var(--ui-text-dimmed); }
.scan-info.is-fresh { border-color: rgb(120 190 90 / 0.55); }
.scan-info.is-fresh :deep(svg), .scan-info.is-fresh .iconify { color: #8fd16a; }
.scan-info.is-ok :deep(svg), .scan-info.is-ok .iconify { color: var(--color-gold-400); }
.scan-info.is-stale, .scan-info.is-never { border-color: rgb(220 120 60 / 0.6); }
.scan-info.is-stale :deep(svg), .scan-info.is-stale .iconify,
.scan-info.is-never :deep(svg), .scan-info.is-never .iconify { color: #e8844a; }
</style>
