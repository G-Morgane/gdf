<script setup lang="ts">
import type { EquipmentItem } from '~~/server/db/schema'

/**
 * Panneau BiS d'une case de la fiche (page droite du livre) : la liste de priorites du joueur pour cette case,
 * a reordonner en glissant (le premier est le BiS ultime, les deux premiers pour anneaux et bijoux),
 * l'objet porte a declarer BiS, l'ajout d'objets hors liste, les suggestions du guide de la spe
 * (a glisser dans la liste) et la comparaison de deux objets.
 */
interface Item { id: number, name: string, slot: string | null, itemLevel: number | null, quality: number | null, wowItemId: number | null, source: string | null, stats: ItemStats }
interface Entry { id: number, rank: number, obtainedAt: string | Date | null, equipped: boolean, equippedSlot: string | null, item: Item }
interface GuideRow { slot: string, position: number, rankLabel: string, source: string | null, item: { id: number, name: string, quality: number | null, wowItemId: number | null, itemLevel: number | null, stats: ItemStats } }
const props = defineProps<{ characterId: number, canEdit: boolean, caseSlot: string, entries: Entry[], guide: GuideRow[], worn: EquipmentItem | null, hasGuide: boolean }>()
const emit = defineEmits<{ changed: [], close: [] }>()
const toast = useToast()

const group = computed(() => bisGroupOfCase(props.caseSlot))
const topCount = computed(() => bisGroupCases(group.value).length)
const slotLabel = computed(() => GEAR_SLOT_LABELS[props.caseSlot] ?? props.caseSlot)
const title = computed(() => topCount.value > 1 ? (group.value === 'FINGER' ? 'Anneaux' : 'Bijoux') : slotLabel.value)
const isDone = (e: Entry) => !!e.obtainedAt || e.equipped

// Ordre affiche : celui de la base, change tout de suite au glisser (la base suit)
const order = ref<number[]>([])
watch(() => props.entries.map(e => e.id).join(), () => { order.value = props.entries.map(e => e.id) }, { immediate: true })
const list = computed(() => order.value.map(id => props.entries.find(e => e.id === id)).filter((e): e is Entry => !!e))
const guideRows = computed(() => {
  const mine = new Set(props.entries.map(e => e.item.id))
  return props.guide.filter(g => !mine.has(g.item.id))
})

// Objet porte dans cette case : deja dans la liste ?
const sameAsWorn = (it: { wowItemId: number | null, name: string }) => !!props.worn && ((it.wowItemId != null && it.wowItemId === props.worn.itemId) || it.name.toLowerCase() === props.worn.name.toLowerCase())
const wornIndex = computed(() => list.value.findIndex(e => e.equippedSlot === props.caseSlot || sameAsWorn(e.item)))
const wornIsBis = computed(() => wornIndex.value >= 0 && wornIndex.value < topCount.value)
const wornShown = computed(() => props.worn ? { name: props.worn.name, quality: props.worn.quality, itemLevel: props.worn.itemLevel, stats: props.worn.stats, itemId: props.worn.itemId || null } : null)

// Icones Wowhead des objets montres
const iconIds = computed(() => [...new Set([...props.entries.map(e => e.item.wowItemId), ...props.guide.map(g => g.item.wowItemId), props.worn?.itemId]
  .filter((id): id is number => !!id && id > 0))].sort((a, b) => a - b).join(','))
const { data: icons } = useLazyFetch('/api/items/icons', { query: { ids: iconIds }, server: false, default: () => ({}) as Record<number, string | null> })
const iconOf = (id?: number | null) => { const i = id ? icons.value?.[id] : null; return i ? itemIconUrl(i) : null }
const qualityColor = (q?: number | null) => QUALITY_COLORS[q ?? 4] ?? QUALITY_COLORS[4]

const busy = ref(false)
async function call(fn: () => Promise<unknown>) {
  busy.value = true
  try { await fn(); emit('changed') } catch (e) { toast.add({ title: errorMessage(e), color: 'error' }); order.value = props.entries.map(e => e.id) } finally { busy.value = false }
}
const saveOrder = (ids: number[]) => $fetch('/api/bis/reorder', { method: 'POST', body: { characterId: props.characterId, ids } })
/** Ajoute un objet a la liste ; avec `at`, a cette place (sinon en dernier). */
const addItem = (body: Record<string, unknown>, at?: number) => call(async () => {
  const row = await $fetch('/api/bis', { method: 'POST', body: { characterId: props.characterId, ...body } }) as { id: number }
  if (at == null) return
  const ids = order.value.filter(id => id !== row.id)
  ids.splice(Math.min(at, ids.length), 0, row.id)
  order.value = ids
  await saveOrder(ids)
})
function moveTo(id: number, at: number) {
  const from = order.value.indexOf(id)
  const ids = order.value.filter(x => x !== id)
  ids.splice(from >= 0 && at > from ? at - 1 : at, 0, id)
  if (ids.join() === order.value.join()) return
  order.value = ids
  call(() => saveOrder(ids))
}
const toggleObtained = (e: Entry) => call(() => $fetch(`/api/bis/${e.id}`, { method: 'PATCH', body: { obtained: !e.obtainedAt } }))
const remove = (e: Entry) => call(() => $fetch(`/api/bis/${e.id}`, { method: 'DELETE' }))

/** « Mon objet est BiS » : l'objet porte passe en tete de liste (ajoute s'il n'y est pas). */
function markWornBis() {
  const w = props.worn
  if (!w) return
  if (wornIndex.value >= 0) return moveTo(list.value[wornIndex.value]!.id, 0)
  addItem(w.itemId > 0
    ? { wowItemId: w.itemId, itemName: w.name, slot: itemSlotOfCase(props.caseSlot), itemLevel: w.itemLevel ?? null, quality: w.quality ?? null }
    : { itemName: w.name, slot: itemSlotOfCase(props.caseSlot), itemLevel: w.itemLevel ?? null }, 0)
}

// ---- Glisser : reordonner la liste, ou y deposer une suggestion du guide a une place ----
type Drag = { kind: 'entry', id: number } | { kind: 'guide', itemId: number }
const drag = ref<Drag | null>(null)
const over = ref<number | null>(null)
function onDragStart(ev: DragEvent, d: Drag) {
  drag.value = d
  if (ev.dataTransfer) { ev.dataTransfer.effectAllowed = 'move'; ev.dataTransfer.setData('text/plain', d.kind) }
}
function onDragOver(ev: DragEvent, i: number) {
  if (!drag.value) return
  ev.preventDefault()
  const r = (ev.currentTarget as HTMLElement).getBoundingClientRect()
  over.value = ev.clientY < r.top + r.height / 2 ? i : i + 1
}
function onDrop() {
  const d = drag.value
  const at = over.value
  onDragEnd()
  if (!d || at == null) return
  if (d.kind === 'entry') moveTo(d.id, at)
  else addItem({ itemId: d.itemId }, at)
}
function onDragEnd() { drag.value = null; over.value = null }

// ---- Ajout hors liste : recherche au catalogue (objets de la case), ou creation ----
const creating = ref<string | null>(null)

// ---- Comparer deux objets ----
interface Pick { key: string, name: string, quality: number | null, itemLevel: number | null, stats: ItemStats | null, wowItemId: number | null, source?: string | null, header: string }
const picks = ref<Pick[]>([])
const compareOpen = ref(false)
watch(() => props.caseSlot, () => { picks.value = []; creating.value = null })
const picked = (key: string) => picks.value.some(p => p.key === key)
function togglePick(p: Pick) {
  const i = picks.value.findIndex(x => x.key === p.key)
  if (i >= 0) { picks.value.splice(i, 1); return }
  if (picks.value.length >= 2) picks.value.shift()
  picks.value.push(p)
  if (picks.value.length === 2) compareOpen.value = true
}
const pickEntry = (e: Entry, i: number): Pick => ({ key: `e${e.id}`, name: e.item.name, quality: e.item.quality, itemLevel: e.item.itemLevel, stats: e.item.stats, wowItemId: e.item.wowItemId, source: e.item.source, header: `Ma liste · n° ${i + 1}` })
const pickGuide = (g: GuideRow): Pick => ({ key: `g${g.item.id}`, name: g.item.name, quality: g.item.quality, itemLevel: g.item.itemLevel, stats: g.item.stats, wowItemId: g.item.wowItemId, source: g.source, header: `Guide · ${g.rankLabel}` })
const pickWorn = (): Pick => ({ key: 'worn', name: props.worn!.name, quality: props.worn!.quality ?? null, itemLevel: props.worn!.itemLevel ?? null, stats: props.worn!.stats ?? null, wowItemId: props.worn!.itemId || null, header: 'Équipé actuellement' })
const ilvlDiff = (a?: Pick, b?: Pick) => a?.itemLevel != null && b?.itemLevel != null ? a.itemLevel - b.itemLevel : null
</script>

<template>
  <section class="bsp">
    <h3 class="bsp-h">
      {{ title }}
      <span class="bsp-count">{{ list.length ? `${list.length} objet${list.length > 1 ? 's' : ''}` : 'liste vide' }}</span>
      <button type="button" class="bsp-close" title="Retour à toutes les cases" @click="emit('close')"><UIcon name="i-lucide-x" /></button>
    </h3>

    <!-- Objet porte -->
    <div class="bsp-worn">
      <span class="bsp-label">Équipé</span>
      <template v-if="worn">
        <span class="bsp-icon" :style="{ '--q': qualityColor(worn.quality) }"><img v-if="iconOf(worn.itemId)" :src="iconOf(worn.itemId)!" alt=""></span>
        <span class="min-w-0 flex-1 truncate font-bold" :style="{ color: `color-mix(in srgb, ${qualityColor(worn.quality)} 70%, #2a160a)` }">{{ worn.name }}<span v-if="worn.itemLevel" class="bsp-ilvl">{{ worn.itemLevel }}</span></span>
        <button type="button" class="bsp-act" :class="picked('worn') && 'is-on'" title="Comparer" @click="togglePick(pickWorn())"><UIcon name="i-lucide-git-compare-arrows" /></button>
        <span v-if="wornIsBis" class="bsp-tag is-green"><UIcon name="i-lucide-check" />C'est ton BiS</span>
        <button v-else-if="canEdit" type="button" class="bsp-btn" :disabled="busy" title="Mettre l'objet porté en tête de ta liste" @click="markWornBis"><UIcon name="i-lucide-crown" />C'est mon BiS</button>
      </template>
      <span v-else class="bsp-muted">case vide</span>
    </div>

    <!-- Ma liste, dans l'ordre de priorite -->
    <p class="bsp-sub">
      Ma liste
      <span class="bsp-muted">{{ topCount > 1 ? 'les deux premiers sont tes BiS ultimes' : 'le premier est ton BiS ultime' }}{{ canEdit ? ', glisse pour changer l\'ordre' : '' }}</span>
    </p>
    <ol class="bsp-list" :class="drag && 'is-dragging'" @dragleave.self="over = null">
      <li
        v-for="(e, i) in list" :key="e.id" class="bsp-row"
        :class="{ 'is-top': i < topCount, 'is-top-last': i === topCount - 1 && list.length > topCount, 'is-done': isDone(e), 'drop-before': drag && over === i, 'drop-after': drag && over === i + 1 && i === list.length - 1, 'is-ghost': drag?.kind === 'entry' && drag.id === e.id }"
        :draggable="canEdit" @dragstart="ev => onDragStart(ev, { kind: 'entry', id: e.id })" @dragover="ev => onDragOver(ev, i)" @drop.prevent="onDrop" @dragend="onDragEnd"
      >
        <UIcon v-if="canEdit" name="i-lucide-grip-vertical" class="bsp-grip" />
        <span class="bsp-pos" :class="i < topCount && 'is-bis'" :title="i < topCount ? 'BiS ultime' : `Priorité ${i + 1}`">
          <UIcon v-if="i < topCount" name="i-game-icons-crown" /><template v-else>{{ i + 1 }}</template>
        </span>
        <span class="bsp-icon" :style="{ '--q': qualityColor(e.item.quality) }"><img v-if="iconOf(e.item.wowItemId)" :src="iconOf(e.item.wowItemId)!" alt=""></span>
        <div class="min-w-0 flex-1">
          <ItemCompareHover
            :item="{ name: e.item.name, quality: e.item.quality, itemLevel: e.item.itemLevel, stats: e.item.stats, source: e.item.source, itemId: e.item.wowItemId }"
            :current="sameAsWorn(e.item) ? null : wornShown" :slot-label="slotLabel"
          />
          <p class="bsp-meta">
            <span v-if="e.item.itemLevel">iLvl {{ e.item.itemLevel }}</span>
            <span v-if="group === 'MAIN_HAND' && e.item.slot">{{ ITEM_SLOT_LABELS[e.item.slot] }}</span>
            <span v-if="e.item.source">{{ e.item.source }}</span>
          </p>
        </div>
        <span v-if="e.equipped" class="bsp-tag is-green">Porté</span>
        <span v-else-if="e.obtainedAt" class="bsp-tag is-green">Obtenu</span>
        <button type="button" class="bsp-act" :class="picked(`e${e.id}`) && 'is-on'" title="Comparer" @click="togglePick(pickEntry(e, i))"><UIcon name="i-lucide-git-compare-arrows" /></button>
        <template v-if="canEdit">
          <button v-if="!e.equipped" type="button" class="bsp-act" :title="e.obtainedAt ? 'Remettre en attente' : 'Marquer obtenu'" @click="toggleObtained(e)"><UIcon :name="e.obtainedAt ? 'i-lucide-rotate-ccw' : 'i-lucide-check'" /></button>
          <button type="button" class="bsp-act is-danger" title="Retirer de la liste" @click="remove(e)"><UIcon name="i-lucide-trash-2" /></button>
        </template>
      </li>
      <li v-if="!list.length" class="bsp-empty" :class="drag && over != null && 'is-target'" @dragover.prevent="drag && (over = 0)" @drop.prevent="onDrop">
        {{ canEdit ? (guideRows.length ? 'Glisse un objet du guide ici, ou ajoute-en un ci-dessous.' : 'Ajoute un objet ci-dessous.') : 'Pas encore de BiS pour cette case.' }}
      </li>
    </ol>

    <!-- Ajouter un objet hors liste -->
    <div v-if="canEdit" class="bsp-add">
      <ItemPicker placeholder="Ajouter un objet à cette case" size="sm" :slots="bisGroupItemSlots(group)" :exclude="entries.map(e => e.item.id)" @select="i => addItem({ itemId: i.id })" @create="n => creating = n" />
      <div v-if="creating !== null" class="bsp-create">
        <NewItemForm :name="creating" :initial-slot="group === 'MAIN_HAND' ? undefined : group" @created="i => { creating = null; addItem({ itemId: i.id }) }" @cancel="creating = null" />
      </div>
    </div>

    <!-- Suggestions du guide de la spe -->
    <template v-if="guideRows.length">
      <p class="bsp-sub">Guide de la spé <span class="bsp-muted">{{ canEdit ? 'glisse un objet dans ta liste, ou' : '' }} {{ canEdit ? '+ pour l\'ajouter en dernier' : '' }}</span></p>
      <ul class="bsp-list">
        <li
          v-for="g in guideRows" :key="g.item.id" class="bsp-row is-guide" :class="drag?.kind === 'guide' && drag.itemId === g.item.id && 'is-ghost'"
          :draggable="canEdit" @dragstart="ev => onDragStart(ev, { kind: 'guide', itemId: g.item.id })" @dragend="onDragEnd"
        >
          <UIcon v-if="canEdit" name="i-lucide-grip-vertical" class="bsp-grip" />
          <span class="bsp-rank" :class="/bis/i.test(g.rankLabel) ? 'is-bis' : /great/i.test(g.rankLabel) ? 'is-great' : ''">{{ g.rankLabel }}</span>
          <span class="bsp-icon" :style="{ '--q': qualityColor(g.item.quality) }"><img v-if="iconOf(g.item.wowItemId)" :src="iconOf(g.item.wowItemId)!" alt=""></span>
          <div class="min-w-0 flex-1">
            <ItemCompareHover
              :item="{ name: g.item.name, quality: g.item.quality, itemLevel: g.item.itemLevel, stats: g.item.stats, source: g.source, itemId: g.item.wowItemId }"
              :current="sameAsWorn(g.item) ? null : wornShown" :slot-label="slotLabel"
            />
            <p class="bsp-meta">
              <span v-if="g.item.itemLevel">iLvl {{ g.item.itemLevel }}</span>
              <span v-if="group === 'MAIN_HAND'">{{ ITEM_SLOT_LABELS[g.slot] }}</span>
              <span v-if="g.source">{{ g.source }}</span>
            </p>
          </div>
          <span v-if="sameAsWorn(g.item)" class="bsp-tag">Porté</span>
          <button type="button" class="bsp-act" :class="picked(`g${g.item.id}`) && 'is-on'" title="Comparer" @click="togglePick(pickGuide(g))"><UIcon name="i-lucide-git-compare-arrows" /></button>
          <button v-if="canEdit" type="button" class="bsp-act" title="Ajouter à ma liste" :disabled="busy" @click="addItem({ itemId: g.item.id })"><UIcon name="i-lucide-plus" /></button>
        </li>
      </ul>
    </template>
    <p v-else-if="!hasGuide" class="bsp-muted mt-2">Choisis la spécialisation sous le nom pour voir les suggestions du guide.</p>

    <!-- Comparaison en cours -->
    <div v-if="picks.length" class="bsp-compare">
      <UIcon name="i-lucide-git-compare-arrows" />
      <span class="min-w-0 flex-1 truncate">{{ picks.map(p => p.name).join(' / ') }}{{ picks.length < 2 ? ' : choisis un deuxième objet' : '' }}</span>
      <button v-if="picks.length === 2" type="button" class="bsp-btn" @click="compareOpen = true">Comparer</button>
      <button type="button" class="bsp-act" title="Annuler la comparaison" @click="picks = []"><UIcon name="i-lucide-x" /></button>
    </div>

    <UModal v-model:open="compareOpen" title="Comparaison" :description="slotLabel" :ui="{ content: 'sm:max-w-xl' }">
      <template #body>
        <div v-if="picks.length === 2" class="flex flex-wrap justify-center gap-2">
          <ItemTooltip
            v-for="(p, i) in picks" :key="p.key" :name="p.name" :quality="p.quality" :item-level="p.itemLevel" :stats="p.stats" :source="p.source"
            :item-id="p.wowItemId" :slot-label="slotLabel" :header="p.header" header-tone="gold"
            :gain="ilvlDiff(p, picks[1 - i])" :compare-to="picks[1 - i]!.stats ?? {}"
          />
        </div>
        <p class="mt-3 text-center text-xs text-neutral-400">Chaque fiche montre ce que tu gagnes ou perds en prenant cet objet plutôt que l'autre.</p>
      </template>
    </UModal>
  </section>
</template>

<style scoped>
.bsp { font-size: max(1.05cqw, 12px); }
.bsp-h {
  display: flex; align-items: baseline; gap: 0.6cqw;
  font-family: 'Almendra', 'Alegreya', Georgia, serif; font-size: max(1.75cqw, 15px); font-weight: 700;
  padding-bottom: 0.25cqw; border-bottom: 1px solid rgb(139 42 34 / 0.55); margin-bottom: 0.7cqw;
}
.bsp-count { font-size: 0.65em; font-weight: 600; font-style: italic; color: #6a4a2a; }
.bsp-close { margin-left: auto; align-self: center; display: flex; color: #6a4a2a; }
.bsp-close:hover { color: #8b2a22; }
.bsp-muted { font-style: italic; font-weight: 400; color: #6a4a2a; }
.bsp-label { font-size: max(0.8cqw, 10px); font-weight: 800; letter-spacing: 0.08em; text-transform: uppercase; color: #6a4a2a; }
.bsp-sub { margin: 1cqw 0 0.35cqw; font-weight: 800; }
.bsp-sub .bsp-muted { margin-left: 0.3cqw; font-size: 0.9em; }
.bsp-worn { display: flex; align-items: center; gap: 0.5cqw; padding: 0.45cqw 0.6cqw; border: 1px solid rgb(90 55 25 / 0.3); border-radius: 0.4cqw; background: rgb(120 80 40 / 0.06); }
.bsp-ilvl { margin-left: 0.4cqw; font-size: 0.85em; font-weight: 600; color: #6a4a2a; }
.bsp-btn {
  display: inline-flex; align-items: center; gap: 0.3cqw; white-space: nowrap; padding: 0.1cqw 0.5cqw; border-radius: 0.3cqw;
  font-weight: 700; color: #f1dcb4; background: #6b3424;
}
.bsp-btn:hover:not(:disabled) { background: #8b2a22; }
.bsp-btn:disabled { opacity: 0.6; }
.bsp-tag { display: inline-flex; align-items: center; gap: 0.2cqw; white-space: nowrap; font-size: 0.85em; font-weight: 700; font-style: italic; color: #6a4a2a; }
.bsp-tag.is-green { color: #1f7a3a; }

.bsp-list { display: flex; flex-direction: column; }
.bsp-row {
  position: relative; display: flex; align-items: center; gap: 0.5cqw; padding: 0.35cqw 0.3cqw;
  border-bottom: 1px solid rgb(90 55 25 / 0.18); border-radius: 0.25cqw;
}
.bsp-row[draggable='true'] { cursor: grab; }
.bsp-row:hover { background: rgb(120 80 40 / 0.07); }
.bsp-row.is-top { background: rgb(201 160 74 / 0.13); }
.bsp-row.is-top-last { border-bottom: max(0.15cqw, 2px) solid rgb(139 42 34 / 0.55); }
.bsp-row.is-done { opacity: 0.62; }
.bsp-row.is-ghost { opacity: 0.3; }
.bsp-row.drop-before::before, .bsp-row.drop-after::after {
  content: ''; position: absolute; left: 0; right: 0; height: 3px; border-radius: 2px; background: #8b2a22; pointer-events: none;
}
.bsp-row.drop-before::before { top: -2px; }
.bsp-row.drop-after::after { bottom: -2px; }
.bsp-list.is-dragging .bsp-row * { pointer-events: none; }
.bsp-grip { flex: none; color: rgb(106 74 42 / 0.55); }
.bsp-pos {
  flex: none; display: flex; align-items: center; justify-content: center; width: max(1.6cqw, 18px); height: max(1.6cqw, 18px);
  border-radius: 9999px; font-weight: 800; font-size: 0.85em; color: #6a4a2a; border: 1px solid rgb(106 74 42 / 0.45);
}
.bsp-pos.is-bis { color: #f1dcb4; background: #8b2a22; border-color: #8b2a22; }
.bsp-icon {
  flex: none; display: block; width: max(2.2cqw, 24px); height: max(2.2cqw, 24px); border-radius: 3px; overflow: hidden;
  border: 1.5px solid var(--q); background: #2a2620;
}
.bsp-icon img { width: 100%; height: 100%; object-fit: cover; }
.bsp-meta { display: flex; flex-wrap: wrap; gap: 0 0.6cqw; font-size: 0.85em; font-style: italic; color: #6a4a2a; }
.bsp-act { flex: none; display: flex; padding: 0.2cqw; border-radius: 0.25cqw; color: #6a4a2a; }
.bsp-act:hover:not(:disabled) { color: #8b2a22; background: rgb(139 42 34 / 0.1); }
.bsp-act.is-on { color: #f1dcb4; background: #6b3424; }
.bsp-act.is-danger:hover { color: #b3261e; }
.bsp-rank {
  flex: none; min-width: max(3.2cqw, 40px); text-align: center; font-size: 0.75em; font-weight: 800; text-transform: uppercase;
  padding: 0 0.3cqw; border-radius: 0.25cqw; color: #6a4a2a; border: 1px solid rgb(106 74 42 / 0.4);
}
.bsp-rank.is-bis { color: #1f7a3a; border-color: rgb(31 122 58 / 0.5); }
.bsp-rank.is-great { color: #1f5aa8; border-color: rgb(31 90 168 / 0.5); }
.bsp-empty { padding: 0.8cqw; text-align: center; font-style: italic; color: #6a4a2a; border: 1px dashed rgb(106 74 42 / 0.45); border-radius: 0.4cqw; }
.bsp-empty.is-target { border-color: #8b2a22; background: rgb(139 42 34 / 0.08); }
.bsp-add { margin-top: 0.7cqw; }
.bsp-create { margin-top: 0.6cqw; padding: 0.8cqw; border: 1px solid rgb(90 55 25 / 0.3); border-radius: 0.4cqw; }
.bsp-compare {
  position: sticky; bottom: 0; display: flex; align-items: center; gap: 0.5cqw; margin-top: 0.8cqw; padding: 0.45cqw 0.6cqw;
  border-radius: 0.4cqw; background: #e9d3a6; border: 1px solid rgb(139 42 34 / 0.5);
}
</style>
