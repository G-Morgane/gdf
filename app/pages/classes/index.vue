<script setup lang="ts">
/**
 * Coin des classes : panneau de bois devant la taverne, une carte parchemin par classe (on y arrive par la panoplie au mur).
 * Chaque classe montre ses spes (un clic ouvre la feuille de la spe en tiroir, SpecDrawer), le nombre de ressources partagees,
 * les joueurs de la guilde et l'avancement de leurs listes BiS.
 */
definePageMeta({ layout: false })
const { data: roster } = useFetch('/api/roster', { default: () => [] })
const { data: res } = useFetch('/api/class-resources', { default: () => ({ counts: [] as { className: string, specSlug: string | null, n: number }[] }) })
const showAlts = ref(false)

const count = (cls: string, spec: string | null) => res.value?.counts?.find(c => c.className === cls && c.specSlug === spec)?.n ?? 0
const classes = computed(() => Object.entries(GUIDE_CLASSES).map(([cls, g]) => {
  const players = (roster.value ?? []).filter(p => p.className === cls && (showAlts.value || p.isMain))
  const shared = count(cls, null)
  return {
    cls, slug: g.slug,
    specs: g.specs.map(s => ({ ...s, resources: count(cls, s.slug) + shared, players: players.filter(p => specSlugOf(cls, p.specName) === s.slug) })),
    unknown: players.filter(p => !specSlugOf(cls, p.specName)),
    bisTotal: players.reduce((t, p) => t + p.bisTotal, 0),
    bisObtained: players.reduce((t, p) => t + p.bisObtained, 0),
    players: players.length
  }
}))
const pct = (a: number, b: number) => b ? Math.round(100 * a / b) : 0

// Clic sur une spe : sa feuille s'ouvre en tiroir (?spe=<classe>/<spe>, le retour arriere la referme)
const route = useRoute()
const drawer = computed(() => String(route.query.spe ?? '').split('/'))
const closeDrawer = () => navigateTo({ query: { ...route.query, spe: undefined } }, { replace: true })
</script>

<template>
  <TavernScene class="classes-scene">
    <section class="cl-board">
      <img src="/classes/board-corner.webp?v=2" alt="" class="cl-corner">
      <div class="cl-inner">
        <header class="cl-header">
          <div>
            <h1 class="cl-title">Les classes</h1>
            <p class="cl-note">Guides, rotations, talents et macros par spécialisation.</p>
          </div>
          <label class="cl-toggle"><input v-model="showAlts" type="checkbox"> Compter les rerolls</label>
        </header>

        <div class="cl-grid">
          <section v-for="c in classes" :key="c.cls" class="cl-card" :style="{ backgroundImage: `url(/classes/cards/${c.slug}.webp)` }">
            <div class="cl-card-head">
              <h2>{{ CLASS_LABELS[c.cls] }}</h2>
              <div v-if="c.players" class="cl-bis">
                <span :title="c.unknown.length ? `Spé non renseignée : ${c.unknown.map(p => p.name).join(', ')}` : undefined">{{ c.players }} joueur{{ c.players > 1 ? 's' : '' }}</span>
                <template v-if="c.bisTotal">
                  <span class="cl-bis-bar" :title="`BiS obtenus par la classe : ${c.bisObtained} sur ${c.bisTotal}`"><span :style="{ width: `${pct(c.bisObtained, c.bisTotal)}%` }" /></span>
                  <span class="cl-bis-n">{{ c.bisObtained }}/{{ c.bisTotal }} BiS</span>
                </template>
              </div>
            </div>
            <ul class="cl-specs">
              <li v-for="s in c.specs" :key="s.slug">
                <NuxtLink :to="{ query: { ...route.query, spe: `${c.slug}/${s.slug}` } }" class="cl-spec">
                  <span class="cl-spec-name">{{ s.name }}</span>
                  <span class="cl-spec-meta">
                    <span v-if="s.resources" :title="`${s.resources} ressource(s)`"><UIcon name="i-game-icons-scroll-unfurled" class="size-3.5" /> {{ s.resources }}</span>
                    <span v-if="s.players.length" :title="s.players.map(p => p.name).join(', ')"><UIcon name="i-lucide-users" class="size-3.5" /> {{ s.players.length }}</span>
                  </span>
                  <UIcon name="i-lucide-chevron-right" class="cl-chev size-4" />
                </NuxtLink>
              </li>
            </ul>
          </section>
        </div>
      </div>
    </section>
    <SpecDrawer :class-slug="drawer[0] || null" :spec-slug="drawer[1] || null" @close="closeDrawer" />
  </TavernScene>
</template>

<style scoped>
.classes-scene :deep(.scene-panel) { width: min(100%, 74rem); }
/* Panneau de bois (public/classes/board.webp decoupe en neuf, tranche 80 px affichee a l'echelle 1/2) + banniere et lierre poses par-dessus a la meme echelle */
.cl-board {
  position: relative;
  display: flex;
  flex-direction: column;
  min-height: 0;
  max-height: 100%;
  border-style: solid;
  --bw: 40px;
  border-width: var(--bw);
  border-image: url('/classes/board.webp?v=2') 80 fill / var(--bw) stretch;
  filter: drop-shadow(0 10px 20px rgb(0 0 0 / 0.55));
}
.cl-corner { position: absolute; top: calc(var(--bw) * -1 - 11px); left: calc(var(--bw) * -1 - 1px); width: 192px; pointer-events: none; z-index: 1; }
.cl-inner { position: relative; z-index: 2; min-height: 0; overflow-y: auto; padding: 0.75rem 1rem 1rem 3.5rem; scrollbar-width: thin; scrollbar-color: rgb(240 200 140 / 0.4) transparent; }
.cl-header { display: flex; flex-wrap: wrap; align-items: flex-start; gap: 0.75rem; }
.cl-title { font-family: 'Alegreya', Georgia, serif; font-size: clamp(2rem, 4vw, 3.2rem); font-weight: 800; line-height: 1; color: #f4e4c4; text-shadow: 0 2px 4px rgb(0 0 0 / 0.6); }
.cl-note { margin-top: 0.35rem; padding-bottom: 0.5rem; font-family: 'Alegreya', Georgia, serif; font-style: italic; color: #e9d5b0; background: linear-gradient(#d8742a, #d8742a) left bottom / 4.5rem 2px no-repeat; }
.cl-toggle { display: inline-flex; align-items: center; gap: 0.5rem; margin-left: auto; margin-top: 0.4rem; font-family: 'Alegreya', Georgia, serif; font-size: 1rem; color: #f4e4c4; cursor: pointer; }
.cl-toggle input { width: 1.05rem; height: 1.05rem; accent-color: #b5652b; }
.cl-grid { display: grid; gap: 1rem 1.25rem; grid-template-columns: repeat(auto-fill, minmax(min(100%, 18rem), 1fr)); margin-top: 1.25rem; }
/* Carte parchemin : bandeau illustre en haut (~52 %), liste des spes sur le papier en bas */
.cl-card { aspect-ratio: 480 / 286; display: grid; grid-template-rows: 51% 1fr; background-size: 100% 100%; filter: drop-shadow(0 4px 6px rgb(0 0 0 / 0.45)); }
.cl-card-head { display: flex; flex-direction: column; justify-content: center; padding: 0.4rem 45% 0 7%; }
.cl-card-head h2 { font-family: 'Alegreya', Georgia, serif; font-size: clamp(1.35rem, 2.2vw, 1.75rem); font-weight: 800; line-height: 1.05; color: #2e1708; text-shadow: 0 1px 0 rgb(255 240 210 / 0.45); }
.cl-bis { display: flex; align-items: center; gap: 0.4rem; margin-top: 0.3rem; font-size: 0.72rem; color: #3a1f0f; white-space: nowrap; }
.cl-bis-bar { flex: 1; min-width: 2.5rem; height: 0.35rem; border-radius: 9999px; background: rgb(255 245 225 / 0.6); box-shadow: inset 0 0 0 1px rgb(58 31 15 / 0.35); overflow: hidden; }
.cl-bis-bar span { display: block; height: 100%; background: #5d8a2c; }
.cl-bis-n { font-variant-numeric: tabular-nums; }
.cl-specs { display: grid; align-content: center; padding: 0.15rem 6% 0.55rem 6.5%; }
.cl-specs li + li { border-top: 1px solid rgb(106 68 38 / 0.25); }
.cl-spec { display: flex; align-items: center; gap: 0.5rem; padding: 0.18rem 0.25rem; border-radius: 0.2rem; transition: background 0.15s; }
.cl-spec:hover { background: rgb(120 70 30 / 0.12); }
.cl-spec-name { font-family: 'Alegreya', Georgia, serif; font-size: 1.02rem; font-weight: 700; color: #3a1f0f; }
.cl-spec:hover .cl-spec-name { text-decoration: underline; }
.cl-spec-meta { display: flex; gap: 0.6rem; margin-left: auto; font-size: 0.78rem; color: #6a4426; font-variant-numeric: tabular-nums; }
.cl-spec-meta span { display: inline-flex; align-items: center; gap: 0.2rem; }
.cl-chev { color: #3a1f0f; }
@media (max-width: 640px) {
  .cl-board { --bw: 28px; }
  .cl-corner { top: calc(var(--bw) * -1 - 8px); width: 135px; }
  .cl-inner { padding: 0.5rem 0.25rem 0.5rem 1.5rem; }
}
</style>
