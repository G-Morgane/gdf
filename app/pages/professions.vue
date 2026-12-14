<script setup lang="ts">
/**
 * Les metiers : parchemin devant la taverne, comme les donjons. Trois feuillets :
 * - l'atelier : barre de recherche avec suggestions, medaillons des metiers ; un metier choisi ouvre son livre a la place
 *   (artisans, recettes, composants, bouton commander), avec un retour aux metiers ;
 * - les commandes : un membre demande un objet, un artisan s'en charge et le livre ;
 * - ce qui manque : metiers sans artisan, consommables de raid et pieces BiS que personne ne sait faire.
 * Tout est dans l'adresse pour partager le lien et revenir en arriere : ?onglet=commandes, ?metier=alchimie,
 * ?recette=<nom> (recette mise en evidence dans le livre), ?cherche=<texte> (toutes les recettes trouvees).
 */
definePageMeta({ layout: false })
type Crafter = { name: string, className: string | null }
type Recipe = { recipeName: string, nameEn?: string | null, reagents?: Array<{ itemId: number, name: string, count: number }>, professionName: string, itemId: number | null, icon: string | null, quality: number | null, known?: boolean, learnedAt?: number | null, sources?: number[] | null, crafters: Crafter[] }

const { me } = useMe()
const toast = useToast()
const route = useRoute()
const router = useRouter()

const { data: professions } = await useFetch('/api/professions', { default: () => [] })
const { data: orders, refresh: refreshOrders } = await useFetch('/api/craft-requests', { default: () => [] })
const { data: coverage } = useLazyFetch('/api/professions/coverage')

// ----- onglets et metier choisi (dans l'adresse) -----
const TABS = [
  { key: 'atelier', label: 'L\'atelier', icon: 'i-game-icons-anvil' },
  { key: 'commandes', label: 'Commandes', icon: 'i-game-icons-scroll-unfurled' },
  { key: 'manque', label: 'Ce qui manque', icon: 'i-game-icons-magnifying-glass' }
] as const
const tab = computed(() => TABS.find(t => t.key === route.query.onglet)?.key ?? 'atelier')
const setQuery = (q: Record<string, string | undefined>) => router.replace({ query: { ...route.query, ...q } })
const openOrders = computed(() => orders.value.filter(o => o.status === 'open' || o.status === 'accepted').length)

const selected = computed(() => professions.value.find(p => p.slug === route.query.metier) ?? null)
const groups = computed(() => (['craft', 'gather', 'secondary'] as const).map(kind => ({
  kind, label: PROFESSION_KIND_LABELS[kind], list: professions.value.filter(p => p.kind === kind)
})).filter(g => g.list.length))

// ----- recherche (tous metiers) et livre du metier choisi -----
const q = ref('')
const searched = computed(() => String(route.query.cherche ?? '').trim())
const { data: found, status: searchStatus } = useFetch<Recipe[]>('/api/recipes', { query: { q: searched }, default: () => [], watch: [searched] })
const highlight = computed(() => String(route.query.recette ?? '') || null)
// Ouvrir un livre ou des resultats : nouvelle entree d'historique (le retour arriere ramene aux metiers)
const go = (query: Record<string, string | undefined>) => router.push({ query: { onglet: undefined, ...query } })
const openProfession = (p: { slug: string }) => { q.value = ''; go({ metier: p.slug }) }
const openRecipe = (r: Recipe) => { q.value = ''; go({ metier: professionSlug(r.professionName), recette: r.recipeName }) }
const openResults = (text: string) => go({ cherche: text })
// Le champ garde le texte cherche quand on arrive sur les resultats (lien partage, retour arriere)
watch(searched, (v) => { if (v) q.value = v }, { immediate: true })
const backToGrid = () => { q.value = ''; go({}) }

const book = ref<Recipe[]>([])
const bookLoading = ref(false)
watch(selected, async (p) => {
  book.value = []
  if (!p || !(p.recipeCount || p.catalogCount)) return
  bookLoading.value = true
  try { book.value = await $fetch<Recipe[]>('/api/recipes', { query: { profession: p.name } }) } finally { bookLoading.value = false }
}, { immediate: true })
// Recette choisie dans les suggestions : on la fait venir au milieu du livre une fois celui-ci charge
watch([() => bookLoading.value, highlight], async ([loading, name]) => {
  if (loading || !name || !import.meta.client) return
  await nextTick()
  document.querySelector(`[data-recipe="${CSS.escape(name)}"]`)?.scrollIntoView({ block: 'center', behavior: 'smooth' })
}, { immediate: true })
const bookFilter = ref('')
watch(selected, () => { bookFilter.value = '' })
const norm = (s: string) => s.normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase()
// Toutes les recettes, celles de la guilde, ou celles que personne n'a encore
const bookScope = ref<'all' | 'known' | 'missing'>('all')
watch(selected, () => { bookScope.value = 'all' })
const bookShown = computed(() => {
  const f = norm(bookFilter.value.trim())
  return book.value.filter(r => (bookScope.value === 'all' || (bookScope.value === 'known') === (r.known !== false))
    && (!f || norm(r.recipeName).includes(f) || norm(r.nameEn ?? '').includes(f)))
})
const bookMissing = computed(() => book.value.filter(r => r.known === false).length)

// ----- commandes -----
const form = reactive({ recipeName: '', professionName: null as string | null, wowItemId: null as number | null, quantity: 1, forCharacter: '', note: '' })
const formOpen = ref(false)
const sending = ref(false)
// Suggestions du champ « Objet » : memes recettes que la recherche (francais ou anglais), tant qu'aucune n'est choisie
const picked = ref(false)
const formQ = refDebounced(computed(() => picked.value ? '' : form.recipeName.trim()), 250)
const { data: formFound } = useFetch<Recipe[]>('/api/recipes', { query: { q: formQ }, default: () => [], watch: [formQ] })
const formHits = computed(() => formQ.value.length >= 2 && !picked.value ? (formFound.value ?? []).slice(0, 6) : [])

function order(r: { recipeName: string, professionName?: string | null, itemId?: number | null, wowItemId?: number | null, profession?: string | null }) {
  Object.assign(form, { recipeName: r.recipeName, professionName: r.professionName ?? r.profession ?? null, wowItemId: r.itemId ?? r.wowItemId ?? null, quantity: 1, note: '' })
  picked.value = true
  formOpen.value = true
  setQuery({ onglet: 'commandes' })
}
function pick(r: Recipe) {
  Object.assign(form, { recipeName: r.recipeName, professionName: r.professionName, wowItemId: r.itemId })
  picked.value = true
}
function editName(v: string) {
  form.recipeName = v
  form.wowItemId = null
  picked.value = false
  form.professionName = null
}
async function submit() {
  sending.value = true
  try {
    await $fetch('/api/craft-requests', { method: 'POST', body: { ...form, forCharacter: form.forCharacter || null, note: form.note || null } })
    toast.add({ title: `Commande passée : ${form.recipeName}`, color: 'success' })
    Object.assign(form, { recipeName: '', professionName: null, wowItemId: null, quantity: 1, note: '' })
    picked.value = false
    formOpen.value = false
    await refreshOrders()
  } catch (e) { toast.add({ title: errorMessage(e), color: 'error' }) } finally { sending.value = false }
}
const busy = ref<number | null>(null)
async function act(id: number, action: 'accept' | 'release' | 'done' | 'cancel' | 'reopen') {
  busy.value = id
  try {
    await $fetch(`/api/craft-requests/${id}`, { method: 'PATCH', body: { action } })
    await refreshOrders()
  } catch (e) { toast.add({ title: errorMessage(e), color: 'error' }) } finally { busy.value = null }
}
const ORDER_GROUPS = [
  { status: 'open', label: 'En attente d\'un artisan' },
  { status: 'accepted', label: 'À l\'établi' },
  { status: 'done', label: 'Livrées ces 30 derniers jours' },
  { status: 'cancelled', label: 'Annulées' }
]
const ordersBy = (status: string) => orders.value.filter(o => o.status === status)

// ----- ce qui manque -----
const raidGroups = computed(() => {
  const out: Array<{ group: string, list: NonNullable<typeof coverage.value>['raid'] }> = []
  for (const r of coverage.value?.raid ?? []) {
    let g = out.find(x => x.group === r.group)
    if (!g) out.push(g = { group: r.group, list: [] })
    g.list.push(r)
  }
  return out
})
const raidMissing = computed(() => (coverage.value?.raid ?? []).filter(r => !r.crafters.length).length)
const lonely = computed(() => professions.value.filter(p => p.kind === 'craft' && !p.artisans.length))

// Commun ou inconnu : encre sombre (le blanc du jeu ne se lit pas sur le parchemin)
const ink = (q: number | null | undefined) => q && q > 1 ? `color-mix(in srgb, ${QUALITY_COLORS[q] ?? QUALITY_COLORS[4]} 62%, #2a160a)` : '#3a1f0f'
const classInk = (c: string | null | undefined) => ({ '--class': CLASS_COLORS[c ?? ''] ?? '#6a4426' })
const pct = (a: number, b: number) => Math.min(100, Math.round(100 * a / (b || PROFESSION_MAX_SKILL)))
</script>

<template>
  <TavernScene class="prof-scene">
    <ParchmentSheet>
      <header class="flex flex-wrap items-end gap-x-4 gap-y-2">
        <div>
          <h1 class="pf-title">Les métiers</h1>
          <p class="pf-note">Qui fabrique quoi, les commandes de la guilde, et ce qui nous manque.</p>
        </div>
        <nav class="pf-tabs" aria-label="Feuillets">
          <button
            v-for="t in TABS" :key="t.key" type="button" class="pf-tab" :class="{ 'is-on': tab === t.key }"
            :aria-current="tab === t.key ? 'page' : undefined" @click="setQuery({ onglet: t.key === 'atelier' ? undefined : t.key })"
          >
            <UIcon :name="t.icon" class="size-4" /> {{ t.label }}
            <b v-if="t.key === 'commandes' && openOrders">{{ openOrders }}</b>
            <b v-if="t.key === 'manque' && raidMissing + lonely.length" class="is-warn">{{ raidMissing + lonely.length }}</b>
          </button>
        </nav>
      </header>

      <!-- ============ L'atelier ============ -->
      <template v-if="tab === 'atelier'">
        <RecipeSearch v-model="q" :professions="professions" @recipe="openRecipe" @profession="openProfession" @search="openResults" />

        <!-- Toutes les recettes trouvees (Entree dans la recherche) -->
        <template v-if="searched">
          <div class="pf-nav">
            <button type="button" class="pf-back" @click="backToGrid"><UIcon name="i-lucide-arrow-left" class="size-4" /> Tous les métiers</button>
          </div>
          <div class="pf-subtitle"><h2>« {{ searched }} »</h2><span class="pf-rule" /><span class="pf-note">{{ found?.length ?? 0 }} recette{{ (found?.length ?? 0) > 1 ? 's' : '' }}</span></div>
          <RecipeLedger :recipes="found ?? []" show-profession @order="order" />
          <p v-if="searchStatus !== 'pending' && !found?.length" class="pf-hint">Personne dans la guilde ne connaît une recette de ce nom.</p>
        </template>

        <!-- Livre d'un metier : remplace la grille, avec un retour -->
        <section v-else-if="selected" class="pf-book">
          <div class="pf-nav">
            <button type="button" class="pf-back" @click="backToGrid"><UIcon name="i-lucide-arrow-left" class="size-4" /> Tous les métiers</button>
          </div>
          <header class="pf-book-title" :style="{ '--tint': professionDef(selected.name).tint }">
            <ProfessionIcon :name="selected.name" class="pf-book-art" />
            <div>
              <h2>{{ selected.name }}</h2>
              <p class="pf-note">
                {{ selected.artisans.length || 'Aucun' }} artisan{{ selected.artisans.length > 1 ? 's' : '' }}<template v-if="selected.recipeCount || selected.catalogCount"> · {{ selected.recipeCount }} recette{{ selected.recipeCount > 1 ? 's' : '' }} connue{{ selected.recipeCount > 1 ? 's' : '' }}<template v-if="selected.catalogCount"> sur {{ Math.max(selected.catalogCount, selected.recipeCount) }}</template></template>
              </p>
            </div>
          </header>

          <ul v-if="selected.artisans.length" class="pf-artisans">
            <li v-for="a in selected.artisans" :key="a.characterName">
              <NuxtLink :to="`/roster/${a.characterName}`" class="pf-name" :style="classInk(a.className)">{{ a.characterName }}</NuxtLink>
              <span class="pf-bar" :title="`${a.skill} / ${a.maxSkill}`"><span :style="{ width: `${pct(a.skill, PROFESSION_MAX_SKILL)}%` }" :class="{ 'is-max': a.skill >= PROFESSION_MAX_SKILL }" /></span>
              <span class="pf-skill">{{ a.skill }}<small>/{{ a.maxSkill }}</small></span>
            </li>
          </ul>
          <p v-else class="pf-hint">Personne dans la guilde n'a encore appris ce métier (ou son addon ne l'a pas remonté).</p>

          <template v-if="selected.recipeCount || selected.catalogCount">
            <div class="pf-book-head">
              <h3>Livre de recettes</h3>
              <label class="pf-filter-field">
                <UIcon name="i-lucide-filter" class="size-4 shrink-0" />
                <input v-model="bookFilter" type="search" class="pf-filter" :placeholder="`Filtrer les recettes de ${selected.name.toLowerCase()}…`" aria-label="Filtrer ce livre">
              </label>
            </div>
            <div v-if="bookMissing" class="pf-scope" role="group" aria-label="Recettes montrées">
              <button v-for="s in ([['all', `Toutes (${book.length})`], ['known', `Connues (${book.length - bookMissing})`], ['missing', `Personne ne l'a (${bookMissing})`]] as const)" :key="s[0]" type="button" class="pf-scope-btn" :class="{ 'is-on': bookScope === s[0] }" :aria-pressed="bookScope === s[0]" @click="bookScope = s[0]">{{ s[1] }}</button>
            </div>
            <p v-if="bookLoading" class="pf-note mt-2">On feuillette le livre…</p>
            <template v-else>
              <RecipeLedger :recipes="bookShown" :highlight="highlight" @order="order" />
              <p v-if="!bookShown.length" class="pf-note mt-2">Aucune recette de ce livre ne correspond.</p>
            </template>
          </template>
          <p v-else-if="selected.artisans.length && selected.kind === 'craft'" class="pf-note mt-2">
            Recettes inconnues : l'artisan doit ouvrir la fenêtre du métier en jeu pour que l'addon les note.
          </p>
        </section>

        <!-- Grille des metiers -->
        <template v-else>
          <p class="pf-hint is-small">Clique sur un métier pour ouvrir son livre de recettes.</p>
          <section v-for="g in groups" :key="g.kind">
            <div class="pf-subtitle"><h2>{{ g.label }}</h2><span class="pf-rule" /></div>
            <div class="pf-medals">
              <button
                v-for="p in g.list" :key="p.slug" type="button" class="pf-medal" :class="{ 'is-empty': !p.artisans.length }"
                :style="{ '--tint': professionDef(p.name).tint }" :aria-label="`Ouvrir le livre : ${p.name}`" @click="openProfession(p)"
              >
                <ProfessionIcon :name="p.name" class="pf-medal-art" />
                <span class="pf-medal-name">{{ p.name }}</span>
                <span class="pf-medal-meta">
                  <template v-if="p.artisans.length">{{ p.artisans.length }} artisan{{ p.artisans.length > 1 ? 's' : '' }}<template v-if="p.maxed"> · {{ p.maxed }} au max</template></template>
                  <template v-else>personne</template>
                </span>
                <span v-if="p.recipeCount || p.catalogCount" class="pf-medal-open">
                  <template v-if="p.catalogCount">{{ p.recipeCount }} / {{ Math.max(p.catalogCount, p.recipeCount) }} recettes</template>
                  <template v-else>{{ p.recipeCount }} recette{{ p.recipeCount > 1 ? 's' : '' }}</template>
                  <UIcon name="i-lucide-chevron-right" class="size-3.5" />
                </span>
              </button>
            </div>
          </section>
        </template>
      </template>

      <!-- ============ Commandes ============ -->
      <template v-else-if="tab === 'commandes'">
        <div class="pf-subtitle">
          <h2>Passer commande</h2><span class="pf-rule" />
          <button v-if="!formOpen" type="button" class="pf-btn is-primary" @click="formOpen = true"><UIcon name="i-lucide-plus" class="size-4" /> Nouvelle commande</button>
        </div>
        <form v-if="formOpen" class="pf-form" @submit.prevent="submit">
          <label class="pf-field pf-field-wide">
            <span>Objet</span>
            <div class="relative">
              <input :value="form.recipeName" required minlength="2" maxlength="120" placeholder="Flacon des Titans, Cape en étoffe runique…" autocomplete="off" @input="editName(($event.target as HTMLInputElement).value)">
              <ul v-if="formHits.length" class="pf-suggest">
                <li v-for="r in formHits" :key="r.professionName + r.recipeName">
                  <button type="button" @click="pick(r)">
                    <img v-if="r.icon" :src="itemIconUrl(r.icon, 'small')" alt="">
                    <span :style="{ color: ink(r.quality) }">{{ r.recipeName }}</span><i v-if="r.nameEn && r.nameEn !== r.recipeName" class="pf-en">{{ r.nameEn }}</i>
                    <small>{{ r.professionName }} · {{ r.crafters.map(c => c.name).join(', ') }}</small>
                  </button>
                </li>
              </ul>
            </div>
            <small v-if="form.professionName" class="pf-note">{{ form.professionName }}</small>
          </label>
          <label class="pf-field pf-field-qty"><span>Quantité</span><input v-model.number="form.quantity" type="number" min="1" max="200"></label>
          <label class="pf-field"><span>Pour</span><input v-model="form.forCharacter" maxlength="40" placeholder="Nom du perso"></label>
          <label class="pf-field pf-field-wide"><span>Note</span><input v-model="form.note" maxlength="500" placeholder="Je fournis les composants, pour le raid de jeudi…"></label>
          <div class="pf-form-actions">
            <button type="button" class="pf-btn" @click="formOpen = false">Annuler</button>
            <button type="submit" class="pf-btn is-primary" :disabled="sending || form.recipeName.trim().length < 2">
              <UIcon name="i-game-icons-quill-ink" class="size-4" /> Envoyer la commande
            </button>
          </div>
        </form>

        <template v-for="g in ORDER_GROUPS" :key="g.status">
          <section v-if="ordersBy(g.status).length || g.status === 'open'">
            <div class="pf-subtitle"><h2>{{ g.label }}</h2><span class="pf-rule" /></div>
            <ul class="pf-orders">
              <li v-for="o in ordersBy(g.status)" :key="o.id" class="pf-order" :class="`is-${o.status}`">
                <span class="pf-icon" :style="{ '--q': QUALITY_COLORS[1] }">
                  <img v-if="o.icon" :src="itemIconUrl(o.icon, 'medium')" alt="" loading="lazy">
                  <ProfessionIcon v-else-if="o.professionName" :name="o.professionName" class="size-7" />
                  <UIcon v-else name="i-game-icons-swap-bag" class="size-5" />
                </span>
                <div class="min-w-0 flex-1">
                  <p class="pf-order-title">
                    <span v-if="o.quantity > 1" class="pf-qty">{{ o.quantity }} ×</span>
                    <NuxtLink v-if="o.wowItemId" :to="`https://www.wowhead.com/classic/fr/item=${o.wowItemId}`" target="_blank" class="hover:underline">{{ o.recipeName }}</NuxtLink>
                    <template v-else>{{ o.recipeName }}</template>
                  </p>
                  <p class="pf-order-meta">
                    {{ o.requesterName }}<template v-if="o.forCharacter"> pour {{ o.forCharacter }}</template>, {{ timeAgo(o.createdAt) }}
                    <template v-if="o.crafterName"> · <b>{{ o.crafterName }}</b> {{ o.status === 'done' ? 'l\'a livrée' : 's\'en charge' }}</template>
                  </p>
                  <p v-if="o.note" class="pf-order-note">« {{ o.note }} »</p>
                  <p v-if="o.status === 'open'" class="pf-order-meta">
                    <template v-if="o.crafters.length">
                      Peuvent la faire :
                      <template v-for="(c, k) in o.crafters" :key="c.name"><template v-if="k">, </template><NuxtLink :to="`/roster/${c.name}`" class="pf-name" :style="classInk(c.className)">{{ c.name }}</NuxtLink></template>
                    </template>
                    <span v-else class="pf-warn">Aucun artisan connu pour cette recette.</span>
                  </p>
                </div>
                <div class="pf-order-actions">
                  <template v-if="o.status === 'open'">
                    <button type="button" class="pf-btn is-primary" :disabled="busy === o.id" @click="act(o.id, 'accept')">Je m'en charge</button>
                    <button v-if="o.requesterId === me?.id || me?.isOfficer" type="button" class="pf-btn" :disabled="busy === o.id" @click="act(o.id, 'cancel')">Annuler</button>
                  </template>
                  <template v-else-if="o.status === 'accepted'">
                    <button v-if="o.crafterId === me?.id || o.requesterId === me?.id || me?.isOfficer" type="button" class="pf-btn is-primary" :disabled="busy === o.id" @click="act(o.id, 'done')">
                      <UIcon name="i-lucide-check" class="size-4" /> Livrée
                    </button>
                    <button v-if="o.crafterId === me?.id || me?.isOfficer" type="button" class="pf-btn" :disabled="busy === o.id" @click="act(o.id, 'release')">Je la rends</button>
                    <button v-if="o.requesterId === me?.id && o.crafterId !== me?.id" type="button" class="pf-btn" :disabled="busy === o.id" @click="act(o.id, 'cancel')">Annuler</button>
                  </template>
                  <button v-else-if="o.requesterId === me?.id || me?.isOfficer" type="button" class="pf-btn" :disabled="busy === o.id" @click="act(o.id, 'reopen')">Relancer</button>
                </div>
              </li>
              <li v-if="g.status === 'open' && !ordersBy('open').length" class="pf-note py-2">Aucune commande en attente.</li>
            </ul>
          </section>
        </template>
      </template>

      <!-- ============ Ce qui manque ============ -->
      <template v-else>
        <div class="pf-subtitle"><h2>Les artisans</h2><span class="pf-rule" /></div>
        <table class="pf-table">
          <thead><tr><th>Métier</th><th>Artisans</th><th>Au niveau {{ PROFESSION_MAX_SKILL }}</th><th>Recettes connues</th></tr></thead>
          <tbody>
            <tr v-for="p in professions" :key="p.slug" :class="{ 'is-empty': !p.artisans.length }">
              <td>
                <NuxtLink :to="{ query: { metier: p.slug } }" class="inline-flex items-center gap-2 hover:underline">
                  <ProfessionIcon :name="p.name" class="size-7" /> {{ p.name }}
                </NuxtLink>
              </td>
              <td>{{ p.artisans.length || '—' }}</td>
              <td :class="{ 'pf-warn': p.kind === 'craft' && p.artisans.length && !p.maxed }">{{ p.maxed || '—' }}</td>
              <td>{{ p.recipeCount || '—' }}<small v-if="p.catalogCount" class="pf-of"> / {{ Math.max(p.catalogCount, p.recipeCount) }}</small></td>
            </tr>
          </tbody>
        </table>

        <div class="pf-subtitle"><h2>Pièces BiS à fabriquer</h2><span class="pf-rule" /></div>
        <p class="pf-note">Objets fabriqués des listes BiS des membres, pas encore obtenus.</p>
        <ul v-if="coverage?.bis.length" class="pf-gaps">
          <li v-for="b in coverage.bis" :key="b.name" :class="{ 'is-missing': !b.crafters.length }">
            <span class="pf-icon" :style="{ '--q': QUALITY_COLORS[b.quality ?? 4] }">
              <img v-if="b.icon" :src="itemIconUrl(b.icon, 'medium')" alt="" loading="lazy">
              <UIcon v-else name="i-game-icons-swap-bag" class="size-5" />
            </span>
            <div class="min-w-0 flex-1">
              <p><span class="font-bold" :style="{ color: ink(b.quality ?? 4) }">[{{ b.name }}]</span> <small v-if="b.profession" class="pf-note">{{ b.profession }}</small></p>
              <p class="pf-order-meta">
                Voulu par
                <template v-for="(w, k) in b.wantedBy" :key="w.name"><template v-if="k">, </template><NuxtLink :to="`/roster/${w.name}?tab=butin`" class="pf-name" :style="classInk(w.className)">{{ w.name }}</NuxtLink></template>
                ·
                <template v-if="b.crafters.length">
                  fabriqué par
                  <template v-for="(c, k) in b.crafters" :key="c.name"><template v-if="k">, </template><NuxtLink :to="`/roster/${c.name}`" class="pf-name" :style="classInk(c.className)">{{ c.name }}</NuxtLink></template>
                </template>
                <span v-else class="pf-warn">personne ne sait le faire</span>
              </p>
            </div>
            <button type="button" class="pf-btn" @click="order({ recipeName: b.name, wowItemId: b.wowItemId, profession: b.profession })">Commander</button>
          </li>
        </ul>
        <p v-else-if="coverage" class="pf-note mt-2">Aucune pièce fabriquée en attente dans les listes BiS.</p>

        <div class="pf-subtitle"><h2>Consommables de raid</h2><span class="pf-rule" /></div>
        <p class="pf-note">
          <template v-if="raidMissing">{{ raidMissing }} consommable{{ raidMissing > 1 ? 's' : '' }} de raid que personne ne sait fabriquer.</template>
          <template v-else-if="coverage">La guilde sait tout fabriquer.</template>
        </p>
        <div v-for="g in raidGroups" :key="g.group" class="pf-raid">
          <h3>{{ g.group }}</h3>
          <ul>
            <li v-for="r in g.list" :key="r.itemId" :class="{ 'is-missing': !r.crafters.length }">
              <span class="pf-icon is-small" :style="{ '--q': QUALITY_COLORS[r.quality ?? 1] }">
                <img v-if="r.icon" :src="itemIconUrl(r.icon, 'medium')" alt="" loading="lazy">
                <ProfessionIcon v-else :name="r.profession" class="size-6" />
              </span>
              <span class="pf-raid-name">{{ r.name }}</span>
              <span class="pf-raid-who">
                <template v-if="r.crafters.length">
                  <template v-for="(c, k) in r.crafters" :key="c.name"><template v-if="k">, </template><NuxtLink :to="`/roster/${c.name}`" class="pf-name" :style="classInk(c.className)">{{ c.name }}</NuxtLink></template>
                </template>
                <span v-else class="pf-warn">personne</span>
              </span>
            </li>
          </ul>
        </div>
      </template>
    </ParchmentSheet>
  </TavernScene>
</template>

<style scoped>
.prof-scene :deep(.scene-panel) { width: min(100%, 64rem); }
.pf-title { font-family: 'Alegreya', Georgia, serif; font-size: clamp(1.6rem, 3vw, 2.3rem); font-style: italic; font-weight: 800; line-height: 1; color: #5a1d0e; }
.pf-note { font-size: 0.85rem; font-style: italic; color: #6a4426; }
.pf-hint { margin-top: 1.5rem; text-align: center; font-family: 'Almendra', 'Alegreya', Georgia, serif; font-size: 1.15rem; color: #6a4426; }
.pf-warn { font-weight: 700; font-style: italic; color: #9a2a1a; }

/* Onglets : rubans d'encre */
.pf-tabs { display: flex; flex-wrap: wrap; gap: 0.35rem; margin-left: auto; }
.pf-tab {
  display: inline-flex; align-items: center; gap: 0.35rem;
  padding: 0.2rem 0.7rem;
  border: 1px solid rgb(106 68 38 / 0.4); border-radius: 9999px;
  font-family: 'Alegreya', Georgia, serif; font-size: 0.92rem; font-weight: 700; color: #5a3a1a;
  transition: background 0.15s;
}
.pf-tab:hover { background: rgb(120 70 30 / 0.12); }
.pf-tab.is-on { color: #f1dcb4; background: #6b3424; border-color: #6b3424; }
.pf-tab b { min-width: 1.2rem; padding: 0 0.3rem; border-radius: 9999px; font-size: 0.75rem; text-align: center; color: #f6e7c8; background: #8a5a1c; font-variant-numeric: tabular-nums; }
.pf-tab b.is-warn { background: #9a2a1a; }

.pf-filter { flex: 1; min-width: 0; background: transparent; border: 0; outline: 0; font-family: 'Alegreya', Georgia, serif; font-size: 1rem; font-weight: 700; color: #3a1f0f; }
.pf-filter::placeholder { color: rgb(106 74 42 / 0.7); font-style: italic; font-weight: 500; }

.pf-subtitle { display: flex; align-items: center; gap: 0.75rem; margin: 1.2rem 0 0.3rem; }
.pf-subtitle h2 { font-family: 'Alegreya', Georgia, serif; font-size: clamp(1.2rem, 2.1vw, 1.5rem); font-style: italic; font-weight: 800; color: #4a1f0e; white-space: nowrap; }
.pf-rule { flex: 1; height: 2px; background: rgb(106 68 38 / 0.3); }

/* Medaillons des metiers : sceau de cire teinte, silhouette a l'encre claire */
.pf-medals { display: grid; gap: 0.6rem; grid-template-columns: repeat(auto-fill, minmax(9rem, 1fr)); margin-top: 0.4rem; }
.pf-medal {
  display: flex; flex-direction: column; align-items: center; gap: 0.2rem;
  padding: 0.55rem 0.4rem 0.5rem;
  border: 1px solid transparent; border-radius: 0.5rem;
  text-align: center;
  transition: background 0.15s, border-color 0.15s, transform 0.15s;
}
.pf-medal { cursor: pointer; }
.pf-medal:hover { background: rgb(120 70 30 / 0.12); border-color: rgb(106 68 38 / 0.35); transform: translateY(-1px); }
/* Dessin peint du metier, pose sur le parchemin ; un metier sans artisan est palot */
.pf-medal-art { width: 4.6rem; height: 4.6rem; filter: drop-shadow(0 3px 3px rgb(60 30 10 / 0.35)); transition: transform 0.2s; }
.pf-medal:hover .pf-medal-art { transform: scale(1.08) rotate(-3deg); }
.pf-medal.is-empty .pf-medal-art { filter: grayscale(0.75) sepia(0.3) opacity(0.6); }
.pf-medal-name { font-family: 'Alegreya', Georgia, serif; font-size: 1rem; font-weight: 800; line-height: 1.1; color: #3a1f0f; }
.pf-medal-meta { font-size: 0.75rem; color: #6a4426; }
.pf-medal.is-empty .pf-medal-meta { font-style: italic; color: #9a2a1a; }

.pf-book { margin-top: 0.25rem; }
.pf-nav { display: flex; margin-top: 0.75rem; }
.pf-back { display: inline-flex; align-items: center; gap: 0.35rem; padding: 0.2rem 0.6rem 0.2rem 0.4rem; border-radius: 9999px; font-family: 'Alegreya', Georgia, serif; font-size: 0.92rem; font-weight: 700; color: #8b2a22; }
.pf-back:hover { background: rgb(120 70 30 / 0.12); }
.pf-book-title { display: flex; align-items: center; gap: 0.9rem; margin: 0.5rem 0 0.6rem; padding-bottom: 0.5rem; border-bottom: 2px solid rgb(106 68 38 / 0.3); }
.pf-book-title h2 { font-family: 'Alegreya', Georgia, serif; font-size: clamp(1.5rem, 2.8vw, 2rem); font-style: italic; font-weight: 800; line-height: 1; color: #4a1f0e; }
.pf-book-art { width: 5.5rem; height: 5.5rem; filter: drop-shadow(0 3px 4px rgb(60 30 10 / 0.4)); }
.pf-filter-field { display: flex; flex: 1; align-items: center; gap: 0.4rem; max-width: 22rem; margin-left: auto; padding: 0.2rem 0.5rem; border: 1px solid rgb(106 68 38 / 0.4); border-radius: 0.4rem; background: rgb(255 248 230 / 0.45); color: #8b2a22; }
.pf-filter-field:focus-within { border-color: #8b2a22; }
.pf-medal-open { display: inline-flex; align-items: center; gap: 0.1rem; margin-top: 0.1rem; font-size: 0.75rem; font-weight: 700; color: #8b2a22; opacity: 0.75; transition: opacity 0.15s; }
.pf-medal:hover .pf-medal-open { opacity: 1; text-decoration: underline; }
.pf-hint.is-small { margin-top: 0.9rem; font-size: 1rem; }
.pf-artisans { display: grid; gap: 0.3rem 1.5rem; grid-template-columns: repeat(auto-fill, minmax(17rem, 1fr)); margin-top: 0.4rem; }
.pf-artisans li { display: flex; align-items: center; gap: 0.6rem; }
.pf-name { font-family: 'Almendra', 'Alegreya', Georgia, serif; font-weight: 700; color: color-mix(in srgb, var(--class) 55%, #2a1206); }
.pf-name:hover { text-decoration: underline; }
.pf-artisans .pf-name { width: 12rem; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
.pf-bar { flex: 1; height: 0.4rem; border-radius: 9999px; background: rgb(255 245 225 / 0.55); box-shadow: inset 0 0 0 1px rgb(58 31 15 / 0.3); overflow: hidden; }
.pf-bar span { display: block; height: 100%; background: #a0702c; }
.pf-bar span.is-max { background: #5d8a2c; }
.pf-skill { font-size: 0.85rem; font-weight: 700; color: #3a1f0f; font-variant-numeric: tabular-nums; }
.pf-skill small { font-weight: 400; color: #6a4426; }
/* Choix des recettes montrees : toutes, celles de la guilde, celles que personne n'a */
.pf-scope { display: flex; flex-wrap: wrap; gap: 0.35rem; margin-top: 0.6rem; }
.pf-scope-btn {
  padding: 0.15rem 0.65rem; border: 1px solid rgb(106 68 38 / 0.4); border-radius: 9999px;
  font-family: 'Alegreya', Georgia, serif; font-size: 0.85rem; font-weight: 700; color: #4a2a14; background: rgb(255 240 210 / 0.35);
}
.pf-scope-btn:hover { background: rgb(255 240 210 / 0.7); }
.pf-scope-btn.is-on { border-color: #6a2a14; color: #fbecd0; background: #6a2a14; }
.pf-of { color: #7a5636; }
.pf-book-head { display: flex; align-items: center; gap: 1rem; margin-top: 1rem; padding-bottom: 0.2rem; border-bottom: 1px dashed rgb(90 55 25 / 0.45); }
.pf-book-head h3 { font-family: 'Alegreya', Georgia, serif; font-size: 1.1rem; font-weight: 800; color: #4a1f0e; white-space: nowrap; }
.pf-book-head h3 small { font-weight: 500; color: #6a4426; }
.pf-filter { font-size: 0.92rem; }

/* Boutons a l'encre */
.pf-btn {
  display: inline-flex; align-items: center; gap: 0.35rem;
  padding: 0.25rem 0.7rem;
  border: 1px solid rgb(106 68 38 / 0.4); border-radius: 0.375rem;
  font-family: 'Alegreya', Georgia, serif; font-size: 0.9rem; font-weight: 700; color: #3a1f0f;
  background: rgb(120 80 40 / 0.1);
  white-space: nowrap;
}
.pf-btn:hover:not(:disabled) { background: rgb(120 80 40 / 0.2); }
.pf-btn.is-primary { color: #f6e7c8; background: #6e4a1c; border-color: #5a3b14; }
.pf-btn.is-primary:hover:not(:disabled) { background: #7f5622; }
.pf-btn:disabled { opacity: 0.5; cursor: default; }

/* Formulaire de commande */
.pf-form { display: grid; gap: 0.6rem 1rem; grid-template-columns: 1fr 6rem 12rem; margin-top: 0.5rem; padding: 0.75rem; border: 1px dashed rgb(106 68 38 / 0.45); border-radius: 0.5rem; background: rgb(255 245 225 / 0.25); }
.pf-field { display: flex; flex-direction: column; gap: 0.15rem; min-width: 0; }
.pf-field > span { font-family: 'Alegreya', Georgia, serif; font-size: 0.85rem; font-weight: 700; color: #6a4426; }
.pf-field input { width: 100%; padding: 0.25rem 0.1rem; border: 0; border-bottom: 1px solid rgb(90 55 25 / 0.5); background: transparent; outline: 0; font-family: 'Alegreya', Georgia, serif; font-size: 1rem; font-weight: 700; color: #3a1f0f; }
.pf-field input:focus { border-color: #8b2a22; }
.pf-field input::placeholder { color: rgb(106 74 42 / 0.6); font-style: italic; font-weight: 500; }
.pf-field-wide { grid-column: span 1; }
.pf-form > .pf-field-wide:nth-of-type(4) { grid-column: 1 / -1; }
.pf-form-actions { grid-column: 1 / -1; display: flex; justify-content: flex-end; gap: 0.5rem; }
.pf-suggest { position: absolute; z-index: 10; left: 0; right: 0; top: 100%; margin-top: 0.2rem; padding: 0.25rem; border: 1px solid rgb(106 68 38 / 0.45); border-radius: 0.375rem; background: #f3e3c3; box-shadow: 0 6px 14px rgb(40 20 5 / 0.35); }
.pf-suggest button { display: flex; flex-wrap: wrap; align-items: center; gap: 0.2rem 0.5rem; width: 100%; padding: 0.25rem 0.4rem; border-radius: 0.25rem; text-align: left; font-weight: 700; }
.pf-suggest button:hover { background: rgb(120 70 30 / 0.14); }
.pf-suggest img { width: 18px; height: 18px; border-radius: 2px; }
.pf-suggest .pf-en { font-weight: 500; color: #7a5636; }
.pf-suggest small { flex-basis: 100%; padding-left: 1.6rem; font-weight: 400; font-style: italic; color: #6a4426; }

/* Commandes */
.pf-orders { display: grid; margin-top: 0.3rem; }
.pf-order { display: flex; align-items: flex-start; gap: 0.7rem; padding: 0.55rem 0.3rem; border-bottom: 1px solid rgb(106 68 38 / 0.22); }
.pf-order.is-done, .pf-order.is-cancelled { opacity: 0.7; }
.pf-order.is-cancelled .pf-order-title { text-decoration: line-through; }
.pf-order-title { font-family: 'Alegreya', Georgia, serif; font-size: 1.05rem; font-weight: 800; color: #3a1f0f; }
.pf-qty { color: #8b2a22; }
.pf-order-meta { font-size: 0.85rem; color: #6a4426; }
.pf-order-meta b { color: #3a1f0f; }
.pf-order-note { font-family: 'Almendra', 'Alegreya', Georgia, serif; font-size: 1rem; color: #3a1f0f; }
.pf-order-actions { display: flex; flex-wrap: wrap; justify-content: flex-end; gap: 0.35rem; }

/* Case d'objet bordee de la couleur de qualite */
.pf-icon {
  display: flex; flex-shrink: 0; align-items: center; justify-content: center;
  width: 2.2rem; height: 2.2rem;
  border: 2px solid var(--q); border-radius: 0.25rem;
  background: #1a1410; color: #e9d5b0;
  box-shadow: 0 1px 3px rgb(60 30 10 / 0.45);
}
.pf-icon.is-small { width: 1.7rem; height: 1.7rem; }
.pf-icon img { width: 100%; height: 100%; border-radius: 1px; object-fit: cover; filter: url(#gouache) saturate(1.15) contrast(0.92) brightness(1.04) sepia(0.08); }

/* Ce qui manque */
.pf-table { width: 100%; margin-top: 0.4rem; border-collapse: collapse; font-size: 0.92rem; }
.pf-table th { padding: 0.25rem 0.5rem; font-family: 'Alegreya', Georgia, serif; font-weight: 800; text-align: left; color: #6a4426; border-bottom: 2px solid rgb(106 68 38 / 0.3); }
.pf-table td { padding: 0.3rem 0.5rem; border-bottom: 1px solid rgb(106 68 38 / 0.18); font-variant-numeric: tabular-nums; color: #3a1f0f; }
.pf-table td:first-child { font-family: 'Alegreya', Georgia, serif; font-weight: 700; }
.pf-table tr.is-empty td { color: #9a2a1a; font-style: italic; }
.pf-gaps { display: grid; margin-top: 0.3rem; }
.pf-gaps li { display: flex; align-items: center; gap: 0.7rem; padding: 0.45rem 0.3rem; border-bottom: 1px solid rgb(106 68 38 / 0.22); }
.pf-gaps li.is-missing { background: linear-gradient(90deg, rgb(154 42 26 / 0.1), transparent 70%); }
.pf-raid { margin-top: 0.6rem; }
.pf-raid h3 { font-family: 'Alegreya', Georgia, serif; font-size: 1rem; font-weight: 800; color: #4a1f0e; }
.pf-raid ul { display: grid; gap: 0.25rem 1.5rem; grid-template-columns: repeat(auto-fill, minmax(22rem, 1fr)); margin-top: 0.2rem; }
.pf-raid li { display: flex; align-items: center; gap: 0.5rem; padding: 0.15rem 0; font-size: 0.9rem; }
.pf-raid-name { font-weight: 700; color: #3a1f0f; }
.pf-raid-who { margin-left: auto; text-align: right; }
.pf-raid li.is-missing .pf-raid-name { color: #7a3a2a; }

@media (max-width: 640px) {
  .pf-form { grid-template-columns: 1fr 5rem; }
  .pf-form > .pf-field:nth-of-type(3) { grid-column: 1 / -1; }
  .pf-order { flex-wrap: wrap; }
  .pf-order-actions { width: 100%; }
  .pf-raid ul { grid-template-columns: 1fr; }
}
</style>
