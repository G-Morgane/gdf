<script setup lang="ts">
/**
 * Detail d'un raid : la feuille de raid en plein ecran devant la taverne, sans interface de site.
 * Tout se gere depuis la feuille (places, composition, persos relies) ; un clic en dehors ramene a la taverne.
 */
definePageMeta({ layout: false })
const route = useRoute()
const id = String(route.params.id)
const { data, refresh } = await useFetch(`/api/raids/${id}`)
const { me } = useMe()
// Pret pour le raid (dernier scan et dernier raid logge de chaque inscrit), charge apres la feuille
const { data: readiness, refresh: refreshReadiness } = useLazyFetch(`/api/raids/${id}/readiness`, { server: false, default: () => ({}) })
const toast = useToast()
const busy = ref(false)

// Apercu d'une nouvelle composition (officier), affiche a la place de celle enregistree
const proposal = ref<{ groups: any[], bench: string[], warnings: string[], score: number } | null>(null)

// ---- Brouillon de glisser-deposer (officier) : groupes modifies a la main, enregistres d'un coup ----
type Member = { name: string, className: string, role: string, specName?: string, signupId?: string | null, character: any }
type Group = { index: number, members: Member[] }
const draft = ref<Group[] | null>(null)
const GROUP_SIZE = 5
const shownGroups = computed<Group[]>(() => draft.value ?? proposal.value?.groups ?? data.value?.sheet.groups ?? [])

const memberFromSignup = (s: any): Member => ({
  name: s.name, className: s.className ?? s.characterClass ?? '', role: s.role ?? '', signupId: s.id, character: s.character
})

function move(m: { signupId: string, toGroup?: number, targetSignupId?: string, out?: boolean }) {
  // Premier deplacement : on part des groupes affiches, avec une place par groupe (raidSize / 5)
  const nGroups = Math.max(Math.ceil((data.value?.sheet.raidSize ?? 40) / GROUP_SIZE), ...shownGroups.value.map(g => g.index))
  const groups: Group[] = draft.value ?? Array.from({ length: nGroups }, (_, i) => ({
    index: i + 1, members: [...(shownGroups.value.find(g => g.index === i + 1)?.members ?? [])]
  }))
  const from = groups.find(g => g.members.some(x => x.signupId === m.signupId))
  const fromIdx = from?.members.findIndex(x => x.signupId === m.signupId) ?? -1
  const signup = data.value?.signups.find(s => s.id === m.signupId)
  const member = from ? from.members[fromIdx]! : signup ? memberFromSignup(signup) : null
  if (!member) return

  if (m.out) {
    if (from) from.members.splice(fromIdx, 1)
  } else if (m.toGroup) {
    const to = groups.find(g => g.index === m.toGroup)!
    const targetIdx = m.targetSignupId ? to.members.findIndex(x => x.signupId === m.targetSignupId) : -1
    if (targetIdx >= 0) {
      // Depose sur un joueur : echange (ou le remplace s'il venait d'une liste hors groupes)
      const target = to.members[targetIdx]!
      to.members[targetIdx] = member
      if (from) from.members[fromIdx] = target
    } else {
      if (from === to) return
      if (to.members.length >= GROUP_SIZE) {
        toast.add({ title: `Groupe ${to.index} complet : dépose le joueur sur quelqu'un pour les échanger`, color: 'warning' })
        return
      }
      if (from) from.members.splice(fromIdx, 1)
      to.members.push(member)
    }
  }
  draft.value = groups
}

// Listes du bas recalculees en direct pendant le brouillon : non places, selon leur statut Raid-Helper
const placedIds = computed(() => new Set(shownGroups.value.flatMap(g => g.members.map(m => m.signupId))))
const lists = computed(() => {
  const sheet = data.value!.sheet
  if (!draft.value) return { reserve: sheet.reserve, tentative: sheet.tentative, absent: sheet.absent, unplaced: sheet.unplaced }
  const free = data.value!.signups.filter(s => !placedIds.value.has(s.id))
  return {
    reserve: free.filter(s => s.status === 'bench' || !s.status || ['primary', 'late'].includes(s.status))
      .map(s => ({ ...s, overflow: s.status !== 'bench' })),
    tentative: free.filter(s => s.status === 'tentative'),
    absent: free.filter(s => s.status === 'absence'),
    unplaced: []
  }
})

// Roster pour relier un inscrit a son perso (officiers seulement)
const { data: roster } = useFetch('/api/roster', { lazy: true, default: () => [], immediate: false, key: 'raid-roster' })
const characterItems = computed(() => roster.value.map(c => ({ label: c.name, value: c.id })))
watch(() => me.value?.isOfficer, (officer) => { if (officer && !roster.value.length) refreshNuxtData('raid-roster') }, { immediate: true })

async function run(action: () => Promise<unknown>, success?: string) {
  busy.value = true
  try {
    await action()
    if (success) toast.add({ title: success, color: 'success' })
  } catch (e) { toast.add({ title: errorMessage(e), color: 'error' }) } finally { busy.value = false }
}

const saveSize = (raidSize: number) => run(async () => {
  await $fetch(`/api/raids/${id}`, { method: 'PATCH', body: { raidSize } })
  proposal.value = null
  draft.value = null
  await refresh()
}, `${raidSize} places`)

// Recalcul : apercu a partir des inscrits actuels ; validation : enregistre la composition affichee (recalculee)
const recompute = () => run(async () => {
  draft.value = null
  proposal.value = await $fetch(`/api/raids/${id}/optimize`, { method: 'POST', body: {} })
})
const validate = () => run(async () => {
  if (draft.value) {
    // Composition organisee a la main
    const groups = draft.value.map(g => ({ index: g.index, signupIds: g.members.map(m => m.signupId).filter((x): x is string => !!x) }))
    await $fetch(`/api/raids/${id}/composition`, { method: 'POST', body: { groups } })
  } else {
    await $fetch(`/api/raids/${id}/optimize`, { method: 'POST', body: { save: true } })
  }
  draft.value = null
  proposal.value = null
  await refresh()
}, 'Composition enregistrée')
function cancel() {
  draft.value = null
  proposal.value = null
}

const link = (signupId: string, characterId: number | null) => run(async () => {
  await $fetch(`/api/raids/signups/${signupId}`, { method: 'PATCH', body: { characterId } })
  await refresh()
  refreshReadiness()
  if (draft.value) {
    // Brouillon garde : on met juste a jour le perso affiche (avatar, nom, classe)
    const s = data.value?.signups.find(x => x.id === signupId)
    for (const g of draft.value) for (const m of g.members) if (m.signupId === signupId && s) Object.assign(m, memberFromSignup(s))
  } else if (proposal.value) await recompute()
}, 'Perso relié')
</script>

<template>
  <TavernScene v-if="data" class="raid-scene">
    <RaidSheet
      :title="data.raid.title" :start-at="data.raid.startAt" :leader-name="data.raid.leaderName" :discord-url="data.discordUrl"
      :groups="shownGroups" :raid-size="data.sheet.raidSize"
      :reserve="lists.reserve" :tentative="lists.tentative" :absent="lists.absent" :unplaced="lists.unplaced"
      :warnings="draft ? undefined : proposal?.warnings" :source="draft || proposal ? 'preview' : data.sheet.source"
      :can-manage="!!me?.isOfficer" :busy="busy" :character-items="characterItems" :readiness="readiness"
      @update:raid-size="saveSize" @validate="validate" @recompute="recompute" @cancel-preview="cancel" @link="link" @move="move"
    />
  </TavernScene>
</template>

<style scoped>
/* Le cadre en bois reste en place, la feuille defile a l'interieur quand le raid est long */
.raid-scene :deep(.sheet-frame) { display: flex; flex-direction: column; min-height: 0; max-height: 100%; }
.raid-scene :deep(.sheet) { min-height: 0; overflow-y: auto; scrollbar-width: thin; scrollbar-color: rgb(106 68 38 / 0.5) transparent; }
</style>
