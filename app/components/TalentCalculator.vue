<script setup lang="ts">
/**
 * Calculateur de talents de WoW: Forever, comme en jeu : les trois arbres de la classe cote a cote.
 * Clic gauche : un point de plus ; clic droit (ou Maj + clic, ou appui long sur mobile) : un point de moins.
 * Regles dans shared/utils/talents.ts (paliers de 5 points, prerequis, 51 points au niveau 60).
 * En lecture seule (build enregistre), seule l'infobulle reste.
 */
const props = defineProps<{ trees: TalentTree[], className: string, readonly?: boolean }>()
const points = defineModel<Record<string, number>>({ required: true })

const CELL = 42
const GAP = 18
const STEP = CELL + GAP
const total = computed(() => totalPoints(props.trees, points.value))
const specName = (slug: string) => GUIDE_CLASSES[props.className]?.specs.find(s => s.slug === slug)?.name ?? slug
const rank = (id: number) => points.value[id] ?? 0
const rowsOf = (t: TalentTree) => Math.max(0, ...t.talents.map(x => x.row)) + 1

function state(tree: TalentTree, t: Talent) {
  const n = rank(t.id)
  if (n >= t.ranks) return 'maxed'
  if (n > 0) return 'partial'
  return !props.readonly && canAdd(tree, t, points.value, total.value) ? 'available' : 'locked'
}

function add(tree: TalentTree, t: Talent) {
  if (props.readonly || !canAdd(tree, t, points.value, total.value)) return
  points.value = { ...points.value, [t.id]: rank(t.id) + 1 }
}
function remove(t: Talent) {
  if (props.readonly || !canRemove(props.trees, t, points.value)) return
  const p = { ...points.value }
  const n = rank(t.id) - 1
  if (n) p[t.id] = n
  else delete p[t.id]
  points.value = p
}
function click(e: MouseEvent, tree: TalentTree, t: Talent) {
  if (e.shiftKey) remove(t)
  else add(tree, t)
}
// Les prerequis restent dans le meme arbre : vider un arbre ne casse pas les autres
function resetTree(tree: TalentTree) {
  const p = { ...points.value }
  for (const t of tree.talents) delete p[t.id]
  points.value = p
}

/** Fleches de prerequis : segments en pixels dans la grille de l'arbre (droit vers le bas, vers le cote, ou en L). */
function arrows(tree: TalentTree) {
  const byId = new Map(tree.talents.map(t => [t.id, t]))
  return tree.talents.flatMap(t => t.requires.map((r) => {
    const p = byId.get(r.id)
    if (!p) return []
    const on = rank(p.id) >= r.qty
    const segs: { left: number, top: number, width: number, height: number, head?: 'down' | 'right' | 'left', on: boolean }[] = []
    const mid = CELL / 2 - 2
    if (p.col === t.col) {
      segs.push({ left: p.col * STEP + mid, top: p.row * STEP + CELL, width: 4, height: (t.row - p.row) * STEP - CELL, head: 'down', on })
    } else if (p.row === t.row) {
      const right = t.col > p.col
      segs.push({ left: (right ? p.col * STEP + CELL : t.col * STEP + CELL), top: p.row * STEP + mid, width: Math.abs(t.col - p.col) * STEP - CELL, height: 4, head: right ? 'right' : 'left', on })
    } else {
      const fromX = Math.min(p.col, t.col) * STEP + (p.col < t.col ? CELL : mid)
      segs.push({ left: fromX, top: p.row * STEP + mid, width: Math.abs(t.col - p.col) * STEP - (CELL - mid) + 4, height: 4, on })
      segs.push({ left: t.col * STEP + mid, top: p.row * STEP + mid, width: 4, height: (t.row - p.row) * STEP - mid, head: 'down', on })
    }
    return segs
  }).flat())
}

// Infobulle : posee a cote de l'icone survolee, hors du parchemin (teleportee dans le body)
const tip = ref<{ tree: TalentTree, t: Talent, x: number, y: number, left: boolean } | null>(null)
function showTip(e: Event, tree: TalentTree, t: Talent) {
  const r = (e.currentTarget as HTMLElement).getBoundingClientRect()
  const left = r.right + 300 > window.innerWidth
  tip.value = { tree, t, x: left ? r.left - 8 : r.right + 8, y: r.top, left }
}
const tipLines = computed(() => {
  if (!tip.value) return null
  const { tree, t } = tip.value
  const n = rank(t.id)
  const missing: string[] = []
  const need = t.row * POINTS_PER_ROW
  if (treePoints(tree, points.value, t.row) < need) missing.push(`Nécessite ${need} points en ${specName(tree.specSlug)}`)
  for (const r of t.requires) {
    const p = tree.talents.find(x => x.id === r.id)
    if (p && rank(p.id) < r.qty) missing.push(`Nécessite ${r.qty} point${r.qty > 1 ? 's' : ''} en ${p.name}`)
  }
  return { n, current: n ? t.desc[n - 1] : null, next: n < t.ranks ? t.desc[n] : null, missing }
})
</script>

<template>
  <div class="tc">
    <div class="tc-trees">
      <section v-for="tree in trees" :key="tree.id" class="tc-tree">
        <header class="tc-head">
          <h3>{{ specName(tree.specSlug) }}</h3>
          <span class="tc-pts">{{ treePoints(tree, points) }}</span>
          <button v-if="!readonly && treePoints(tree, points)" type="button" class="tc-reset" title="Vider cet arbre" @click="resetTree(tree)">
            <UIcon name="i-lucide-rotate-ccw" class="size-3.5" />
          </button>
        </header>
        <div class="tc-grid" :style="{ width: `${4 * STEP - GAP}px`, height: `${rowsOf(tree) * STEP - GAP}px` }">
          <span
            v-for="(a, k) in arrows(tree)" :key="`a${k}`" class="tc-arrow" :class="[a.head && `is-${a.head}`, { 'is-on': a.on }]"
            :style="{ left: `${a.left}px`, top: `${a.top}px`, width: `${a.width}px`, height: `${a.height}px` }"
          />
          <button
            v-for="t in tree.talents" :key="t.id" type="button" class="tc-talent" :class="`is-${state(tree, t)}`"
            :style="{ left: `${t.col * STEP}px`, top: `${t.row * STEP}px`, width: `${CELL}px`, height: `${CELL}px` }"
            :aria-label="`${t.name}, ${rank(t.id)} sur ${t.ranks}`"
            @click="click($event, tree, t)" @contextmenu.prevent="remove(t)"
            @mouseenter="showTip($event, tree, t)" @mouseleave="tip = null" @focus="showTip($event, tree, t)" @blur="tip = null"
          >
            <img :src="itemIconUrl(t.icon, 'medium')" alt="" loading="lazy" draggable="false">
            <span class="tc-rank">{{ rank(t.id) }}/{{ t.ranks }}</span>
          </button>
        </div>
      </section>
    </div>
    <footer class="tc-foot">
      <span>Points dépensés : <b>{{ total }}</b> / {{ MAX_TALENT_POINTS }}</span>
      <span>Niveau requis : <b>{{ total ? total + 9 : 10 }}</b></span>
      <span v-if="!readonly" class="tc-help">Clic : ajouter · clic droit ou Maj + clic : retirer</span>
    </footer>

    <Teleport to="body">
      <div
        v-if="tip && tipLines" class="tc-tip" :class="{ 'is-left': tip.left }"
        :style="{ left: `${tip.x}px`, top: `${tip.y}px` }" role="tooltip"
      >
        <p class="tc-tip-name">{{ tip.t.name }}</p>
        <p class="tc-tip-rank">Rang {{ tipLines.n }}/{{ tip.t.ranks }}</p>
        <p v-for="m in tipLines.missing" :key="m" class="tc-tip-miss">{{ m }}</p>
        <p v-if="tipLines.current" class="tc-tip-desc">{{ tipLines.current }}</p>
        <template v-if="tipLines.next">
          <p v-if="tipLines.current" class="tc-tip-next">Rang suivant :</p>
          <p class="tc-tip-desc">{{ tipLines.next }}</p>
        </template>
        <p v-if="tip.t.nameEn !== tip.t.name" class="tc-tip-en">{{ tip.t.nameEn }}</p>
      </div>
    </Teleport>
  </div>
</template>

<style scoped>
.tc-trees { display: flex; flex-wrap: wrap; justify-content: center; gap: 0.8rem; }
/* Arbre sur ardoise sombre, comme la fenetre du jeu, pour que les icones ressortent sur le parchemin */
.tc-tree {
  padding: 0.5rem 0.8rem 0.9rem; border-radius: 0.4rem; border: 2px solid #6b4a2a;
  background: radial-gradient(ellipse at top, #3a2818, #1d130c 75%);
  box-shadow: inset 0 0 18px rgb(0 0 0 / 0.6), 0 2px 4px rgb(40 20 8 / 0.4);
}
.tc-head { display: flex; align-items: center; gap: 0.5rem; margin-bottom: 0.6rem; }
.tc-head h3 { font-family: 'Almendra', 'Alegreya', Georgia, serif; font-size: 1.1rem; font-weight: 700; color: #f1dcb4; }
.tc-pts { margin-left: auto; font-family: 'Alegreya', Georgia, serif; font-size: 1.1rem; font-weight: 800; color: #e8c060; font-variant-numeric: tabular-nums; }
.tc-reset { color: #c8ac80; opacity: 0.7; }
.tc-reset:hover { opacity: 1; }
.tc-grid { position: relative; margin: 0 auto; }
.tc-talent { position: absolute; padding: 0; border-radius: 0.3rem; border: 2px solid #4a4038; background: #000; cursor: pointer; }
.tc-talent img { width: 100%; height: 100%; border-radius: 0.15rem; }
.tc-talent.is-locked img { filter: grayscale(1) brightness(0.5); }
.tc-talent.is-available, .tc-talent.is-partial { border-color: #3fc23f; box-shadow: 0 0 5px rgb(63 194 63 / 0.45); }
.tc-talent.is-maxed { border-color: #e8b740; box-shadow: 0 0 6px rgb(232 183 64 / 0.55); }
.tc-talent:hover { filter: brightness(1.15); }
.tc-talent:focus-visible { outline: 2px solid #f1dcb4; outline-offset: 2px; }
.tc-rank {
  position: absolute; right: -0.55rem; bottom: -0.55rem; padding: 0 0.25rem; border-radius: 0.2rem;
  font-size: 0.68rem; font-weight: 700; line-height: 1.2; color: #9a9a9a; background: #120c08; border: 1px solid #4a4038;
  font-variant-numeric: tabular-nums;
}
.is-available .tc-rank, .is-partial .tc-rank { color: #5ee05e; border-color: #3fc23f; }
.is-maxed .tc-rank { color: #f0c850; border-color: #e8b740; }
.is-locked .tc-rank { opacity: 0; }
/* Fleches de prerequis */
.tc-arrow { position: absolute; background: #5a5048; border-radius: 1px; }
.tc-arrow.is-on { background: #e8b740; }
.tc-arrow.is-down::after, .tc-arrow.is-right::after, .tc-arrow.is-left::after { content: ''; position: absolute; border: 6px solid transparent; }
.tc-arrow.is-down::after { left: -4px; bottom: -8px; border-top: 7px solid #5a5048; border-bottom: 0; }
.tc-arrow.is-right::after { top: -4px; right: -8px; border-left: 7px solid #5a5048; border-right: 0; }
.tc-arrow.is-left::after { top: -4px; left: -8px; border-right: 7px solid #5a5048; border-left: 0; }
.tc-arrow.is-on.is-down::after { border-top-color: #e8b740; }
.tc-arrow.is-on.is-right::after { border-left-color: #e8b740; }
.tc-arrow.is-on.is-left::after { border-right-color: #e8b740; }
.tc-foot { display: flex; flex-wrap: wrap; justify-content: center; gap: 0.3rem 1.4rem; margin-top: 0.6rem; font-size: 0.9rem; color: #5a3a1a; }
.tc-foot b { color: #3a1f0f; font-variant-numeric: tabular-nums; }
.tc-help { font-style: italic; color: #6a4426; }
/* Infobulle facon jeu */
.tc-tip {
  position: fixed; z-index: 100; width: 18rem; padding: 0.5rem 0.65rem; pointer-events: none;
  border: 1px solid #8a7a66; border-radius: 0.3rem; background: rgb(8 10 24 / 0.94); color: #fff;
  font-family: 'Alegreya', Georgia, serif; font-size: 0.85rem; line-height: 1.3; box-shadow: 0 4px 14px rgb(0 0 0 / 0.5);
}
.tc-tip.is-left { transform: translateX(-100%); }
.tc-tip-name { font-size: 1rem; font-weight: 700; }
.tc-tip-rank { color: #c8c8c8; }
.tc-tip-miss { color: #ff4040; }
.tc-tip-desc { margin-top: 0.25rem; color: #ffd100; white-space: pre-line; }
.tc-tip-next { margin-top: 0.4rem; color: #fff; }
.tc-tip-en { margin-top: 0.35rem; font-size: 0.75rem; font-style: italic; color: #9a9a9a; }
</style>
