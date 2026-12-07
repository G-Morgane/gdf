<script setup lang="ts">
/**
 * Builds de talents d'une page classe x spe : les builds des membres (mis en avant par un officier d'abord),
 * le calculateur pour les voir, et pour en composer un (raid, donjons, leveling...) avec ses explications.
 * Les styles sp-* (boutons, champs, puces) viennent de la page classe x spe.
 */
type Build = {
  id: number, title: string, kind: string, points: Record<string, number>, notes: string | null, featured: boolean
  authorId: string, authorName: string, sourceUrl: string | null, createdAt: string
}
const props = defineProps<{ classSlug: string, specSlug: string, className: string, data: ClassData | null }>()
const toast = useToast()
const { me } = useMe()

const { data: builds, refresh } = useFetch<Build[]>('/api/talent-builds', {
  query: computed(() => ({ classe: props.classSlug, spe: props.specSlug })), default: () => []
})
const selectedId = ref<number | null>(null)
// Builds tires des guides Wowhead (importes chaque semaine), a part de ceux des membres
const isGuide = (b: Build) => b.authorId === 'wowhead'
const groups = computed(() => [
  { key: 'guide', label: 'Conseillés par le guide Wowhead', items: builds.value.filter(isGuide) },
  { key: 'guild', label: 'Builds de la guilde', items: builds.value.filter(b => !isGuide(b)) }
].filter(g => g.items.length))
const selected = computed(() => builds.value.find(b => b.id === selectedId.value) ?? builds.value[0] ?? null)

// Composition : nouveau build (id null) ou modification ; sans aucun build, le calculateur est directement a remplir
const editingId = ref<number | null | undefined>(undefined)
const editing = computed(() => editingId.value !== undefined || !builds.value.length)
const emptyForm = () => ({ title: '', kind: 'raid' as BuildKind, notes: '', featured: false, points: {} as Record<string, number> })
const form = reactive(emptyForm())
const saving = ref(false)
const boxEl = ref<HTMLElement>()

const points = computed({
  get: () => editing.value ? form.points : (selected.value?.points ?? {}),
  set: (v) => { form.points = v }
})
const split = (p: Record<string, number>) => props.data ? pointsSplit(props.data.trees, p) : ''
const spent = computed(() => props.data ? totalPoints(props.data.trees, form.points) : 0)
const canEdit = (b: Build) => !!me.value && (me.value.isOfficer || me.value.id === b.authorId)

function start(b?: Build, from?: Build) {
  Object.assign(form, b
    ? { title: b.title, kind: b.kind as BuildKind, notes: b.notes ?? '', featured: b.featured, points: { ...b.points } }
    : { ...emptyForm(), points: from ? { ...from.points } : {} })
  editingId.value = b?.id ?? null
  nextTick(() => boxEl.value?.scrollIntoView({ behavior: 'smooth', block: 'nearest' }))
}
function cancel() {
  editingId.value = undefined
  Object.assign(form, emptyForm())
}
watch(() => `${props.classSlug}/${props.specSlug}`, () => { cancel(); selectedId.value = null })

async function save() {
  saving.value = true
  try {
    const body = { ...form, classe: props.classSlug, spe: props.specSlug }
    const row = editingId.value
      ? await $fetch<Build>(`/api/talent-builds/${editingId.value}`, { method: 'PATCH', body })
      : await $fetch<Build>('/api/talent-builds', { method: 'POST', body })
    toast.add({ title: editingId.value ? 'Build modifié' : 'Build publié, merci !', color: 'success' })
    cancel()
    await refresh()
    selectedId.value = row.id
  } catch (e) { toast.add({ title: errorMessage(e), color: 'error' }) } finally { saving.value = false }
}
async function remove(b: Build) {
  if (!confirm(`Supprimer le build « ${b.title} » ?`)) return
  try {
    await $fetch(`/api/talent-builds/${b.id}`, { method: 'DELETE' })
    selectedId.value = null
    await refresh()
  } catch (e) { toast.add({ title: errorMessage(e), color: 'error' }) }
}
async function toggleFeatured(b: Build) {
  try {
    await $fetch(`/api/talent-builds/${b.id}`, { method: 'PATCH', body: { title: b.title, kind: b.kind, notes: b.notes, points: b.points, featured: !b.featured } })
    await refresh()
  } catch (e) { toast.add({ title: errorMessage(e), color: 'error' }) }
}
</script>

<template>
  <section ref="boxEl">
    <div class="sp-subtitle">
      <UIcon name="i-game-icons-skills" class="size-5 shrink-0 text-[#6b3424]" /><h2>Talents</h2><span class="sp-rule" />
      <button v-if="builds.length && !editing" type="button" class="sp-btn" @click="start()">
        <UIcon name="i-game-icons-quill-ink" class="size-4" /> Composer un build
      </button>
    </div>

    <p v-if="!data" class="sp-note">Les arbres de talents ne sont pas encore importés.</p>
    <template v-else>
      <!-- Builds enregistres -->
      <template v-if="builds.length && !editing">
        <div v-for="g in groups" :key="g.key" class="tb-group">
          <p class="tb-group-label">{{ g.label }}</p>
          <div class="tb-list">
            <button
              v-for="b in g.items" :key="b.id" type="button" class="tb-build" :class="{ 'is-on': selected?.id === b.id }"
              @click="selectedId = b.id"
            >
              <UIcon v-if="b.featured" name="i-game-icons-round-star" class="size-3.5 text-[#b8860b]" title="Mis en avant par un officier" />
              <span class="tb-title">{{ b.title }}</span>
              <span v-if="!isGuide(b)" class="tb-kind">{{ BUILD_KINDS[b.kind as BuildKind] ?? b.kind }}</span>
              <span class="tb-split">{{ split(b.points) }}</span>
            </button>
          </div>
        </div>
      </template>

      <!-- Formulaire de composition -->
      <form v-if="editing" class="tb-form" @submit.prevent="save">
        <p class="sp-note">
          <template v-if="!builds.length">Aucun build encore pour cette spé : compose le premier en cliquant sur les talents, puis publie-le.</template>
          <template v-else>{{ editingId ? 'Modifie le build' : 'Compose ton build' }} en cliquant sur les talents.</template>
        </p>
        <div class="flex flex-wrap items-end gap-3">
          <label class="sp-field min-w-56 flex-1">
            <span>Nom du build</span>
            <input v-model="form.title" required minlength="2" maxlength="100" placeholder="Ex. Raid MC, 31/20/0 Frappe mortelle">
          </label>
          <div class="sp-cats">
            <button v-for="k in BUILD_KIND_KEYS" :key="k" type="button" class="sp-chip" :class="{ 'is-on': form.kind === k }" @click="form.kind = k">{{ BUILD_KINDS[k] }}</button>
          </div>
        </div>
      </form>

      <div class="mt-3">
        <TalentCalculator v-model="points" :trees="data.trees" :class-name="className" :readonly="!editing" />
      </div>

      <form v-if="editing" class="tb-form" @submit.prevent="save">
        <label class="sp-field">
          <span>Pourquoi ces choix (facultatif)</span>
          <textarea v-model="form.notes" rows="3" maxlength="6000" placeholder="Pour quel contenu, quels talents sont flexibles, ce qu'on peut changer selon le groupe..." />
        </label>
        <div class="flex flex-wrap items-center gap-4">
          <label v-if="me?.isOfficer" class="sp-check"><input v-model="form.featured" type="checkbox"> Mettre en avant</label>
          <span class="ml-auto flex gap-2">
            <button v-if="builds.length" type="button" class="sp-btn is-ghost" @click="cancel">Annuler</button>
            <button type="submit" class="sp-btn is-ink" :disabled="saving || !spent || form.title.trim().length < 2">{{ editingId ? 'Enregistrer' : 'Publier le build' }}</button>
          </span>
        </div>
      </form>

      <!-- Build affiche : explications et actions -->
      <div v-else-if="selected" class="tb-view">
        <p v-if="selected.notes" class="tb-notes">{{ selected.notes }}</p>
        <p class="sp-meta">
          <template v-if="isGuide(selected)">
            Build du guide Wowhead, importé {{ timeAgo(selected.createdAt) }}
            <template v-if="selected.sourceUrl">· <a :href="selected.sourceUrl" target="_blank" rel="noopener">lire le guide (anglais)</a></template>
          </template>
          <template v-else>Build de {{ selected.authorName }}, {{ timeAgo(selected.createdAt) }}</template>
          · <button type="button" @click="start(undefined, selected)">repartir de ce build</button>
          <template v-if="canEdit(selected)">
            · <button type="button" @click="start(selected)">modifier</button>
            · <button type="button" @click="remove(selected)">supprimer</button>
          </template>
          <template v-if="me?.isOfficer">· <button type="button" @click="toggleFeatured(selected)">{{ selected.featured ? 'ne plus mettre en avant' : 'mettre en avant' }}</button></template>
        </p>
      </div>
    </template>
  </section>
</template>

<style scoped>
.sp-subtitle .sp-btn { margin-left: 0.2rem; padding: 0.2rem 0.6rem; font-size: 0.85rem; }
.tb-group + .tb-group { margin-top: 0.6rem; }
.tb-group-label { margin-top: 0.2rem; font-family: 'Alegreya', Georgia, serif; font-size: 0.82rem; font-style: italic; font-weight: 700; color: #6a4426; }
.tb-list { display: flex; flex-wrap: wrap; gap: 0.4rem; margin-top: 0.3rem; }
.tb-build {
  display: inline-flex; align-items: center; gap: 0.4rem; padding: 0.25rem 0.6rem; border-radius: 0.35rem;
  border: 1px solid rgb(106 68 38 / 0.4); background: rgb(120 80 40 / 0.06); text-align: left; transition: background 0.15s;
}
.tb-build:hover { background: rgb(120 70 30 / 0.14); }
.tb-build.is-on { border-color: #6b3424; background: rgb(107 52 36 / 0.16); box-shadow: inset 0 -2px 0 color-mix(in srgb, var(--class) 60%, #6b3424); }
.tb-title { font-family: 'Alegreya', Georgia, serif; font-size: 0.98rem; font-weight: 700; color: #3a1f0f; }
.tb-kind { padding: 0 0.35rem; border-radius: 9999px; font-size: 0.7rem; font-weight: 700; color: #5a3a1a; background: rgb(120 70 30 / 0.14); }
.tb-split { font-size: 0.8rem; color: #6a4426; font-variant-numeric: tabular-nums; }
.tb-form { display: grid; gap: 0.5rem; margin-top: 0.5rem; }
.tb-view { margin-top: 0.6rem; }
.tb-view .sp-meta a { text-decoration: underline; }
.tb-view .sp-meta a:hover { color: #8b2a22; }
.tb-notes { white-space: pre-line; font-size: 0.95rem; line-height: 1.4; color: #3a1f0f; }
</style>
