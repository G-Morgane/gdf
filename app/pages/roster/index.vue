<script setup lang="ts">
/** Registre de la guilde : la liste des personnages ecrite sur les pages du livre, une double page a la fois. */
const route = useRoute()
const router = useRouter()
const { data: roster } = await useFetch('/api/roster')
const { me } = useMe()
const openNew = ref(false)
const { classLabel, classColor } = useWow()
const nav = useBookNav()
const registrePage = useRegistrePage()
const search = useRegistreSearch()
const searchInput = ref<HTMLInputElement | null>(null)
onMounted(() => { if (search.value) searchInput.value?.focus() })

const classFilter = computed(() => (route.query.classe as string | undefined) ?? null)
const classes = computed(() => [...new Set((roster.value ?? []).map(c => c.className).filter(Boolean))].sort() as string[])
const rows = computed(() => {
  const q = search.value.trim().toLowerCase()
  return (roster.value ?? []).filter(c => (!classFilter.value || c.className === classFilter.value) && (!q || c.name.toLowerCase().includes(q)))
})
// Entree ouvre le premier trouve, Echap efface
function openFirst() { if (search.value.trim() && rows.value[0]) { const n = rows.value[0].name; search.value = ''; router.push(`/roster/${n}`) } }

// Lignes par page : autant qu'il en tient (les textes ont une taille plancher, le livre peut etre petit).
// La page gauche porte le titre et les filtres.
const fit = ref({ left: 9, right: 13 })
const leftPage = ref<{ $el: HTMLElement } | null>(null)
const rightPage = ref<{ $el: HTMLElement } | null>(null)
const leftList = ref<HTMLElement | null>(null)
const rightList = ref<HTMLElement | null>(null)
function measure() {
  const right = rightPage.value?.$el
  const line = right?.ownerDocument.querySelector('.reg-list .line')
  if (!right || !line || !leftList.value || !rightList.value || !leftPage.value) return
  const h = line.getBoundingClientRect().height
  const leftRoom = leftPage.value.$el.clientHeight - leftList.value.offsetTop - h * 0.7
  fit.value = { left: Math.max(1, Math.floor(leftRoom / h)), right: Math.max(1, Math.floor((right.clientHeight - rightList.value.offsetTop) / h)) }
}
let observer: ResizeObserver | undefined
onMounted(() => {
  measure()
  observer = new ResizeObserver(measure)
  if (rightPage.value) observer.observe(rightPage.value.$el)
})
onUnmounted(() => observer?.disconnect())
const perSpread = computed(() => fit.value.left + fit.value.right)
const spreads = computed(() => Math.max(1, Math.ceil(rows.value.length / perSpread.value)))
// Pendant une recherche, les resultats s'ecrivent sur la premiere double page
const page = computed(() => search.value.trim() ? 0 : Math.min(Math.max(0, Number(route.query.p ?? 0) || 0), spreads.value - 1))
const leftRows = computed(() => rows.value.slice(page.value * perSpread.value, page.value * perSpread.value + fit.value.left))
const rightRows = computed(() => rows.value.slice(page.value * perSpread.value + fit.value.left, (page.value + 1) * perSpread.value))

const query = (p: number) => ({ ...(classFilter.value && { classe: classFilter.value }), ...(p && { p }) })
watchEffect(() => {
  const searching = !!search.value.trim()
  if (!searching) registrePage.value = page.value
  nav.value = {
    prev: !searching && page.value > 0 ? { path: '/roster', query: query(page.value - 1) } : null,
    next: !searching && page.value < spreads.value - 1 ? { path: '/roster', query: query(page.value + 1) } : null,
    foot: ['Registre de la guilde', searching ? `${rows.value.length} trouvé(s)` : spreads.value > 1 ? `Page ${page.value + 1} sur ${spreads.value}` : classFilter.value ? classLabel(classFilter.value) : 'Tous les membres']
  }
})
const setClass = (c: string | null) => router.push({ path: '/roster', query: c && c !== classFilter.value ? { classe: c } : {} })
</script>

<template>
  <div>
    <BookPage ref="leftPage" side="left" :scroll="false">
      <header class="reg-head">
        <h1 class="reg-title"><UIcon name="i-game-icons-quill-ink" class="reg-title-icon" />Registre de la guilde</h1>
        <p class="reg-sub">
          {{ rows.length }} personnage(s)
          <button v-if="me?.isOfficer" type="button" class="reg-add" @click="openNew = true"><UIcon name="i-game-icons-quill" />Inscrire un joueur</button>
        </p>
        <label class="reg-search">
          <UIcon name="i-game-icons-magnifying-glass" class="reg-search-icon" />
          <input
            ref="searchInput" v-model="search" type="search" placeholder="Chercher un personnage" aria-label="Chercher un personnage" autocomplete="off"
            @keydown.enter="openFirst" @keydown.esc="search = ''"
          >
        </label>
      </header>
      <nav class="reg-classes" aria-label="Filtrer par classe">
        <button type="button" :class="{ 'is-on': !classFilter }" @click="setClass(null)">Toutes</button>
        <button v-for="c in classes" :key="c" type="button" :class="{ 'is-on': classFilter === c }" @click="setClass(c)">
          <span class="reg-dot" :style="{ background: classColor(c) }" />{{ classLabel(c) }}
        </button>
      </nav>
      <div class="reg-cols" aria-hidden="true"><span>Personnage</span><span class="reg-col-stat">iLvl</span><span class="reg-col-bis">BiS</span></div>
      <ol ref="leftList" class="reg-list">
        <li v-for="c in leftRows" :key="c.id"><RosterLine :character="c" /></li>
      </ol>
      <p v-if="!rows.length" class="reg-empty">Aucun personnage. Inscris un joueur ou importe un export de l'addon.</p>
    </BookPage>

    <BookPage ref="rightPage" side="right" :scroll="false">
      <div v-if="rightRows.length" class="reg-cols" aria-hidden="true"><span>Personnage</span><span class="reg-col-stat">iLvl</span><span class="reg-col-bis">BiS</span></div>
      <ol ref="rightList" class="reg-list">
        <li v-for="c in rightRows" :key="c.id"><RosterLine :character="c" /></li>
      </ol>
    </BookPage>

    <UModal v-model:open="openNew" title="Ajouter un joueur">
      <template #body><NewPlayerForm @created="n => navigateTo(`/roster/${n}?tab=butin`)" @cancel="openNew = false" /></template>
    </UModal>
  </div>
</template>

<style scoped>
.reg-head { text-align: center; padding-bottom: 0.6cqw; border-bottom: max(0.15cqw, 1.5px) solid #8b2a22; }
.reg-title { color: #3a2212; text-shadow: none; font-family: 'Almendra', 'Alegreya', Georgia, serif; display: flex; align-items: center; justify-content: center; gap: 0.7cqw; font-size: max(3.1cqw, 20px); font-weight: 700; line-height: 1.1; }
.reg-title-icon { width: 2.8cqw; height: 2.8cqw; color: #8b2a22; }
.reg-sub { margin-top: 0.3cqw; font-size: max(1.3cqw, 11px); font-style: italic; color: #6a4a2a; }
/* Recherche ecrite a l'encre sur une ligne du registre */
.reg-search {
  display: flex;
  align-items: center;
  gap: 0.6cqw;
  width: 70%;
  margin: 0.9cqw auto 0;
  padding: 0.2cqw 0.4cqw;
  border-bottom: max(0.12cqw, 1px) dashed rgb(90 55 25 / 0.55);
  transition: border-color 0.15s;
}
.reg-search:focus-within { border-bottom-style: solid; border-color: #8b2a22; }
.reg-search-icon { width: max(1.4cqw, 14px); height: max(1.4cqw, 14px); color: #8b2a22; flex-shrink: 0; }
.reg-search input {
  flex: 1;
  min-width: 0;
  background: transparent;
  border: 0;
  outline: 0;
  font-family: 'Alegreya', Georgia, serif;
  font-size: max(1.3cqw, 13px);
  font-weight: 700;
  color: #3a2212;
}
.reg-search input::placeholder { color: rgb(106 74 42 / 0.7); font-style: italic; font-weight: 500; }
.reg-classes { display: flex; flex-wrap: wrap; justify-content: center; gap: 0.3cqw 0.5cqw; margin: 1cqw 0 0.8cqw; }
.reg-classes button {
  display: inline-flex;
  align-items: center;
  gap: 0.35cqw;
  padding: 0.15cqw 0.6cqw;
  font-size: max(1.05cqw, 11px);
  font-weight: 700;
  color: #5a3a1a;
  border-radius: 9999px;
  transition: background 0.15s;
}
.reg-classes button:hover { background: rgb(120 70 30 / 0.12); }
.reg-classes button.is-on { color: #f1dcb4; background: #6b3424; }
.reg-dot { width: 0.7cqw; height: 0.7cqw; min-width: 7px; min-height: 7px; border-radius: 9999px; box-shadow: 0 0 0 1px rgb(60 30 10 / 0.45); }
.reg-list { display: flex; flex-direction: column; }
/* En-tetes de colonnes, alignes sur RosterLine (stat 3.4cqw, BiS 5cqw, ecart 0.9cqw) */
.reg-cols {
  display: flex;
  gap: 0.9cqw;
  padding: 0 0.5cqw 0.2cqw;
  font-size: max(0.85cqw, 10px);
  font-weight: 800;
  letter-spacing: 0.08em;
  text-transform: uppercase;
  color: #8b2a22;
  border-bottom: max(0.12cqw, 1px) solid rgb(139 42 34 / 0.55);
}
.reg-cols > span:first-child { flex: 1; padding-left: max(3.5cqw, 32px); }
.reg-col-stat { width: 3.4cqw; text-align: right; }
.reg-col-bis { width: 5cqw; text-align: right; }
.reg-empty { margin-top: 2cqw; text-align: center; font-style: italic; color: #6a4a2a; }
.reg-add {
  margin-left: 1cqw;
  display: inline-flex;
  align-items: center;
  gap: 0.5cqw;
  font-size: max(1.2cqw, 12px);
  font-weight: 700;
  font-style: italic;
  color: #8b2a22;
}
.reg-add:hover { text-decoration: underline; }
</style>
