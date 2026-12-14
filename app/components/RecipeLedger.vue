<script setup lang="ts">
/**
 * Livre de recettes sur le parchemin : une ligne par recette, avec l'objet fabrique (ou l'effet d'un enchantement),
 * son nom anglais, les composants, les artisans de la guilde et un bouton pour passer commande.
 * Une recette que personne n'a (known=false) est palie, avec le niveau requis et ou l'apprendre (si Wowhead le sait), sans bouton.
 */
type Reagent = { itemId: number, name: string, nameEn?: string, count: number }
type Recipe = {
  recipeName: string, nameEn?: string | null, professionName: string, recipeId?: number | null, itemId: number | null,
  icon: string | null, quality: number | null, reagents?: Reagent[], effect?: string | null, crafters: Array<{ name: string, className: string | null }>
  known?: boolean, learnedAt?: number | null, sources?: number[] | null
}
defineProps<{ recipes: Recipe[], showProfession?: boolean, highlight?: string | null }>()
const emit = defineEmits<{ order: [Recipe] }>()

// Commun ou inconnu : encre sombre (le blanc du jeu ne se lit pas sur le parchemin)
const ink = (q: number | null | undefined) => q && q > 1 ? `color-mix(in srgb, ${QUALITY_COLORS[q] ?? QUALITY_COLORS[4]} 62%, #2a160a)` : '#3a1f0f'
const wowheadLink = (r: Recipe) => r.itemId
  ? `https://www.wowhead.com/classic/fr/item=${r.itemId}`
  : r.recipeId ? `https://www.wowhead.com/classic/fr/spell=${r.recipeId}` : null
const sameName = (r: Recipe) => !r.nameEn || r.nameEn.toLowerCase() === r.recipeName.toLowerCase()
</script>

<template>
  <ul class="rl">
    <li v-for="r in recipes" :key="r.professionName + r.recipeName" class="rl-row" :class="{ 'is-highlight': highlight === r.recipeName, 'is-missing': r.known === false }" :data-recipe="r.recipeName">
      <a :href="wowheadLink(r) ?? undefined" target="_blank" rel="noopener" class="rl-icon" :style="{ '--q': QUALITY_COLORS[r.quality ?? 1] }" :aria-label="`${r.recipeName} sur Wowhead`">
        <img v-if="r.icon" :src="itemIconUrl(r.icon, 'medium')" alt="" loading="lazy" draggable="false">
        <ProfessionIcon v-else :name="r.professionName" class="size-7" />
      </a>
      <div class="min-w-0 flex-1">
        <p class="rl-name">
          <span :style="{ color: ink(r.quality) }">{{ r.recipeName }}</span>
          <small v-if="!sameName(r)" class="rl-en" lang="en">{{ r.nameEn }}</small>
          <small v-if="showProfession" class="rl-prof">· {{ r.professionName }}</small>
        </p>
        <p v-if="r.effect" class="rl-effect">{{ r.effect }}</p>
        <p v-if="r.reagents?.length" class="rl-reagents">
          <span v-for="g in r.reagents" :key="g.itemId" class="rl-reagent" :title="g.nameEn">
            <b>{{ g.count }}</b> {{ g.name }}
          </span>
        </p>
        <p v-if="r.known === false" class="rl-missing">
          Personne dans la guilde<template v-if="r.learnedAt"> · niveau {{ r.learnedAt }}</template>
          <template v-if="recipeSourceLabel(r.sources)"> · {{ recipeSourceLabel(r.sources) }}</template>
        </p>
        <p v-else class="rl-crafters">
          <span v-if="r.learnedAt" class="rl-level">{{ r.learnedAt }}</span>
          <template v-for="(c, k) in r.crafters" :key="c.name"><template v-if="k">, </template><NuxtLink :to="`/roster/${c.name}`" class="rl-crafter" :style="{ '--class': CLASS_COLORS[c.className ?? ''] ?? '#6a4426' }">{{ c.name }}</NuxtLink></template>
        </p>
      </div>
      <button v-if="r.known !== false" type="button" class="rl-btn" @click="emit('order', r)">Commander</button>
    </li>
  </ul>
</template>

<style scoped>
.rl { display: grid; margin-top: 0.3rem; }
.rl-row { display: flex; align-items: flex-start; gap: 0.7rem; padding: 0.5rem 0.3rem; border-bottom: 1px solid rgb(106 68 38 / 0.22); }
/* Recette choisie dans les suggestions : surlignee, comme passee au crayon */
.rl-row.is-highlight { border-radius: 0.3rem; background: rgb(224 169 42 / 0.22); box-shadow: inset 3px 0 0 #b5652b; animation: rl-flash 1.6s ease-out; }
@keyframes rl-flash { from { background: rgb(224 169 42 / 0.55); } }
@media (prefers-reduced-motion: reduce) { .rl-row.is-highlight { animation: none; } }
.rl-icon {
  display: flex; flex-shrink: 0; align-items: center; justify-content: center;
  width: 2.2rem; height: 2.2rem; margin-top: 0.1rem;
  border: 2px solid var(--q); border-radius: 0.25rem;
  background: #1a1410; color: #e9d5b0;
  box-shadow: 0 1px 3px rgb(60 30 10 / 0.45);
  transition: transform 0.12s;
}
.rl-icon:hover { transform: translateY(-1px); }
.rl-icon img { width: 100%; height: 100%; border-radius: 1px; object-fit: cover; filter: url(#gouache) saturate(1.15) contrast(0.92) brightness(1.04) sepia(0.08); }
.rl-name { font-family: 'Alegreya', Georgia, serif; font-size: 1.02rem; font-weight: 800; line-height: 1.2; }
.rl-en { margin-left: 0.4rem; font-weight: 500; font-style: italic; color: #7a5636; }
.rl-prof { margin-left: 0.3rem; font-weight: 500; color: #6a4426; }
.rl-effect { font-size: 0.82rem; font-style: italic; color: #4a2a14; }
.rl-reagents { display: flex; flex-wrap: wrap; gap: 0.15rem 0.4rem; margin-top: 0.15rem; font-size: 0.82rem; color: #4a2a14; }
.rl-reagent { padding: 0 0.35rem; border-radius: 0.25rem; background: rgb(120 80 40 / 0.1); }
.rl-reagent b { color: #8b2a22; font-variant-numeric: tabular-nums; }
.rl-crafters { margin-top: 0.1rem; font-size: 0.88rem; }
.rl-level { margin-right: 0.4rem; padding: 0 0.3rem; border-radius: 0.2rem; font-size: 0.72rem; font-weight: 700; color: #6a4426; background: rgb(120 80 40 / 0.12); font-variant-numeric: tabular-nums; }
/* Recette que personne n'a : encre passee, icone delavee */
.rl-row.is-missing .rl-icon { filter: grayscale(0.8) opacity(0.6); }
.rl-row.is-missing .rl-name > span:first-child { opacity: 0.62; }
.rl-missing { margin-top: 0.1rem; font-size: 0.82rem; font-style: italic; color: #8b2a22; }
.rl-crafter { font-family: 'Almendra', 'Alegreya', Georgia, serif; font-weight: 700; color: color-mix(in srgb, var(--class) 55%, #2a1206); }
.rl-crafter:hover { text-decoration: underline; }
.rl-btn {
  flex-shrink: 0; padding: 0.2rem 0.6rem;
  border: 1px solid rgb(106 68 38 / 0.4); border-radius: 0.375rem;
  font-family: 'Alegreya', Georgia, serif; font-size: 0.85rem; font-weight: 700; color: #3a1f0f;
  background: rgb(120 80 40 / 0.1);
}
.rl-btn:hover { background: rgb(120 80 40 / 0.2); }
@media (max-width: 640px) { .rl-btn { display: none; } }
</style>
