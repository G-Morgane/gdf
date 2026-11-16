<script setup lang="ts">
import type { EquipmentItem } from '~~/server/db/schema'
import type { BisCompare } from './PaperdollSlot.vue'

/** Fenetre de personnage facon jeu : emplacements autour du perso, armes en bas, infobulle au survol. */
const props = defineProps<{
  equipment: EquipmentItem[]
  name: string
  className?: string | null
  race?: string | null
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
const qualityColor = (i?: EquipmentItem) => i ? QUALITY[i.quality ?? 1] ?? QUALITY[1] : undefined
const accent = computed(() => classColor(props.className))
</script>

<template>
  <div class="paperdoll rounded-lg p-3 sm:p-4" :style="{ '--accent': accent }">
    <div class="grid grid-cols-[auto_1fr_auto] gap-3 sm:gap-4">
      <div v-for="(col, ci) in [LEFT, RIGHT]" :key="ci" class="flex flex-col gap-1.5" :class="ci === 1 && 'order-3'">
        <div v-for="slot in col" :key="slot" class="flex items-center gap-2" :class="ci === 1 && 'flex-row-reverse text-right'">
          <PaperdollSlot :item="bySlot[slot]" :slot-label="SLOTS[slot]!.label" :icon="SLOTS[slot]!.icon" :color="qualityColor(bySlot[slot])" :tooltip-side="ci === 0 ? 'right' : 'left'"
            :compare="compare?.[slot]" :bis-state="bisState(slot)" :class="selected === slot && 'slot-selected'" @click="emit('select', slot)" />
          <div class="hidden md:block min-w-0 w-32 lg:w-36">
            <p class="truncate text-xs font-medium" :style="{ color: qualityColor(bySlot[slot]) }">{{ bySlot[slot]?.name ?? '' }}</p>
            <p class="text-[11px] text-neutral-500">{{ bySlot[slot]?.itemLevel ? `iLvl ${bySlot[slot]!.itemLevel}` : SLOTS[slot]!.label }}</p>
          </div>
        </div>
      </div>

      <div class="order-2 flex flex-col items-center justify-center text-center rounded-md character-bg px-2 py-6">
        <UIcon :name="SLOTS.CHEST!.icon" class="size-24 sm:size-32 opacity-25" :style="{ color: accent }" />
        <p class="mt-3 text-lg font-semibold" :style="{ color: accent }">{{ name }}</p>
        <p class="text-xs text-neutral-400">Niveau {{ level ?? '?' }} {{ race ? RACES[race] ?? race : '' }} {{ className ? classLabel(className) : '' }}</p>
        <div v-if="averageItemLevel" class="mt-4">
          <p class="text-3xl font-bold tabular-nums text-amber-300">{{ Math.round(averageItemLevel) }}</p>
          <p class="text-[11px] uppercase tracking-wider text-neutral-500">Niveau d'objet moyen</p>
        </div>
        <p v-if="!equipment.length" class="mt-4 text-sm text-neutral-500">Pas d'équipement importé.</p>
        <slot />
      </div>
    </div>

    <div class="mt-4 flex justify-center gap-3">
      <PaperdollSlot v-for="slot in BOTTOM" :key="slot" :item="bySlot[slot]" :slot-label="SLOTS[slot]!.label" :icon="SLOTS[slot]!.icon" :color="qualityColor(bySlot[slot])" tooltip-side="top"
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
.character-bg {
  background: radial-gradient(circle at 50% 40%, rgb(255 255 255 / 0.04), transparent 70%);
}
</style>
