<script setup lang="ts">
import type { EquipmentItem } from '~~/server/db/schema'

/** Objet BiS vise pour une case, compare a l'objet porte dans l'infobulle. */
export interface BisCompare {
  id: number
  wowItemId?: number | null
  name: string
  itemLevel: number | null
  quality: number | null
  source: string | null
  rank: number
  obtained: boolean
  /** porte dans cette case au dernier scan */
  worn?: boolean
  gain: number | null
  stats?: ItemStats
}

/**
 * Un emplacement d'equipement : case bordee de la couleur de qualite, infobulle facon jeu.
 * Avec `compare`, l'infobulle montre l'objet porte puis les objets BiS vises, cote a cote.
 */
const props = defineProps<{
  item?: EquipmentItem
  slotLabel: string
  icon: string
  /** Image de l'objet (icone Wowhead) ; sinon l'icone generique de la case */
  image?: string
  color?: string
  tooltipSide: 'left' | 'right' | 'top'
  compare?: BisCompare[]
  /** pending : un BiS reste a obtenir ; done : la case porte deja son BiS */
  bisState?: 'pending' | 'done' | null
  /** Provenance de l'objet porte (boss et zone, artisanat...) */
  source?: string | null
  binding?: string | null
  /** Place de l'objet porte dans le guide de la spe */
  rank?: { level: 'bis' | 'near' | 'meh' | 'bad', label: string } | null
  /**
   * Fiche BiS : la case montre le BiS ultime (item) et le compare a l'objet porte (worn).
   * done : BiS deja porte ou obtenu ; pending : a aller chercher ; ghost : pas de BiS choisi (on voit l'objet porte, pali) ;
   * twohand : main gauche libre, une arme a deux mains est le BiS de la main droite.
   */
  bisMode?: 'done' | 'pending' | 'ghost' | 'twohand' | null
  worn?: EquipmentItem | null
  /** Provenance du BiS (boss, artisanat...) */
  bisSource?: string | null
}>()
const emit = defineEmits<{ click: [] }>()

const imageFailed = ref(false)
watch(() => props.image, () => { imageFailed.value = false })

/** Icone de la place dans le guide : vert BiS, bleu presque, orange loin, rouge absent */
const RANK_ICONS = { bis: 'i-lucide-check', near: 'i-lucide-chevrons-up', meh: 'i-lucide-minus', bad: 'i-lucide-x' }
// Une seule pastille : vert si l'objet porte est dans la liste BiS perso, sinon sa place dans le guide de la spe
const shownRank = computed(() => {
  const it = props.item
  if (!it) return null
  const inList = props.compare?.some(b => b.worn)
  return inList ? { level: 'bis' as const, label: 'BiS de ta liste' } : props.rank ?? null
})
const hasTooltip = computed(() => !!props.item || !!props.compare?.length || !!props.bisMode)
// Fiche BiS : le BiS compare a l'objet porte, sauf s'il est deja porte
const sameAsWorn = computed(() => !!props.item && !!props.worn && (props.item.itemId ? props.item.itemId === props.worn.itemId : props.item.name === props.worn.name))
const bisGain = computed(() => props.item?.itemLevel != null && props.worn?.itemLevel != null ? props.item.itemLevel - props.worn.itemLevel : null)
const bisHeader = (b: BisCompare) => b.obtained ? 'BiS obtenu' : `BiS priorité ${b.rank}`
</script>

<template>
  <div class="group relative shrink-0" tabindex="0" @click="emit('click')">
    <div
      class="slot flex size-11 items-center justify-center rounded"
      :class="[item ? 'slot-filled' : 'slot-empty', (bisState === 'pending' || bisMode === 'pending') && 'slot-bis-pending', (bisMode === 'ghost' || bisMode === 'twohand') && 'slot-ghost']"
      :style="item ? { '--q': color } : undefined"
    >
      <img v-if="item && image && !imageFailed" :src="image" alt="" class="slot-image" loading="lazy" draggable="false" @error="imageFailed = true">
      <UIcon v-else :name="icon" class="size-7" :style="{ color: item ? color : undefined }" :class="!item && 'text-neutral-700'" />
      <span v-if="item?.itemLevel" class="absolute bottom-0 right-0.5 text-[10px] font-bold tabular-nums text-white drop-shadow-[0_1px_1px_#000]">{{ item.itemLevel }}</span>
      <span v-if="shownRank" class="gear-rank" :class="`gear-rank-${shownRank.level}`" :title="shownRank.label"><UIcon :name="RANK_ICONS[shownRank.level]" /></span>
    </div>

    <div
      v-if="hasTooltip"
      class="pointer-events-none invisible absolute z-30 flex gap-1.5 opacity-0 transition-opacity group-hover:pointer-events-auto group-hover:visible group-hover:opacity-100 group-focus:visible group-focus:opacity-100"
      :class="{
        'left-full top-0 pl-2': tooltipSide === 'right',
        'right-full top-0 pr-2 flex-row-reverse': tooltipSide === 'left',
        'bottom-full left-1/2 pb-2 -translate-x-1/2': tooltipSide === 'top'
      }"
    >
      <template v-if="bisMode">
        <div v-if="bisMode === 'twohand'" class="wow-tooltip w-52 rounded p-2.5 text-xs text-neutral-300">Main gauche libre : ton BiS de main droite est une arme à deux mains.</div>
        <ItemTooltip
          v-else-if="bisMode === 'ghost'" :name="item?.name" :item-level="item?.itemLevel" :quality="item?.quality" :slot-label="slotLabel"
          :item-id="item?.itemId || null" :stats="item?.stats" header="Équipé · pas encore de BiS choisi" note="Clique sur la case pour choisir ton BiS."
        />
        <template v-else>
          <ItemTooltip
            :name="item?.name" :item-level="item?.itemLevel" :quality="item?.quality" :slot-label="slotLabel" :item-id="item?.itemId || null"
            :stats="item?.stats" :source="bisSource" :header="bisMode === 'done' ? (sameAsWorn ? 'BiS ultime · porté' : 'BiS ultime · obtenu') : 'BiS ultime'"
            :header-tone="bisMode === 'done' ? 'green' : 'gold'" :gain="bisMode === 'pending' && worn ? bisGain : null"
            :compare-to="bisMode === 'pending' && !sameAsWorn ? (worn?.stats ?? {}) : undefined"
          />
          <ItemTooltip
            v-if="worn && !sameAsWorn" :name="worn.name" :item-level="worn.itemLevel" :quality="worn.quality" :slot-label="slotLabel" :enchant="worn.enchant"
            :item-id="worn.itemId || null" :stats="worn.stats" header="Équipé actuellement"
          />
        </template>
      </template>
      <template v-else>
      <ItemTooltip
        :name="item?.name" :item-level="item?.itemLevel" :quality="item?.quality" :slot-label="slotLabel" :enchant="item?.enchant"
        :item-id="item?.itemId || null" :stats="item?.stats" :source="source" :binding="binding" :rank="shownRank" :header="compare?.length ? 'Équipé actuellement' : undefined"
      />
      <ItemTooltip
        v-for="b in compare" :key="b.id"
        :name="b.name" :item-level="b.itemLevel" :quality="b.quality" :slot-label="slotLabel" :source="b.source" :item-id="b.wowItemId"
        :header="bisHeader(b)" :header-tone="b.obtained ? 'green' : 'gold'" :gain="b.obtained ? null : b.gain"
        :stats="b.stats" :compare-to="b.obtained ? undefined : (item?.stats ?? {})"
      />
      </template>
    </div>
  </div>
</template>

<style scoped>
.slot {
  position: relative;
  background: linear-gradient(145deg, #2a2620, #121010);
  box-shadow: inset 0 0 6px rgb(0 0 0 / 0.9);
}
.slot-filled {
  border: 2px solid var(--q);
  box-shadow: inset 0 0 8px rgb(0 0 0 / 0.9), 0 0 6px color-mix(in srgb, var(--q) 45%, transparent);
}
.slot-image {
  width: 100%;
  height: 100%;
  border-radius: 2px;
  object-fit: cover;
  user-select: none;
  /* Rendu « gouache » : filtre SVG defini dans GouacheFilter.vue (app.vue), puis teintes mates et un peu plus chaudes */
  filter: url(#gouache) saturate(1.15) contrast(0.92) brightness(1.04) sepia(0.08);
}
.slot-empty {
  border: 2px solid #3a332a;
}
/* Fiche BiS sans BiS choisi : l'objet porte, pali */
.slot-ghost > * { opacity: 0.35; filter: grayscale(0.8); }
.slot-ghost { border-style: dashed; }
.slot-bis-pending {
  outline: 1px dashed var(--color-gold-600);
  outline-offset: 2px;
}
.gear-rank {
  position: absolute;
  top: -5px;
  left: -5px;
  display: flex;
  align-items: center;
  justify-content: center;
  width: 16px;
  height: 16px;
  border-radius: 9999px;
  border: 1.5px solid #120c06;
  color: #fff;
  font-size: 11px;
  box-shadow: 0 0 3px rgb(0 0 0 / 0.8);
}
.gear-rank :deep(svg), .gear-rank > span { stroke-width: 3.5; }
.gear-rank-bis { background: #2fae55; }
.gear-rank-near { background: #2f7fe0; }
.gear-rank-meh { background: #e5822a; }
.gear-rank-bad { background: #d23a2a; }
</style>
