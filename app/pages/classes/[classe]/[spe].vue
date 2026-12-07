<script setup lang="ts">
/**
 * Page classe x spe : liens utiles, rotation, talents, macros, conseils... ajoutes par les membres (publies tout de suite).
 * L'auteur ou un officier modifie et supprime ; un officier epingle en haut de la rubrique.
 * En bas, les joueurs de la guilde qui jouent cette spe et l'avancement de leur liste BiS.
 */
definePageMeta({ layout: false })
type Resource = { id: number, className: string, specSlug: string | null, category: string, title: string, url: string | null, body: string | null, pinned: boolean, authorId: string, authorName: string, createdAt: string, updatedAt: string }

const route = useRoute()
const toast = useToast()
const { me } = useMe()
const page = computed(() => guidePage(String(route.params.classe), String(route.params.spe)))
if (!page.value) throw createError({ statusCode: 404, statusMessage: 'Classe ou spé inconnue', fatal: true })

const { data, refresh } = await useFetch<{ resources: Resource[] }>('/api/class-resources', {
  query: { classe: computed(() => route.params.classe), spe: computed(() => route.params.spe) }
})
const { data: roster } = useFetch('/api/roster', { default: () => [] })

const color = computed(() => CLASS_COLORS[page.value!.className] ?? '#6a4426')
const otherSpecs = computed(() => GUIDE_CLASSES[page.value!.className]!.specs)
const sources = computed(() => guideSources(page.value!.classSlug, page.value!.specSlug))
// Arbres de talents et sorts de la classe (calculateur et rotations), les memes pour les trois spes
const { data: classData } = useFetch<ClassData>(() => `/api/class-data/${page.value!.classSlug}`, { key: `class-data-${String(route.params.classe)}` })
useHead({ title: () => `${page.value?.specName} · ${CLASS_LABELS[page.value?.className ?? '']}` })

// Rubriques : filtre (dans l'adresse, ?r=macro) et regroupement dans l'ordre de RESOURCE_CATEGORIES
const filter = computed(() => (RESOURCE_CATEGORY_KEYS as string[]).includes(String(route.query.r)) ? String(route.query.r) : null)
const setFilter = (r: string | null) => navigateTo({ query: { ...route.query, r: r ?? undefined } }, { replace: true })
const resources = computed(() => data.value?.resources ?? [])
const countOf = (cat: string) => resources.value.filter(r => r.category === cat).length
const sections = computed(() => RESOURCE_CATEGORY_KEYS
  .filter(k => !filter.value || filter.value === k)
  .map(k => ({ key: k, ...RESOURCE_CATEGORIES[k], items: resources.value.filter(r => r.category === k) }))
  .filter(s => s.items.length))

const canEdit = (r: Resource) => !!me.value && (me.value.isOfficer || me.value.id === r.authorId)
const host = (u: string) => { try { return new URL(u).hostname.replace(/^www\./, '') } catch { return '' } }

// Formulaire d'ajout / de modification, pose sur le parchemin
const emptyForm = () => ({ category: (filter.value ?? 'guide') as ResourceCategory, title: '', url: '', body: '', allSpecs: false, pinned: false })
const form = reactive(emptyForm())
const editing = ref<number | null>(null)
const formOpen = ref(false)
const saving = ref(false)
const formEl = ref<HTMLElement>()
const needs = computed(() => RESOURCE_CATEGORIES[form.category].needs)
function openForm(r?: Resource) {
  Object.assign(form, r
    ? { category: r.category as ResourceCategory, title: r.title, url: r.url ?? '', body: r.body ?? '', allSpecs: r.specSlug === null, pinned: r.pinned }
    : emptyForm())
  editing.value = r?.id ?? null
  formOpen.value = true
  nextTick(() => formEl.value?.scrollIntoView({ behavior: 'smooth', block: 'nearest' }))
}
async function save() {
  saving.value = true
  try {
    const body = { ...form, classe: route.params.classe, spe: route.params.spe }
    if (editing.value) await $fetch(`/api/class-resources/${editing.value}`, { method: 'PATCH', body, query: { spe: route.params.spe } })
    else await $fetch('/api/class-resources', { method: 'POST', body })
    toast.add({ title: editing.value ? 'Modifié' : 'Ajouté, merci !', color: 'success' })
    formOpen.value = false
    await refresh()
  } catch (e) { toast.add({ title: errorMessage(e), color: 'error' }) } finally { saving.value = false }
}
async function remove(r: Resource) {
  if (!confirm(`Supprimer « ${r.title} » ?`)) return
  try {
    await $fetch(`/api/class-resources/${r.id}`, { method: 'DELETE' })
    await refresh()
  } catch (e) { toast.add({ title: errorMessage(e), color: 'error' }) }
}
async function togglePin(r: Resource) {
  try {
    await $fetch(`/api/class-resources/${r.id}`, { method: 'PATCH', query: { spe: route.params.spe }, body: { category: r.category, title: r.title, url: r.url, body: r.body, allSpecs: r.specSlug === null, pinned: !r.pinned } })
    await refresh()
  } catch (e) { toast.add({ title: errorMessage(e), color: 'error' }) }
}
const copied = ref<number | null>(null)
async function copy(r: Resource) {
  try {
    await navigator.clipboard.writeText(r.body ?? '')
    copied.value = r.id
    setTimeout(() => { if (copied.value === r.id) copied.value = null }, 1500)
  } catch { toast.add({ title: 'Copie impossible : sélectionne le texte à la main', color: 'error' }) }
}

// Joueurs de la guilde qui jouent cette spe
const players = computed(() => (roster.value ?? [])
  .filter(p => p.className === page.value!.className && specSlugOf(p.className, p.specName) === page.value!.specSlug)
  .sort((a, b) => Number(b.isMain) - Number(a.isMain) || a.name.localeCompare(b.name)))
const pct = (a: number, b: number) => b ? Math.round(100 * a / b) : 0
</script>

<template>
  <TavernScene class="spec-scene">
    <ParchmentSheet v-if="page">
      <div :style="{ '--class': color, '--ink': classInk(color, page.className) }">
        <nav class="sp-crumbs">
          <NuxtLink to="/classes" class="hover:underline">Les classes</NuxtLink>
          <UIcon name="i-lucide-chevron-right" class="size-3.5" />
          <span>{{ CLASS_LABELS[page.className] }}</span>
        </nav>
        <header class="flex flex-wrap items-end gap-x-4 gap-y-2">
          <h1 class="sp-title">{{ page.specName }}</h1>
          <div class="sp-tabs">
            <NuxtLink v-for="s in otherSpecs" :key="s.slug" :to="`/classes/${page.classSlug}/${s.slug}`" class="sp-tab" :class="{ 'is-on': s.slug === page.specSlug }">{{ s.name }}</NuxtLink>
          </div>
          <button type="button" class="sp-btn ml-auto" @click="openForm()">
            <UIcon name="i-game-icons-quill-ink" class="size-4" /> Ajouter quelque chose
          </button>
        </header>

        <!-- Guides de reference (Wowhead, wowtbc.gg, Kami Labs), en plus de ce qu'ajoutent les membres -->
        <div class="sp-subtitle"><UIcon name="i-game-icons-open-book" class="size-5 shrink-0 text-[#6b3424]" /><h2>Les guides de référence</h2><span class="sp-rule" /></div>
        <div class="sp-sources">
          <section v-for="src in sources" :key="src.site" class="sp-source">
            <h3>{{ src.site }} <span class="sp-lang" :title="src.lang === 'FR' ? 'En français' : 'En anglais'">{{ src.lang }}</span></h3>
            <ul>
              <li v-for="l in src.links" :key="l.url">
                <a :href="l.url" target="_blank" rel="noopener" :title="`Ouvre ${src.site} dans un nouvel onglet`">{{ l.label }}<UIcon name="i-lucide-external-link" class="size-3 opacity-60" /></a>
              </li>
            </ul>
          </section>
        </div>
        <p class="sp-fixed">
          <NuxtLink to="/donjons"><UIcon name="i-game-icons-castle" class="size-3.5" /> Qui va dans quel donjon</NuxtLink>
        </p>

        <SpecTalents :class-slug="page.classSlug" :spec-slug="page.specSlug" :class-name="page.className" :data="classData ?? null" />
        <SpecRotations :class-slug="page.classSlug" :spec-slug="page.specSlug" :data="classData ?? null" />

        <div class="sp-subtitle"><UIcon name="i-game-icons-scroll-unfurled" class="size-5 shrink-0 text-[#6b3424]" /><h2>Partagé par les membres</h2><span class="sp-rule" /></div>

        <!-- Formulaire d'ajout ou de modification -->
        <form v-if="formOpen" ref="formEl" class="sp-form" @submit.prevent="save">
          <div class="sp-subtitle"><h2>{{ editing ? 'Modifier' : 'Ajouter' }}</h2><span class="sp-rule" /></div>
          <div class="sp-cats">
            <button
              v-for="k in RESOURCE_CATEGORY_KEYS" :key="k" type="button" class="sp-chip" :class="{ 'is-on': form.category === k }"
              @click="form.category = k"
            >
              <UIcon :name="RESOURCE_CATEGORIES[k].icon" class="size-3.5" /> {{ RESOURCE_CATEGORIES[k].label }}
            </button>
          </div>
          <p class="sp-note">{{ RESOURCE_CATEGORIES[form.category].hint }}</p>
          <label class="sp-field">
            <span>Titre</span>
            <input v-model="form.title" required minlength="2" maxlength="140" placeholder="En quelques mots : ce que c'est, à quoi ça sert">
          </label>
          <label v-if="needs !== 'body'" class="sp-field">
            <span>Lien<template v-if="needs === 'any'"> (facultatif si tu écris un texte)</template></span>
            <input v-model="form.url" type="url" :required="needs === 'url'" placeholder="https://...">
          </label>
          <label v-if="needs !== 'url' || form.body" class="sp-field">
            <span>{{ form.category === 'macro' ? 'Macro' : 'Texte' }}<template v-if="needs === 'any'"> (facultatif si tu mets un lien)</template></span>
            <textarea v-model="form.body" :rows="form.category === 'macro' ? 5 : 4" maxlength="8000" :class="{ 'is-code': form.category === 'macro' || form.category === 'addon' }" :required="needs === 'body'" :placeholder="form.category === 'macro' ? '#showtooltip\n/cast ...' : ''" />
          </label>
          <div class="flex flex-wrap items-center gap-4">
            <label class="sp-check"><input v-model="form.allSpecs" type="checkbox"> Vaut pour toutes les spés ({{ CLASS_LABELS[page.className] }})</label>
            <label v-if="me?.isOfficer" class="sp-check"><input v-model="form.pinned" type="checkbox"> Épingler en haut</label>
            <span class="ml-auto flex gap-2">
              <button type="button" class="sp-btn is-ghost" @click="formOpen = false">Annuler</button>
              <button type="submit" class="sp-btn is-ink" :disabled="saving">{{ editing ? 'Enregistrer' : 'Publier' }}</button>
            </span>
          </div>
        </form>

        <!-- Filtre par rubrique -->
        <div v-if="resources.length" class="sp-cats mt-4">
          <button type="button" class="sp-chip" :class="{ 'is-on': !filter }" @click="setFilter(null)">Tout <b>{{ resources.length }}</b></button>
          <template v-for="k in RESOURCE_CATEGORY_KEYS" :key="k">
            <button v-if="countOf(k)" type="button" class="sp-chip" :class="{ 'is-on': filter === k }" @click="setFilter(k)">
              <UIcon :name="RESOURCE_CATEGORIES[k].icon" class="size-3.5" /> {{ RESOURCE_CATEGORIES[k].label }} <b>{{ countOf(k) }}</b>
            </button>
          </template>
        </div>

        <section v-for="s in sections" :key="s.key">
          <div class="sp-subtitle"><UIcon :name="s.icon" class="size-5 shrink-0 text-[#6b3424]" /><h2>{{ s.label }}</h2><span class="sp-rule" /></div>
          <ul class="sp-list">
            <li v-for="r in s.items" :key="r.id" class="sp-item">
              <div class="flex items-start gap-2">
                <UIcon v-if="r.pinned" name="i-game-icons-pin" class="mt-1 size-4 shrink-0 text-[#8b2a22]" title="Épinglé par un officier" />
                <div class="min-w-0 flex-1">
                  <p class="sp-item-title">
                    <a v-if="r.url" :href="r.url" target="_blank" rel="noopener nofollow" :title="`Ouvre ${host(r.url)} dans un nouvel onglet`">{{ r.title }}</a>
                    <template v-else>{{ r.title }}</template>
                    <span v-if="r.url" class="sp-host">{{ host(r.url) }}</span>
                    <span v-if="r.specSlug === null" class="sp-badge">toutes les spés</span>
                  </p>
                  <div v-if="r.body" class="sp-body-wrap">
                    <pre v-if="r.category === 'macro' || r.category === 'addon'" class="sp-code">{{ r.body }}</pre>
                    <p v-else class="sp-body">{{ r.body }}</p>
                    <button v-if="r.category === 'macro' || r.category === 'addon'" type="button" class="sp-copy" @click="copy(r)">
                      <UIcon :name="copied === r.id ? 'i-lucide-check' : 'i-lucide-copy'" class="size-3.5" /> {{ copied === r.id ? 'Copié' : 'Copier' }}
                    </button>
                  </div>
                  <p class="sp-meta">
                    Ajouté par {{ r.authorName }}, {{ timeAgo(r.createdAt) }}
                    <template v-if="canEdit(r)">
                      · <button type="button" @click="openForm(r)">modifier</button>
                      · <button type="button" @click="remove(r)">supprimer</button>
                    </template>
                    <template v-if="me?.isOfficer">· <button type="button" @click="togglePin(r)">{{ r.pinned ? 'désépingler' : 'épingler' }}</button></template>
                  </p>
                </div>
              </div>
            </li>
          </ul>
        </section>
        <p v-if="!resources.length && !formOpen" class="sp-hint">
          Rien encore pour les {{ page.specName }}. Un guide, une macro, un Discord ?
          <button type="button" class="underline" @click="openForm()">Ajoute le premier</button>.
        </p>

        <div class="sp-subtitle"><UIcon name="i-lucide-users" class="size-5 shrink-0 text-[#6b3424]" /><h2>Dans la guilde</h2><span class="sp-rule" /></div>
        <ul v-if="players.length" class="sp-players">
          <li v-for="p in players" :key="p.id">
            <CharacterAvatar :character="p" :size="30" />
            <NuxtLink :to="`/roster/${p.name}?tab=butin`" class="sp-name">{{ p.name }}</NuxtLink>
            <span v-if="!p.isMain" class="sp-note">reroll</span>
            <span v-if="p.bisTotal" class="sp-player-bis" :title="`${p.bisObtained} BiS obtenus sur ${p.bisTotal}`">
              <span class="sp-bar"><span :style="{ width: `${pct(p.bisObtained, p.bisTotal)}%` }" /></span>{{ p.bisObtained }}/{{ p.bisTotal }}
            </span>
            <span v-else class="sp-note ml-auto">pas de BiS</span>
          </li>
        </ul>
        <p v-else class="sp-note">Personne dans la guilde n'a indiqué jouer cette spé.</p>
      </div>
    </ParchmentSheet>
  </TavernScene>
</template>

<style scoped>
.spec-scene :deep(.scene-panel) { width: min(100%, 68rem); } /* les trois arbres de talents cote a cote */
</style>

<!-- Styles sp-* non scopes : les blocs Talents et Rotations (SpecTalents, SpecRotations) reprennent boutons, champs et puces -->
<style>
.sp-crumbs { display: flex; align-items: center; gap: 0.3rem; font-size: 0.85rem; font-style: italic; color: #6a4426; }
.sp-title { font-family: 'Almendra', 'Alegreya', Georgia, serif; font-size: clamp(1.8rem, 3.4vw, 2.6rem); font-weight: 700; line-height: 1; color: var(--ink); text-shadow: none; }
.sp-tabs { display: flex; gap: 0.25rem; padding-bottom: 0.2rem; }
.sp-tab { padding: 0.1rem 0.55rem; border-radius: 0.25rem; font-family: 'Alegreya', Georgia, serif; font-size: 0.9rem; font-weight: 700; color: #6a4426; }
.sp-tab:hover { background: rgb(120 70 30 / 0.12); }
.sp-tab.is-on { color: #3a1f0f; box-shadow: inset 0 -2px 0 color-mix(in srgb, var(--class) 60%, #6b3424); }
.sp-btn {
  display: inline-flex; align-items: center; gap: 0.4rem; padding: 0.35rem 0.75rem;
  border: 1px solid rgb(106 68 38 / 0.45); border-radius: 0.375rem;
  font-family: 'Alegreya', Georgia, serif; font-size: 0.9rem; font-weight: 700; background: rgb(120 80 40 / 0.1);
}
.sp-btn:hover:not(:disabled) { background: rgb(120 80 40 / 0.2); }
.sp-btn:disabled { opacity: 0.6; }
.sp-btn.is-ink { color: #f1dcb4; background: #6b3424; border-color: #6b3424; }
.sp-btn.is-ink:hover:not(:disabled) { background: #5a2a1c; }
.sp-btn.is-ghost { background: transparent; }
.sp-fixed { display: flex; flex-wrap: wrap; gap: 1rem; margin-top: 0.6rem; font-size: 0.85rem; font-weight: 700; color: #8b2a22; }
.sp-fixed a { display: inline-flex; align-items: center; gap: 0.25rem; }
.sp-fixed a:hover { text-decoration: underline; }
/* Guides de reference : une colonne par site */
.sp-sources { display: grid; gap: 0.6rem 1.5rem; grid-template-columns: repeat(auto-fit, minmax(12rem, 1fr)); margin-top: 0.4rem; }
.sp-source h3 { display: flex; align-items: center; gap: 0.4rem; font-family: 'Alegreya', Georgia, serif; font-size: 1rem; font-weight: 800; color: #4a1f0e; }
.sp-lang { padding: 0 0.3rem; border: 1px solid rgb(106 68 38 / 0.45); border-radius: 0.2rem; font-size: 0.65rem; font-weight: 700; letter-spacing: 0.05em; color: #6a4426; }
.sp-source ul { display: grid; gap: 0.1rem; margin-top: 0.15rem; }
.sp-source a { display: inline-flex; align-items: center; gap: 0.25rem; font-size: 0.9rem; font-weight: 700; color: #8b2a22; }
.sp-source a:hover { text-decoration: underline; }
.sp-note { font-size: 0.85rem; font-style: italic; color: #6a4426; }
.sp-hint { margin-top: 1.5rem; text-align: center; font-family: 'Almendra', 'Alegreya', Georgia, serif; font-size: 1.15rem; color: #6a4426; }
.sp-subtitle { display: flex; align-items: center; gap: 0.6rem; margin: 1.2rem 0 0.2rem; }
.sp-subtitle h2 { font-family: 'Alegreya', Georgia, serif; font-size: clamp(1.2rem, 2.1vw, 1.5rem); font-style: italic; font-weight: 800; color: #4a1f0e; white-space: nowrap; }
.sp-rule { flex: 1; height: 2px; background: rgb(106 68 38 / 0.3); }
.sp-cats { display: flex; flex-wrap: wrap; gap: 0.35rem; }
.sp-chip {
  display: inline-flex; align-items: center; gap: 0.3rem; padding: 0.15rem 0.6rem;
  border: 1px solid rgb(106 68 38 / 0.4); border-radius: 9999px;
  font-family: 'Alegreya', Georgia, serif; font-size: 0.85rem; font-weight: 700; color: #5a3a1a; transition: background 0.15s;
}
.sp-chip b { color: #8b2a22; font-variant-numeric: tabular-nums; }
.sp-chip:hover { background: rgb(120 70 30 / 0.12); }
.sp-chip.is-on { color: #f1dcb4; background: #6b3424; border-color: #6b3424; }
.sp-chip.is-on b { color: #f1dcb4; }
/* Formulaire ecrit sur le parchemin : champs sur une ligne pointillee */
.sp-form { display: grid; gap: 0.6rem; margin-top: 0.5rem; padding: 0.2rem 0 0.8rem; border-bottom: 1px solid rgb(106 68 38 / 0.3); }
.sp-field { display: grid; gap: 0.15rem; }
.sp-field span { font-size: 0.8rem; font-weight: 700; color: #6a4426; }
.sp-field input, .sp-field textarea {
  width: 100%; padding: 0.3rem 0.4rem; border: 0; border-bottom: 1px dashed rgb(90 55 25 / 0.55); outline: 0;
  background: rgb(255 240 210 / 0.25); font-family: 'Alegreya', Georgia, serif; font-size: 1rem; color: #3a1f0f;
}
.sp-field input:focus, .sp-field textarea:focus { border-bottom: 1px solid #8b2a22; background: rgb(255 240 210 / 0.45); }
.sp-field input::placeholder, .sp-field textarea::placeholder { color: rgb(106 74 42 / 0.6); font-style: italic; }
.sp-field textarea { resize: vertical; }
.sp-field textarea.is-code, .sp-code { font-family: ui-monospace, 'Cascadia Mono', Consolas, monospace; font-size: 0.85rem; }
.sp-check { display: inline-flex; align-items: center; gap: 0.4rem; font-size: 0.9rem; font-weight: 700; color: #5a3a1a; cursor: pointer; }
.sp-check input { accent-color: #6b3424; }
.sp-list { display: grid; }
.sp-item { padding: 0.55rem 0.2rem; border-bottom: 1px solid rgb(106 68 38 / 0.22); }
.sp-item-title { font-family: 'Alegreya', Georgia, serif; font-size: 1.05rem; font-weight: 700; color: #3a1f0f; }
.sp-item-title a { color: #8b2a22; }
.sp-item-title a:hover { text-decoration: underline; }
.sp-host { margin-left: 0.4rem; font-size: 0.75rem; font-weight: 400; font-style: italic; color: #6a4426; }
.sp-badge { margin-left: 0.4rem; padding: 0 0.4rem; border-radius: 9999px; font-size: 0.7rem; font-weight: 700; color: #5a3a1a; background: rgb(120 70 30 / 0.14); }
.sp-body-wrap { position: relative; margin-top: 0.25rem; }
.sp-body { white-space: pre-line; font-size: 0.95rem; line-height: 1.4; color: #3a1f0f; }
.sp-code { margin: 0; padding: 0.5rem 4.5rem 0.5rem 0.6rem; border-radius: 0.25rem; white-space: pre-wrap; word-break: break-word; color: #f1dcb4; background: #2a1810; box-shadow: inset 0 1px 3px rgb(0 0 0 / 0.5); }
.sp-copy { position: absolute; top: 0.35rem; right: 0.35rem; display: inline-flex; align-items: center; gap: 0.25rem; padding: 0.1rem 0.4rem; border-radius: 0.25rem; font-size: 0.75rem; color: #f1dcb4; background: rgb(255 220 170 / 0.12); }
.sp-copy:hover { background: rgb(255 220 170 / 0.22); }
.sp-meta { margin-top: 0.2rem; font-size: 0.75rem; font-style: italic; color: #6a4426; }
.sp-meta button { text-decoration: underline; }
.sp-meta button:hover { color: #8b2a22; }
.sp-players { display: grid; gap: 0.3rem 1.5rem; grid-template-columns: repeat(auto-fill, minmax(15rem, 1fr)); margin-top: 0.4rem; }
.sp-players li { display: flex; align-items: center; gap: 0.5rem; }
.sp-name { font-family: 'Almendra', 'Alegreya', Georgia, serif; font-weight: 700; color: var(--ink); }
.sp-name:hover { text-decoration: underline; }
.sp-player-bis { display: inline-flex; align-items: center; gap: 0.35rem; margin-left: auto; font-size: 0.75rem; color: #6a4426; font-variant-numeric: tabular-nums; }
.sp-bar { width: 3.5rem; height: 0.3rem; border-radius: 9999px; background: rgb(106 68 38 / 0.2); overflow: hidden; }
.sp-bar span { display: block; height: 100%; background: color-mix(in srgb, var(--class) 50%, #6b3424); }
</style>
