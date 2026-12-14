<script setup lang="ts">
/**
 * Tiroir d'une spe, ouvert depuis le coin des classes (?spe=<classe>/<spe> dans l'adresse) :
 * une feuille de parchemin qu'on amene devant les yeux (elle monte d'en bas, penchee, puis se pose a plat).
 * Onglets Apercu (guides, partages des membres), Talents, Rotation ; a droite, la spe en bref et la page complete.
 * Echap, la croix ou un clic sur le fond la reposent.
 */
type Resource = { id: number, specSlug: string | null, category: string, title: string, url: string | null, pinned: boolean }
const props = defineProps<{ classSlug: string | null, specSlug: string | null }>()
const emit = defineEmits<{ close: [] }>()

const page = computed(() => props.classSlug && props.specSlug ? guidePage(props.classSlug, props.specSlug) : null)
const open = computed(() => !!page.value)
const color = computed(() => CLASS_COLORS[page.value?.className ?? ''] ?? '#6a4426')
const specs = computed(() => page.value ? GUIDE_CLASSES[page.value.className]!.specs : [])
const sources = computed(() => page.value ? guideSources(page.value.classSlug, page.value.specSlug) : [])

const tabs = [
  { key: 'apercu', label: 'Aperçu' },
  { key: 'talents', label: 'Talents' },
  { key: 'rotation', label: 'Rotation' }
] as const
type Tab = typeof tabs[number]['key']
const tab = ref<Tab>('apercu')

// Chargement seulement a l'ouverture (et a chaque changement de spe)
const { data: classData, execute: loadClass } = useFetch<ClassData>(() => `/api/class-data/${props.classSlug}`, {
  key: computed(() => `class-data-${props.classSlug}`), immediate: false, watch: false
})
const { data: res, execute: loadRes } = useFetch<{ resources: Resource[] }>('/api/class-resources', {
  query: computed(() => ({ classe: props.classSlug, spe: props.specSlug })), immediate: false, watch: false
})
const { data: roster } = useFetch('/api/roster', { default: () => [] })
watch(page, (p, old) => {
  if (!p) return
  if (p.classSlug !== old?.classSlug) { tab.value = 'apercu'; loadClass() }
  loadRes()
}, { immediate: true })

const resources = computed(() => res.value?.resources ?? [])
const topResources = computed(() => [...resources.value].sort((a, b) => Number(b.pinned) - Number(a.pinned)).slice(0, 6))
const players = computed(() => page.value
  ? (roster.value ?? []).filter(p => p.className === page.value!.className && specSlugOf(p.className, p.specName) === page.value!.specSlug)
      .sort((a, b) => Number(b.isMain) - Number(a.isMain) || a.name.localeCompare(b.name))
  : [])
const host = (u: string) => { try { return new URL(u).hostname.replace(/^www\./, '') } catch { return '' } }

// Focus sur la feuille : Echap la ferme (et la scene de la taverne ignore les touches venues d'un role="dialog")
const sheet = ref<HTMLElement>()
watch(open, (o) => { if (o) nextTick(() => sheet.value?.focus({ preventScroll: true })) })
</script>

<template>
  <Teleport to="body">
    <Transition name="sd">
      <div v-if="page" class="sd-backdrop" @click.self="emit('close')">
        <article
          ref="sheet" class="sd-sheet" role="dialog" aria-modal="true" :aria-label="`${page.specName}, ${CLASS_LABELS[page.className]}`" tabindex="-1"
          :style="{ '--class': color, '--ink': classInk(color, page.className) }"
          @keydown.esc.stop="emit('close')"
        >
          <button type="button" class="sd-close" title="Reposer la feuille (Échap)" @click="emit('close')">
            <UIcon name="i-lucide-x" class="size-5" />
          </button>

          <header class="sd-head">
            <div class="sd-emblem" :style="{ backgroundImage: `url(/classes/cards/${page.classSlug}.webp)` }" />
            <div class="sd-heading">
              <h2 class="sd-class">{{ CLASS_LABELS[page.className] }}</h2>
              <div class="sd-specs">
                <template v-for="(s, k) in specs" :key="s.slug">
                  <span v-if="k" class="sd-dot">·</span>
                  <NuxtLink :to="{ query: { spe: `${page.classSlug}/${s.slug}` } }" replace class="sd-spec" :class="{ 'is-on': s.slug === page.specSlug }">{{ s.name }}</NuxtLink>
                </template>
              </div>
            </div>
            <nav class="sd-tabs">
              <button v-for="t in tabs" :key="t.key" type="button" class="sd-tab" :class="{ 'is-on': tab === t.key }" @click="tab = t.key">{{ t.label }}</button>
            </nav>
          </header>

          <div class="sd-body" :class="{ 'is-wide': tab !== 'apercu' }">
            <div class="sd-main">
              <template v-if="tab === 'apercu'">
                <div class="sp-subtitle"><UIcon name="i-game-icons-open-book" class="size-5 shrink-0 text-[#6b3424]" /><h2>Les guides de référence</h2><span class="sp-rule" /></div>
                <div class="sp-sources">
                  <section v-for="src in sources" :key="src.site" class="sp-source">
                    <h3>{{ src.site }} <span class="sp-lang" :title="src.lang === 'FR' ? 'En français' : 'En anglais'">{{ src.lang }}</span></h3>
                    <ul>
                      <li v-for="l in src.links" :key="l.url">
                        <a :href="l.url" target="_blank" rel="noopener" :title="`Ouvre ${src.site} dans un nouvel onglet`">{{ l.label }}<UIcon name="i-lucide-external-link" class="size-3 opacity-60" /></a>
                      </li>
                    </ul>
                  </section>
                </div>

                <div class="sp-subtitle"><UIcon name="i-game-icons-scroll-unfurled" class="size-5 shrink-0 text-[#6b3424]" /><h2>Partagé par les membres</h2><span class="sp-rule" /></div>
                <ul v-if="topResources.length" class="sp-list">
                  <li v-for="r in topResources" :key="r.id" class="sp-item">
                    <p class="sp-item-title">
                      <UIcon v-if="r.pinned" name="i-game-icons-pin" class="mr-1 size-4 align-[-2px] text-[#8b2a22]" />
                      <UIcon v-else :name="RESOURCE_CATEGORIES[r.category as ResourceCategory]?.icon ?? 'i-game-icons-scroll-unfurled'" class="mr-1 size-4 align-[-2px] text-[#6b3424]" />
                      <a v-if="r.url" :href="r.url" target="_blank" rel="noopener nofollow">{{ r.title }}</a>
                      <template v-else>{{ r.title }}</template>
                      <span v-if="r.url" class="sp-host">{{ host(r.url) }}</span>
                    </p>
                  </li>
                </ul>
                <p v-else class="sp-note mt-1">Rien encore pour les {{ page.specName }}. Le premier guide, la première macro t'attendent sur la page complète.</p>
                <NuxtLink v-if="resources.length > topResources.length" :to="`/classes/${page.classSlug}/${page.specSlug}`" class="sd-more">
                  Tout voir ({{ resources.length }}) <UIcon name="i-lucide-chevron-right" class="size-4" />
                </NuxtLink>
              </template>

              <SpecTalents v-else-if="tab === 'talents'" :class-slug="page.classSlug" :spec-slug="page.specSlug" :class-name="page.className" :data="classData ?? null" />
              <SpecRotations v-else :class-slug="page.classSlug" :spec-slug="page.specSlug" :data="classData ?? null" />
            </div>

            <aside v-if="tab === 'apercu'" class="sd-aside">
              <h3 class="sd-aside-title">La spé en bref</h3>
              <p class="sd-aside-sub">{{ page.specName }}, {{ CLASS_LABELS[page.className] }}</p>
              <span class="sd-rule" />

              <div class="sd-fact">
                <span class="sd-fact-icon"><UIcon name="i-lucide-users" class="size-5" /></span>
                <div>
                  <b>Dans la guilde</b>
                  <p v-if="players.length">{{ players.length }} joueur{{ players.length > 1 ? 's' : '' }}</p>
                  <p v-else>Personne pour l'instant</p>
                </div>
              </div>
              <ul v-if="players.length" class="sd-players">
                <li v-for="p in players.slice(0, 8)" :key="p.id">
                  <CharacterAvatar :character="p" :size="24" />
                  <NuxtLink :to="`/roster/${p.name}?tab=butin`" class="sp-name">{{ p.name }}</NuxtLink>
                  <span v-if="!p.isMain" class="sp-note">reroll</span>
                </li>
                <li v-if="players.length > 8" class="sp-note">et {{ players.length - 8 }} autre{{ players.length - 8 > 1 ? 's' : '' }}</li>
              </ul>

              <div class="sd-fact">
                <span class="sd-fact-icon"><UIcon name="i-game-icons-scroll-unfurled" class="size-5" /></span>
                <div>
                  <b>Ressources</b>
                  <p>{{ resources.length }} partagée{{ resources.length > 1 ? 's' : '' }} par les membres</p>
                </div>
              </div>
              <span class="sd-rule" />

              <button v-if="tab !== 'rotation'" type="button" class="sd-cta" @click="tab = 'rotation'">
                Voir la rotation <UIcon name="i-lucide-chevron-right" class="size-4" />
              </button>
              <button v-else type="button" class="sd-cta" @click="tab = 'talents'">
                Voir les talents <UIcon name="i-lucide-chevron-right" class="size-4" />
              </button>
              <NuxtLink :to="`/classes/${page.classSlug}/${page.specSlug}`" class="sd-full">
                <UIcon name="i-game-icons-quill-ink" class="size-4" /> Page complète, pour ajouter quelque chose
              </NuxtLink>
            </aside>
          </div>
        </article>
      </div>
    </Transition>
  </Teleport>
</template>

<style scoped>
.sd-backdrop {
  position: fixed; inset: 0; z-index: 60;
  display: flex; align-items: flex-start; justify-content: center;
  padding-top: 1.5vh;
  overflow: hidden;
  background: radial-gradient(ellipse at 50% 100%, rgb(40 20 8 / 0.55), rgb(10 5 2 / 0.78));
  backdrop-filter: blur(3px);
  perspective: 1600px;
}

/* La feuille : parchemin tenu a deux mains (public/classes/drawer-parchment.webp, 1672 x 941, fond transparent),
   le papier va de 8 % a 92 % en largeur, les manches commencent vers 6 % et 94 %, les pouces debordent jusqu'a ~11 %.
   L'image est plus large que l'ecran (100vw / 0.88) : les manches sortent par les cotes, les bras viennent de hors champ.
   Si elle est plus haute que l'ecran, le bas du papier passe sous le bord ; le contenu reste dans la partie visible. */
.sd-sheet {
  position: relative;
  display: flex;
  flex-direction: column;
  flex-shrink: 0;
  width: calc(100vw / 0.88);
  height: min(calc(100vw / 0.88 * 941 / 1672), 98.5vh);
  padding: 5.6% 12.5% 2.5rem 12.5%;
  color: #3a1f0f;
  outline: none;
  transform-origin: 50% 100%;
  background: url('/classes/drawer-parchment.webp') top center / 100% auto no-repeat;
  filter: drop-shadow(0 -6px 30px rgb(0 0 0 / 0.55));
}
.sd-close { position: absolute; top: 5.2vw; right: 10.5%; display: grid; place-items: center; width: 2.2rem; height: 2.2rem; border-radius: 9999px; color: #6a4426; transition: background 0.15s; }
.sd-close:hover { background: rgb(120 70 30 / 0.15); color: #3a1f0f; }

/* En-tete : embleme peint de la classe, nom, spes, onglets */
.sd-head { display: flex; flex-wrap: wrap; align-items: center; gap: 0.8rem 1.5rem; padding-bottom: 0.9rem; border-bottom: 2px solid rgb(106 68 38 / 0.3); }
.sd-emblem {
  width: 9rem; height: 5.4rem; flex-shrink: 0;
  background-size: 100% auto; background-position: 50% 0; background-repeat: no-repeat;
  border-radius: 0.4rem;
  filter: sepia(0.15) drop-shadow(0 2px 3px rgb(60 30 10 / 0.35));
  -webkit-mask-image: radial-gradient(ellipse at 50% 45%, #000 55%, transparent 78%);
  mask-image: radial-gradient(ellipse at 50% 45%, #000 55%, transparent 78%);
}
.sd-heading { padding-left: 1.2rem; border-left: 2px solid rgb(106 68 38 / 0.3); }
.sd-class { font-family: 'Almendra', 'Alegreya', Georgia, serif; font-size: clamp(2rem, 4vw, 3rem); font-weight: 700; line-height: 1; color: var(--ink); }
.sd-specs { display: flex; flex-wrap: wrap; align-items: baseline; gap: 0.35rem; margin-top: 0.3rem; font-family: 'Alegreya', Georgia, serif; font-style: italic; font-size: 1.15rem; }
.sd-spec { color: #8a6a48; }
.sd-spec:hover { color: #3a1f0f; text-decoration: underline; }
.sd-spec.is-on { color: #3a1f0f; font-weight: 700; }
.sd-dot { color: #8a6a48; }
.sd-tabs { display: flex; gap: 0.4rem 1.8rem; margin: 0 auto; padding-right: 2.5rem; }
.sd-tab { position: relative; padding: 0.3rem 0.1rem; font-family: 'Alegreya', Georgia, serif; font-size: 1.2rem; font-weight: 700; color: #6a4426; }
.sd-tab:hover { color: #3a1f0f; }
.sd-tab.is-on { color: #3a1f0f; }
.sd-tab.is-on::after { content: ''; position: absolute; left: -0.2rem; right: -0.2rem; bottom: -0.15rem; height: 3px; border-radius: 2px; background: color-mix(in srgb, var(--class) 55%, #a96f30); }

/* Corps : contenu de l'onglet a gauche, la spe en bref a droite */
.sd-body { flex: 1; min-height: 0; overflow-y: auto; display: grid; grid-template-columns: minmax(0, 1fr) 16rem; gap: 1.5rem 2rem; margin-top: 0.4rem; padding-right: 0.4rem; scrollbar-width: thin; scrollbar-color: rgb(106 68 38 / 0.5) transparent; }
.sd-main { min-width: 0; }
/* Talents et Rotation : toute la largeur pour les trois arbres, sans l'encart */
.sd-body.is-wide { grid-template-columns: minmax(0, 1fr); }
.sd-more { display: inline-flex; align-items: center; gap: 0.2rem; margin-top: 0.5rem; font-weight: 700; color: #8b2a22; }
.sd-more:hover { text-decoration: underline; }

.sd-aside { align-self: start; position: sticky; top: 0; padding: 1rem 0 0 1.5rem; border-left: 2px solid rgb(106 68 38 / 0.25); }
.sd-aside-title { font-family: 'Alegreya', Georgia, serif; font-size: 1.6rem; font-weight: 800; line-height: 1.1; color: #3a1f0f; }
.sd-aside-sub { margin-top: 0.25rem; font-style: italic; color: #6a4426; }
.sd-rule { display: block; height: 2px; margin: 0.9rem 0; background: linear-gradient(90deg, rgb(169 111 48 / 0.7), rgb(169 111 48 / 0.1)); }
.sd-fact { display: flex; gap: 0.7rem; margin-top: 0.8rem; }
.sd-fact-icon { display: grid; place-items: center; flex-shrink: 0; width: 2.4rem; height: 2.4rem; border: 1.5px solid rgb(106 68 38 / 0.45); border-radius: 0.4rem; color: #5a3a1a; background: rgb(120 80 40 / 0.1); }
.sd-fact b { font-family: 'Alegreya', Georgia, serif; font-size: 1.05rem; color: #3a1f0f; }
.sd-fact p { font-size: 0.85rem; line-height: 1.3; color: #6a4426; }
.sd-players { display: grid; gap: 0.25rem; margin: 0.5rem 0 0 3.1rem; }
.sd-players li { display: flex; align-items: center; gap: 0.4rem; font-size: 0.9rem; }
.sd-cta {
  display: flex; align-items: center; justify-content: center; gap: 0.3rem; width: 100%; padding: 0.55rem 1rem;
  border: 1.5px solid #a96f30; border-radius: 0.4rem;
  font-family: 'Alegreya', Georgia, serif; font-size: 1.1rem; font-weight: 700; color: #f1dcb4;
  background: linear-gradient(#5b4a26, #3f331a);
  box-shadow: inset 0 1px 0 rgb(255 230 170 / 0.25), 0 2px 4px rgb(60 30 10 / 0.35);
}
.sd-cta:hover { background: linear-gradient(#6a5730, #4a3c1f); }
.sd-full { display: flex; align-items: center; justify-content: center; gap: 0.3rem; margin-top: 0.6rem; font-size: 0.85rem; font-weight: 700; color: #8b2a22; text-align: center; }
.sd-full:hover { text-decoration: underline; }

@media (max-width: 960px) {
  /* ecran etroit : la feuille garde toute la hauteur, l'image s'etire */
  .sd-sheet { width: 100vw; height: 94vh; padding: 3.5rem 1.6rem 2rem; background-size: 100% 100%; }
  .sd-close { top: 2.6rem; right: 1.2rem; }
  .sd-body { grid-template-columns: minmax(0, 1fr); }
  .sd-aside { position: static; padding: 1rem 0 0; border-left: 0; border-top: 2px solid rgb(106 68 38 / 0.25); }
  .sd-tabs { margin: 0; padding-right: 0; }
}

/* Entree : la feuille monte d'en bas, penchee vers l'avant, et se redresse devant les yeux */
.sd-enter-active { transition: background-color 0.35s, backdrop-filter 0.35s, opacity 0.35s; }
.sd-leave-active { transition: opacity 0.3s 0.1s; }
.sd-enter-from, .sd-leave-to { opacity: 0; }
.sd-enter-active .sd-sheet { animation: sd-bring 0.75s cubic-bezier(0.2, 0.9, 0.25, 1.05) both; }
.sd-leave-active .sd-sheet { animation: sd-bring 0.4s cubic-bezier(0.5, 0, 0.8, 0.4) reverse both; }
@keyframes sd-bring {
  0% { transform: translateY(85%) rotateX(38deg) rotateZ(-5deg) scale(0.8); filter: brightness(0.7); }
  60% { transform: translateY(-1.5%) rotateX(-3deg) rotateZ(0.8deg) scale(1.01); filter: brightness(1); }
  100% { transform: none; }
}
@media (prefers-reduced-motion: reduce) {
  .sd-enter-active .sd-sheet, .sd-leave-active .sd-sheet { animation: none; }
}
</style>
