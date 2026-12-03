<script setup lang="ts">
import type { RouteLocationRaw } from 'vue-router'

/**
 * Livre de la guilde en plein ecran, pose sur une table de la taverne, sans interface de site.
 * Le registre (roster/index) puis les fiches perso (roster/[name]) s'affichent sur ses pages ; on tourne
 * les pages par les coins (ou les fleches du clavier) et on saute d'un onglet a l'autre par les marque-pages.
 * Chaque navigation tourne une feuille (trois pour passer du registre a une fiche).
 */
definePageMeta({ layout: false })
const { public: { guildName } } = useRuntimeConfig()
useHead({ title: `Registre, ${guildName}` })

const route = useRoute()
const router = useRouter()
const nav = useBookNav()
const registrePage = useRegistrePage()
const { data: roster } = await useFetch('/api/roster')

// ---- Geometrie du livre (livre.webp, 1586 x 992) ----
const ART = { w: 1586, h: 992 }
const SPINE = 818
const LEAF = { y: 50, w: 664, h: 900 }
const pctX = (v: number) => `${(v / ART.w) * 100}%`
const pctY = (v: number) => `${(v / ART.h) * 100}%`
/** Morceau de papier de livre.webp, pour les feuilles qui tournent et les pages blanches */
function paper(x: number) {
  return {
    left: pctX(x), top: pctY(LEAF.y), width: pctX(LEAF.w), height: pctY(LEAF.h),
    backgroundSize: `${(ART.w / LEAF.w) * 100}% ${(ART.h / LEAF.h) * 100}%`,
    backgroundPosition: `${(x / (ART.w - LEAF.w)) * 100}% ${(LEAF.y / (ART.h - LEAF.h)) * 100}%`
  }
}
const LEFT_X = SPINE - LEAF.w
const leftPaper = paper(LEFT_X)
const rightPaper = paper(SPINE)
// Fond des faces : la meme image, cadree sur la page de droite ou de gauche
const faceBg = (x: number) => ({ backgroundSize: paper(x).backgroundSize, backgroundPosition: paper(x).backgroundPosition })

// ---- Tourne-page ----
const LEAF_MS = 720
const STAGGER_MS = 110
const FADE_MS = 220
const flip = ref<{ id: number, dir: 1 | -1, leaves: number } | null>(null)
let flipTimer: ReturnType<typeof setTimeout> | undefined
function startFlip(dir: 1 | -1, leaves: number) {
  if (import.meta.server || matchMedia('(prefers-reduced-motion: reduce)').matches) return
  flip.value = { id: Date.now(), dir, leaves }
  clearTimeout(flipTimer)
  flipTimer = setTimeout(() => { flip.value = null }, LEAF_MS + (leaves - 1) * STAGGER_MS + FADE_MS + 40)
}
const flipStyle = computed(() => flip.value && { '--leaf-ms': `${LEAF_MS}ms`, '--fade-delay': `${LEAF_MS + (flip.value.leaves - 1) * STAGGER_MS}ms`, '--fade-ms': `${FADE_MS}ms` })

/** Rang d'une page dans le livre : le registre d'abord, puis les fiches, onglet par onglet */
const TAB_IDS = BOOK_TABS.map(t => t.id) as string[]
const rankOf = (r: { params: Record<string, unknown>, query: Record<string, unknown> }) => r.params.name
  ? 1000 + Math.max(0, TAB_IDS.indexOf(String(r.query.tab ?? 'apercu')))
  : Number(r.query.p ?? 0)
let removeHook: (() => void) | undefined
const opening = ref(true)
onMounted(() => {
  startFlip(1, 3)
  setTimeout(() => { opening.value = false }, 900)
  removeHook = router.afterEach((to, from) => {
    if (!to.path.startsWith('/roster') || !from.path.startsWith('/roster') || to.fullPath === from.fullPath) return
    const a = rankOf(from), b = rankOf(to)
    const otherBook = from.params.name !== to.params.name
    startFlip(b < a ? -1 : 1, otherBook ? 3 : 1)
  })
  window.addEventListener('keydown', onKey)
})
onUnmounted(() => { removeHook?.(); window.removeEventListener('keydown', onKey); clearTimeout(flipTimer) })

function go(to: RouteLocationRaw | null) { if (to) router.push(to) }
function onKey(e: KeyboardEvent) {
  const t = e.target as HTMLElement | null
  if (t?.closest('input, textarea, select, [contenteditable]') || e.metaKey || e.ctrlKey || e.altKey) return
  if (e.key === 'ArrowLeft') go(nav.value.prev)
  else if (e.key === 'ArrowRight') go(nav.value.next)
}

// ---- Marque-pages : le registre, puis les onglets de la fiche ouverte ----
const charName = computed(() => route.params.name ? String(route.params.name) : null)
const activeTab = computed(() => charName.value ? String(route.query.tab ?? 'apercu') : null)
const ribbons = computed(() => {
  const list: Array<{ id: string, label: string, icon: string, color: string, to: RouteLocationRaw, active: boolean, x: number }> = [
    { id: 'registre', label: 'Registre de la guilde', icon: 'i-game-icons-book-cover', color: '#6b4a24', to: { path: '/roster', query: registrePage.value ? { p: registrePage.value } : {} }, active: !charName.value, x: 300 }
  ]
  if (charName.value) {
    BOOK_TABS.forEach((t, i) => list.push({
      id: t.id, label: t.label, icon: t.icon, color: t.color, active: activeTab.value === t.id, x: 960 + i * 92,
      to: { path: `/roster/${charName.value}`, query: t.id === 'apercu' ? {} : { tab: t.id } }
    }))
  }
  return list
})

// ---- Recherche d'un personnage (plaque sur la table) ----
const search = ref('')
const searchOpen = ref(false)
const matches = computed(() => {
  const q = search.value.trim().toLowerCase()
  if (!q) return []
  return (roster.value ?? []).filter(c => c.name.toLowerCase().includes(q))
    .sort((a, b) => Number(!a.name.toLowerCase().startsWith(q)) - Number(!b.name.toLowerCase().startsWith(q)) || a.name.localeCompare(b.name))
    .slice(0, 7)
})
function openCharacter(name: string) {
  search.value = ''
  searchOpen.value = false
  ;(document.activeElement as HTMLElement | null)?.blur()
  router.push(`/roster/${name}`)
}
const { classLabel, classColor } = useWow()
</script>

<template>
  <div class="scene">
    <!-- Sortie vers la taverne et recherche, poses sur la table -->
    <NuxtLink to="/" class="plaque plaque-door" title="Retour à la taverne">
      <UIcon name="i-game-icons-exit-door" class="plaque-icon" />
      <span>Taverne</span>
    </NuxtLink>
    <div class="plaque plaque-search" @focusin="searchOpen = true" @focusout="e => !(e.currentTarget as HTMLElement).contains(e.relatedTarget as Node) && (searchOpen = false)">
      <UIcon name="i-game-icons-magnifying-glass" class="plaque-icon" />
      <input
        v-model="search" type="search" placeholder="Chercher un personnage" aria-label="Chercher un personnage" autocomplete="off"
        @keydown.enter="matches[0] && openCharacter(matches[0].name)" @keydown.esc="search = ''"
      >
      <ul v-if="searchOpen && matches.length" class="search-list">
        <li v-for="m in matches" :key="m.id">
          <button type="button" @click="openCharacter(m.name)">
            <CharacterAvatar :character="m" :size="26" />
            <span class="search-name">{{ m.name }}</span>
            <span class="search-class"><span class="search-dot" :style="{ background: classColor(m.className) }" />{{ classLabel(m.className) }}</span>
          </button>
        </li>
      </ul>
    </div>

    <div class="stage" :class="{ 'is-opening': opening }">
      <!-- Marque-pages qui depassent du haut du livre -->
      <NuxtLink
        v-for="r in ribbons" :key="r.id" :to="r.to" class="ribbon" :class="{ 'is-active': r.active }"
        :style="{ left: pctX(r.x), '--ribbon': r.color }" :title="r.label" :aria-label="r.label"
      >
        <UIcon :name="r.icon" class="ribbon-icon" />
        <span class="ribbon-label">{{ r.label }}</span>
      </NuxtLink>

      <img src="/fiche/livre.webp" alt="" aria-hidden="true" class="book-img" draggable="false">
      <div class="pages">
        <NuxtPage />
      </div>

      <!-- Feuilles qui tournent : la page de destination reste blanche jusqu'a ce que la feuille s'y pose -->
      <div v-if="flip" :key="flip.id" class="flip" :class="flip.dir > 0 ? 'is-forward' : 'is-backward'" :style="flipStyle!" aria-hidden="true">
        <div class="blank" :style="flip.dir > 0 ? leftPaper : rightPaper" />
        <div
          v-for="i in flip.leaves" :key="i" class="leaf"
          :style="{ ...(flip.dir > 0 ? rightPaper : leftPaper), backgroundImage: 'none', animationDelay: `${(i - 1) * STAGGER_MS}ms` }"
        >
          <div class="face front" :style="faceBg(flip.dir > 0 ? SPINE : LEFT_X)" />
          <div class="face back" :style="faceBg(flip.dir > 0 ? LEFT_X : SPINE)" />
        </div>
      </div>

      <!-- Coins a tourner -->
      <button v-if="nav.prev" type="button" class="corner is-left" :title="nav.prevLabel ?? 'Page précédente'" :aria-label="nav.prevLabel ?? 'Page précédente'" @click="go(nav.prev)">
        <UIcon name="i-lucide-chevron-left" />
      </button>
      <button v-if="nav.next" type="button" class="corner is-right" :title="nav.nextLabel ?? 'Page suivante'" :aria-label="nav.nextLabel ?? 'Page suivante'" @click="go(nav.next)">
        <UIcon name="i-lucide-chevron-right" />
      </button>
    </div>
  </div>
</template>

<style scoped>
.scene {
  position: relative;
  min-height: 100dvh;
  display: flex;
  align-items: center;
  justify-content: center;
  padding: 5.2rem 1rem 1.2rem;
  background: radial-gradient(ellipse 80% 70% at 50% 55%, transparent 40%, rgb(10 4 2 / 0.55)), url('/fiche/table.webp') center / cover no-repeat, #24130a;
  overflow: hidden;
}

/* ---- Plaques de cuir sur la table ---- */
.plaque {
  position: absolute;
  top: 1rem;
  z-index: 5;
  display: flex;
  align-items: center;
  gap: 0.5rem;
  padding: 0.45rem 0.9rem;
  font-family: 'Alegreya', Georgia, serif;
  font-weight: 700;
  color: #f1dcb4;
  border: 1.5px solid #b8873e;
  border-radius: 0.45rem;
  background: linear-gradient(160deg, #6b3424, #3c1c12);
  box-shadow: inset 0 0 0.6rem rgb(0 0 0 / 0.55), 0 0.3rem 0.8rem rgb(0 0 0 / 0.45);
}
.plaque-icon { width: 1.3rem; height: 1.3rem; color: #d9b67a; flex-shrink: 0; }
.plaque-door { left: 1rem; transition: transform 0.15s, filter 0.15s; }
.plaque-door:hover { transform: translateY(-1px); filter: brightness(1.15); }
.plaque-search { right: 1rem; width: min(22rem, calc(100vw - 9rem)); }
.plaque-search input {
  flex: 1;
  min-width: 0;
  background: transparent;
  border: 0;
  outline: 0;
  color: #f8e8c8;
  font: inherit;
  font-weight: 600;
}
.plaque-search input::placeholder { color: rgb(241 220 180 / 0.55); font-style: italic; font-weight: 500; }
.plaque-search:focus-within { border-color: #e0b060; }
.search-list {
  position: absolute;
  top: calc(100% + 0.35rem);
  left: 0;
  right: 0;
  padding: 0.3rem;
  border: 1.5px solid #b8873e;
  border-radius: 0.45rem;
  background: #ecd9b4 url('/fiche/livre.webp') 30% 40% / 400% auto;
  box-shadow: 0 0.6rem 1.4rem rgb(0 0 0 / 0.5);
}
.search-list button {
  display: flex;
  width: 100%;
  align-items: center;
  gap: 0.55rem;
  padding: 0.35rem 0.5rem;
  border-radius: 0.3rem;
  color: #3a2212;
  text-align: left;
}
.search-list button:hover, .search-list button:focus-visible { background: rgb(120 70 30 / 0.15); outline: none; }
.search-name { font-weight: 800; flex: 1; }
/* Colonne de largeur fixe : les ronds s'alignent, un peu d'air apres le nom de classe */
.search-class { width: 6.6rem; flex-shrink: 0; padding-right: 0.5rem; display: flex; align-items: center; gap: 0.4rem; font-size: 0.8rem; font-weight: 600; color: #6a4a2a; }
.search-dot { width: 0.55rem; height: 0.55rem; border-radius: 9999px; box-shadow: 0 0 0 1px rgb(60 30 10 / 0.5); }

/* ---- Livre ---- */
.stage {
  position: relative;
  width: min(96vw, calc((100dvh - 6.6rem) * 1586 / 992));
  aspect-ratio: 1586 / 992;
  container-type: inline-size;
  perspective: 2400px;
  filter: drop-shadow(0 1.2cqw 1.6cqw rgb(0 0 0 / 0.55));
}
.stage.is-opening { animation: book-arrive 0.8s cubic-bezier(0.2, 0.7, 0.2, 1) both; }
@keyframes book-arrive {
  from { opacity: 0; transform: translateY(5%) scale(0.93) rotateX(14deg); }
  to { opacity: 1; transform: none; }
}
.book-img { position: absolute; inset: 0; width: 100%; height: 100%; user-select: none; pointer-events: none; }
.pages { position: absolute; inset: 0; }

/* ---- Feuilles qui tournent ---- */
.flip { position: absolute; inset: 0; pointer-events: none; transform-style: preserve-3d; animation: flip-out var(--fade-ms) ease var(--fade-delay) both; }
@keyframes flip-out { to { opacity: 0; } }
.blank, .face { background-image: url('/fiche/livre.webp'); background-repeat: no-repeat; }
.blank { position: absolute; }
.leaf {
  position: absolute;
  transform-style: preserve-3d;
  animation: var(--leaf-ms) cubic-bezier(0.45, 0.05, 0.3, 1) both;
}
.is-forward .leaf { transform-origin: 0 50%; animation-name: turn-forward; }
.is-backward .leaf { transform-origin: 100% 50%; animation-name: turn-backward; }
@keyframes turn-forward {
  from { transform: rotateY(0deg); }
  50% { transform: rotateY(-90deg) translateZ(1.5cqw); }
  to { transform: rotateY(-180deg); }
}
@keyframes turn-backward {
  from { transform: rotateY(0deg); }
  50% { transform: rotateY(90deg) translateZ(1.5cqw); }
  to { transform: rotateY(180deg); }
}
.face {
  position: absolute;
  inset: 0;
  backface-visibility: hidden;
  border-radius: 0.6cqw;
}
.face.back { transform: rotateY(180deg); }
/* Ombre du pli pres de la reliure, et la feuille s'assombrit en se relevant */
.face::after {
  content: '';
  position: absolute;
  inset: 0;
  border-radius: inherit;
  animation: leaf-shade var(--leaf-ms) ease-in-out both;
  animation-delay: inherit;
}
.is-forward .front::after, .is-backward .back::after { background: linear-gradient(to right, rgb(70 35 12 / 0.45), transparent 22%); }
.is-forward .back::after, .is-backward .front::after { background: linear-gradient(to left, rgb(70 35 12 / 0.45), transparent 22%); }
@keyframes leaf-shade {
  from { box-shadow: inset 0 0 0 999px rgb(40 20 8 / 0); }
  50% { box-shadow: inset 0 0 0 999px rgb(40 20 8 / 0.35); }
  to { box-shadow: inset 0 0 0 999px rgb(40 20 8 / 0); }
}

/* ---- Coins a tourner : la page se corne au survol ---- */
.corner {
  position: absolute;
  bottom: 5.4%;
  z-index: 3;
  width: 5.2cqw;
  height: 5.2cqw;
  display: flex;
  align-items: flex-end;
  justify-content: center;
  padding-bottom: 0.7cqw;
  color: #6b2a1a;
  font-size: max(1.8cqw, 16px);
  transition: transform 0.2s;
}
.corner::before {
  content: '';
  position: absolute;
  inset: 0;
  z-index: -1;
  filter: drop-shadow(0 0.2cqw 0.3cqw rgb(60 30 10 / 0.35));
  transition: clip-path 0.2s;
}
.corner.is-right { right: 6.6%; }
.corner.is-right::before { background: linear-gradient(315deg, transparent 50%, #e9d2a6 50%, #c9a874); clip-path: polygon(100% 45%, 100% 100%, 45% 100%); }
.corner.is-left { left: 6.4%; }
.corner.is-left::before { background: linear-gradient(45deg, transparent 50%, #e9d2a6 50%, #c9a874); clip-path: polygon(0 45%, 0 100%, 55% 100%); }
.corner.is-right { justify-content: flex-end; padding-right: 0.5cqw; }
.corner.is-left { justify-content: flex-start; padding-left: 0.5cqw; }
.corner.is-right:hover::before { clip-path: polygon(100% 0, 100% 100%, 0 100%); }
.corner.is-left:hover::before { clip-path: polygon(0 0, 0 100%, 100% 100%); }
.corner:hover { transform: translateY(-0.15cqw); }
.corner:focus-visible { outline: 2px solid #b8873e; outline-offset: 2px; border-radius: 0.3cqw; }

/* ---- Marque-pages ---- */
.ribbon {
  position: absolute;
  top: -3.4%;
  z-index: 2;
  width: 3.6cqw;
  height: 9%;
  display: flex;
  align-items: flex-start;
  justify-content: center;
  padding-top: 0.55cqw;
  color: #f6e3bd;
  transition: transform 0.2s, height 0.2s, top 0.2s;
}
.ribbon::before {
  content: '';
  position: absolute;
  inset: 0;
  z-index: -1;
  background: linear-gradient(90deg, rgb(0 0 0 / 0.18), transparent 30%, transparent 70%, rgb(0 0 0 / 0.22)), var(--ribbon);
  clip-path: polygon(0 0, 100% 0, 100% 100%, 50% 82%, 0 100%);
  filter: brightness(0.8) saturate(0.85);
  transition: filter 0.2s;
}
.ribbon:hover { transform: translateY(-0.6cqw); }
.ribbon:hover::before, .ribbon.is-active::before { filter: none; }
.ribbon.is-active { top: -4.8%; height: 11%; }
.ribbon-icon { width: 2cqw; height: 2cqw; }
.ribbon-label {
  position: absolute;
  bottom: calc(100% + 0.4cqw);
  left: 50%;
  translate: -50% 0;
  padding: 0.15rem 0.5rem;
  font-family: 'Alegreya', Georgia, serif;
  font-size: max(1.1cqw, 12px);
  font-weight: 700;
  white-space: nowrap;
  color: #f1dcb4;
  border-radius: 0.3rem;
  background: rgb(30 14 6 / 0.85);
  opacity: 0;
  pointer-events: none;
  transition: opacity 0.15s;
}
.ribbon:hover .ribbon-label, .ribbon:focus-visible .ribbon-label { opacity: 1; }

@media (prefers-reduced-motion: reduce) {
  .stage.is-opening { animation: none; }
}
</style>
