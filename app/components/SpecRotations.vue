<script setup lang="ts">
/**
 * Rotations d'une page classe x spe, ecrites par les membres : une ouverture (suite de sorts) puis une liste de
 * priorites (le premier sort disponible de la liste, avec sa condition), en plusieurs versions (mono-cible, multi...).
 * Les sorts viennent des techniques de la classe (noms et icones Wowhead en francais).
 * Les styles sp-* (boutons, champs, puces) viennent de la page classe x spe.
 */
type Step = { spellId: number, note?: string }
type Rotation = {
  id: number, title: string, kind: string, opener: Step[], priority: Step[], notes: string | null, featured: boolean
  authorId: string, authorName: string, sourceUrl: string | null, createdAt: string
}
const props = defineProps<{ classSlug: string, specSlug: string, data: ClassData | null }>()
const toast = useToast()
const { me } = useMe()

const { data: rotations, refresh } = useFetch<Rotation[]>('/api/rotations', {
  query: computed(() => ({ classe: props.classSlug, spe: props.specSlug })), default: () => []
})
const selectedId = ref<number | null>(null)
const selected = computed(() => rotations.value.find(r => r.id === selectedId.value) ?? rotations.value[0] ?? null)
// Rotations tirees des guides Wowhead (importees chaque semaine), a part de celles des membres
const isGuide = (r: Rotation) => r.authorId === 'wowhead'
const groups = computed(() => [
  { key: 'guide', label: 'Tirées du guide Wowhead', items: rotations.value.filter(isGuide) },
  { key: 'guild', label: 'Rotations de la guilde', items: rotations.value.filter(r => !isGuide(r)) }
].filter(g => g.items.length))
const spellById = computed(() => new Map((props.data?.spells ?? []).map(s => [s.id, s])))
const spell = (id: number) => spellById.value.get(id) ?? { id, name: 'Sort inconnu', icon: 'inv_misc_questionmark', level: 0 }
const spellUrl = (id: number) => `https://www.wowhead.com/forever/fr/spell=${id}`

// Edition : undefined = lecture, null = nouvelle rotation, nombre = modification
const editingId = ref<number | null | undefined>(undefined)
const emptyForm = () => ({ title: '', kind: 'mono' as RotationKind, notes: '', featured: false, opener: [] as Step[], priority: [] as Step[] })
const form = reactive(emptyForm())
const saving = ref(false)
const boxEl = ref<HTMLElement>()
const canEdit = (r: Rotation) => !!me.value && (me.value.isOfficer || me.value.id === r.authorId)

function start(r?: Rotation) {
  Object.assign(form, r
    ? { title: r.title, kind: r.kind as RotationKind, notes: r.notes ?? '', featured: r.featured, opener: r.opener.map(s => ({ ...s })), priority: r.priority.map(s => ({ ...s })) }
    : emptyForm())
  editingId.value = r?.id ?? null
  nextTick(() => boxEl.value?.scrollIntoView({ behavior: 'smooth', block: 'start' }))
}
const cancel = () => { editingId.value = undefined }
watch(() => `${props.classSlug}/${props.specSlug}`, () => { cancel(); selectedId.value = null })

function move(list: Step[], k: number, d: number) {
  const j = k + d
  if (j < 0 || j >= list.length) return
  ;[list[k], list[j]] = [list[j]!, list[k]!]
}

async function save() {
  saving.value = true
  try {
    const body = { ...form, classe: props.classSlug, spe: props.specSlug }
    const row = editingId.value
      ? await $fetch<Rotation>(`/api/rotations/${editingId.value}`, { method: 'PATCH', body })
      : await $fetch<Rotation>('/api/rotations', { method: 'POST', body })
    toast.add({ title: editingId.value ? 'Rotation modifiée' : 'Rotation publiée, merci !', color: 'success' })
    cancel()
    await refresh()
    selectedId.value = row.id
  } catch (e) { toast.add({ title: errorMessage(e), color: 'error' }) } finally { saving.value = false }
}
async function remove(r: Rotation) {
  if (!confirm(`Supprimer la rotation « ${r.title} » ?`)) return
  try {
    await $fetch(`/api/rotations/${r.id}`, { method: 'DELETE' })
    selectedId.value = null
    await refresh()
  } catch (e) { toast.add({ title: errorMessage(e), color: 'error' }) }
}
async function toggleFeatured(r: Rotation) {
  try {
    await $fetch(`/api/rotations/${r.id}`, { method: 'PATCH', body: { title: r.title, kind: r.kind, notes: r.notes, opener: r.opener, priority: r.priority, featured: !r.featured } })
    await refresh()
  } catch (e) { toast.add({ title: errorMessage(e), color: 'error' }) }
}
</script>

<template>
  <section ref="boxEl">
    <div class="sp-subtitle">
      <UIcon name="i-game-icons-cycle" class="size-5 shrink-0 text-[#6b3424]" /><h2>Rotations</h2><span class="sp-rule" />
      <button v-if="editingId === undefined && data?.spells.length" type="button" class="sp-btn" @click="start()">
        <UIcon name="i-game-icons-quill-ink" class="size-4" /> Écrire une rotation
      </button>
    </div>

    <p v-if="!data?.spells.length" class="sp-note">Les sorts de la classe ne sont pas encore importés.</p>

    <!-- Lecture -->
    <template v-else-if="editingId === undefined">
      <p v-if="!rotations.length" class="sp-note">
        Pas encore de rotation pour cette spé. Ouverture, sorts par ordre de priorité, et quand les lancer :
        <button type="button" class="underline" @click="start()">écris la première</button>.
      </p>
      <template v-else>
        <div v-for="g in groups" :key="g.key" class="tb-group">
          <p class="tb-group-label">{{ g.label }}</p>
          <div class="tb-list">
            <button
              v-for="r in g.items" :key="r.id" type="button" class="tb-build" :class="{ 'is-on': selected?.id === r.id }"
              @click="selectedId = r.id"
            >
              <UIcon v-if="r.featured" name="i-game-icons-round-star" class="size-3.5 text-[#b8860b]" title="Mise en avant par un officier" />
              <span class="tb-title">{{ r.title }}</span>
            </button>
          </div>
        </div>
      </template>

      <div v-if="selected" class="rt-view">
        <template v-if="selected.opener.length">
          <h3 class="rt-h">Ouverture</h3>
          <ol class="rt-opener">
            <li v-for="(s, k) in selected.opener" :key="k">
              <a :href="spellUrl(s.spellId)" target="_blank" rel="noopener" class="rt-icon" :title="`${spell(s.spellId).name} (Wowhead, nouvel onglet)`">
                <img :src="itemIconUrl(spell(s.spellId).icon, 'medium')" :alt="spell(s.spellId).name">
                <span class="rt-n">{{ k + 1 }}</span>
              </a>
              <span class="rt-op-name">{{ spell(s.spellId).name }}</span>
              <span v-if="s.note" class="rt-op-note">{{ s.note }}</span>
            </li>
          </ol>
        </template>
        <template v-if="selected.priority.length">
          <h3 class="rt-h">Priorités <span class="sp-note">: à chaque instant, lance le premier sort disponible de la liste</span></h3>
          <ol class="rt-prio">
            <li v-for="(s, k) in selected.priority" :key="k">
              <span class="rt-rank">{{ k + 1 }}</span>
              <img :src="itemIconUrl(spell(s.spellId).icon, 'medium')" alt="" class="rt-img">
              <a :href="spellUrl(s.spellId)" target="_blank" rel="noopener" class="rt-name" title="Fiche du sort sur Wowhead (nouvel onglet)">{{ spell(s.spellId).name }}</a>
              <span v-if="s.note" class="rt-cond">{{ s.note }}</span>
            </li>
          </ol>
        </template>
        <p v-if="selected.notes" class="tb-notes mt-2">{{ selected.notes }}</p>
        <p class="sp-meta">
          <template v-if="isGuide(selected)">
            Rotation du guide Wowhead, importée {{ timeAgo(selected.createdAt) }}
            <template v-if="selected.sourceUrl">· <a :href="selected.sourceUrl" target="_blank" rel="noopener">lire le guide (anglais)</a></template>
          </template>
          <template v-else>Rotation de {{ selected.authorName }}, {{ timeAgo(selected.createdAt) }}</template>
          <template v-if="canEdit(selected)">
            · <button type="button" @click="start(selected)">modifier</button>
            · <button type="button" @click="remove(selected)">supprimer</button>
          </template>
          <template v-if="me?.isOfficer">· <button type="button" @click="toggleFeatured(selected)">{{ selected.featured ? 'ne plus mettre en avant' : 'mettre en avant' }}</button></template>
        </p>
      </div>
    </template>

    <!-- Edition -->
    <form v-else class="tb-form" @submit.prevent="save">
      <div class="flex flex-wrap items-end gap-3">
        <label class="sp-field min-w-56 flex-1">
          <span>Nom de la rotation</span>
          <input v-model="form.title" required minlength="2" maxlength="100" placeholder="Ex. Mono-cible en raid, avec Frappe mortelle">
        </label>
        <div class="sp-cats">
          <button v-for="k in ROTATION_KIND_KEYS" :key="k" type="button" class="sp-chip" :class="{ 'is-on': form.kind === k }" @click="form.kind = k">{{ ROTATION_KINDS[k] }}</button>
        </div>
      </div>

      <h3 class="rt-h">Ouverture <span class="sp-note">(facultatif) : les premiers sorts, dans l'ordre</span></h3>
      <ol v-if="form.opener.length" class="rt-edit">
        <li v-for="(s, k) in form.opener" :key="k">
          <span class="rt-rank">{{ k + 1 }}</span>
          <img :src="itemIconUrl(spell(s.spellId).icon, 'medium')" alt="" class="rt-img">
          <span class="rt-name">{{ spell(s.spellId).name }}</span>
          <input v-model="s.note" maxlength="200" placeholder="Précision (facultatif)" class="rt-note-in">
          <span class="rt-tools">
            <button type="button" title="Monter" :disabled="!k" @click="move(form.opener, k, -1)"><UIcon name="i-lucide-arrow-up" class="size-4" /></button>
            <button type="button" title="Descendre" :disabled="k === form.opener.length - 1" @click="move(form.opener, k, 1)"><UIcon name="i-lucide-arrow-down" class="size-4" /></button>
            <button type="button" title="Retirer" @click="form.opener.splice(k, 1)"><UIcon name="i-lucide-x" class="size-4" /></button>
          </span>
        </li>
      </ol>
      <SpellPicker :spells="data.spells" placeholder="Ajouter un sort à l'ouverture..." @pick="s => form.opener.push({ spellId: s.id })" />

      <h3 class="rt-h">Priorités <span class="sp-note">: du plus important au moins important, avec quand le lancer</span></h3>
      <ol v-if="form.priority.length" class="rt-edit">
        <li v-for="(s, k) in form.priority" :key="k">
          <span class="rt-rank">{{ k + 1 }}</span>
          <img :src="itemIconUrl(spell(s.spellId).icon, 'medium')" alt="" class="rt-img">
          <span class="rt-name">{{ spell(s.spellId).name }}</span>
          <input v-model="s.note" maxlength="200" placeholder="Condition : ex. si la cible a moins de 20 % de vie" class="rt-note-in">
          <span class="rt-tools">
            <button type="button" title="Monter" :disabled="!k" @click="move(form.priority, k, -1)"><UIcon name="i-lucide-arrow-up" class="size-4" /></button>
            <button type="button" title="Descendre" :disabled="k === form.priority.length - 1" @click="move(form.priority, k, 1)"><UIcon name="i-lucide-arrow-down" class="size-4" /></button>
            <button type="button" title="Retirer" @click="form.priority.splice(k, 1)"><UIcon name="i-lucide-x" class="size-4" /></button>
          </span>
        </li>
      </ol>
      <SpellPicker :spells="data.spells" placeholder="Ajouter un sort aux priorités..." @pick="s => form.priority.push({ spellId: s.id })" />

      <label class="sp-field mt-1">
        <span>Conseils (facultatif)</span>
        <textarea v-model="form.notes" rows="3" maxlength="6000" placeholder="Gestion de la ressource, cooldowns à aligner, ce qui change en multi-cibles..." />
      </label>
      <div class="flex flex-wrap items-center gap-4">
        <label v-if="me?.isOfficer" class="sp-check"><input v-model="form.featured" type="checkbox"> Mettre en avant</label>
        <span class="ml-auto flex gap-2">
          <button type="button" class="sp-btn is-ghost" @click="cancel">Annuler</button>
          <button type="submit" class="sp-btn is-ink" :disabled="saving || (!form.opener.length && !form.priority.length) || form.title.trim().length < 2">{{ editingId ? 'Enregistrer' : 'Publier la rotation' }}</button>
        </span>
      </div>
    </form>
  </section>
</template>

<style scoped>
.sp-subtitle .sp-btn { margin-left: 0.2rem; padding: 0.2rem 0.6rem; font-size: 0.85rem; }
.tb-list { display: flex; flex-wrap: wrap; gap: 0.4rem; margin-top: 0.3rem; }
.tb-build {
  display: inline-flex; align-items: center; gap: 0.4rem; padding: 0.25rem 0.6rem; border-radius: 0.35rem;
  border: 1px solid rgb(106 68 38 / 0.4); background: rgb(120 80 40 / 0.06); text-align: left; transition: background 0.15s;
}
.tb-build:hover { background: rgb(120 70 30 / 0.14); }
.tb-build.is-on { border-color: #6b3424; background: rgb(107 52 36 / 0.16); box-shadow: inset 0 -2px 0 color-mix(in srgb, var(--class) 60%, #6b3424); }
.tb-title { font-family: 'Alegreya', Georgia, serif; font-size: 0.98rem; font-weight: 700; color: #3a1f0f; }
.tb-kind { padding: 0 0.35rem; border-radius: 9999px; font-size: 0.7rem; font-weight: 700; color: #5a3a1a; background: rgb(120 70 30 / 0.14); }
.tb-form { display: grid; gap: 0.5rem; margin-top: 0.5rem; }
.tb-notes { white-space: pre-line; font-size: 0.95rem; line-height: 1.4; color: #3a1f0f; }
.tb-group + .tb-group { margin-top: 0.6rem; }
.tb-group-label { margin-top: 0.2rem; font-family: 'Alegreya', Georgia, serif; font-size: 0.82rem; font-style: italic; font-weight: 700; color: #6a4426; }
.rt-view { margin-top: 0.4rem; }
.rt-view .sp-meta a { text-decoration: underline; }
.rt-view .sp-meta a:hover { color: #8b2a22; }
.rt-h { margin-top: 0.7rem; font-family: 'Alegreya', Georgia, serif; font-size: 1.05rem; font-weight: 800; color: #4a1f0e; }
.rt-h .sp-note { font-weight: 400; }
/* Ouverture : les icones a la suite, reliees par une fleche */
.rt-opener { display: flex; flex-wrap: wrap; gap: 0.9rem 1.6rem; margin-top: 0.4rem; }
.rt-opener li { position: relative; display: grid; justify-items: center; width: 4.6rem; text-align: center; }
.rt-opener li + li::before { content: '\2192'; position: absolute; left: -1.25rem; top: 0.55rem; font-size: 1.1rem; color: #8b5a3a; }
.rt-icon { position: relative; display: block; width: 2.6rem; height: 2.6rem; border-radius: 0.3rem; border: 2px solid #6b4a2a; box-shadow: 0 1px 3px rgb(40 20 8 / 0.45); }
.rt-icon img { width: 100%; height: 100%; border-radius: 0.15rem; }
.rt-n { position: absolute; left: -0.5rem; top: -0.5rem; display: grid; place-items: center; width: 1.1rem; height: 1.1rem; border-radius: 9999px; font-size: 0.7rem; font-weight: 800; color: #f1dcb4; background: #6b3424; }
.rt-op-name { margin-top: 0.2rem; font-family: 'Alegreya', Georgia, serif; font-size: 0.8rem; font-weight: 700; line-height: 1.1; color: #3a1f0f; }
.rt-op-note { font-size: 0.72rem; font-style: italic; line-height: 1.1; color: #6a4426; }
/* Priorites : liste numerotee */
.rt-prio, .rt-edit { display: grid; gap: 0.25rem; margin-top: 0.35rem; }
.rt-prio li, .rt-edit li { display: flex; flex-wrap: wrap; align-items: center; gap: 0.5rem; padding: 0.2rem 0; border-bottom: 1px solid rgb(106 68 38 / 0.18); }
.rt-rank { width: 1.4rem; font-family: 'Alegreya', Georgia, serif; font-size: 1.05rem; font-weight: 800; text-align: right; color: #8b2a22; font-variant-numeric: tabular-nums; }
.rt-img { width: 1.8rem; height: 1.8rem; border-radius: 0.2rem; border: 1px solid #6b4a2a; }
.rt-name { font-family: 'Alegreya', Georgia, serif; font-size: 1rem; font-weight: 700; color: #3a1f0f; }
a.rt-name:hover { color: #8b2a22; text-decoration: underline; }
.rt-cond { flex-basis: 14rem; flex-grow: 1; font-size: 0.9rem; font-style: italic; color: #5a3a1a; }
.rt-note-in {
  flex: 1; min-width: 12rem; padding: 0.15rem 0.35rem; border: 0; border-bottom: 1px dashed rgb(90 55 25 / 0.55); outline: 0;
  background: rgb(255 240 210 / 0.25); font-family: 'Alegreya', Georgia, serif; font-size: 0.9rem; color: #3a1f0f;
}
.rt-note-in:focus { border-bottom: 1px solid #8b2a22; }
.rt-tools { display: inline-flex; gap: 0.15rem; color: #6a4426; }
.rt-tools button:hover:not(:disabled) { color: #8b2a22; }
.rt-tools button:disabled { opacity: 0.3; }
</style>
