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
