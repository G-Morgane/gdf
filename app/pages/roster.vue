<script setup lang="ts">
import type { RouteLocationRaw } from 'vue-router'

/**
 * Livre de la guilde en plein ecran, ouvert devant la salle de la taverne, sans interface de site.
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
/** Bords du livre dans livre.webp (cuir compris) : un clic en dehors ramene a la taverne */
const BOOK_BOUNDS = { x0: 47, y0: 30, x1: 1540, y1: 976 }
/** Moitie du livre (gauche ou droite), redessinee par-dessus : cache tout le contenu de ce cote, jusqu'au cuir */
function halfBook(side: 'left' | 'right') {
  const w = side === 'left' ? SPINE : ART.w - SPINE
  return { left: side === 'left' ? '0%' : pctX(SPINE), top: '0%', width: pctX(w), height: '100%', backgroundSize: `${(ART.w / w) * 100}% 100%`, backgroundPosition: side === 'left' ? '0% 0%' : '100% 0%' }
}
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
const stage = ref<HTMLElement | null>(null)
/** Clic hors du livre (fond, marges transparentes de l'image) : retour a la taverne */
function onSceneClick(e: MouseEvent) {
  const t = e.target as HTMLElement
  if (!stage.value || t.closest('a, button, input, select, textarea, label, [role="dialog"], [data-slot]')) return
  const r = stage.value.getBoundingClientRect()
  const x = ((e.clientX - r.left) / r.width) * ART.w
  const y = ((e.clientY - r.top) / r.height) * ART.h
  if (x < BOOK_BOUNDS.x0 || x > BOOK_BOUNDS.x1 || y < BOOK_BOUNDS.y0 || y > BOOK_BOUNDS.y1) router.push('/')
}
const registreSearch = useRegistreSearch()
let goingToRegistre = false
function onKey(e: KeyboardEvent) {
  const t = e.target as HTMLElement | null
  if (t?.closest('input, textarea, select, [contenteditable], [role="dialog"]') || e.metaKey || e.ctrlKey || e.altKey) return
  if (e.key === 'ArrowLeft') go(nav.value.prev)
  else if (e.key === 'ArrowRight') go(nav.value.next)
  else if (e.key === 'Escape') router.push('/')
  // Une lettre tapee n'importe ou s'ecrit dans la recherche du registre (on y tourne les pages si besoin)
  else if (e.key.length === 1 && /\p{L}/u.test(e.key)) {
    const input = document.querySelector<HTMLInputElement>('.reg-search input')
    if (input) { goingToRegistre = false; input.focus(); return }
    // Le registre n'est pas encore ouvert : les lettres tapees pendant qu'on tourne les pages s'ajoutent
    e.preventDefault()
    registreSearch.value = (goingToRegistre ? registreSearch.value : '') + e.key
    if (!goingToRegistre) router.push('/roster')
    goingToRegistre = true
  }
}

// ---- Marque-pages : le registre, puis les onglets de la fiche ouverte ----
const charName = computed(() => route.params.name ? String(route.params.name) : null)
const activeTab = computed(() => charName.value ? String(route.query.tab ?? 'apercu') : null)
// Glisses le long de la tranche droite, du haut vers le bas (y : centre du signet dans livre.webp)
const RIBBON_Y = { first: 175, step: 118 }
const ribbons = computed(() => {
  const list: Array<{ id: string, label: string, to: RouteLocationRaw, active: boolean }> = [
    { id: 'registre', label: 'Registre de la guilde', to: { path: '/roster', query: registrePage.value ? { p: registrePage.value } : {} }, active: !charName.value }
  ]
  if (charName.value) {
    for (const t of BOOK_TABS) list.push({
      id: t.id, label: t.label, active: activeTab.value === t.id,
      to: { path: `/roster/${charName.value}`, query: t.id === 'apercu' ? {} : { tab: t.id } }
    })
  }
  // Coupe des signets glisses : au bord du cuir, legerement en biais (x 1511 en haut, 1532 en bas)
  const box = { left: 1586 * 0.974 - 106 / 2, w: 106 }
  return list.map((r, i) => {
    const y = RIBBON_Y.first + i * RIBBON_Y.step
    const edge = 1505 + 0.033 * y
    return { ...r, y, clip: `${((edge - box.left) / box.w) * 100}%` }
  })
})

</script>

<template>
  <!-- Un clic hors du livre ramene a la taverne -->
  <div class="scene" @click="onSceneClick">
    <div ref="stage" class="stage" :class="{ 'is-opening': opening }">
      <img src="/fiche/livre.webp" alt="" aria-hidden="true" class="book-img" draggable="false">
      <!-- Marque-pages glisses dans la tranche droite (l'actif pose dessus) -->
      <NuxtLink
        v-for="r in ribbons" :key="r.id" :to="r.to" class="ribbon" :class="{ 'is-active': r.active }"
        :style="{ top: pctY(r.y), '--clip': r.clip }" :title="r.label" :aria-label="r.label"
      >
        <img :src="`/fiche/marque-pages/${r.id}.webp`" alt="" class="ribbon-img" draggable="false">
        <span class="ribbon-label">{{ r.label }}</span>
      </NuxtLink>

      <div class="pages">
        <NuxtPage />
      </div>
      <!-- Pied de page : le chapitre a gauche, la section a droite, entre deux fleurons -->
      <template v-if="nav.foot">
        <p class="foot" :style="{ left: pctX(150), width: pctX(610) }"><span class="foot-orn">❦</span>{{ nav.foot[0] }}<span class="foot-orn is-flipped">❦</span></p>
        <p class="foot" :style="{ left: pctX(878), width: pctX(574) }"><span class="foot-orn">❦</span>{{ nav.foot[1] }}<span class="foot-orn is-flipped">❦</span></p>
      </template>

      <!-- Feuilles qui tournent : la page de destination reste blanche jusqu'a ce que la feuille s'y pose -->
      <div v-if="flip" :key="flip.id" class="flip" :class="flip.dir > 0 ? 'is-forward' : 'is-backward'" :style="flipStyle!" aria-hidden="true">
        <div class="blank" :style="halfBook(flip.dir > 0 ? 'left' : 'right')" />
        <div
          v-for="i in flip.leaves" :key="i" class="leaf"
          :style="{ ...(flip.dir > 0 ? rightPaper : leftPaper), backgroundImage: 'none', animationDelay: `${(i - 1) * STAGGER_MS}ms` }"
        >
          <div class="face front" :style="faceBg(flip.dir > 0 ? SPINE : LEFT_X)" />
          <div class="face back" :style="faceBg(flip.dir > 0 ? LEFT_X : SPINE)" />
        </div>
      </div>

      <!-- Le papier repasse par-dessus l'encre et les feuilles qui tournent : ombre de la reliure, bords jaunis, grain.
           Sous les infobulles des cases (z 30), qui sortent de .pages (pas de z-index, donc pas de contexte d'empilement). -->
      <div class="paper-light" aria-hidden="true" />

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
  height: 100dvh;
  container-type: size;
  display: flex;
  align-items: center;
  justify-content: center;
  padding: 1.6rem 1rem 1rem;
  /* La salle de la taverne, floutee et assombrie derriere le livre (calques de l'accueil reunis, public/fiche/taverne-flou.webp) */
  background: radial-gradient(ellipse 75% 70% at 50% 55%, rgb(10 4 2 / 0.25) 30%, rgb(10 4 2 / 0.7)), url('/fiche/taverne-flou.webp') center / cover no-repeat, #24130a;
  overflow: hidden;
}
/* Lueur de la cheminee derriere le livre : elle vacille et rechauffe les bords */
.scene::after {
  content: '';
  position: absolute;
  inset: 0;
  pointer-events: none;
  background: radial-gradient(ellipse 60% 55% at 50% 60%, rgb(255 160 70 / 0.2), rgb(255 130 50 / 0.07) 50%, transparent 80%);
  mix-blend-mode: screen;
  animation: candle 3.7s ease-in-out infinite;
}
@keyframes candle {
  0%, 100% { opacity: 0.85; }
  18% { opacity: 1; }
  31% { opacity: 0.72; }
  47% { opacity: 0.95; }
  63% { opacity: 0.8; }
  79% { opacity: 1; }
}

/* ---- Livre ---- */
.stage {
  position: relative;
  /* Le livre prend la place dispo ; sur un ecran haut il s'allonge un peu (jusqu'a 22 %) au lieu de laisser du vide */
  /* Marge a droite pour le signet actif, tire hors du livre */
  --book-w: min(calc(100cqw - 9cqw), calc(100cqh * 1586 / 992));
  width: var(--book-w);
  margin-right: 3cqw;
  height: min(100cqh, calc(var(--book-w) * 992 / 1586 * 1.22));
  container-type: inline-size;
  perspective: 2400px;
  filter: drop-shadow(0 1.2cqw 1.6cqw rgb(0 0 0 / 0.55));
}
.stage.is-opening { animation: book-arrive 0.8s cubic-bezier(0.2, 0.7, 0.2, 1) both; }
@keyframes book-arrive {
  from { opacity: 0; transform: translateY(5%) scale(0.93) rotateX(14deg); }
  to { opacity: 1; transform: none; }
}
.book-img { position: absolute; inset: 0; z-index: 0; width: 100%; height: 100%; user-select: none; pointer-events: none; }
/* Pas de z-index : les infobulles du contenu (z 30) passent au-dessus de la lumiere du papier (z 2) */
.pages { position: absolute; inset: 0; }
/* Lumiere du papier posee sur le contenu (multiplie) : le texte et les images prennent l'ombre de la reliure,
   le jauni des bords et le grain, comme s'ils etaient imprimes dans la page */
.paper-light {
  position: absolute;
  left: 6.3%;
  top: 4.6%;
  width: 88.2%;
  height: 91.4%;
  z-index: 2;
  pointer-events: none;
  mix-blend-mode: multiply;
  background:
    /* creux de la reliure (x 818 dans livre.webp = 51,6 % du livre, 51,1 % de cette zone) */
    linear-gradient(to right, transparent 40%, rgb(120 70 30 / 0.12) 47%, rgb(70 38 14 / 0.38) 51.1%, rgb(120 70 30 / 0.12) 55%, transparent 62%),
    /* bords exterieurs et haut et bas un peu plus jaunis */
    linear-gradient(to right, rgb(150 95 40 / 0.22), transparent 9%, transparent 91%, rgb(150 95 40 / 0.22)),
    linear-gradient(to bottom, rgb(150 95 40 / 0.16), transparent 8%, transparent 92%, rgb(150 95 40 / 0.18)),
    /* grain du papier */
    url("data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' width='220' height='220'%3E%3Cfilter id='n'%3E%3CfeTurbulence type='fractalNoise' baseFrequency='0.9' numOctaves='3' stitchTiles='stitch'/%3E%3CfeColorMatrix values='0 0 0 0 0.55 0 0 0 0 0.4 0 0 0 0 0.25 0 0 0 0.55 0'/%3E%3C/filter%3E%3Crect width='100%25' height='100%25' filter='url(%23n)'/%3E%3C/svg%3E");
  opacity: 0.85;
}

/* ---- Pied de page ---- */
.foot {
  position: absolute;
  top: 92.6%;
  z-index: 1;
  display: flex;
  align-items: center;
  justify-content: center;
  gap: 0.7cqw;
  font-family: 'Alegreya', Georgia, serif;
  font-size: max(0.95cqw, 10px);
  font-style: italic;
  font-variant: small-caps;
  letter-spacing: 0.04em;
  color: rgb(90 50 22 / 0.75);
  pointer-events: none;
  white-space: nowrap;
}
.foot-orn { font-style: normal; color: rgb(139 42 34 / 0.6); }
.foot-orn.is-flipped { transform: scaleX(-1); }

/* ---- Feuilles qui tournent ---- */
.flip { position: absolute; inset: 0; z-index: 2; pointer-events: none; transform-style: preserve-3d; animation: flip-out var(--fade-ms) ease var(--fade-delay) both; }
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
  color: #8b2a22;
  font-size: max(2cqw, 18px);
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
.corner.is-right::before { background: linear-gradient(315deg, transparent 50%, #d8bb88 50%, #a98652); clip-path: polygon(100% 45%, 100% 100%, 45% 100%); }
.corner.is-left { left: 6.4%; }
.corner.is-left::before { background: linear-gradient(45deg, transparent 50%, #d8bb88 50%, #a98652); clip-path: polygon(0 45%, 0 100%, 55% 100%); }
.corner .iconify { filter: drop-shadow(0 1px 0 rgb(255 240 210 / 0.6)); transition: translate 0.2s; }
.corner.is-right:hover .iconify { translate: 0.25cqw 0; }
.corner.is-left:hover .iconify { translate: -0.25cqw 0; }
.corner.is-right { justify-content: flex-end; padding-right: 0.5cqw; }
.corner.is-left { justify-content: flex-start; padding-left: 0.5cqw; }
.corner.is-right:hover::before { clip-path: polygon(100% 0, 100% 100%, 0 100%); }
.corner.is-left:hover::before { clip-path: polygon(0 0, 0 100%, 100% 100%); }
.corner:hover { transform: translateY(-0.15cqw); }
.corner:focus-visible { outline: 2px solid #b8873e; outline-offset: 2px; border-radius: 0.3cqw; }

/* ---- Marque-pages ---- */
/* Marque-pages brodes (public/fiche/marque-pages) glisses entre les pages le long de la tranche droite,
   couches a l'horizontale : seul le bout a l'icone depasse ; celui de la page ouverte est tire et pose dessus */
.ribbon {
  position: absolute;
  left: 97.4%;
  z-index: 0;
  width: 6.7cqw;
  height: 4.6cqw;
  translate: -50% -50%;
  transition: transform 0.2s, left 0.2s;
}
.ribbon-img {
  position: absolute;
  left: 50%;
  top: 50%;
  width: 4.6cqw;
  height: 6.7cqw;
  translate: -50% -50%;
  rotate: 90deg;
  filter: brightness(0.82) saturate(0.9) drop-shadow(0.25cqw 0 0.3cqw rgb(30 12 4 / 0.45));
  transition: filter 0.2s;
  user-select: none;
}
/* Signets glisses : au premier plan pour etre faciles a survoler, mais coupes au bord du livre (la partie
   sous les pages ne se voit pas). Au survol il sort, la coupe recule d'autant : le bord reste au meme endroit */
.ribbon:not(.is-active) {
  z-index: 3;
  clip-path: inset(-30% -30% -30% var(--clip));
  transition: transform 0.2s, left 0.2s, clip-path 0.2s;
}
.ribbon:not(.is-active):hover { transform: translateX(0.9cqw); clip-path: inset(-30% -30% -30% calc(var(--clip) - 0.9cqw)); }
.ribbon:hover .ribbon-img, .ribbon.is-active .ribbon-img { filter: drop-shadow(0.25cqw 0 0.3cqw rgb(30 12 4 / 0.45)); }
/* Signet de la page ouverte : tire hors du livre, plus grand, couleurs franches et ombre portee sur la table */
/* Pose sur la page, par-dessus la tranche et la lumiere du papier (z 2), sous les infobulles (z 30) */
.ribbon.is-active { left: 94.8%; z-index: 4; transform: scale(1.18); transform-origin: 30% 50%; }
.ribbon.is-active .ribbon-img {
  filter: brightness(1.1) saturate(1.15) drop-shadow(0.35cqw 0.15cqw 0.35cqw rgb(20 8 2 / 0.6)) drop-shadow(0 0 0.5cqw rgb(255 190 110 / 0.35)) !important;
}
/* Les autres restent dans l'ombre des pages */
.ribbon:not(.is-active) .ribbon-img { filter: brightness(0.68) saturate(0.75) drop-shadow(0.25cqw 0 0.3cqw rgb(30 12 4 / 0.45)); }
.ribbon:not(.is-active):hover .ribbon-img { filter: brightness(0.92) saturate(0.95) drop-shadow(0.25cqw 0 0.3cqw rgb(30 12 4 / 0.45)); }
.ribbon-label {
  position: absolute;
  right: calc(100% + 0.4cqw);
  top: 50%;
  translate: 0 -50%;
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
  .stage.is-opening, .scene::after { animation: none; }
}
</style>
