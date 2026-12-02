<script setup lang="ts">
import type { EquipmentItem } from '~~/server/db/schema'
import type { BisCompare } from './PaperdollSlot.vue'

/** Fenetre de personnage facon jeu : emplacements autour du perso, armes en bas, infobulle au survol. */
const props = defineProps<{
  equipment: EquipmentItem[]
  name: string
  className?: string | null
  race?: string | null
  /** Portrait choisi : sa version en pied s'affiche au centre (sinon celle attribuee selon la classe) */
  avatar?: string | null
  level?: number | null
  averageItemLevel?: number | null
  /** Objets BiS par case (mode comparaison) */
  compare?: Record<string, BisCompare[]>
  /** Case selectionnee (surlignee) */
  selected?: string | null
}>()
const emit = defineEmits<{ select: [slot: string] }>()
const bisState = (slot: string) => {
  const list = props.compare?.[slot]
  if (!list?.length) return null
  return list.some(b => !b.obtained) ? 'pending' : 'done'
}

const { classLabel, classColor } = useWow()
const figure = computed(() => fullAvatarUrl(characterAvatar({ name: props.name, avatar: props.avatar, className: props.className, race: props.race })))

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
const LEFT = ['HEAD', 'NECK', 'SHOULDER', 'BACK', 'CHEST', 'SHIRT', 'TABARD', 'WRIST']
const RIGHT = ['HANDS', 'WAIST', 'LEGS', 'FEET', 'FINGER_1', 'FINGER_2', 'TRINKET_1', 'TRINKET_2']
const BOTTOM = ['MAIN_HAND', 'OFF_HAND', 'RANGED']

// Couleurs de qualite du jeu : mediocre, commun, inhabituel, rare, epique, legendaire
const QUALITY = ['#9d9d9d', '#ffffff', '#1eff00', '#0070dd', '#a335ee', '#ff8000']
const RACES: Record<string, string> = {
  Human: 'Humain', Dwarf: 'Nain', NightElf: 'Elfe de la nuit', Gnome: 'Gnome', Orc: 'Orc', Undead: 'Mort-vivant', Tauren: 'Tauren', Troll: 'Troll'
}

const bySlot = computed(() => Object.fromEntries(props.equipment.map(i => [i.slot, i])))

// Vraies icones des objets (Wowhead), chargees apres l'affichage ; l'icone generique de la case reste en attendant ou a defaut
const itemIds = computed(() => [...new Set(props.equipment.map(i => i.itemId).filter(id => id > 0))].sort((a, b) => a - b).join(','))
const { data: icons } = useLazyFetch('/api/items/icons', { query: { ids: itemIds }, server: false, immediate: !!itemIds.value, default: () => ({}) as Record<number, string | null> })
const imageFor = (slot: string) => {
  const icon = bySlot.value[slot]?.itemId ? icons.value?.[bySlot.value[slot]!.itemId] : null
  return icon ? itemIconUrl(icon) : undefined
}
const qualityColor = (i?: EquipmentItem) => i ? QUALITY[i.quality ?? 1] ?? QUALITY[1] : undefined
const accent = computed(() => classColor(props.className))
</script>

<template>
  <div class="paperdoll rounded-lg p-3 sm:p-4" :style="{ '--accent': accent }">
    <!-- Filtre « gouache » des icones d'objets (PaperdollSlot .slot-image) : aplats, bords de pinceau, grain du papier -->
    <svg width="0" height="0" class="absolute" aria-hidden="true" focusable="false">
      <filter id="gouache" x="0" y="0" width="100%" height="100%" color-interpolation-filters="sRGB">
        <!-- Bords de touche de pinceau : leger tremble -->
        <feTurbulence type="fractalNoise" baseFrequency="0.08" numOctaves="2" seed="3" result="wobble" />
        <feDisplacementMap in="SourceGraphic" in2="wobble" scale="2.5" xChannelSelector="R" yChannelSelector="G" result="brushed" />
        <!-- Peinture couvrante : on fond les details puis on pose des aplats -->
        <feGaussianBlur in="brushed" stdDeviation="0.8" result="soft" />
        <feComponentTransfer in="soft" result="flat">
          <feFuncR type="discrete" tableValues="0.05 0.22 0.4 0.58 0.76 0.94" />
          <feFuncG type="discrete" tableValues="0.05 0.22 0.4 0.58 0.76 0.94" />
          <feFuncB type="discrete" tableValues="0.05 0.22 0.4 0.58 0.76 0.94" />
        </feComponentTransfer>
        <!-- Un peu du dessin d'origine pour garder la forme lisible -->
        <feComposite in="flat" in2="soft" operator="arithmetic" k2="0.75" k3="0.25" result="painted" />
        <!-- Grain du papier, en multiplication legere -->
        <feTurbulence type="fractalNoise" baseFrequency="0.9" numOctaves="3" seed="7" result="grain" />
        <feColorMatrix in="grain" type="matrix" values="0 0 0 0 1  0 0 0 0 0.97  0 0 0 0 0.9  -0.9 -0.9 -0.9 0 1.55" result="paper" />
        <feBlend in="painted" in2="paper" mode="multiply" result="textured" />
        <!-- Pas de grain ni de bavure hors de l'image (bords tires par le tremble) -->
        <feFlood flood-color="#1b1712" result="ground" />
        <feMerge result="filled"><feMergeNode in="ground" /><feMergeNode in="textured" /></feMerge>
        <feComposite in="filled" in2="SourceAlpha" operator="in" />
      </filter>
    </svg>
    <div class="grid grid-cols-[auto_1fr_auto] gap-3 sm:gap-4">
      <div v-for="(col, ci) in [LEFT, RIGHT]" :key="ci" class="flex flex-col gap-1.5" :class="ci === 1 && 'order-3'">
        <div v-for="slot in col" :key="slot" class="flex items-center gap-2" :class="ci === 1 && 'flex-row-reverse text-right'">
          <PaperdollSlot :item="bySlot[slot]" :slot-label="SLOTS[slot]!.label" :icon="SLOTS[slot]!.icon" :image="imageFor(slot)" :color="qualityColor(bySlot[slot])" :tooltip-side="ci === 0 ? 'right' : 'left'"
            :compare="compare?.[slot]" :bis-state="bisState(slot)" :class="selected === slot && 'slot-selected'" @click="emit('select', slot)" />
          <div class="hidden md:block min-w-0 w-32 lg:w-36">
            <p class="truncate text-xs font-medium" :style="{ color: qualityColor(bySlot[slot]) }">{{ bySlot[slot]?.name ?? '' }}</p>
            <p class="text-[11px] text-neutral-500">{{ bySlot[slot]?.itemLevel ? `iLvl ${bySlot[slot]!.itemLevel}` : SLOTS[slot]!.label }}</p>
          </div>
        </div>
      </div>

      <!-- Centre : le personnage en pied (version complete de son avatar), infos par-dessus en bas -->
      <div class="order-2 relative flex min-h-80 flex-col items-center justify-end overflow-hidden text-center rounded-md character-bg px-2 pb-4 pt-6">
        <img :src="figure" alt="" aria-hidden="true" class="character-figure" draggable="false">
        <div class="character-info relative">
        <p class="mt-3 text-lg font-semibold" :style="{ color: accent }">{{ name }}</p>
        <p class="text-xs text-neutral-300">Niveau {{ level ?? '?' }} {{ race ? RACES[race] ?? race : '' }} {{ className ? classLabel(className) : '' }}</p>
        <div v-if="averageItemLevel" class="mt-4">
          <p class="text-3xl font-bold tabular-nums text-amber-300">{{ Math.round(averageItemLevel) }}</p>
          <p class="ilvl-label text-[11px] uppercase tracking-wider text-neutral-400">Niveau d'objet moyen</p>
        </div>
        <p v-if="!equipment.length" class="mt-4 text-sm text-neutral-500">Pas d'équipement importé.</p>
        <slot />
        </div>
      </div>
    </div>

    <div class="mt-4 flex justify-center gap-3">
      <PaperdollSlot v-for="slot in BOTTOM" :key="slot" :item="bySlot[slot]" :slot-label="SLOTS[slot]!.label" :icon="SLOTS[slot]!.icon" :image="imageFor(slot)" :color="qualityColor(bySlot[slot])" tooltip-side="top"
        :compare="compare?.[slot]" :bis-state="bisState(slot)" :class="selected === slot && 'slot-selected'" @click="emit('select', slot)" />
    </div>
  </div>
</template>

<style scoped>
.paperdoll {
  background:
    radial-gradient(ellipse at 50% 35%, color-mix(in srgb, var(--accent) 14%, transparent), transparent 65%),
    linear-gradient(180deg, #1b1712, #0e0c0a);
  border: 1px solid #3a2f22;
  box-shadow: inset 0 0 0 1px rgb(0 0 0 / 0.6), inset 0 0 40px rgb(0 0 0 / 0.5);
}
:deep(.slot-selected) > .slot {
  outline: 2px solid var(--color-gold-400);
  outline-offset: 2px;
}
.character-figure {
  position: absolute;
  inset: 0.5rem 0.5rem 0;
  width: calc(100% - 1rem);
  height: calc(100% - 0.5rem);
  object-fit: contain;
  object-position: center bottom;
  user-select: none;
  pointer-events: none;
}
/* Infos lisibles par-dessus le personnage : une ombre ovale qui se perd dans le decor (sans bords nets),
   et un contour sombre sur le texte plutot qu'un bandeau */
.character-info {
  width: 100%;
  padding-top: 1.75rem;
  isolation: isolate;
  text-shadow: 0 1px 2px rgb(0 0 0 / 0.95), 0 0 8px rgb(0 0 0 / 0.85), 0 0 18px rgb(0 0 0 / 0.6);
}
.character-info::before {
  content: '';
  position: absolute;
  z-index: -1;
  left: 50%;
  bottom: -1.5rem;
  width: min(30rem, 130%);
  height: calc(100% + 2.5rem);
  transform: translateX(-50%);
  background: radial-gradient(ellipse 50% 55% at 50% 72%, rgb(14 12 10 / 0.82), rgb(14 12 10 / 0.5) 55%, transparent 100%);
  pointer-events: none;
}
/* Libelle du niveau d'objet encadre de deux filets dores */
.ilvl-label {
  display: flex;
  align-items: center;
  justify-content: center;
  gap: 0.5rem;
}
.ilvl-label::before,
.ilvl-label::after {
  content: '';
  width: 1.5rem;
  height: 1px;
  background: linear-gradient(90deg, transparent, var(--color-gold-500, #c9a04a));
}
.ilvl-label::after {
  transform: scaleX(-1);
}
.character-bg {
  background: radial-gradient(circle at 50% 40%, rgb(255 255 255 / 0.04), transparent 70%);
}
</style>
