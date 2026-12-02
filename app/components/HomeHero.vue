<script setup lang="ts">
/**
 * Taverne en plein ecran (page d'accueil, sans layout) : on navigue par les objets du decor.
 * La tablee mene au roster, l'atelier de l'etagere aux metiers, la carte au mur aux donjons.
 * Calques decoupes d'une illustration 2000 x 1125 (16:9), places en coordonnees de l'illustration.
 * Au survol, chaque plan se decale selon sa profondeur, un reflet suit le curseur et l'objet vise s'eclaire.
 * Le feu et les bougies vacillent en continu. Sur telephone (portrait), on fait glisser la scene du doigt.
 */
type NoticeRaid = { id: string | number, title: string, startAt: string | Date, leaderName: string | null, signups: number }
defineProps<{ title: string, raids?: NoticeRaid[] }>()

const ART = { w: 2000, h: 1125 }

interface SceneObject {
  id: string
  src: string
  x: number, y: number, w: number, h: number // px de l'illustration
  to?: string
  label?: string
}
interface Plane { id: string, depth: number, scale: number, full?: string, fire?: boolean, objects: SceneObject[] }

// depth : decalage maximal en px (le premier plan bouge le plus) ; scale : marge pour ne jamais montrer de bord
const PLANES: Plane[] = [
  {
    id: 'salle', depth: 4, scale: 1.01, full: '/accueil/taverne/salle.webp', fire: true,
    objects: [
      // Carte decoupee du fond (meme image), pour pouvoir l'eclairer seule
      { id: 'carte', src: '/accueil/taverne/carte.webp', x: 1092, y: 343, w: 244, h: 188, to: '/donjons', label: 'Les donjons' },
      { id: 'metiers', src: '/accueil/taverne/metiers.webp', x: 42, y: 473, w: 293, h: 322, to: '/professions', label: 'Les métiers' }
    ]
  },
  {
    id: 'tablee', depth: 8, scale: 1.01,
    objects: [{ id: 'tablee', src: '/accueil/taverne/tablee.webp', x: 419, y: 538, w: 790, h: 471, to: '/roster', label: 'Les membres' }]
  },
  { id: 'loup', depth: 14, scale: 1.01, objects: [{ id: 'loup', src: '/accueil/taverne/loup.webp', x: 0, y: 771, w: 410, h: 315 }] },
  { id: 'comptoir', depth: 24, scale: 1.02, objects: [{ id: 'comptoir', src: '/accueil/taverne/comptoir.webp', x: 1176, y: 627, w: 824, h: 498 }] }
]
// Bougies du lustre (px de l'illustration) : petite lueur qui vacille, chacune a son rythme
const CANDLES = [{ x: 528, y: 268 }, { x: 605, y: 255 }, { x: 711, y: 256 }, { x: 813, y: 262 }, { x: 872, y: 274 }]
// Braises : position de depart (en % du foyer), duree et decalage, choisis a la main pour un rendu irregulier
const EMBERS = [
  { left: 30, delay: 0, duration: 3.2 }, { left: 55, delay: 1.1, duration: 2.6 }, { left: 70, delay: 2.3, duration: 3.6 },
  { left: 42, delay: 0.6, duration: 2.9 }, { left: 62, delay: 1.8, duration: 3.1 }, { left: 36, delay: 2.7, duration: 3.4 },
  { left: 50, delay: 0.3, duration: 2.4 }, { left: 66, delay: 1.5, duration: 3.8 }, { left: 46, delay: 3.1, duration: 2.8 }
]

// Enseigne de la guilde, suspendue en haut a gauche (px de l'illustration, par-dessus l'etagere a la plante)
const SIGN = { x: 24, y: 0, w: 400, depth: 10 }
const signEl = ref<HTMLElement>()
const { style: signStyle, push: pushSign } = usePendulum(signEl)
function onSignClick(e: MouseEvent) {
  const r = signEl.value!.getBoundingClientRect()
  pushSign(e.clientX > r.left + r.width / 2 ? -1 : 1)
}

const pct = (v: number, total: number) => `${(v / total) * 100}%`
const objectStyle = (o: SceneObject) => ({ left: pct(o.x, ART.w), top: pct(o.y, ART.h), width: pct(o.w, ART.w), height: pct(o.h, ART.h) })

const root = ref<HTMLElement>()
const pos = reactive({ x: 0, y: 0, px: 50, py: 50 }) // x, y de -1 a 1 ; px, py en % pour le reflet
const active = ref(false)
const tiltEnabled = ref(false)
const box = reactive({ width: 0, height: 0, left: 0, top: 0 }) // cadre de l'illustration (equivalent object-cover)
const panning = ref(false) // ecran plus etroit que l'illustration en hauteur pleine : on fait defiler la scene
let frame = 0
let observer: ResizeObserver | undefined

function fitArt() {
  const el = root.value
  if (!el) return
  // Couvre la fenetre, mais sans rogner plus de 8 % de la largeur : au-dela, bandes en haut et en bas
  // (comblees par le fond peint, fond.webp), plutot que de perdre la carte ou l'atelier
  const cover = Math.max(el.clientWidth / ART.w, el.clientHeight / ART.h)
  const contain = Math.min(el.clientWidth / ART.w, el.clientHeight / ART.h)
  const wasPanning = panning.value
  panning.value = el.clientWidth / el.clientHeight < 1
  const scale = panning.value ? cover : Math.max(contain, Math.min(cover, el.clientWidth / (ART.w * 0.92)))
  box.width = ART.w * scale
  box.height = ART.h * scale
  box.top = (el.clientHeight - box.height) / 2
  // Portrait : toute la hauteur, la scene deborde a droite et se parcourt au doigt (centree au depart)
  box.left = panning.value ? 0 : (el.clientWidth - box.width) / 2
  if (panning.value && !wasPanning) nextTick(() => { el.scrollLeft = (box.width - el.clientWidth) * 0.4 })
}

onMounted(() => {
  tiltEnabled.value = window.matchMedia('(hover: hover) and (pointer: fine)').matches
    && !window.matchMedia('(prefers-reduced-motion: reduce)').matches
  fitArt()
  observer = new ResizeObserver(fitArt)
  observer.observe(root.value!)
})
onBeforeUnmount(() => {
  cancelAnimationFrame(frame)
  observer?.disconnect()
})

function onMove(e: PointerEvent) {
  if (!tiltEnabled.value || frame) return
  frame = requestAnimationFrame(() => {
    frame = 0
    const r = root.value!.getBoundingClientRect()
    const fx = Math.min(1, Math.max(0, (e.clientX - r.left) / r.width))
    const fy = Math.min(1, Math.max(0, (e.clientY - r.top) / r.height))
    Object.assign(pos, { x: fx * 2 - 1, y: fy * 2 - 1, px: fx * 100, py: fy * 100 })
    active.value = true
  })
}
function onLeave() {
  cancelAnimationFrame(frame)
  frame = 0
  Object.assign(pos, { x: 0, y: 0, px: 50, py: 50 })
  active.value = false
}

// Avant la premiere mesure (rendu serveur) : toute la fenetre, pour ne pas afficher de vide
const boxStyle = computed(() => box.width
  ? { width: `${box.width}px`, height: `${box.height}px`, left: `${box.left}px`, top: `${box.top}px` }
  : { inset: '0' })
const planeStyle = (p: Plane) => ({
  ...boxStyle.value,
  transform: `translate3d(${(-pos.x * p.depth).toFixed(1)}px, ${(-pos.y * p.depth * 0.5).toFixed(1)}px, 0) scale(${p.scale})`
})
// Enseigne jamais coupee par le bord gauche quand l'illustration est recadree (12 px de marge mini)
const signStyleBox = computed(() => {
  if (!box.width) return { left: pct(SIGN.x, ART.w), top: pct(SIGN.y, ART.h), width: pct(SIGN.w, ART.w) }
  const k = box.width / ART.w
  return { left: `${Math.max(SIGN.x * k, 12 - box.left)}px`, top: `${SIGN.y * k}px`, width: `${SIGN.w * k}px` }
})
// Pancarte du prochain raid, pendue a la voute entre la carte des donjons et le tonneau (px de l'illustration)
const NOTICE = { x: 1350, y: 190, w: 290, depth: 6 }
const noticePlaneStyle = computed(() => planeStyle({ id: 'pancarte', depth: NOTICE.depth, scale: 1.01, objects: [] }))
// Toit en bardeaux (2000 x 155) : quand une bande apparait au-dessus de la taverne, il la ferme sur toute la largeur,
// son bord bas deborde un peu sur le haut de la salle (avant-toit). Les chaines de l'enseigne passent dessous.
const ROOF = { w: 2000, h: 155, overlap: 0.3 }
const roofStyle = computed(() => {
  const el = root.value
  if (!box.width || !el || box.top <= 2) return null
  const height = el.clientWidth * ROOF.h / ROOF.w
  return { height: `${height}px`, top: `${box.top - height * (1 - ROOF.overlap)}px` }
})
const signPlaneStyle = computed(() => planeStyle({ id: 'enseigne', depth: SIGN.depth, scale: 1.01, objects: [] }))
const glareStyle = computed(() => ({
  background: `radial-gradient(circle at ${pos.px}% ${pos.py}%, rgb(255 214 150 / 0.08), transparent 32%)`,
  opacity: active.value ? 1 : 0
}))
</script>

<template>
  <section
    ref="root" class="tavern relative isolate"
    :class="{ 'is-active': active, 'is-panning': panning }"
    @pointermove="onMove" @pointerleave="onLeave"
  >
    <!-- Fond peint (mur sombre) : comble les bandes quand la fenetre est moins large que l'illustration -->
    <div class="backdrop" aria-hidden="true" />
    <div v-for="p in PLANES" :key="p.id" class="plane absolute" :style="planeStyle(p)">
      <img v-if="p.full" :src="p.full" alt="" draggable="false" class="absolute inset-0 h-full w-full select-none">
      <!-- Feu de la cheminee et bougies du lustre, sur le fond (derriere la tablee) -->
      <template v-if="p.fire">
        <div class="fire-glow" />
        <div class="fire-core" />
        <div class="embers">
          <span v-for="(e, i) in EMBERS" :key="i" class="ember" :style="{ left: `${e.left}%`, animationDelay: `${e.delay}s`, animationDuration: `${e.duration}s` }" />
        </div>
        <span
          v-for="(c, i) in CANDLES" :key="`c${i}`" class="candle"
          :style="{ left: pct(c.x, ART.w), top: pct(c.y, ART.h), animationDelay: `${i * 0.37}s`, animationDuration: `${1.6 + (i % 3) * 0.45}s` }"
        />
      </template>
      <template v-for="o in p.objects" :key="o.id">
        <NuxtLink v-if="o.to" :to="o.to" class="hotspot absolute" :class="`is-${o.id}`" :style="objectStyle(o)" :aria-label="o.label">
          <img :src="o.src" alt="" draggable="false" class="h-full w-full select-none">
          <span class="hotspot-label">{{ o.label }}</span>
        </NuxtLink>
        <img v-else :src="o.src" alt="" draggable="false" class="decor absolute select-none" :class="`is-${o.id}`" :style="objectStyle(o)">
      </template>
    </div>
    <!-- Pancarte du prochain raid, au mur entre la carte et le tonneau -->
    <div v-if="raids" class="plane absolute" :style="noticePlaneStyle">
      <RaidNotice :raids="raids" still class="notice-anchor absolute" :style="{ left: pct(NOTICE.x, ART.w), top: pct(NOTICE.y, ART.h), width: pct(NOTICE.w, ART.w) }" />
    </div>
    <!-- Enseigne suspendue en haut a gauche, entre la salle et la tablee -->
    <div class="plane absolute" :style="signPlaneStyle">
      <h1 class="sign-anchor absolute" :style="signStyleBox">
        <span ref="signEl" class="sign" :style="signStyle" @click="onSignClick">
          <img src="/accueil/enseigne.webp" :alt="title" width="720" height="702" class="sign-img" draggable="false">
          <!-- Eclairage de la salle sur l'enseigne seule (masque = forme de l'image) : sombre cote mur, chaud cote feu -->
          <span class="sign-light" aria-hidden="true" />
        </span>
      </h1>
    </div>
    <!-- Toit au-dessus de la taverne, seulement quand la fenetre laisse une bande en haut -->
    <div v-if="roofStyle" class="roof" :style="roofStyle" aria-hidden="true" />
    <!-- Reflet de lumiere qui suit le curseur -->
    <div class="glare pointer-events-none absolute inset-0 mix-blend-soft-light" :style="glareStyle" />
  </section>
</template>

<style scoped>
.tavern {
  /* Toute la fenetre : l'illustration (16:9) est recadree comme object-cover, cf. fitArt */
  width: 100%;
  height: 100vh;
  height: 100dvh;
  overflow: hidden;
  background: #1a0f09;
}
.tavern.is-panning {
  overflow-x: auto;
  overflow-y: hidden;
  scrollbar-width: none;
}
.tavern.is-panning::-webkit-scrollbar { display: none; }
.tavern.is-panning .glare { position: fixed; }
.plane {
  transition: transform 0.6s cubic-bezier(0.2, 0.8, 0.2, 1);
  will-change: transform;
  pointer-events: none;
}
.is-active .plane { transition: transform 0.12s linear; }
.glare { transition: opacity 0.4s; }
.decor { pointer-events: none; }
.backdrop {
  position: absolute;
  inset: 0;
  background: url('/accueil/taverne/fond.webp') center / cover no-repeat;
}
.is-panning .backdrop { display: none; }
.roof {
  position: absolute;
  left: 0;
  right: 0;
  background: url('/accueil/taverne/toit.webp') center bottom / 100% 100% no-repeat;
  filter: drop-shadow(0 6px 10px rgb(0 0 0 / 0.55));
  pointer-events: none;
}

/* ---- Enseigne ---- */
.sign-anchor { margin: 0; }
.notice-anchor { pointer-events: auto; }
/* Pancarte fondue dans le mur : toute la pancarte (texte compris) prise dans la penombre chaude,
   ombre courte et serree (accrochee contre le mur), plus sombre en haut et a droite (loin du feu) */
.notice-anchor :deep(.notice) { filter: drop-shadow(0 3px 5px rgb(0 0 0 / 0.5)); }
.notice-anchor :deep(.notice-img) { filter: sepia(0.6) saturate(1.2) brightness(0.62) contrast(0.95); }
.notice-anchor :deep(.notice-plaque) { color: #cdb48a; }
.notice-anchor :deep(.notice-paper) { opacity: 0.85; }
.notice-anchor :deep(.notice)::after {
  content: '';
  position: absolute;
  inset: 0;
  background: linear-gradient(200deg, rgb(25 12 6 / 0.45), transparent 55%), radial-gradient(ellipse at 20% 90%, rgb(255 150 70 / 0.12), transparent 60%);
  -webkit-mask: url('/accueil/pancarte.webp') center / 100% 100% no-repeat;
  mask: url('/accueil/pancarte.webp') center / 100% 100% no-repeat;
  pointer-events: none;
}
.sign {
  position: relative;
  display: block;
  /* Pivote depuis le haut des chaines (qui sortent par le haut de l'illustration) ; mouvement : usePendulum */
  transform-origin: 50% 0;
  margin-top: -11%;
  cursor: pointer;
  pointer-events: auto;
  filter: drop-shadow(-3px 5px 16px rgb(0 0 0 / 0.35));
}
.sign-img {
  display: block;
  width: 100%;
  height: auto;
  user-select: none;
  filter: brightness(0.82) saturate(0.85) sepia(0.18) contrast(1.04);
}
.sign-light {
  position: absolute;
  inset: 0;
  background: linear-gradient(100deg, rgb(20 10 5 / 0.4) 0%, rgb(20 10 5 / 0.1) 45%, rgb(255 150 60 / 0.18) 80%, rgb(255 170 80 / 0.28) 100%);
  mix-blend-mode: soft-light;
  -webkit-mask: url('/accueil/enseigne.webp') center / 100% 100% no-repeat;
  mask: url('/accueil/enseigne.webp') center / 100% 100% no-repeat;
  pointer-events: none;
}

/* ---- Objets cliquables : halo chaud au survol et etiquette en parchemin ---- */
.hotspot {
  display: block;
  pointer-events: auto;
  cursor: pointer;
  outline: none;
}
.hotspot img {
  transition: filter 0.25s;
}
/* Leger halo chaud qui suit le contour de l'objet (detourage de la tablee nettoye : erosion 2 px + adoucissement) */
.hotspot:hover img, .hotspot:focus-visible img {
  filter: drop-shadow(0 0 8px rgb(255 180 100 / 0.45));
}
.hotspot-label {
  position: absolute;
  left: 50%;
  bottom: calc(100% + 0.4rem);
  translate: -50% 0.3rem;
  padding: 0.2rem 0.8rem 0.25rem;
  white-space: nowrap;
  font-family: 'Alegreya', Georgia, serif;
  font-size: clamp(0.85rem, 1.1vw, 1.1rem);
  font-weight: 700;
  color: #3a2212;
  background: linear-gradient(#f1dfba, #e2c894);
  border: 1px solid #8a5a2b;
  border-radius: 3px;
  box-shadow: 0 3px 10px rgb(0 0 0 / 0.45);
  opacity: 0;
  pointer-events: none;
  transition: opacity 0.2s, translate 0.2s;
}
.hotspot:hover .hotspot-label, .hotspot:focus-visible .hotspot-label { opacity: 1; translate: -50% 0; }
/* Tablee : etiquette au-dessus des tetes, pas au-dessus du rectangle (qui monte jusqu'au nain) */
.is-tablee .hotspot-label { bottom: auto; top: -0.5rem; translate: -50% -100%; }
.is-tablee:hover .hotspot-label, .is-tablee:focus-visible .hotspot-label { translate: -50% calc(-100% - 0.3rem); }
/* Tactile : pas de survol, les etiquettes restent visibles */
@media (hover: none) {
  .hotspot-label { opacity: 0.92; translate: -50% 0; }
  .is-tablee .hotspot-label { translate: -50% -100%; }
}

/* Loup endormi : respiration lente */
.decor.is-loup {
  transform-origin: 50% 100%;
  animation: breathe 4.2s ease-in-out infinite;
}

/* ---- Feu de cheminee (foyer vers x 29 %, buches vers y 71 % de l'illustration) ---- */
.fire-glow {
  position: absolute;
  left: 29.5%;
  top: 62%;
  width: 44%;
  height: 95%;
  translate: -50% -50%;
  background: radial-gradient(ellipse at center, rgb(255 140 50 / 0.55), rgb(255 110 30 / 0.2) 40%, transparent 70%);
  mix-blend-mode: screen;
  animation: glow 4.5s ease-in-out infinite;
  pointer-events: none;
}
.fire-core {
  position: absolute;
  left: 29.3%;
  top: 61%;
  width: 13%;
  height: 32%;
  translate: -50% -50%;
  border-radius: 50% 50% 45% 45%;
  background: radial-gradient(ellipse at 50% 74%, rgb(255 236 170 / 1), rgb(255 170 60 / 0.75) 34%, rgb(255 110 30 / 0.3) 56%, transparent 74%);
  mix-blend-mode: screen;
  filter: blur(3px);
  transform-origin: 50% 85%;
  animation: flicker 1.7s steps(1, end) infinite, sway 2.3s ease-in-out infinite;
  pointer-events: none;
}
.embers {
  position: absolute;
  left: 24.5%;
  top: 38%;
  width: 9.5%;
  height: 32%;
  pointer-events: none;
}
.ember {
  position: absolute;
  bottom: 0;
  width: 4px;
  height: 4px;
  border-radius: 9999px;
  background: #ffd27f;
  box-shadow: 0 0 8px 2px rgb(255 160 60 / 0.85);
  opacity: 0;
  animation-name: rise;
  animation-timing-function: ease-out;
  animation-iteration-count: infinite;
}
.candle {
  position: absolute;
  width: 2.4%;
  aspect-ratio: 1;
  translate: -50% -50%;
  border-radius: 9999px;
  background: radial-gradient(circle, rgb(255 220 150 / 0.55), rgb(255 160 70 / 0.18) 45%, transparent 70%);
  mix-blend-mode: screen;
  animation-name: candle;
  animation-timing-function: ease-in-out;
  animation-iteration-count: infinite;
  pointer-events: none;
}

@keyframes glow {
  0%, 100% { opacity: 0.75; transform: scale(1); }
  35% { opacity: 1; transform: scale(1.04); }
  60% { opacity: 0.85; transform: scale(0.98); }
}
@keyframes flicker {
  0% { opacity: 0.85; }
  12% { opacity: 1; }
  24% { opacity: 0.7; }
  31% { opacity: 0.95; }
  47% { opacity: 0.78; }
  58% { opacity: 1; }
  71% { opacity: 0.82; }
  86% { opacity: 0.93; }
}
@keyframes sway {
  0%, 100% { transform: scale(1, 1) skewX(0deg); }
  30% { transform: scale(0.96, 1.08) skewX(2deg); }
  65% { transform: scale(1.04, 0.95) skewX(-2deg); }
}
@keyframes rise {
  0% { opacity: 0; transform: translate(0, 0); }
  15% { opacity: 1; }
  100% { opacity: 0; transform: translate(10px, -110px); }
}
@keyframes candle {
  0%, 100% { opacity: 0.75; transform: scale(1); }
  40% { opacity: 1; transform: scale(1.12); }
  70% { opacity: 0.85; transform: scale(0.95); }
}
@keyframes breathe {
  0%, 100% { transform: scale(1, 1); }
  50% { transform: scale(1.008, 1.022); }
}

@media (prefers-reduced-motion: reduce) {
  .fire-glow, .fire-core, .ember, .candle, .decor.is-loup { animation: none; }
  .ember { display: none; }
}
</style>
