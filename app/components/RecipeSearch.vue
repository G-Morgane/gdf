<script setup lang="ts">
/**
 * Barre de recherche de l'atelier, avec suggestions pendant la frappe : metiers dont le nom correspond, puis recettes
 * (nom du jeu, francais ou anglais de Wowhead). Fleches haut / bas pour choisir, Entree pour ouvrir, Echap pour fermer.
 * Entree sans suggestion choisie : toutes les recettes trouvees (evenement search).
 */
type Recipe = {
  recipeName: string, nameEn?: string | null, professionName: string, itemId: number | null, icon: string | null,
  quality: number | null, crafters: Array<{ name: string, className: string | null }>
}
type Profession = { name: string, slug: string, artisans: unknown[], recipeCount: number }

const props = defineProps<{ professions: Profession[] }>()
const emit = defineEmits<{ recipe: [Recipe], profession: [Profession], search: [string] }>()
const model = defineModel<string>({ default: '' })

const open = ref(false)
const active = ref(-1)
const root = ref<HTMLElement | null>(null)
const input = ref<HTMLInputElement | null>(null)
const term = refDebounced(computed(() => model.value.trim()), 180)
const { data: found, status } = useFetch<Recipe[]>('/api/recipes', { query: { q: term }, default: () => [], watch: [term], server: false })

const norm = (s: string) => s.normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase()
const professionHits = computed(() => {
  const t = norm(model.value.trim())
  return t ? props.professions.filter(p => norm(p.name).includes(t)).slice(0, 3) : []
})
const recipeHits = computed(() => term.value.length >= 2 ? (found.value ?? []).slice(0, 7) : [])
type Option = { kind: 'profession', p: Profession } | { kind: 'recipe', r: Recipe }
const options = computed<Option[]>(() => [
  ...professionHits.value.map(p => ({ kind: 'profession' as const, p })),
  ...recipeHits.value.map(r => ({ kind: 'recipe' as const, r }))
])
const more = computed(() => Math.max(0, (found.value?.length ?? 0) - recipeHits.value.length))
const showPanel = computed(() => open.value && model.value.trim().length >= 1 && (options.value.length > 0 || term.value.length >= 2))
watch(options, () => { active.value = -1 })

function choose(o: Option) {
  open.value = false
  if (o.kind === 'profession') emit('profession', o.p)
  else emit('recipe', o.r)
  input.value?.blur()
}
function onKey(e: KeyboardEvent) {
  if (e.key === 'ArrowDown' || e.key === 'ArrowUp') {
    e.preventDefault()
    open.value = true
    const n = options.value.length
    if (n) active.value = e.key === 'ArrowDown' ? (active.value + 1) % n : (active.value - 1 + n) % n
  } else if (e.key === 'Enter') {
    e.preventDefault()
    const o = options.value[active.value]
    if (o) choose(o)
    else if (model.value.trim().length >= 2) { open.value = false; emit('search', model.value.trim()); input.value?.blur() }
  } else if (e.key === 'Escape' && open.value) {
    // Ferme les suggestions sans quitter la scene (TavernScene ignore Echap dans un champ)
    open.value = false
  }
}
onClickOutside(root, () => { open.value = false })

const ink = (q: number | null | undefined) => q && q > 1 ? `color-mix(in srgb, ${QUALITY_COLORS[q] ?? QUALITY_COLORS[4]} 62%, #2a160a)` : '#3a1f0f'
defineExpose({ focus: () => input.value?.focus() })
</script>

<template>
  <div ref="root" class="rs">
    <label class="rs-field">
      <UIcon name="i-game-icons-magnifying-glass" class="rs-glass" />
      <input
        ref="input" v-model="model" type="search" role="combobox" autocomplete="off"
        :aria-expanded="showPanel" aria-controls="rs-list" aria-autocomplete="list"
        :aria-activedescendant="active >= 0 ? `rs-opt-${active}` : undefined"
        placeholder="Chercher une recette ou un métier… (croisé, crusader, flacon, Alchimie)"
        aria-label="Chercher une recette ou un métier"
        @focus="open = true" @input="open = true" @keydown="onKey"
      >
      <kbd v-if="!model" class="rs-kbd">Entrée</kbd>
    </label>

    <div v-if="showPanel" id="rs-list" class="rs-panel" role="listbox">
      <template v-for="(o, i) in options" :key="o.kind === 'profession' ? `p-${o.p.slug}` : `r-${o.r.professionName}-${o.r.recipeName}`">
        <p v-if="o.kind === 'recipe' && (i === 0 || options[i - 1]!.kind === 'profession')" class="rs-group">Recettes</p>
        <p v-else-if="o.kind === 'profession' && i === 0" class="rs-group">Métiers</p>
        <button
          :id="`rs-opt-${i}`" type="button" role="option" class="rs-opt" :class="{ 'is-active': i === active }" :aria-selected="i === active"
          @mouseenter="active = i" @mousedown.prevent @click="choose(o)"
        >
          <template v-if="o.kind === 'profession'">
            <span class="rs-icon is-prof" :style="{ '--tint': professionDef(o.p.name).tint }"><UIcon :name="professionDef(o.p.name).icon" class="size-4" /></span>
            <span class="rs-main"><b>{{ o.p.name }}</b></span>
            <span class="rs-side">{{ o.p.recipeCount }} recette{{ o.p.recipeCount > 1 ? 's' : '' }} · {{ o.p.artisans.length }} artisan{{ o.p.artisans.length > 1 ? 's' : '' }}</span>
          </template>
          <template v-else>
            <span class="rs-icon" :style="{ '--q': QUALITY_COLORS[o.r.quality ?? 1] }">
              <img v-if="o.r.icon" :src="itemIconUrl(o.r.icon, 'small')" alt="">
              <UIcon v-else :name="professionDef(o.r.professionName).icon" class="size-3.5" />
            </span>
            <span class="rs-main">
              <b :style="{ color: ink(o.r.quality) }">{{ o.r.recipeName }}</b>
              <i v-if="o.r.nameEn && o.r.nameEn !== o.r.recipeName">{{ o.r.nameEn }}</i>
            </span>
            <span class="rs-side">{{ o.r.professionName }} · {{ o.r.crafters.map(c => c.name.split(' ')[0]).join(', ') }}</span>
          </template>
        </button>
      </template>
      <p v-if="term.length >= 2 && status !== 'pending' && !recipeHits.length" class="rs-empty">Personne dans la guilde ne connaît une recette de ce nom.</p>
      <button v-if="more" type="button" class="rs-more" @mousedown.prevent @click="open = false; emit('search', model.trim())">
        Voir les {{ found?.length }} recettes trouvées <UIcon name="i-lucide-arrow-right" class="size-3.5" />
      </button>
    </div>
  </div>
</template>

<style scoped>
.rs { position: relative; margin-top: 0.9rem; }
/* Champ bien visible : encadre comme une etiquette collee sur le parchemin */
.rs-field {
  display: flex; align-items: center; gap: 0.6rem;
  padding: 0.5rem 0.8rem;
  border: 2px solid rgb(106 68 38 / 0.5); border-radius: 0.6rem;
  background: rgb(255 248 230 / 0.55);
  box-shadow: inset 0 1px 3px rgb(90 55 25 / 0.2);
  transition: border-color 0.15s, background 0.15s;
}
.rs-field:focus-within { border-color: #8b2a22; background: rgb(255 250 238 / 0.8); }
.rs-glass { width: 1.4rem; height: 1.4rem; flex-shrink: 0; color: #8b2a22; }
.rs-field input { flex: 1; min-width: 0; background: transparent; border: 0; outline: 0; font-family: 'Alegreya', Georgia, serif; font-size: 1.1rem; font-weight: 700; color: #3a1f0f; }
.rs-field input::placeholder { color: rgb(106 74 42 / 0.75); font-style: italic; font-weight: 500; }
.rs-kbd { padding: 0 0.35rem; border: 1px solid rgb(106 68 38 / 0.35); border-radius: 0.25rem; font-size: 0.7rem; color: #6a4426; }

.rs-panel {
  position: absolute; z-index: 20; left: 0; right: 0; top: calc(100% + 0.3rem);
  max-height: min(26rem, 60vh); overflow-y: auto;
  padding: 0.3rem;
  border: 1px solid rgb(106 68 38 / 0.5); border-radius: 0.5rem;
  background: #f3e3c3;
  box-shadow: 0 10px 24px rgb(40 20 5 / 0.45);
}
.rs-group { padding: 0.3rem 0.5rem 0.1rem; font-family: 'Alegreya', Georgia, serif; font-size: 0.75rem; font-weight: 800; letter-spacing: 0.04em; text-transform: uppercase; color: #8a5a32; }
.rs-opt { display: flex; align-items: center; gap: 0.6rem; width: 100%; padding: 0.35rem 0.5rem; border-radius: 0.3rem; text-align: left; }
.rs-opt.is-active { background: rgb(120 70 30 / 0.16); }
.rs-icon { display: flex; flex-shrink: 0; align-items: center; justify-content: center; width: 1.6rem; height: 1.6rem; border: 2px solid var(--q, #6a4426); border-radius: 0.2rem; background: #1a1410; color: #e9d5b0; }
.rs-icon img { width: 100%; height: 100%; object-fit: cover; }
.rs-icon.is-prof { border: 0; border-radius: 9999px; color: #fbecd0; background: var(--tint); }
.rs-main { display: flex; flex-wrap: wrap; align-items: baseline; gap: 0 0.45rem; min-width: 0; font-family: 'Alegreya', Georgia, serif; font-size: 1rem; }
.rs-main i { font-size: 0.85rem; color: #7a5636; }
.rs-side { margin-left: auto; padding-left: 0.5rem; font-size: 0.78rem; color: #6a4426; text-align: right; white-space: nowrap; overflow: hidden; text-overflow: ellipsis; max-width: 45%; }
.rs-empty { padding: 0.5rem; font-style: italic; font-size: 0.9rem; color: #6a4426; }
.rs-more { display: flex; align-items: center; gap: 0.3rem; width: 100%; margin-top: 0.2rem; padding: 0.4rem 0.5rem; border-top: 1px solid rgb(106 68 38 / 0.25); font-family: 'Alegreya', Georgia, serif; font-weight: 700; color: #8b2a22; }
.rs-more:hover { text-decoration: underline; }
@media (max-width: 640px) { .rs-side { display: none; } .rs-kbd { display: none; } }
</style>
