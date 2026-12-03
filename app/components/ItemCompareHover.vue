<script setup lang="ts">
/**
 * Nom d'objet qui, au survol, montre l'objet propose a cote de celui porte, facon jeu :
 * niveau d'objet gagne et ecart de stats (« Si vous remplacez cet objet »).
 * Infobulle teleportee (UPopover) : elle n'est pas coupee par une page qui defile.
 */
interface Shown { name: string, quality?: number | null, itemLevel?: number | null, stats?: ItemStats | null, binding?: string | null, source?: string | null, itemId?: number | null }
const props = defineProps<{ item: Shown, current?: Shown | null, slotLabel: string }>()
const gain = computed(() => props.item.itemLevel != null && props.current?.itemLevel != null ? props.item.itemLevel - props.current.itemLevel : null)
const color = computed(() => QUALITY_COLORS[props.item.quality ?? 4] ?? QUALITY_COLORS[4])
</script>

<template>
  <UPopover mode="hover" :open-delay="120" :close-delay="80" :content="{ side: 'right', align: 'start', sideOffset: 8, collisionPadding: 12 }" :ui="{ content: 'bg-transparent ring-0 shadow-none p-0' }">
    <button type="button" class="item-compare-name" :style="{ '--q': color }">[{{ item.name }}]</button>
    <template #content>
      <div class="flex gap-1.5">
        <ItemTooltip
          :name="item.name" :item-level="item.itemLevel" :quality="item.quality" :slot-label="slotLabel" :stats="item.stats" :binding="item.binding"
          :source="item.source" :item-id="item.itemId" header="Proposé" header-tone="gold" :gain="gain"
          :compare-to="current ? (current.stats ?? {}) : undefined"
        />
        <ItemTooltip
          v-if="current" :name="current.name" :item-level="current.itemLevel" :quality="current.quality" :slot-label="slotLabel"
          :stats="current.stats" :item-id="current.itemId" header="Équipé actuellement"
        />
        <div v-else class="wow-tooltip w-44 rounded p-2.5 text-xs text-neutral-300">Case vide : n'importe quel objet est un gain.</div>
      </div>
    </template>
  </UPopover>
</template>

<style scoped>
.item-compare-name { font-weight: 700; color: color-mix(in srgb, var(--q) 72%, #2a160a); cursor: help; text-decoration: underline dotted rgb(90 55 25 / 0.45); text-underline-offset: 0.2em; }
.item-compare-name:hover, .item-compare-name:focus-visible { text-decoration-style: solid; outline: none; }
</style>
