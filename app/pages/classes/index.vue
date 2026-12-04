<script setup lang="ts">
/**
 * Coin des classes : parchemin devant la taverne (on y arrive par la panoplie au mur).
 * Chaque classe montre ses spes (liens vers la page classe x spe), le nombre de ressources partagees,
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
</script>

<template>
  <TavernScene class="classes-scene">
    <ParchmentSheet>
      <header class="flex flex-wrap items-center gap-3">
        <h1 class="cl-title">Les classes</h1>
        <label class="cl-toggle ml-auto"><input v-model="showAlts" type="checkbox"> Compter les rerolls</label>
      </header>
      <p class="cl-note mt-1">Guides, rotations, talents, macros et conseils, par spé. Chaque membre peut y ajouter ce qu'il connaît.</p>

      <div class="cl-grid">
        <section v-for="c in classes" :key="c.cls" class="cl-class" :style="{ '--class': CLASS_COLORS[c.cls], '--ink': classInk(CLASS_COLORS[c.cls] ?? '#6a4426', c.cls) }">
          <div class="cl-class-head">
            <h2>{{ CLASS_LABELS[c.cls] }}</h2>
            <span class="cl-count">{{ c.players }} joueur{{ c.players > 1 ? 's' : '' }}</span>
          </div>
          <div v-if="c.bisTotal" class="cl-bis" :title="`BiS obtenus par la classe : ${c.bisObtained} sur ${c.bisTotal}`">
            <span class="cl-bis-bar"><span :style="{ width: `${pct(c.bisObtained, c.bisTotal)}%` }" /></span>
            <span class="cl-bis-n">{{ c.bisObtained }}/{{ c.bisTotal }} BiS</span>
          </div>
          <ul class="cl-specs">
            <li v-for="s in c.specs" :key="s.slug">
              <NuxtLink :to="`/classes/${c.slug}/${s.slug}`" class="cl-spec">
                <span class="cl-spec-name">{{ s.name }}</span>
                <span class="cl-spec-meta">
                  <span v-if="s.resources" :title="`${s.resources} ressource(s)`"><UIcon name="i-game-icons-scroll-unfurled" class="size-3.5" /> {{ s.resources }}</span>
                  <span v-if="s.players.length" :title="s.players.map(p => p.name).join(', ')"><UIcon name="i-lucide-users" class="size-3.5" /> {{ s.players.length }}</span>
                </span>
              </NuxtLink>
            </li>
          </ul>
          <p v-if="c.unknown.length" class="cl-unknown">
            Spé non renseignée :
            <template v-for="(p, k) in c.unknown" :key="p.id"><template v-if="k">, </template><NuxtLink :to="`/roster/${p.name}`" class="hover:underline">{{ p.name }}</NuxtLink></template>
          </p>
        </section>
      </div>
    </ParchmentSheet>
  </TavernScene>
</template>

<style scoped>
.classes-scene :deep(.scene-panel) { width: min(100%, 64rem); }
.cl-title { font-family: 'Alegreya', Georgia, serif; font-size: clamp(1.6rem, 3vw, 2.3rem); font-style: italic; font-weight: 800; line-height: 1; color: #5a1d0e; text-shadow: none; }
.cl-note { font-size: 0.85rem; font-style: italic; color: #6a4426; }
.cl-toggle { display: inline-flex; align-items: center; gap: 0.4rem; font-family: 'Alegreya', Georgia, serif; font-size: 0.9rem; font-weight: 700; color: #5a3a1a; cursor: pointer; }
.cl-toggle input { accent-color: #6b3424; }
.cl-grid { display: grid; gap: 1rem 1.5rem; grid-template-columns: repeat(auto-fill, minmax(17rem, 1fr)); margin-top: 1rem; }
.cl-class { padding-top: 0.4rem; border-top: 3px solid color-mix(in srgb, var(--class) 70%, #5a3a1a); }
.cl-class-head { display: flex; align-items: baseline; gap: 0.5rem; }
/* Nom de classe a l'encre teintee de sa couleur, comme les noms de la feuille de raid */
.cl-class-head h2 { font-family: 'Almendra', 'Alegreya', Georgia, serif; font-size: 1.35rem; font-weight: 700; color: var(--ink); }
.cl-count { margin-left: auto; font-size: 0.8rem; font-style: italic; color: #6a4426; }
.cl-bis { display: flex; align-items: center; gap: 0.5rem; margin: 0.15rem 0 0.3rem; }
.cl-bis-bar { flex: 1; height: 0.3rem; border-radius: 9999px; background: rgb(106 68 38 / 0.2); overflow: hidden; }
.cl-bis-bar span { display: block; height: 100%; background: color-mix(in srgb, var(--class) 50%, #6b3424); }
.cl-bis-n { font-size: 0.75rem; color: #6a4426; font-variant-numeric: tabular-nums; }
.cl-specs { display: grid; gap: 0.1rem; }
.cl-spec { display: flex; align-items: center; gap: 0.5rem; padding: 0.3rem 0.4rem; border-radius: 0.25rem; transition: background 0.15s; }
.cl-spec:hover { background: rgb(120 70 30 / 0.12); }
.cl-spec-name { font-family: 'Alegreya', Georgia, serif; font-size: 1.05rem; font-weight: 700; color: #3a1f0f; }
.cl-spec:hover .cl-spec-name { text-decoration: underline; }
.cl-spec-meta { display: flex; gap: 0.6rem; margin-left: auto; font-size: 0.8rem; color: #6a4426; font-variant-numeric: tabular-nums; }
.cl-spec-meta span { display: inline-flex; align-items: center; gap: 0.2rem; }
.cl-unknown { margin-top: 0.2rem; font-size: 0.8rem; font-style: italic; color: #6a4426; }
</style>
