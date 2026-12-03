<script setup lang="ts">
import type { EquipmentItem } from '~~/server/db/schema'

/**
 * Fiche perso sur grand ecran : meuble peint propre a la classe (public/fiche/panneaux/{classe}.webp, 1597 x 985,
 * fond transparent). Equipement sur les deux panneaux sombres, personnage dans la fenetre centrale, armes sur
 * l'etagere, et trois parchemins en bas (raids, metiers, evolution). Tout est place en coordonnees du meuble
 * (pct) et les textes sont en cqw (largeur du meuble) : la fiche garde ses proportions a toutes les tailles.
 */
interface Profession { id: number, name: string, skillLineId: number | null, skill: number, maxSkill: number }
interface Perf { reportCode: string, title: string | null, startAt: string | null, avgParse: number, bestParse: number }
interface Snapshot { id: number, takenAt: string, level: number | null, averageItemLevel: number | null, source: string }
const props = defineProps<{
  equipment: EquipmentItem[]
  name: string
  className?: string | null
  race?: string | null
  avatar?: string | null
  level?: number | null
  averageItemLevel?: number | null
  professions: Profession[]
  performances: Perf[]
  lastRaidRank?: { rank: number, of: number, metric: string } | null
  snapshots: Snapshot[]
}>()

const ART = { w: 1597, h: 985 }
const pct = (v: number, total: number) => `${(v / total) * 100}%`
type Box = [number, number, number, number] // x, y, largeur, hauteur
// Zones communes aux neuf meubles (calees sur leurs panneaux et parchemins)
const BASE = {
  left: [110, 120, 390, 470] as Box,
  right: [1097, 120, 390, 470] as Box,
  weaponsY: 585,
  parch: [[95, 728, 415, 175], [590, 728, 415, 175], [1090, 728, 415, 175]] as Box[]
}
// Fenetre centrale de chaque meuble (detouree), et ecarts propres a certains meubles
const FRAMES: Record<string, { win: Box, parch?: Box[] }> = {
  DRUID: { win: [520, 75, 536, 513] },
  HUNTER: { win: [494, 75, 607, 519] },
  MAGE: { win: [552, 98, 494, 474] },
  PALADIN: { win: [570, 112, 458, 476] },
  PRIEST: { win: [530, 101, 531, 488] },
  ROGUE: { win: [546, 87, 505, 487] },
  SHAMAN: { win: [545, 103, 498, 477] },
  // Sceaux de cire en haut des parchemins : le texte commence plus bas
  WARLOCK: { win: [567, 107, 462, 494], parch: [[95, 772, 415, 135], [590, 772, 415, 135], [1090, 772, 415, 135]] },
  WARRIOR: { win: [539, 85, 514, 498] }
}
const frameKey = computed(() => props.className && FRAMES[props.className] ? props.className : 'ROGUE')
const frame = computed(() => FRAMES[frameKey.value]!)
const parch = computed(() => frame.value.parch ?? BASE.parch)
const boxStyle = ([x, y, w, h]: Box) => ({ left: pct(x, ART.w), top: pct(y, ART.h), width: pct(w, ART.w), height: pct(h, ART.h) })

const { classLabel, classColor } = useWow()
const accent = computed(() => classColor(props.className))
const figure = computed(() => fullAvatarUrl(characterAvatar({ name: props.name, avatar: props.avatar, className: props.className, race: props.race })))
const RACES: Record<string, string> = {
  Human: 'Humain', Dwarf: 'Nain', NightElf: 'Elfe de la nuit', Gnome: 'Gnome', Orc: 'Orc', Undead: 'Mort-vivant', Tauren: 'Tauren', Troll: 'Troll'
}

// ---- Equipement ----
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
const COLUMNS = [
  { side: 'left' as const, slots: ['HEAD', 'NECK', 'SHOULDER', 'BACK', 'CHEST', 'SHIRT', 'TABARD', 'WRIST'] },
  { side: 'right' as const, slots: ['HANDS', 'WAIST', 'LEGS', 'FEET', 'FINGER_1', 'FINGER_2', 'TRINKET_1', 'TRINKET_2'] }
]
const WEAPONS = ['MAIN_HAND', 'OFF_HAND', 'RANGED']
// Couleurs de qualite du jeu : mediocre, commun, inhabituel, rare, epique, legendaire
const QUALITY = ['#9d9d9d', '#ffffff', '#1eff00', '#0070dd', '#a335ee', '#ff8000']
const bySlot = computed(() => Object.fromEntries(props.equipment.map(i => [i.slot, i])))
const itemIds = computed(() => [...new Set(props.equipment.map(i => i.itemId).filter(id => id > 0))].sort((a, b) => a - b).join(','))
const { data: icons } = useLazyFetch('/api/items/icons', { query: { ids: itemIds }, server: false, immediate: !!itemIds.value, default: () => ({}) as Record<number, string | null> })
const imageFor = (slot: string) => {
  const icon = bySlot.value[slot]?.itemId ? icons.value?.[bySlot.value[slot]!.itemId] : null
  return icon ? itemIconUrl(icon) : undefined
}
const qualityColor = (i?: EquipmentItem) => i ? QUALITY[i.quality ?? 1] ?? QUALITY[1] : undefined

// ---- Parchemins ----
const { formatDate } = useWow()
const lastRaid = computed(() => props.performances[0] ?? null)
const avgParse = computed(() => props.performances.length ? Math.round(props.performances.reduce((s, p) => s + p.avgParse, 0) / props.performances.length) : null)

// Icones de metiers (public/fiche/metiers), par identifiant de competence du jeu, sinon par nom
const PROFESSION_ICONS: Record<number, string> = {
  171: 'alchimie', 164: 'forge', 333: 'enchantement', 202: 'ingenierie', 165: 'cuir', 197: 'couture',
  182: 'herboristerie', 186: 'minage', 393: 'depecage', 185: 'cuisine', 129: 'secourisme', 356: 'peche'
}
const PROFESSION_BY_NAME: Record<string, number> = {
  'Alchimie': 171, 'Forge': 164, 'Enchantement': 333, 'Ingénierie': 202, 'Travail du cuir': 165, 'Couture': 197,
  'Herboristerie': 182, 'Minage': 186, 'Dépeçage': 393, 'Cuisine': 185, 'Secourisme': 129, 'Pêche': 356
}
const SECONDARY = new Set([185, 129, 356])
const professionIcon = (p: Profession) => {
  const file = PROFESSION_ICONS[p.skillLineId ?? PROFESSION_BY_NAME[p.name] ?? 0]
  return file ? `/fiche/metiers/${file}.webp` : null
}
const isSecondary = (p: Profession) => SECONDARY.has(p.skillLineId ?? PROFESSION_BY_NAME[p.name] ?? 0)
const primaries = computed(() => props.professions.filter(p => !isSecondary(p)).slice(0, 2))
const secondaries = computed(() => props.professions.filter(p => isSecondary(p)))
const lastSnapshots = computed(() => props.snapshots.slice(0, 3))
</script>

<template>
  <div class="board" :style="{ '--accent': accent }">
    <!-- Fenetre centrale : mur de la taverne assombri derriere le personnage (le meuble recouvre les bords) -->
    <div class="board-window absolute" :style="boxStyle(frame.win)">
      <img :src="figure" alt="" aria-hidden="true" class="board-figure" draggable="false">
    </div>
    <img :src="`/fiche/panneaux/${frameKey.toLowerCase()}.webp`" alt="" aria-hidden="true" class="board-frame" draggable="false">

    <!-- Nom, race, classe et niveau d'objet moyen, en bas de la fenetre -->
    <div class="board-info absolute" :style="boxStyle(frame.win)">
      <p class="board-name" :style="{ color: accent }">{{ name }}</p>
      <p class="board-sub">Niveau {{ level ?? '?' }} {{ race ? RACES[race] ?? race : '' }} {{ className ? classLabel(className) : '' }}</p>
      <template v-if="averageItemLevel">
        <p class="board-ilvl">{{ Math.round(averageItemLevel) }}</p>
        <p class="board-ilvl-label">Niveau d'objet moyen</p>
      </template>
      <p v-else-if="!equipment.length" class="board-sub">Pas d'équipement importé.</p>
    </div>

    <!-- Equipement : 8 cases par panneau sombre -->
    <ul v-for="col in COLUMNS" :key="col.side" class="board-column absolute" :class="`is-${col.side}`" :style="boxStyle(BASE[col.side])">
      <li v-for="slot in col.slots" :key="slot" class="board-row">
        <PaperdollSlot
          :item="bySlot[slot]" :slot-label="SLOTS[slot]!.label" :icon="SLOTS[slot]!.icon" :image="imageFor(slot)"
          :color="qualityColor(bySlot[slot])" :tooltip-side="col.side === 'left' ? 'right' : 'left'"
        />
        <div class="board-item">
          <p v-if="bySlot[slot]" class="board-item-name" :style="{ color: qualityColor(bySlot[slot]) }">{{ bySlot[slot]!.name }}</p>
          <p v-if="bySlot[slot]?.itemLevel" class="board-item-ilvl">ilvl {{ bySlot[slot]!.itemLevel }}</p>
          <p v-else-if="!bySlot[slot]" class="board-item-empty">{{ SLOTS[slot]!.label }}</p>
        </div>
      </li>
    </ul>

    <!-- Armes, posees sur l'etagere sous la fenetre -->
    <div class="board-weapons absolute" :style="{ left: pct(frame.win[0], ART.w), width: pct(frame.win[2], ART.w), top: pct(BASE.weaponsY, ART.h) }">
      <PaperdollSlot
        v-for="slot in WEAPONS" :key="slot" :item="bySlot[slot]" :slot-label="SLOTS[slot]!.label" :icon="SLOTS[slot]!.icon"
        :image="imageFor(slot)" :color="qualityColor(bySlot[slot])" tooltip-side="top"
      />
    </div>

    <!-- Parchemin 1 : resultats en raid -->
    <section class="parchment absolute" :style="boxStyle(parch[0]!)">
      <h3 class="parchment-title"><UIcon name="i-game-icons-crossed-swords" />Résultats en raid</h3>
      <div v-if="lastRaid" class="parchment-body">
        <div class="raid-scores">
          <div><p class="raid-score"><ParseBadge :value="lastRaid.avgParse" /></p><p class="raid-label">dernier raid</p></div>
          <div><p class="raid-score"><ParseBadge :value="avgParse" /></p><p class="raid-label">moyenne sur {{ performances.length }}</p></div>
        </div>
        <p class="raid-title">
          <NuxtLink :to="`/logs/${lastRaid.reportCode}`">{{ lastRaid.title }}</NuxtLink>
          <span v-if="lastRaidRank">, {{ lastRaidRank.rank }}<sup>{{ lastRaidRank.rank === 1 ? 'er' : 'e' }}</sup> sur {{ lastRaidRank.of }}</span>
        </p>
      </div>
      <p v-else class="parchment-empty">Aucun raid loggé pour l'instant.</p>
    </section>

    <!-- Parchemin 2 : metiers -->
    <section class="parchment absolute" :style="boxStyle(parch[1]!)">
      <h3 class="parchment-title"><UIcon name="i-game-icons-anvil" />Métiers</h3>
      <div v-if="professions.length" class="parchment-body">
        <div v-for="p in primaries" :key="p.id" class="prof">
          <img v-if="professionIcon(p)" :src="professionIcon(p)!" alt="" class="prof-icon" draggable="false">
          <div class="prof-main">
            <p class="prof-line"><span>{{ p.name }}</span><span class="tabular-nums">{{ p.skill }} / {{ p.maxSkill }}</span></p>
            <div class="prof-bar"><span :style="{ width: `${Math.min(100, 100 * p.skill / (p.maxSkill || 1))}%` }" /></div>
          </div>
        </div>
        <p v-if="secondaries.length" class="prof-secondary">
          <span v-for="p in secondaries" :key="p.id" :title="`${p.name} ${p.skill} / ${p.maxSkill}`">
            <img v-if="professionIcon(p)" :src="professionIcon(p)!" alt="" draggable="false">{{ p.skill }}
          </span>
        </p>
      </div>
      <p v-else class="parchment-empty">Pas de métier importé.</p>
    </section>

    <!-- Parchemin 3 : evolution (trois derniers scans) -->
    <section class="parchment absolute" :style="boxStyle(parch[2]!)">
      <h3 class="parchment-title"><UIcon name="i-game-icons-open-book" />Évolution</h3>
      <table v-if="lastSnapshots.length" class="evo">
        <thead><tr><th>Date</th><th>Niveau</th><th>ilvl</th><th>Source</th></tr></thead>
        <tbody>
          <tr v-for="s in lastSnapshots" :key="s.id">
            <td>{{ formatDate(s.takenAt) }}</td><td>{{ s.level ?? '' }}</td><td>{{ s.averageItemLevel ? Math.round(s.averageItemLevel) : '' }}</td><td>{{ s.source }}</td>
          </tr>
        </tbody>
      </table>
      <p v-else class="parchment-empty">Pas encore d'historique.</p>
    </section>
  </div>
</template>

<style scoped>
.board {
  position: relative;
  aspect-ratio: 1597 / 985;
  container-type: inline-size;
}
.board-frame {
  position: absolute;
  inset: 0;
  width: 100%;
  height: 100%;
  user-select: none;
  pointer-events: none;
  filter: drop-shadow(0 0.6cqw 1.2cqw rgb(0 0 0 / 0.5));
}
.board-window {
  overflow: hidden;
  background:
    radial-gradient(ellipse at 50% 40%, color-mix(in srgb, var(--accent) 16%, transparent), transparent 65%),
    linear-gradient(rgb(14 9 6 / 0.55), rgb(14 9 6 / 0.75)),
    url('/accueil/taverne/salle.webp') 62% 30% / 420% auto no-repeat;
}
.board-figure {
  position: absolute;
  left: 0;
  right: 0;
  bottom: 0;
  height: 96%;
  width: 100%;
  object-fit: contain;
  object-position: center bottom;
  user-select: none;
}
/* Infos par-dessus le bas du personnage : ombre ovale fondue et texte cerne de sombre */
.board-info {
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: flex-end;
  padding-bottom: 1.2cqw;
  text-align: center;
  pointer-events: none;
  text-shadow: 0 1px 2px rgb(0 0 0 / 0.95), 0 0 0.6cqw rgb(0 0 0 / 0.85), 0 0 1.4cqw rgb(0 0 0 / 0.6);
  background: radial-gradient(ellipse 60% 26% at 50% 88%, rgb(14 12 10 / 0.8), transparent);
}
.board-name { font-family: 'Alegreya', Georgia, serif; font-size: 2.1cqw; font-weight: 800; line-height: 1.1; }
.board-sub { font-size: max(1cqw, 10px); color: #e9dcc4; }
.board-ilvl { margin-top: 0.5cqw; font-size: 2.6cqw; font-weight: 800; line-height: 1; color: #f2c14e; }
.board-ilvl-label { font-size: max(0.8cqw, 8.5px); letter-spacing: 0.08em; text-transform: uppercase; color: #cdbb9a; }

.board-column {
  display: grid;
  grid-template-rows: repeat(8, 1fr);
}
.board-row {
  display: flex;
  align-items: center;
  gap: 0.8cqw;
  min-width: 0;
}
.is-right .board-row { flex-direction: row-reverse; text-align: right; }
.board-item { min-width: 0; flex: 1; }
.board-item-name { font-family: 'Alegreya', Georgia, serif; font-size: max(1.15cqw, 11px); font-weight: 600; line-height: 1.15; white-space: nowrap; overflow: hidden; text-overflow: ellipsis; text-shadow: 0 1px 2px rgb(0 0 0 / 0.9); }
.board-item-ilvl { font-size: max(0.9cqw, 9.5px); color: #d9c7a6; }
.board-item-empty { font-size: max(1cqw, 10px); color: #8f7f68; }
/* Cases d'equipement a l'echelle du meuble */
.board :deep(.slot) { width: 3cqw; height: 3cqw; }
.board :deep(.slot > .iconify) { width: 2cqw; height: 2cqw; }

.board-weapons {
  display: flex;
  justify-content: center;
  gap: 1.4cqw;
}

/* Parchemins : encre brune, titres en Alegreya */
.parchment {
  display: flex;
  flex-direction: column;
  padding: 0.6cqw 1cqw;
  color: #3a2212;
  overflow: hidden;
}
.parchment-title {
  display: flex;
  align-items: center;
  gap: 0.5cqw;
  font-family: 'Alegreya', Georgia, serif;
  font-size: 1.75cqw;
  font-weight: 800;
  line-height: 1.1;
  color: #4a2a14;
}
.parchment-title :deep(.iconify) { width: 1.9cqw; height: 1.9cqw; color: #7a4a24; }
.parchment-body { flex: 1; display: flex; flex-direction: column; justify-content: center; gap: 0.6cqw; min-height: 0; }
.parchment-empty { flex: 1; display: flex; align-items: center; justify-content: center; font-family: 'Alegreya', Georgia, serif; font-size: 1.4cqw; font-style: italic; color: #5a3a20; text-align: center; }

.raid-scores { display: flex; justify-content: space-around; text-align: center; }
/* Couleurs Warcraft Logs peu lisibles sur le parchemin : pastille sombre */
.raid-score :deep(span) { display: inline-block; min-width: 3.6cqw; padding: 0.1cqw 0.6cqw; font-size: 2.2cqw; border-radius: 0.4cqw; background: #2a1a10; }
.raid-label { margin-top: 0.2cqw; font-size: max(0.95cqw, 9px); text-transform: uppercase; letter-spacing: 0.06em; color: #6a4a2a; }
.raid-title { font-size: max(1.1cqw, 10px); text-align: center; white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
.raid-title a { font-weight: 700; color: #6b2e12; }
.raid-title a:hover { text-decoration: underline; }

.prof { display: flex; align-items: center; gap: 0.7cqw; }
.prof-icon { width: 3cqw; height: 3cqw; flex-shrink: 0; filter: drop-shadow(0 1px 1px rgb(0 0 0 / 0.35)); }
.prof-main { flex: 1; min-width: 0; }
.prof-line { display: flex; justify-content: space-between; gap: 0.5cqw; font-family: 'Alegreya', Georgia, serif; font-size: max(1.3cqw, 11px); font-weight: 700; }
.prof-bar { height: 0.7cqw; margin-top: 0.25cqw; border-radius: 9999px; background: rgb(60 35 15 / 0.35); box-shadow: inset 0 1px 2px rgb(0 0 0 / 0.4); overflow: hidden; }
.prof-bar span { display: block; height: 100%; border-radius: inherit; background: linear-gradient(#f5c463, #d9892b); }
.prof-secondary { display: flex; gap: 1cqw; font-size: max(1.05cqw, 10px); font-weight: 700; }
.prof-secondary span { display: inline-flex; align-items: center; gap: 0.2cqw; }
.prof-secondary img { width: 1.8cqw; height: 1.8cqw; }

.evo { width: 100%; margin-top: 0.5cqw; font-size: max(1.1cqw, 10px); border-collapse: collapse; }
.evo th { padding-bottom: 0.2cqw; font-size: max(0.85cqw, 8.5px); font-weight: 700; text-transform: uppercase; letter-spacing: 0.06em; text-align: left; color: #6a4a2a; border-bottom: 1px solid rgb(90 55 25 / 0.4); }
.evo td { padding: 0.25cqw 0; border-bottom: 1px solid rgb(90 55 25 / 0.2); }
.evo th:not(:first-child), .evo td:not(:first-child) { text-align: center; }
</style>
