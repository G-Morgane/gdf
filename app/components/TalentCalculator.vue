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
/** Icone de chaque arbre (icones du jeu), en tete et en filigrane derriere les talents */
const SPEC_ICONS: Record<string, string> = {
  'WARRIOR/arms': 'ability_warrior_savageblow', 'WARRIOR/fury': 'ability_warrior_innerrage', 'WARRIOR/protection': 'ability_warrior_defensivestance',
  'PALADIN/holy': 'spell_holy_holybolt', 'PALADIN/protection': 'spell_holy_devotionaura', 'PALADIN/retribution': 'spell_holy_auraoflight',
  'HUNTER/beast-mastery': 'ability_hunter_beasttaming', 'HUNTER/marksmanship': 'ability_marksmanship', 'HUNTER/survival': 'ability_hunter_swiftstrike',
  'ROGUE/assassination': 'ability_rogue_eviscerate', 'ROGUE/combat': 'ability_backstab', 'ROGUE/subtlety': 'ability_stealth',
  'PRIEST/discipline': 'spell_holy_wordfortitude', 'PRIEST/holy': 'spell_holy_holybolt', 'PRIEST/shadow': 'spell_shadow_shadowwordpain',
  'SHAMAN/elemental': 'spell_nature_lightning', 'SHAMAN/enhancement': 'spell_nature_lightningshield', 'SHAMAN/restoration': 'spell_nature_magicimmunity',
  'MAGE/arcane': 'spell_holy_magicalsentry', 'MAGE/fire': 'spell_fire_firebolt02', 'MAGE/frost': 'spell_frost_frostbolt02',
  'WARLOCK/affliction': 'spell_shadow_deathcoil', 'WARLOCK/demonology': 'spell_shadow_metamorphosis', 'WARLOCK/destruction': 'spell_shadow_rainoffire',
  'DRUID/balance': 'spell_nature_starfall', 'DRUID/feral': 'ability_racial_bearform', 'DRUID/restoration': 'spell_nature_healingtouch'
}
const specIcon = (slug: string) => SPEC_ICONS[`${props.className}/${slug}`]
/** Fonds peints des arbres (public/classes/talents/<classe>-<spe>.webp), ajoutes spe par spe */
const TREE_ART = new Set([
  'WARRIOR/arms', 'WARRIOR/fury', 'WARRIOR/protection',
  'PALADIN/holy', 'PALADIN/protection', 'PALADIN/retribution',
  'HUNTER/beast-mastery', 'HUNTER/marksmanship', 'HUNTER/survival',
  'ROGUE/assassination', 'ROGUE/combat', 'ROGUE/subtlety',
  'PRIEST/discipline', 'PRIEST/holy', 'PRIEST/shadow',
  'SHAMAN/elemental', 'SHAMAN/enhancement', 'SHAMAN/restoration',
  'MAGE/arcane', 'MAGE/fire', 'MAGE/frost',
  'WARLOCK/affliction', 'WARLOCK/demonology', 'WARLOCK/destruction',
  'DRUID/balance', 'DRUID/feral', 'DRUID/restoration'
])
const treeArt = (slug: string) => TREE_ART.has(`${props.className}/${slug}`) ? `/classes/talents/${GUIDE_CLASSES[props.className]?.slug}-${slug}.webp` : null
/** Paliers debloques d'un arbre : 5 points par palier */
const unlockedRows = (tree: TalentTree) => Math.floor(treePoints(tree, points.value) / POINTS_PER_ROW) + 1
const classColor = computed(() => CLASS_COLORS[props.className] ?? '#c8a060')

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
  <div class="tc" :style="{ '--cls': classColor }">
    <div class="tc-trees">
      <section
        v-for="tree in trees" :key="tree.id" class="tc-tree"
        :class="{ 'is-main': treePoints(tree, points) && treePoints(tree, points) === Math.max(...trees.map(x => treePoints(x, points))), 'has-art': treeArt(tree.specSlug) }"
        :style="treeArt(tree.specSlug) ? { '--art': `url(${treeArt(tree.specSlug)})` } : specIcon(tree.specSlug) ? { '--wm': `url(${itemIconUrl(specIcon(tree.specSlug)!)})` } : undefined"
      >
        <header class="tc-head">
          <img v-if="specIcon(tree.specSlug)" :src="itemIconUrl(specIcon(tree.specSlug)!, 'medium')" alt="" class="tc-spec-icon">
          <h3>{{ specName(tree.specSlug) }}</h3>
          <span class="tc-pts">{{ treePoints(tree, points) }}</span>
          <button v-if="!readonly && treePoints(tree, points)" type="button" class="tc-reset" title="Vider cet arbre" @click="resetTree(tree)">
            <UIcon name="i-lucide-rotate-ccw" class="size-3.5" />
          </button>
        </header>
        <div class="tc-grid" :style="{ width: `${4 * STEP - GAP}px`, height: `${rowsOf(tree) * STEP - GAP}px` }">
          <!-- Paliers : bande claire pour ceux qui sont debloques, points requis dans la marge -->
          <span
            v-for="r in rowsOf(tree)" :key="`r${r}`" class="tc-row" :class="{ 'is-open': r <= unlockedRows(tree) }"
            :style="{ top: `${(r - 1) * STEP - GAP / 2}px`, height: `${STEP}px` }"
          ><i>{{ (r - 1) * POINTS_PER_ROW }}</i></span>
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
      <span class="tc-chip"><UIcon name="i-game-icons-skills" class="size-4" /> <b>{{ trees.map(t => treePoints(t, points)).join(' / ') }}</b></span>
      <span class="tc-chip">Points : <b>{{ total }}</b> / {{ MAX_TALENT_POINTS }}</span>
      <span class="tc-chip">Niveau requis : <b>{{ total ? total + 9 : 10 }}</b></span>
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
.tc-trees { display: flex; flex-wrap: wrap; justify-content: center; gap: 0.9rem; }
/* Arbre peint sur le parchemin : lavis d'encre sepia, cadre trace a la plume, icone de la spe en filigrane */
.tc-tree {
  position: relative; isolation: isolate;
  padding: 0.55rem 1.4rem 1rem 1.6rem; border-radius: 0.6rem;
  border: 1.5px solid rgb(106 68 38 / 0.45);
  background:
    radial-gradient(ellipse 85% 55% at 50% 0%, color-mix(in srgb, var(--cls) 14%, transparent), transparent 70%),
    radial-gradient(ellipse at 50% 45%, rgb(120 78 38 / 0.16), rgb(90 55 25 / 0.06) 75%);
  box-shadow: inset 0 0 0 4px rgb(241 220 180 / 0.35), inset 0 0 0 5px rgb(106 68 38 / 0.2), inset 0 0 22px rgb(90 50 20 / 0.18);
  transition: box-shadow 0.25s, border-color 0.25s;
}
.tc-tree::before {
  content: ''; position: absolute; inset: 18% 12% 12%; z-index: -1; border-radius: 50%;
  background: var(--wm) center / cover no-repeat; opacity: 0.13; filter: grayscale(1) sepia(1) contrast(1.2); mix-blend-mode: multiply;
  mask-image: radial-gradient(circle, #000 30%, transparent 68%);
}
.tc-tree.is-main { border-color: color-mix(in srgb, var(--cls) 55%, #6b3424); box-shadow: inset 0 0 0 4px rgb(241 220 180 / 0.35), inset 0 0 0 5px color-mix(in srgb, var(--cls) 35%, transparent), inset 0 0 22px rgb(90 50 20 / 0.22); }
.tc-head { display: flex; align-items: center; gap: 0.5rem; margin: 0 -0.6rem 0.75rem -0.8rem; padding-bottom: 0.4rem; border-bottom: 1px solid rgb(106 68 38 / 0.3); }
.tc-spec-icon { width: 1.7rem; height: 1.7rem; border-radius: 50%; border: 2px solid #6b4a2a; box-shadow: 0 1px 2px rgb(60 30 10 / 0.5); }
.tc-head h3 { font-family: 'Almendra', 'Alegreya', Georgia, serif; font-size: 1.2rem; font-weight: 700; color: #3a1f0f; }
.tc-pts {
  margin-left: auto; min-width: 1.9rem; padding: 0 0.4rem; border-radius: 9999px; text-align: center;
  font-family: 'Alegreya', Georgia, serif; font-size: 1.05rem; font-weight: 800; color: #f1dcb4;
  background: #6b3424; box-shadow: 0 1px 2px rgb(60 30 10 / 0.4); font-variant-numeric: tabular-nums;
}
.tc-reset { color: #6a4426; opacity: 0.7; }
.tc-reset:hover { opacity: 1; color: #8b2a22; }
.tc-grid { position: relative; margin: 0 auto; }
/* Paliers : les rangees debloquees prennent un lavis plus soutenu, points requis dans la marge gauche */
.tc-row { position: absolute; left: -1.25rem; right: -0.7rem; border-radius: 0.3rem; pointer-events: none; transition: background 0.25s; }
.tc-row.is-open { background: linear-gradient(90deg, rgb(139 90 40 / 0.1), rgb(139 90 40 / 0.03)); }
.tc-row i { position: absolute; left: 0.1rem; top: 50%; transform: translateY(-50%); font-family: 'Alegreya', Georgia, serif; font-size: 0.62rem; font-style: normal; font-weight: 700; color: rgb(106 68 38 / 0.45); }
.tc-row.is-open i { color: #8b2a22; }
.tc-talent {
  position: absolute; z-index: 1; padding: 0; border-radius: 0.35rem; border: 2px solid #6b4a2a; background: #2a1a0e; cursor: pointer;
  box-shadow: 0 1px 3px rgb(60 30 10 / 0.45); transition: transform 0.12s, box-shadow 0.2s, border-color 0.2s, opacity 0.2s;
}
.tc-talent img { width: 100%; height: 100%; border-radius: 0.2rem; }
.tc-talent::after { content: ''; position: absolute; inset: 0; border-radius: 0.2rem; box-shadow: inset 0 0 0 1px rgb(255 240 210 / 0.15), inset 0 0 6px rgb(0 0 0 / 0.5); pointer-events: none; }
/* Talent verrouille : estompe dans le papier, comme une gravure */
.tc-talent.is-locked { border-color: rgb(106 68 38 / 0.45); background: transparent; box-shadow: none; opacity: 0.6; }
.tc-talent.is-locked img { filter: grayscale(1) sepia(0.6) contrast(0.85) brightness(1.05); mix-blend-mode: multiply; }
.tc-talent.is-available { border-color: #4f8f2f; box-shadow: 0 0 0 1px rgb(79 143 47 / 0.35), 0 1px 3px rgb(60 30 10 / 0.45); }
.tc-talent.is-partial { border-color: #3f8a22; box-shadow: 0 0 6px rgb(63 138 34 / 0.55), 0 1px 3px rgb(60 30 10 / 0.45); }
.tc-talent.is-maxed { border-color: #b8862e; box-shadow: 0 0 0 1px #e8c060, 0 0 8px rgb(184 134 46 / 0.6), 0 1px 3px rgb(60 30 10 / 0.45); }
.tc-talent:not(.is-locked):hover { transform: translateY(-1px) scale(1.06); filter: brightness(1.1); }
.tc-talent:focus-visible { outline: 2px solid #8b2a22; outline-offset: 2px; }
.tc-rank {
  position: absolute; z-index: 1; right: -0.6rem; bottom: -0.6rem; padding: 0 0.3rem; border-radius: 0.3rem;
  font-family: 'Alegreya', Georgia, serif; font-size: 0.7rem; font-weight: 800; line-height: 1.25; color: #6a4426;
  background: #f1e2c2; border: 1px solid rgb(106 68 38 / 0.5); box-shadow: 0 1px 2px rgb(60 30 10 / 0.35); font-variant-numeric: tabular-nums;
}
.is-available .tc-rank, .is-partial .tc-rank { color: #2f6a16; border-color: #4f8f2f; }
.is-maxed .tc-rank { color: #f1dcb4; background: #8b5a1a; border-color: #6b4a1a; }
.is-locked .tc-rank { opacity: 0; }
/* Fleches de prerequis : trait d'encre, dore une fois le prerequis rempli */
.tc-arrow { position: absolute; background: rgb(106 68 38 / 0.4); border-radius: 2px; }
.tc-arrow.is-on { background: linear-gradient(90deg, #8b5a1a, #c8962e, #8b5a1a); }
.tc-arrow.is-down::after, .tc-arrow.is-right::after, .tc-arrow.is-left::after { content: ''; position: absolute; border: 6px solid transparent; }
.tc-arrow.is-down::after { left: -4px; bottom: -8px; border-top: 7px solid rgb(106 68 38 / 0.4); border-bottom: 0; }
.tc-arrow.is-right::after { top: -4px; right: -8px; border-left: 7px solid rgb(106 68 38 / 0.4); border-right: 0; }
.tc-arrow.is-left::after { top: -4px; left: -8px; border-right: 7px solid rgb(106 68 38 / 0.4); border-left: 0; }
.tc-arrow.is-on.is-down::after { border-top-color: #b8862e; }
.tc-arrow.is-on.is-right::after { border-left-color: #b8862e; }
.tc-arrow.is-on.is-left::after { border-right-color: #b8862e; }
.tc-foot { display: flex; flex-wrap: wrap; justify-content: center; align-items: center; gap: 0.4rem 0.6rem; margin-top: 0.7rem; font-size: 0.9rem; color: #5a3a1a; }
.tc-chip { display: inline-flex; align-items: center; gap: 0.3rem; padding: 0.1rem 0.6rem; border-radius: 9999px; border: 1px solid rgb(106 68 38 / 0.35); background: rgb(120 80 40 / 0.08); }
.tc-foot b { color: #3a1f0f; font-variant-numeric: tabular-nums; }
.tc-help { width: 100%; text-align: center; font-size: 0.8rem; font-style: italic; color: #6a4426; }
/* Arbre avec fond peint : la peinture remplit le cadre, ses bords se fondent dans le parchemin, textes clairs */
.tc-tree.has-art { background: var(--art) center / cover no-repeat; border-color: rgb(74 46 22 / 0.7); }
.tc-tree.has-art::before { inset: 0; border-radius: inherit; background: linear-gradient(rgb(20 12 6 / 0.35), rgb(20 12 6 / 0.05) 30%, rgb(20 12 6 / 0.2)); opacity: 1; filter: none; mix-blend-mode: normal; mask-image: none; }
.tc-tree.has-art::after { content: ''; position: absolute; inset: 0; z-index: -1; border-radius: inherit; pointer-events: none; box-shadow: inset 0 0 14px 4px rgb(214 184 136 / 0.55), inset 0 0 0 1px rgb(241 220 180 / 0.35); }
.has-art .tc-head { border-bottom-color: rgb(241 220 180 / 0.3); }
.has-art .tc-head h3 { color: #f6e6c4; text-shadow: 0 1px 3px rgb(0 0 0 / 0.8); }
.has-art .tc-spec-icon { border-color: #d8b878; }
.has-art .tc-reset { color: #f1dcb4; }
.has-art .tc-row.is-open { background: linear-gradient(90deg, rgb(241 220 180 / 0.14), rgb(241 220 180 / 0.03)); }
.has-art .tc-row i { color: rgb(241 220 180 / 0.45); }
.has-art .tc-row.is-open i { color: #f3d27a; text-shadow: 0 1px 2px #000; }
.has-art .tc-talent.is-locked { opacity: 0.8; border-color: rgb(30 20 12 / 0.7); background: #1a120b; box-shadow: 0 1px 3px rgb(0 0 0 / 0.5); }
.has-art .tc-talent.is-locked img { filter: grayscale(1) brightness(0.55); mix-blend-mode: normal; }
.has-art .tc-arrow { background: rgb(241 220 180 / 0.35); }
.has-art .tc-arrow.is-down::after { border-top-color: rgb(241 220 180 / 0.35); }
.has-art .tc-arrow.is-right::after { border-left-color: rgb(241 220 180 / 0.35); }
.has-art .tc-arrow.is-left::after { border-right-color: rgb(241 220 180 / 0.35); }
.has-art .tc-arrow.is-on { background: linear-gradient(90deg, #b8862e, #f3d27a, #b8862e); }
.has-art .tc-arrow.is-on.is-down::after { border-top-color: #e0b04a; }
.has-art .tc-arrow.is-on.is-right::after { border-left-color: #e0b04a; }
.has-art .tc-arrow.is-on.is-left::after { border-right-color: #e0b04a; }
/* Petit ecran : l'arbre (grille en pixels) est reduit pour tenir dans le parchemin */
@media (max-width: 560px) { .tc-tree { zoom: 0.8; } }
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
