<script setup lang="ts">
/**
 * Taverne en plein ecran (page d'accueil, sans layout) : on navigue par les objets du decor.
 * La tablee mene au roster, l'atelier de l'etagere aux metiers, la carte au mur aux donjons.
 * Calques decoupes d'une illustration panoramique 4200 x 1800 (7:3), places en coordonnees de l'illustration.
 * La composition 16:9 d'origine occupe x 500 a 3700 (SAFE) ; les deux extensions se devoilent sur ecran large.
 * Au survol, chaque plan se decale selon sa profondeur, un reflet suit le curseur et l'objet vise s'eclaire.
 * Le feu et les bougies vacillent en continu. Sur telephone (portrait), on fait glisser la scene du doigt.
 */
type NoticeRaid = { id: string | number, title: string, startAt: string | Date, leaderName: string | null, signups: number }
defineProps<{ title: string, raids?: NoticeRaid[] }>()

const ART = { w: 4200, h: 1800 }
// Zone toujours visible en paysage (composition 16:9) : tous les objets cliquables, l'enseigne et l'affiche
const SAFE = { x: 500, w: 3200 }
// Bord gauche de l'ours (loup x 494) avec une marge : quand il faut rogner les cotes, on rogne d'abord le bar a droite
const KEEP_LEFT = 470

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
      { id: 'carte', src: '/accueil/taverne/carte.webp', x: 2248, y: 548, w: 390, h: 300, to: '/donjons', label: 'Les donjons' },
      { id: 'metiers', src: '/accueil/taverne/metiers.webp', x: 567, y: 757, w: 468, h: 514, to: '/professions', label: 'Les métiers' },
      // Panoplie des classes : plaque suspendue sur le pan de mur entre la cheminee et le pilier, le bas cache derriere le nain (plan de la tablee).
      // Calque peint panoplie.webp (870 x 1190, fond transparent), tons ramenes a la lumiere de la salle (.is-panoplie).
      { id: 'panoplie', src: '/accueil/taverne/panoplie.webp', x: 1785, y: 560, w: 290, h: 396, to: '/classes', label: 'Les classes' }
    ]
  },
  {
    id: 'tablee', depth: 8, scale: 1.01,
    objects: [{ id: 'tablee', src: '/accueil/taverne/tablee.webp', x: 1172, y: 862, w: 1262, h: 752, to: '/roster', label: 'Les membres' }]
  },
  { id: 'loup', depth: 14, scale: 1.01, objects: [{ id: 'loup', src: '/accueil/taverne/loup.webp', x: 494, y: 1234, w: 661, h: 503 }] },
  { id: 'comptoir', depth: 24, scale: 1.02, objects: [{ id: 'comptoir', src: '/accueil/taverne/comptoir.webp', x: 2383, y: 1004, w: 1817, h: 796 }] }
]
// Bougies du lustre (px de l'illustration) : petite lueur qui vacille, chacune a son rythme
const CANDLES = [{ x: 1345, y: 429 }, { x: 1468, y: 408 }, { x: 1638, y: 410 }, { x: 1801, y: 419 }, { x: 1895, y: 438 }]
// Bougie posee sur la table des personnages (px de l'illustration) : flamme qui vacille et lueur sur la tablee
const TABLE_CANDLE = { x: 2013, y: 1128 }
// Machine a musique posee sur le comptoir, sur le torchon a gauche des chopes (px de l'illustration) : toujours
// visible, le cote droit du bar etant le premier rogne. Cliquer lance ou coupe la musique de taverne (useTavernMusic).
// machine.webp (473 x 560) a 450 px de haut : pieds a y 1304 (devant du plateau), bord droit juste avant les chopes
const MUSIC_BOX = { id: 'musique', src: '', x: 2405, y: 854, w: 380, h: 450 }
const music = useTavernMusic()
// Braises : position de depart (en % du foyer), duree et decalage, choisis a la main pour un rendu irregulier
const EMBERS = [
  { left: 30, delay: 0, duration: 3.2 }, { left: 55, delay: 1.1, duration: 2.6 }, { left: 70, delay: 2.3, duration: 3.6 },
  { left: 42, delay: 0.6, duration: 2.9 }, { left: 62, delay: 1.8, duration: 3.1 }, { left: 36, delay: 2.7, duration: 3.4 },
  { left: 50, delay: 0.3, duration: 2.4 }, { left: 66, delay: 1.5, duration: 3.8 }, { left: 46, delay: 3.1, duration: 2.8 }
]

// Enseigne de la guilde, suspendue en haut a gauche (px de l'illustration, par-dessus l'etagere a la plante)
const SIGN = { x: 538, y: 56, w: 640, depth: 10 }
const signEl = ref<HTMLElement>()
const { style: signStyle, push: pushSign } = usePendulum(signEl, { strength: 0.5 }) // chaines longues : pivot haut, angle plus faible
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
// Rognage maximal de l'illustration (px) sur ecran large : voute du plafond et plancher devant le comptoir,
// sans toucher l'enseigne (posee par-dessus), la carte ni l'affiche du raid (y >= 330)
const MAX_CROP = { top: 240, bottom: 160 }
// Largeur minimale visible en paysage : de l'ours (KEEP_LEFT) jusqu'apres l'affiche du raid (x 3098)
const MIN_VISIBLE_W = 2700
const panning = ref(false) // ecran plus etroit que l'illustration en hauteur pleine : on fait defiler la scene
let frame = 0
let observer: ResizeObserver | undefined

function fitArt() {
  const el = root.value
  if (!el) return
  // Paysage : l'illustration remplit l'ecran (equivalent cover), dans deux limites :
  // - en largeur, toujours au moins MIN_VISIBLE_W (ecran plus etroit que le 16:10, ex. 4:3) : l'image se pose
  //   en bas et le mur (fond.webp) apparait au-dessus ;
  // - en hauteur, rognage du plafond et du plancher jusqu'a MAX_CROP (ultra-large) ; au-dela, bandes laterales.
  // Rognage lateral asymetrique : centre, mais jamais a gauche de KEEP_LEFT (l'ours entier avant le bar).
  const W = el.clientWidth
  const H = el.clientHeight
  const wasPanning = panning.value
  panning.value = W / H < 1
  const scale = panning.value
    ? H / ART.h
    : Math.min(Math.max(H / ART.h, W / ART.w), W / MIN_VISIBLE_W, H / (ART.h - MAX_CROP.top - MAX_CROP.bottom))
  box.width = ART.w * scale
  box.height = ART.h * scale
  const excess = box.height - H
  box.top = panning.value || excess <= 0 ? H - box.height : -excess * MAX_CROP.top / (MAX_CROP.top + MAX_CROP.bottom)
  if (panning.value) box.top = (H - box.height) / 2
  const visible = W / scale
  const artLeft = visible < ART.w ? Math.max(0, Math.min((ART.w - visible) / 2, KEEP_LEFT)) : (ART.w - visible) / 2
  box.left = panning.value ? 0 : -artLeft * scale
  // Portrait : toute la hauteur, la scene deborde et se parcourt au doigt (depart sur la tablee)
  if (panning.value && !wasPanning) nextTick(() => { el.scrollLeft = 1800 * scale - W / 2 })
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
// Enseigne jamais coupee par le bord gauche ni par le haut de l'ecran (12 px de marge mini)
const signStyleBox = computed(() => {
  if (!box.width) return { left: pct(SIGN.x, ART.w), top: pct(SIGN.y, ART.h), width: pct(SIGN.w, ART.w) }
  const k = box.width / ART.w
  // Plafond rogne : l'enseigne redescend juste sous le haut de l'ecran
  return { left: `${Math.max(SIGN.x * k, 12 - box.left)}px`, top: `${Math.max(SIGN.y * k, 12 - box.top)}px`, width: `${SIGN.w * k}px` }
})
// Affiche du prochain raid, clouee au mur entre la carte des donjons et le tonneau, a hauteur de la carte
const NOTICE = { x: 2650, y: 470, w: 450, depth: 4 }
const noticePlaneStyle = computed(() => planeStyle({ id: 'pancarte', depth: NOTICE.depth, scale: 1.01, objects: [] }))
// Toit en bardeaux (toit.webp, 3840 x 962, avant-toit en bas) : seulement quand une bande reste au-dessus
// de la salle (ecran plus etroit que le 16:10, ex. 4:3). Il couvre la bande et deborde un peu sur la salle.
const ROOF = { w: 3840, h: 962, eave: 0.05 } // eave : debord de l'avant-toit, en part de la hauteur affichee du toit
const roofStyle = computed(() => {
  const el = root.value
  if (!box.width || !el || panning.value || box.top <= 2) return null
  const overlap = el.clientWidth * ROOF.h / ROOF.w * ROOF.eave
  return { top: '0', height: `${box.top + overlap}px` }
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
    <div v-for="p in PLANES" :key="p.id" class="plane absolute" :class="`is-plane-${p.id}`" :style="planeStyle(p)">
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
          <!-- Calque dessine a part : eclairage de la salle pose sur sa seule forme (comme l'enseigne) -->
          <span v-if="o.id === 'panoplie'" class="panoplie-light" :style="{ '--src': `url('${o.src}')` }" aria-hidden="true" />
          <span class="hotspot-label">{{ o.label }}</span>
        </NuxtLink>
        <img v-else :src="o.src" alt="" draggable="false" class="decor absolute select-none" :class="`is-${o.id}`" :style="objectStyle(o)">
      </template>
      <template v-if="p.id === 'tablee'">
        <span class="table-glow" :style="{ left: pct(TABLE_CANDLE.x, ART.w), top: pct(TABLE_CANDLE.y, ART.h) }" aria-hidden="true" />
        <span class="table-flame" :style="{ left: pct(TABLE_CANDLE.x, ART.w), top: pct(TABLE_CANDLE.y, ART.h) }" aria-hidden="true" />
      </template>
      <button
        v-if="p.id === 'comptoir'" type="button" class="hotspot is-music-box absolute"
        :style="objectStyle(MUSIC_BOX)" :aria-pressed="music.playing.value"
        :aria-label="music.playing.value ? `Couper la musique (${music.title.value})` : 'Lancer la musique'"
        @click="music.toggle()"
      >
        <TavernMusicBox :playing="music.playing.value" />
        <span class="hotspot-label">{{ music.playing.value ? `♪ ${music.title.value}` : 'La musique' }}</span>
      </button>
      <!-- Pendant la lecture : etiquette sur le devant du comptoir pour passer au morceau suivant -->
      <button
        v-if="p.id === 'comptoir' && music.playing.value" type="button" class="next-track absolute"
        :style="{ left: pct(MUSIC_BOX.x + MUSIC_BOX.w / 2, ART.w), top: pct(MUSIC_BOX.y + MUSIC_BOX.h + 24, ART.h) }"
        :title="`Morceau suivant (${music.trackCount} morceaux)`" @click="music.next()"
      >
        Morceau suivant ▸▸
      </button>
    </div>
    <!-- Affiche du prochain raid, au mur entre la carte et le tonneau -->
    <div v-if="raids" class="plane absolute" :style="noticePlaneStyle">
      <RaidNotice :raids="raids" class="notice-anchor absolute" :style="{ left: pct(NOTICE.x, ART.w), top: pct(NOTICE.y, ART.h), width: pct(NOTICE.w, ART.w) }" />
    </div>
    <!-- Enseigne suspendue en haut a gauche, entre la salle et la tablee -->
    <div class="plane absolute" :style="signPlaneStyle">
      <h1 class="sign-anchor absolute" :style="signStyleBox">
        <span ref="signEl" class="sign" :style="signStyle" @click="onSignClick">
          <!-- Liseré du feu derriere l'enseigne : sa silhouette decalee vers le bas a droite, seul le bord depasse -->
          <span class="sign-rim" aria-hidden="true" />
          <img src="/accueil/enseigne-chaines.webp" :alt="title" width="720" height="1302" class="sign-img" draggable="false">
          <!-- Eclairage de la salle sur l'enseigne seule (masque = forme de l'image) : sombre cote mur, chaud cote feu -->
          <span class="sign-light" aria-hidden="true" />
        </span>
      </h1>
    </div>
    <!-- Toit au-dessus de la taverne, seulement quand la fenetre laisse une bande en haut -->
    <!-- Reflet de lumiere qui suit le curseur -->
    <div v-if="roofStyle" class="roof" :style="roofStyle" aria-hidden="true" />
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
/* Comptoir au premier plan, par-dessus l'affiche du raid (le pavillon de la machine a musique la chevauche) ;
   le toit et le reflet restent au-dessus de tout */
.is-plane-comptoir { z-index: 1; }
.roof, .glare { z-index: 2; }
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
  background: url('/accueil/taverne/toit.webp') center bottom / cover no-repeat;
  filter: drop-shadow(0 6px 10px rgb(0 0 0 / 0.55));
  pointer-events: none;
}

/* ---- Enseigne ---- */
.sign-anchor { margin: 0; }
.notice-anchor { pointer-events: auto; }
/* Plaque clouee au mur, a hauteur de la carte : a peine assombrie (meme ton que la carte), ombre courte */
.notice-anchor :deep(.notice) { filter: drop-shadow(0 3px 5px rgb(0 0 0 / 0.5)); transition: filter 0.25s; }
/* Meme halo chaud que les autres elements cliquables du decor */
.notice-anchor :deep(.notice:hover), .notice-anchor :deep(.notice:focus-visible) { filter: drop-shadow(0 3px 5px rgb(0 0 0 / 0.5)) drop-shadow(0 0 8px rgb(255 180 100 / 0.45)); }
.notice-anchor :deep(.notice:hover .notice-title) { text-decoration: underline; }
.sign {
  position: relative;
  display: block;
  /* enseigne-chaines.webp : chaines rallongees de 600 px (720 de large) au-dessus de l'enseigne d'origine,
     pour que leur bout reste hors champ (au-dessus de l'ecran ou sous le toit) meme quand elle se balance.
     Pivote depuis le haut des chaines ; mouvement : usePendulum */
  transform-origin: 50% 0;
  margin-top: calc(-11% - 600 / 720 * 100%);
  cursor: pointer;
  pointer-events: auto;
  /* Ombre portee sur le mur, a l'oppose de la lumiere (en bas a droite) : vers le haut a gauche */
  filter: drop-shadow(-3px -3px 6px rgb(15 6 2 / 0.22));
}
.sign-img {
  display: block;
  width: 100%;
  height: auto;
  user-select: none;
  /* Rapproche le dessin net de l'enseigne du rendu peint de la salle : le mur est un brun rouge tres sature
     (b/r ~ 0,14) quand l'enseigne d'origine est plus froide (b/r ~ 0,35) ; la saturation la rechauffe
     (pas de sepia, qui la grisait), contraste adouci, contour a peine flou */
  filter: brightness(0.66) contrast(0.9) saturate(1.6) hue-rotate(-4deg) blur(0.4px);
}
.sign-light {
  position: absolute;
  inset: 0;
  /* Eclairage de la salle : la lueur du feu et des bougies vient d'en bas a droite, penombre en haut a gauche */
  background: radial-gradient(130% 120% at 105% 105%, rgb(255 165 75 / 0.42) 0%, rgb(255 140 60 / 0.15) 40%, rgb(20 10 5 / 0.2) 70%, rgb(20 10 5 / 0.5) 100%);
  mix-blend-mode: soft-light;
  -webkit-mask: url('/accueil/enseigne-chaines.webp') center / 100% 100% no-repeat;
  mask: url('/accueil/enseigne-chaines.webp') center / 100% 100% no-repeat;
  pointer-events: none;
}
/* Contre-jour du feu : silhouette de l'enseigne en couleur de flamme, placee derriere elle et decalee vers
   le bas a droite. Seul un fin trait depasse du bord, limite au coin bas droit du panneau (sous les chaines). */
.sign-rim {
  position: absolute;
  inset: 0;
  z-index: -1;
  translate: 0.5% 0.25%;
  background: rgb(255 185 105 / 0.75);
  -webkit-mask:
    url('/accueil/enseigne-chaines.webp') center / 100% 100% no-repeat,
    radial-gradient(ellipse 70% 30% at 100% 100%, #000 30%, transparent 100%);
  -webkit-mask-composite: source-in;
  mask:
    url('/accueil/enseigne-chaines.webp') center / 100% 100% no-repeat,
    radial-gradient(ellipse 70% 30% at 100% 100%, #000 30%, transparent 100%);
  mask-composite: intersect;
  filter: blur(0.6px);
  pointer-events: none;
  animation: glint 3.1s ease-in-out infinite;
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
/* Machine a musique : bouton sans habillage ; meme halo, pose sur son conteneur pour garder son rendu (cf. TavernMusicBox) */
.is-music-box { padding: 0; border: 0; background: none; font: inherit; }
.is-music-box :deep(.music-box) { transition: filter 0.25s; }
.is-music-box:hover :deep(.music-box), .is-music-box:focus-visible :deep(.music-box) {
  filter: drop-shadow(0 0 8px rgb(255 180 100 / 0.45));
}
/* Morceau suivant : petite etiquette en parchemin posee sur le devant du comptoir, sous la machine */
.next-track {
  translate: -50% 0;
  padding: 0.1rem 0.6rem 0.15rem;
  white-space: nowrap;
  font-family: 'Alegreya', Georgia, serif;
  font-size: clamp(0.7rem, 0.85vw, 0.95rem);
  font-weight: 700;
  color: #3a2212;
  background: linear-gradient(#e6d1a6, #d2b47c);
  border: 1px solid #8a5a2b;
  border-radius: 3px;
  box-shadow: 0 2px 6px rgb(0 0 0 / 0.45);
  filter: brightness(0.85);
  cursor: pointer;
  pointer-events: auto;
  transition: filter 0.2s;
}
.next-track:hover, .next-track:focus-visible { filter: brightness(1) drop-shadow(0 0 6px rgb(255 180 100 / 0.5)); outline: none; }
/* Plaque des classes : dessin deja chaud et mat, juste assombri a la lumiere de la salle, saturation a peine relevee
   (plus, le bois vire au rouge), contraste adouci, contour a peine flou comme .sign-img.
   Ombre portee sur le mur, en bas a droite (la lumiere vient du feu, en bas a gauche). */
.is-panoplie img {
  filter: brightness(0.66) contrast(0.9) saturate(1.05) blur(0.4px) drop-shadow(6px 10px 8px rgb(20 8 3 / 0.65));
}
.is-panoplie:hover img, .is-panoplie:focus-visible img {
  filter: brightness(0.78) contrast(0.9) saturate(1.05) blur(0.4px) drop-shadow(6px 10px 8px rgb(20 8 3 / 0.65)) drop-shadow(0 0 8px rgb(255 180 100 / 0.45));
}
/* Eclairage de la salle sur l'etagere seule : lueur du feu en bas a gauche, penombre de la voute en haut a droite */
.panoplie-light {
  position: absolute;
  inset: 0;
  background: radial-gradient(120% 110% at -5% 105%, rgb(255 160 70 / 0.45) 0%, rgb(255 135 55 / 0.15) 45%, rgb(20 10 5 / 0.3) 75%, rgb(20 10 5 / 0.6) 100%);
  mix-blend-mode: soft-light;
  -webkit-mask: var(--src) center / 100% 100% no-repeat;
  mask: var(--src) center / 100% 100% no-repeat;
  pointer-events: none;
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

/* ---- Feu de cheminee (foyer vers x 34 %, coeur des flammes vers y 62 % de l'illustration) ---- */
.fire-glow {
  position: absolute;
  left: 34.4%;
  top: 55%;
  width: 33.5%;
  height: 95%;
  translate: -50% -50%;
  background: radial-gradient(ellipse at center, rgb(255 140 50 / 0.55), rgb(255 110 30 / 0.2) 40%, transparent 70%);
  mix-blend-mode: screen;
  animation: glow 4.5s ease-in-out infinite;
  pointer-events: none;
}
.fire-core {
  position: absolute;
  left: 34.2%;
  top: 54%;
  width: 9.9%;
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
  left: 30.6%;
  top: 34%;
  width: 7.2%;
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
  width: 1.8%;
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

/* Bougie de la table : grande lueur posee sur la tablee et les visages, flamme qui danse */
.table-glow {
  position: absolute;
  width: 4.5%;
  aspect-ratio: 1;
  translate: -50% -50%;
  border-radius: 9999px;
  background: radial-gradient(circle, rgb(255 200 120 / 0.38), rgb(255 150 60 / 0.14) 40%, transparent 70%);
  mix-blend-mode: screen;
  animation: candle 2.1s ease-in-out infinite;
  pointer-events: none;
}
.table-flame {
  position: absolute;
  width: 0.55%;
  aspect-ratio: 0.55;
  translate: -50% -70%;
  border-radius: 50% 50% 45% 45% / 65% 65% 35% 35%;
  background: radial-gradient(ellipse at 50% 70%, rgb(255 250 220 / 0.95), rgb(255 200 90 / 0.7) 45%, transparent 75%);
  mix-blend-mode: screen;
  transform-origin: 50% 90%;
  animation: flicker 1.3s steps(1, end) infinite, sway 1.9s ease-in-out infinite;
  pointer-events: none;
}

@keyframes glint {
  0%, 100% { opacity: 0.8; }
  30% { opacity: 1; }
  55% { opacity: 0.65; }
  75% { opacity: 0.95; }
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
  .fire-glow, .fire-core, .ember, .candle, .table-glow, .table-flame, .sign-rim, .decor.is-loup { animation: none; }
  .ember { display: none; }
}
</style>
