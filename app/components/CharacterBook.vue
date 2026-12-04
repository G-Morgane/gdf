<script setup lang="ts">
import type { EquipmentItem } from '~~/server/db/schema'
import type { BisCompare } from './PaperdollSlot.vue'

/**
 * Double page Apercu de la fiche perso, ecrite sur le livre de la guilde (pages/roster.vue dessine le livre,
 * livre.webp 1586 x 992 : memes coordonnees). Page gauche : nom, equipement autour du personnage, armes en bas. Page droite : niveau d'objet,
 * metiers, derniers logs de raid, evolution du niveau d'objet et dernier butin.
 * Tout est place en coordonnees de l'image (pct) et les textes sont en cqw (largeur du livre), avec un plancher
 * de lisibilite : la fiche garde ses proportions a toutes les tailles.
 */
interface Profession { id: number, name: string, skillLineId: number | null, skill: number, maxSkill: number }
interface Fight { reportCode: string, title: string | null, startAt: string | null, encounterName: string | null, kill: boolean | null }
interface Snapshot { id: number, takenAt: string, averageItemLevel: number | null }
interface Award { id: number, awardedAt: string, item: { id: number, name: string, quality: number | null } }
const props = defineProps<{
  equipment: EquipmentItem[]
  name: string
  className?: string | null
  race?: string | null
  avatar?: string | null
  level?: number | null
  averageItemLevel?: number | null
  professions: Profession[]
  fights: Fight[]
  snapshots: Snapshot[]
  awards: Award[]
  /** Dernier scan du stuff, sous le nom */
  scan?: { ago: string, title: string, freshness: string } | null
  canEditAvatar?: boolean
  /** Onglet BiS : seulement la page gauche, cases comparees aux BiS et cliquables */
  leftOnly?: boolean
  compare?: Record<string, BisCompare[]>
  /** Fiche BiS : par case, etat du BiS ultime, objet porte a comparer et provenance (equipment porte alors les BiS) */
  bisSlots?: Record<string, { mode: 'done' | 'pending' | 'ghost' | 'twohand', worn: EquipmentItem | null, source: string | null }>
  selected?: string | null
  /** Provenance des objets portes, par id d'objet du jeu */
  sources?: Record<number, string>
  bindings?: Record<number, string>
  /** Place de chaque objet porte dans le guide de la spe, par case */
  ranks?: Record<string, { level: 'bis' | 'near' | 'meh' | 'bad', label: string }>
  /** Profil de raid, modifiable sous le nom : spe (choisit la liste BiS Wowhead) et main ou reroll */
  specName?: string | null
  isMain?: boolean
  canEditProfile?: boolean
}>()
const emit = defineEmits<{ avatar: [], select: [slot: string], profile: [patch: { specName?: string | null, isMain?: boolean }] }>()
const bisState = (slot: string) => {
  const list = props.compare?.[slot]
  if (!list?.length) return null
  return list.some(b => !b.obtained) ? 'pending' : 'done'
}
// Embleme de la classe devant le nom, a l'encre rouge
const CLASS_EMBLEMS: Record<string, string> = {
  WARRIOR: 'i-game-icons-spartan-helmet', PALADIN: 'i-game-icons-holy-symbol', HUNTER: 'i-game-icons-high-shot',
  ROGUE: 'i-game-icons-curvy-knife', PRIEST: 'i-game-icons-angel-wings', SHAMAN: 'i-game-icons-lightning-tear',
  MAGE: 'i-game-icons-wizard-staff', WARLOCK: 'i-game-icons-burning-skull', DRUID: 'i-game-icons-oak-leaf'
}
const emblem = computed(() => CLASS_EMBLEMS[props.className ?? ''] ?? 'i-game-icons-sprout')

const ART = { w: 1586, h: 992 }
const pct = (v: number, total: number) => `${(v / total) * 100}%`
const at = (x: number, y: number, w?: number, h?: number) => ({
  left: pct(x, ART.w), top: pct(y, ART.h), ...(w != null && { width: pct(w, ART.w) }), ...(h != null && { height: pct(h, ART.h) })
})

const { classLabel, classColor } = useWow()
const accent = computed(() => classColor(props.className))
/** Decor de classe sous le personnage (lavis a bords fondus, multiplie sur le papier) */
const backdrop = computed(() => props.className ? `/fiche/fonds/${props.className.toLowerCase()}.webp` : null)
const avatarId = computed(() => characterAvatar({ name: props.name, avatar: props.avatar, className: props.className, race: props.race }))
const figure = computed(() => fullAvatarUrl(avatarId.value))

// ---- Relief au survol, comme le decor de la taverne : le lavis recule, le personnage avance ----
const tableau = ref<HTMLElement | null>(null)
const tilt = reactive({ x: 0, y: 0, on: false })
let tiltFrame = 0
let tiltEnabled = false
onMounted(() => {
  tiltEnabled = matchMedia('(hover: hover) and (pointer: fine)').matches && !matchMedia('(prefers-reduced-motion: reduce)').matches
})
onBeforeUnmount(() => cancelAnimationFrame(tiltFrame))
function onTiltMove(e: PointerEvent) {
  if (!tiltEnabled || tiltFrame || !tableau.value) return
  tiltFrame = requestAnimationFrame(() => {
    tiltFrame = 0
    const r = tableau.value!.getBoundingClientRect()
    const fx = (e.clientX - r.left) / r.width
    const fy = (e.clientY - r.top) / r.height
    // Seulement au-dessus de l'illustration (les cases autour restent calmes)
    if (fx < 0 || fx > 1 || fy < 0 || fy > 1) return onTiltLeave()
    Object.assign(tilt, { x: fx * 2 - 1, y: fy * 2 - 1, on: true })
  })
}
function onTiltLeave() {
  cancelAnimationFrame(tiltFrame)
  tiltFrame = 0
  Object.assign(tilt, { x: 0, y: 0, on: false })
}
const tiltVars = computed(() => ({ '--tx': tilt.x.toFixed(3), '--ty': tilt.y.toFixed(3) }))
const RACES: Record<string, string> = {
  Human: 'Humain', Dwarf: 'Nain', NightElf: 'Elfe de la nuit', Gnome: 'Gnome', Orc: 'Orc', Undead: 'Mort-vivant', Tauren: 'Tauren', Troll: 'Troll'
}
const specs = computed(() => props.className ? CLASS_SPECS[props.className] ?? [] : [])
const raceLevel = computed(() => [props.race && (RACES[props.race] ?? props.race), `Niveau ${props.level ?? '?'}`].filter(Boolean).join(' · '))

// ---- Equipement : deux colonnes de 8 cases autour du personnage, armes en bas ----
const SLOTS: Record<string, { label: string, icon: string }> = {
  HEAD: { label: 'Tête', icon: 'i-game-icons-visored-helm' },
  NECK: { label: 'Cou', icon: 'i-game-icons-gem-necklace' },
  SHOULDER: { label: 'Épaules', icon: 'i-game-icons-shoulder-armor' },
  BACK: { label: 'Dos', icon: 'i-game-icons-cape' },
  CHEST: { label: 'Torse', icon: 'i-game-icons-chest-armor' },
  SHIRT: { label: 'Chemise', icon: 'i-game-icons-shirt' },
  TABARD: { label: 'Tabard', icon: 'i-game-icons-flying-flag' },
  WRIST: { label: 'Poignets', icon: 'i-game-icons-bracer' },
  HANDS: { label: 'Mains', icon: 'i-game-icons-gauntlet' },
  WAIST: { label: 'Taille', icon: 'i-game-icons-belt' },
  LEGS: { label: 'Jambes', icon: 'i-game-icons-leg-armor' },
  FEET: { label: 'Pieds', icon: 'i-game-icons-boots' },
  FINGER_1: { label: 'Doigt', icon: 'i-game-icons-ring' },
  FINGER_2: { label: 'Doigt', icon: 'i-game-icons-ring' },
  TRINKET_1: { label: 'Bijou', icon: 'i-game-icons-emerald' },
  TRINKET_2: { label: 'Bijou', icon: 'i-game-icons-crystal-ball' },
  MAIN_HAND: { label: 'Main droite', icon: 'i-game-icons-broadsword' },
  OFF_HAND: { label: 'Main gauche', icon: 'i-game-icons-round-shield' },
  RANGED: { label: 'À distance', icon: 'i-game-icons-pocket-bow' }
}
// Cases de 70 (centrees au meme endroit que les anciennes de 82 : +6)
const COLUMNS = [
  { x: 173, side: 'right' as const, slots: ['HEAD', 'NECK', 'SHOULDER', 'BACK', 'CHEST', 'SHIRT', 'TABARD', 'WRIST'] },
  { x: 673, side: 'left' as const, slots: ['HANDS', 'WAIST', 'LEGS', 'FEET', 'FINGER_1', 'FINGER_2', 'TRINKET_1', 'TRINKET_2'] }
]
const SLOT = { size: 70, top: 214, step: 80.5 }
const WEAPONS = { slots: ['MAIN_HAND', 'OFF_HAND', 'RANGED'], x: [317, 422, 527], y: 822, size: 74 }
// Couleurs de qualite du jeu : mediocre, commun, inhabituel, rare, epique, legendaire
const QUALITY = ['#9d9d9d', '#ffffff', '#1eff00', '#0070dd', '#a335ee', '#ff8000']
const bySlot = computed(() => Object.fromEntries(props.equipment.map(i => [i.slot, i])))
const lastAward = computed(() => props.awards[0] ?? null)
// Vraies icones des objets (Wowhead) : equipement et dernier butin
const itemIds = computed(() => [...new Set([...props.equipment.map(i => i.itemId), lastAward.value?.item.id ?? 0].filter(id => id > 0))].sort((a, b) => a - b).join(','))
const { data: icons } = useLazyFetch('/api/items/icons', { query: { ids: itemIds }, server: false, immediate: !!itemIds.value, default: () => ({}) as Record<number, string | null> })
const iconOf = (id?: number) => {
  const icon = id ? icons.value?.[id] : null
  return icon ? itemIconUrl(icon) : undefined
}
const qualityColor = (i?: EquipmentItem) => i ? QUALITY[i.quality ?? 1] ?? QUALITY[1] : undefined

// ---- Metiers (icones public/fiche/metiers, par identifiant de competence du jeu, sinon par nom) ----
const PROFESSION_ICONS: Record<number, string> = {
  171: 'alchimie', 164: 'forge', 333: 'enchantement', 202: 'ingenierie', 165: 'cuir', 197: 'couture',
  182: 'herboristerie', 186: 'minage', 393: 'depecage', 185: 'cuisine', 129: 'secourisme', 356: 'peche'
}
const PROFESSION_BY_NAME: Record<string, number> = {
  'Alchimie': 171, 'Forge': 164, 'Enchantement': 333, 'Ingénierie': 202, 'Travail du cuir': 165, 'Couture': 197,
  'Herboristerie': 182, 'Minage': 186, 'Dépeçage': 393, 'Cuisine': 185, 'Secourisme': 129, 'Pêche': 356
}
const SECONDARY = new Set([185, 129, 356])
const skillLine = (p: Profession) => p.skillLineId ?? PROFESSION_BY_NAME[p.name] ?? 0
const professionIcon = (p: Profession) => PROFESSION_ICONS[skillLine(p)] ? `/fiche/metiers/${PROFESSION_ICONS[skillLine(p)]}.webp` : null
// Principaux d'abord, puis secondaires ; quatre lignes au plus
const professionList = computed(() => [...props.professions].sort((a, b) => Number(SECONDARY.has(skillLine(a))) - Number(SECONDARY.has(skillLine(b)))).slice(0, 4))

// ---- Derniers logs de raid : boss tues sur boss tentes, par rapport ----
const dayFmt = new Intl.DateTimeFormat('fr-FR', { day: 'numeric', month: 'short' })
const raids = computed(() => {
  const out: Array<{ code: string, title: string | null, startAt: string | null, kills: Set<string>, bosses: Set<string> }> = []
  for (const f of props.fights) {
    let r = out.find(x => x.code === f.reportCode)
    if (!r) out.push(r = { code: f.reportCode, title: f.title, startAt: f.startAt, kills: new Set(), bosses: new Set() })
    if (!f.encounterName) continue
    r.bosses.add(f.encounterName)
    if (f.kill) r.kills.add(f.encounterName)
  }
  return out.slice(0, 2)
})

// ---- Evolution du niveau d'objet : un point par jour (dernier releve), six au plus, en escalier ----
const CHART = { w: 540, h: 150, pad: 18 }
const evolution = computed(() => {
  const byDay = new Map<string, { at: Date, ilvl: number }>()
  for (const s of [...props.snapshots].reverse()) {
    if (!s.averageItemLevel) continue
    const at = new Date(s.takenAt)
    byDay.set(at.toDateString(), { at, ilvl: Math.round(s.averageItemLevel) })
  }
  return [...byDay.values()].slice(-6)
})
const chart = computed(() => {
  const pts = evolution.value
  if (pts.length < 2) return null
  const min = Math.min(...pts.map(p => p.ilvl)) - 3
  const max = Math.max(...pts.map(p => p.ilvl)) + 2
  const x = (i: number) => CHART.pad + i * (CHART.w - 2 * CHART.pad) / (pts.length - 1)
  const y = (v: number) => CHART.h - (v - min) / (max - min || 1) * (CHART.h - 30)
  const points = pts.map((p, i) => ({ x: x(i), y: y(p.ilvl), ilvl: p.ilvl, label: dayFmt.format(p.at) }))
  // Escalier : la marche tombe a mi-chemin entre deux releves
  const line = `M ${points[0]!.x} ${points[0]!.y}` + points.slice(1).map((p, i) => {
    const mid = (points[i]!.x + p.x) / 2
    return ` H ${mid} V ${p.y} H ${p.x}`
  }).join('')
  const area = `${line} V ${CHART.h} H ${points[0]!.x} Z`
  return { points, line, area }
})
</script>

<template>
  <div class="book" :class="{ 'is-tilting': tilt.on }" :style="tiltVars" @pointermove="onTiltMove" @pointerleave="onTiltLeave">
    <!-- ===== Page gauche ===== -->
    <header class="absolute book-head" :style="at(170, 82, 580)">
      <h2 class="book-name"><UIcon :name="emblem" class="book-name-icon" />{{ name }}</h2>
      <p class="book-sub">
        <template v-if="className">{{ classLabel(className) }} · </template>
        <!-- Spe ecrite a l'encre sur la ligne, comme un champ du registre -->
        <select
          v-if="canEditProfile && specs.length" class="book-spec" :class="{ 'is-empty': !specName }" :value="specName ?? ''"
          aria-label="Spécialisation" title="Spécialisation (choisit la liste BiS des donjons)"
          @change="e => emit('profile', { specName: (e.target as HTMLSelectElement).value || null })"
        >
          <option value="" disabled>Spécialisation ?</option>
          <option v-for="sp in specs" :key="sp" :value="sp">{{ sp }}</option>
        </select>
        <template v-else-if="specName">{{ specName }}</template>
        · {{ raceLevel }}
      </p>
      <p class="book-scan" :class="`is-${scan?.freshness ?? 'never'}`">
        <span :title="scan?.title"><UIcon name="i-game-icons-magnifying-glass" />{{ scan ? `Dernier scan ${scan.ago}` : 'Stuff jamais scanné' }}</span>
        <span class="book-scan-sep">·</span>
        <button
          v-if="canEditProfile" type="button" class="book-main" :class="{ 'is-main': isMain }"
          :title="isMain ? 'Personnage principal (cliquer pour en faire un reroll)' : 'Reroll (cliquer pour en faire le personnage principal)'"
          @click="emit('profile', { isMain: !isMain })"
        >
          <UIcon :name="isMain ? 'i-game-icons-crown' : 'i-game-icons-two-coins'" />{{ isMain ? 'Personnage principal' : 'Reroll' }}
        </button>
        <span v-else class="book-main" :class="{ 'is-main': isMain }"><UIcon :name="isMain ? 'i-game-icons-crown' : 'i-game-icons-two-coins'" />{{ isMain ? 'Personnage principal' : 'Reroll' }}</span>
      </p>
    </header>

    <img v-if="backdrop" :src="backdrop" alt="" aria-hidden="true" draggable="false" class="absolute book-backdrop" :style="at(180, 140, 560, 790)">
    <div class="absolute book-figure" :style="at(262, 200, 396, 600)">
      <img :src="figure" alt="" aria-hidden="true" draggable="false" :style="{ height: `${figureHeight(avatarId) * 100}%` }">
      <button v-if="canEditAvatar" type="button" class="book-avatar-btn" title="Changer d'avatar" aria-label="Changer d'avatar" @click="emit('avatar')">
        <UIcon name="i-lucide-image-plus" />
      </button>
    </div>
    <!-- Zone de l'illustration : repere du relief -->
    <div ref="tableau" class="absolute book-tableau" :style="at(220, 160, 480, 720)" aria-hidden="true" />

    <template v-for="col in COLUMNS" :key="col.x">
      <div v-for="(slot, i) in col.slots" :key="slot" class="absolute book-slot" :style="at(col.x, SLOT.top + i * SLOT.step, SLOT.size)">
        <PaperdollSlot
          :item="bySlot[slot]" :slot-label="SLOTS[slot]!.label" :icon="SLOTS[slot]!.icon" :image="iconOf(bySlot[slot]?.itemId)"
          :color="qualityColor(bySlot[slot])" :tooltip-side="col.side"
          :compare="compare?.[slot]" :bis-state="bisState(slot)" :class="[(compare || bisSlots) && 'is-clickable', selected === slot && 'slot-selected']" @click="(compare || bisSlots) && emit('select', slot)"
          :bis-mode="bisSlots?.[slot]?.mode" :worn="bisSlots?.[slot]?.worn" :bis-source="bisSlots?.[slot]?.source"
          :source="sources?.[bySlot[slot]?.itemId ?? 0]" :binding="bindings?.[bySlot[slot]?.itemId ?? 0]" :rank="ranks?.[slot]"
        />
      </div>
    </template>
    <div v-for="(slot, i) in WEAPONS.slots" :key="slot" class="absolute book-slot" :style="at(WEAPONS.x[i]!, WEAPONS.y, WEAPONS.size)">
      <PaperdollSlot
        :item="bySlot[slot]" :slot-label="SLOTS[slot]!.label" :icon="SLOTS[slot]!.icon" :image="iconOf(bySlot[slot]?.itemId)"
        :color="qualityColor(bySlot[slot])" tooltip-side="top"
        :compare="compare?.[slot]" :bis-state="bisState(slot)" :class="[(compare || bisSlots) && 'is-clickable', selected === slot && 'slot-selected']" @click="(compare || bisSlots) && emit('select', slot)"
          :bis-mode="bisSlots?.[slot]?.mode" :worn="bisSlots?.[slot]?.worn" :bis-source="bisSlots?.[slot]?.source"
        :source="sources?.[bySlot[slot]?.itemId ?? 0]" :binding="bindings?.[bySlot[slot]?.itemId ?? 0]" :rank="ranks?.[slot]"
      />
    </div>
    <p v-if="!equipment.length" class="absolute book-empty" :style="at(262, 780, 396)">Pas d'équipement importé.</p>

    <!-- ===== Page droite ===== -->
    <template v-if="!leftOnly">
    <section class="absolute" :style="at(885, 95, 260, 170)">
      <h3 class="book-title">Niveau d'objet</h3>
      <p class="book-ilvl">
        <UIcon name="i-game-icons-olive" class="book-laurel" />
        <span>{{ averageItemLevel ? Math.round(averageItemLevel) : '?' }}</span>
        <UIcon name="i-game-icons-olive" class="book-laurel is-flipped" />
      </p>
    </section>
    <span class="absolute book-divider" :style="at(1162, 108, 2, 140)" />
    <section class="absolute" :style="at(1190, 95, 260, 170)">
      <h3 class="book-title">Métiers</h3>
      <ul v-if="professionList.length" class="book-profs">
        <li v-for="p in professionList" :key="p.id">
          <img v-if="professionIcon(p)" :src="professionIcon(p)!" alt="" draggable="false">
          <span class="book-prof-name">{{ p.name }}</span>
          <span class="book-prof-skill">{{ p.skill }} / {{ p.maxSkill }}</span>
        </li>
      </ul>
      <p v-else class="book-muted">Pas de métier importé.</p>
    </section>

    <section class="absolute" :style="at(885, 270, 560, 175)">
      <h3 class="book-title">Derniers logs de raid</h3>
      <table v-if="raids.length" class="book-raids">
        <tbody>
          <tr v-for="r in raids" :key="r.code">
            <td><NuxtLink :to="`/logs/${r.code}`">{{ r.title }}</NuxtLink></td>
            <td class="book-raid-date">{{ r.startAt ? dayFmt.format(new Date(r.startAt)) : '' }}</td>
            <td class="book-raid-kills">{{ r.bosses.size ? `${r.kills.size} / ${r.bosses.size}` : '' }}</td>
          </tr>
        </tbody>
      </table>
      <p v-else class="book-muted">Aucun raid loggé pour l'instant.</p>
    </section>

    <section class="absolute" :style="at(885, 455, 560, 280)">
      <h3 class="book-title">Évolution de l'équipement</h3>
      <svg v-if="chart" class="book-chart" :viewBox="`0 -24 ${CHART.w} ${CHART.h + 54}`" preserveAspectRatio="none" aria-hidden="true">
        <line x1="2" :y1="-10" x2="2" :y2="CHART.h" class="axis" />
        <line x1="2" :y1="CHART.h" :x2="CHART.w" :y2="CHART.h" class="axis" />
        <path :d="chart.area" class="area" />
        <path :d="chart.line" class="line" />
        <g v-for="p in chart.points" :key="p.x">
          <circle :cx="p.x" :cy="p.y" r="7" class="dot" />
          <text :x="p.x" :y="p.y - 14" text-anchor="middle" class="value">{{ p.ilvl }}</text>
          <text :x="p.x" :y="CHART.h + 26" text-anchor="middle" class="label">{{ p.label }}</text>
        </g>
      </svg>
      <p v-else class="book-muted">{{ evolution.length ? `Un seul relevé pour l'instant (${evolution[0]!.ilvl}).` : 'Pas encore de relevé.' }}</p>
    </section>

    <section class="absolute book-loot" :style="at(895, 765, 550, 125)">
      <div class="book-loot-icon">
        <img v-if="lastAward && iconOf(lastAward.item.id)" :src="iconOf(lastAward.item.id)" alt="" draggable="false">
        <UIcon v-else name="i-game-icons-chest" />
      </div>
      <div class="min-w-0">
        <h3 class="book-title">Dernier butin</h3>
        <p v-if="lastAward" class="book-loot-name">{{ lastAward.item.name }}</p>
        <p v-else class="book-muted">Rien reçu pour l'instant.</p>
      </div>
    </section>
    </template>
  </div>
</template>

<style scoped>
.book {
  position: absolute;
  inset: 0;
  container-type: inline-size;
  color: #3a2212;
  /* Encre qui boit un peu le papier */
  text-shadow: 0 0 0.06em rgb(58 34 18 / 0.3);
}

/* Titres a l'encre brune, souligne d'un trait rouge sombre */
.book-title {
  /* Titres a la plume */
  font-family: 'Almendra', 'Alegreya', Georgia, serif;
  font-size: max(2.15cqw, 13px);
  font-weight: 700;
  line-height: 1.15;
  padding-bottom: 0.35cqw;
  border-bottom: max(0.2cqw, 2px) solid #8b2a22;
  margin-bottom: 0.6cqw;
}
.book-muted { font-family: 'Alegreya', Georgia, serif; font-size: max(1.3cqw, 11px); font-style: italic; color: #6a4a2a; }

.book-head { text-align: center; padding-bottom: 0.6cqw; border-bottom: max(0.15cqw, 1.5px) solid #8b2a22; }
.book-name {
  display: flex;
  align-items: center;
  justify-content: center;
  gap: 0.6cqw;
  font-family: 'Almendra', 'Alegreya', Georgia, serif;
  font-size: max(3.3cqw, 20px);
  font-weight: 700;
  line-height: 1.05;
  white-space: nowrap;
}
.book-name-icon { width: 3cqw; height: 3cqw; color: #8b2a22; flex-shrink: 0; }
.book-sub { white-space: nowrap; margin-top: 0.3cqw; font-family: 'Alegreya', Georgia, serif; font-size: max(1.6cqw, 11px); font-weight: 600; color: #4a2a14; }
.book-scan { display: flex; align-items: center; justify-content: center; gap: 0.35cqw; margin-top: 0.2cqw; font-family: 'Alegreya', Georgia, serif; font-size: max(1.05cqw, 10px); font-style: italic; color: #6a4a2a; }
.book-scan .iconify { width: 1.2cqw; height: 1.2cqw; }
.book-scan > span:first-child { display: inline-flex; align-items: center; gap: 0.35cqw; }
.book-scan-sep { font-style: normal; }
/* Spe : choix a l'encre, souligne en pointilles comme une ligne a remplir */
.book-spec {
  appearance: none;
  field-sizing: content; /* largeur de la spe choisie, pas de la plus longue */
  background: transparent;
  border: 0;
  border-bottom: max(0.1cqw, 1px) dashed rgb(90 55 25 / 0.55);
  padding: 0 0.2cqw;
  font: inherit;
  color: #8b2a22;
  cursor: pointer;
}
.book-spec:hover, .book-spec:focus-visible { border-bottom-style: solid; outline: none; }
.book-spec.is-empty { font-style: italic; color: #a3271c; }
.book-spec option { color: #1a0f09; font-style: normal; }
/* Main ou reroll : mention a l'encre, cliquable */
.book-main { display: inline-flex; align-items: center; gap: 0.3cqw; font-style: italic; color: #6a4a2a; }
button.book-main { border-bottom: max(0.1cqw, 1px) dashed transparent; cursor: pointer; }
button.book-main:hover, button.book-main:focus-visible { border-bottom-color: rgb(90 55 25 / 0.55); outline: none; }
.book-main.is-main { font-style: normal; font-weight: 700; color: #8b5a1a; }
.book-scan.is-fresh .iconify { color: #2f6b2a; }
.book-scan.is-ok .iconify { color: #a8741f; }
.book-scan.is-stale .iconify, .book-scan.is-never .iconify { color: #a3271c; }

/* Personnage sur un lavis de sa classe, fondu dans le papier (multiply : le blanc disparait) */
.book-backdrop {
  object-fit: contain;
  mix-blend-mode: multiply;
  opacity: 0.6;
  user-select: none;
  pointer-events: none;
  /* Plan du fond : bouge peu, a l'oppose du curseur */
  transform: translate(calc(var(--tx, 0) * -0.5cqw), calc(var(--ty, 0) * -0.3cqw)) scale(1.03);
}
/* Plans : retour doux quand le curseur s'en va, suivi vif pendant le survol */
.book-backdrop, .book-figure { transition: transform 0.6s cubic-bezier(0.2, 0.8, 0.2, 1); will-change: transform; }
.is-tilting .book-backdrop, .is-tilting .book-figure { transition: transform 0.12s linear; }
.book-tableau { pointer-events: none; }
.book-avatar-btn {
  position: absolute;
  top: 4%;
  right: 4%;
  display: flex;
  align-items: center;
  justify-content: center;
  width: 3.4cqw;
  height: 3.4cqw;
  color: #f1dcb4;
  border: max(0.12cqw, 1px) solid #b8873e;
  border-radius: 9999px;
  background: rgb(60 28 14 / 0.75);
  opacity: 0;
  transition: opacity 0.15s;
}
.book-avatar-btn .iconify { width: 55%; height: 55%; }
.book-figure:hover .book-avatar-btn, .book-avatar-btn:focus-visible { opacity: 1; }
.book-figure {
  display: flex;
  align-items: flex-end;
  justify-content: center;
  /* Plan du personnage : avance vers le curseur et pivote un peu, comme une carte qu'on incline */
  transform: perspective(60cqw) translate(calc(var(--tx, 0) * 0.7cqw), calc(var(--ty, 0) * 0.35cqw)) rotateY(calc(var(--tx, 0) * 6deg)) rotateX(calc(var(--ty, 0) * -4deg));
}
.book-figure img {
  width: 100%;
  object-fit: contain;
  object-position: center bottom;
  /* Peint sur la page : un peu passe, multiplie avec le papier (les clairs prennent sa teinte), ombre douce au sol */
  filter: sepia(0.18) saturate(0.9) contrast(0.97) drop-shadow(0 0.3cqw 0.6cqw rgb(90 50 20 / 0.18));
  mix-blend-mode: multiply;
  user-select: none;
}
.book-empty { text-align: center; font-size: max(1.2cqw, 10px); font-style: italic; color: #6a4a2a; }

/* Cases d'equipement : cadres de cuir sombre a liseré dore */
/* Cases carrees meme quand le livre s'allonge en hauteur */
.book-slot { aspect-ratio: 1; }
.book-slot > div, .book-slot :deep(.slot) { width: 100%; height: 100%; }
.book-slot :deep(.slot) {
  border-radius: 0.35cqw;
  background: linear-gradient(145deg, #6b3424, #3c1c12);
  /* Case imprimee dans la page : l'encre se multiplie avec le papier, cadre de couleur sans halo */
  mix-blend-mode: multiply;
  border-color: color-mix(in srgb, var(--q, #b8873e) 70%, #5a3418) !important;
  box-shadow: inset 0 0 0.5cqw rgb(30 12 4 / 0.55);
}
.book-slot :deep(.is-clickable) { cursor: pointer; }
.book-slot :deep(.slot-selected .slot) { outline: max(0.2cqw, 2px) solid #e0b060; outline-offset: max(0.12cqw, 1px); }
.book-slot :deep(.slot-empty) { border: max(0.15cqw, 1.5px) solid #b8873e; }
/* Icones Wowhead (56 px) agrandies dans des cases de 60 a 70 px : sans le filtre gouache (flou et tremble
   de pinceau), elles restent nettes ; juste un peu de contraste */
.book-slot :deep(.slot-image) { filter: contrast(1.02) saturate(0.88) sepia(0.12); opacity: 0.94; }
.book-slot :deep(.slot > .iconify) { width: 60%; height: 60%; color: #d9b67a !important; }

/* Page droite */
.book-ilvl {
  display: flex;
  align-items: center;
  justify-content: center;
  gap: 0.6cqw;
  font-family: 'Alegreya', Georgia, serif;
  font-size: max(4.6cqw, 28px);
  font-weight: 800;
  line-height: 1;
  color: #3a2212;
}
.book-laurel { width: 2.6cqw; height: 2.6cqw; color: #b8873e; }
.book-laurel.is-flipped { transform: scaleX(-1); }
.book-divider { background: rgb(139 42 34 / 0.45); }
.book-profs { display: flex; flex-direction: column; gap: 0.5cqw; }
.book-profs li { display: flex; align-items: center; gap: 0.6cqw; font-family: 'Alegreya', Georgia, serif; font-size: max(1.3cqw, 11px); }
.book-profs img { width: 2.4cqw; height: 2.4cqw; flex-shrink: 0; }
.book-prof-name { font-weight: 700; white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
.book-prof-skill { margin-left: auto; white-space: nowrap; font-variant-numeric: tabular-nums; }

.book-raids { width: 100%; border-collapse: collapse; font-family: 'Alegreya', Georgia, serif; font-size: max(1.45cqw, 11px); }
.book-raids td { padding: 0.55cqw 0.4cqw; border-bottom: 1px solid rgb(90 55 25 / 0.3); }
.book-raids a { font-weight: 700; color: #3a2212; }
.book-raids a:hover { text-decoration: underline; }
.book-raid-date { text-align: center; white-space: nowrap; }
.book-raid-kills { text-align: right; font-weight: 800; white-space: nowrap; font-variant-numeric: tabular-nums; }

.book-chart { width: 100%; height: 78%; overflow: visible; }
.book-chart .axis { stroke: #3a2212; stroke-width: 2; }
.book-chart .area { fill: rgb(139 42 34 / 0.12); }
.book-chart .line { fill: none; stroke: #8b2a22; stroke-width: 3.5; }
.book-chart .dot { fill: #a3271c; stroke: #f1dcb4; stroke-width: 2; }
.book-chart .value { font: 800 24px 'Alegreya', Georgia, serif; fill: #3a2212; }
.book-chart .label { font: 500 20px 'Alegreya', Georgia, serif; fill: #3a2212; }

.book-loot { display: flex; align-items: center; gap: 1.4cqw; }
.book-loot-icon {
  flex-shrink: 0;
  width: 7.2cqw;
  height: 7.2cqw;
  display: flex;
  align-items: center;
  justify-content: center;
  border: max(0.15cqw, 1.5px) solid #b8873e;
  border-radius: 0.35cqw;
  background: linear-gradient(145deg, #6b3424, #3c1c12);
  overflow: hidden;
}
.book-loot-icon img { width: 100%; height: 100%; object-fit: cover; }
.book-loot-icon :deep(.iconify) { width: 60%; height: 60%; color: #d9b67a; }
.book-loot-name { font-family: 'Alegreya', Georgia, serif; font-size: max(1.6cqw, 12px); font-style: italic; white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
</style>
