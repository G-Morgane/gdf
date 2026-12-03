<script setup lang="ts">
/**
 * Une page du livre (coordonnees de livre.webp, 1586 x 992) : gauche, droite ou les deux.
 * Le contenu est ecrit a l'encre sur le papier ; les composants Nuxt UI prennent des couleurs de parchemin.
 * scroll : la page defile si le contenu depasse (sinon les infobulles des cases peuvent deborder du livre).
 */
const props = withDefaults(defineProps<{ side: 'left' | 'right' | 'both', scroll?: boolean, title?: string }>(), { scroll: true })
// Le bas des pages (y > 915) est laisse au pied de page (chapitre, section)
const RECTS = { left: [140, 78, 630, 835], right: [868, 78, 594, 835], both: [140, 78, 1322, 835] } as const
const style = computed(() => {
  const [x, y, w, h] = RECTS[props.side]
  return { left: `${x / 15.86}%`, top: `${y / 9.92}%`, width: `${w / 15.86}%`, height: `${h / 9.92}%` }
})
</script>

<template>
  <section class="book-page" :class="{ 'is-scroll': scroll }" :style="style">
    <h2 v-if="title" class="book-page-title">{{ title }}</h2>
    <slot />
  </section>
</template>

<style scoped>
.book-page {
  position: absolute;
  font-family: 'Alegreya', Georgia, serif;
  font-size: max(1.15cqw, 12px);
  color: #3a2212;
  /* Encre ecrite dans la page : multipliee avec le papier, bords legerement bus */
  mix-blend-mode: multiply;
  text-shadow: 0 0 0.06em rgb(58 34 18 / 0.3);
  /* Nuxt UI a l'encre sur le parchemin */
  --ui-text: #3a2212;
  --ui-text-toned: #4a2a14;
  --ui-text-muted: #6a4a2a;
  --ui-text-dimmed: #7a5a3a;
  --ui-text-highlighted: #2a160a;
  --ui-bg: transparent;
  --ui-bg-muted: rgb(120 80 40 / 0.06);
  --ui-bg-elevated: rgb(120 80 40 / 0.08);
  --ui-bg-accented: rgb(120 80 40 / 0.18);
  --ui-border: rgb(90 55 25 / 0.28);
  --ui-border-muted: rgb(90 55 25 / 0.18);
  --ui-border-accented: rgb(90 55 25 / 0.4);
}
.book-page:not(.is-scroll) { display: flex; flex-direction: column; }
.book-page.is-scroll {
  overflow-y: auto;
  overscroll-behavior: contain;
  padding-right: 0.6cqw;
  scrollbar-width: thin;
  scrollbar-color: rgb(110 60 30 / 0.45) transparent;
}
.book-page-title {
  color: #3a2212;
  text-shadow: none;
  /* Titres a la plume */
  font-family: 'Almendra', 'Alegreya', Georgia, serif;
  font-size: max(2.15cqw, 15px);
  font-weight: 700;
  line-height: 1.15;
  padding-bottom: 0.35cqw;
  border-bottom: max(0.2cqw, 2px) solid #8b2a22;
  margin-bottom: 1cqw;
}
/* Cartes : simples sections separees d'un filet, sans cadre */
.book-page :deep([data-slot='root']:where(.rounded-lg, .rounded-md)) { box-shadow: none; }
.book-page :deep(.text-neutral-300), .book-page :deep(.text-neutral-400), .book-page :deep(.text-neutral-500), .book-page :deep(.text-neutral-600) { color: #6a4a2a; }
.book-page :deep(.text-gold-300), .book-page :deep(.text-gold-400) { color: #8b5a1a; }
.book-page :deep(.text-green-400), .book-page :deep(.text-green-500) { color: #2f6b2a; }
.book-page :deep(.text-red-500) { color: #a3271c; }
.book-page :deep(a:not([class*='text-'])) { color: #5a2a12; }
.book-page :deep(.wow-panel) { background: rgb(120 80 40 / 0.07); border: 1px solid rgb(90 55 25 / 0.3); box-shadow: none; }
/* Champs et boutons Nuxt UI : plus de blocs poses dessus, un trait a l'encre comme une ligne a remplir */
.book-page :deep(:is(input, [role='combobox'])[data-slot='base']) {
  background: transparent;
  box-shadow: none;
  border-radius: 0;
  border-bottom: max(0.12cqw, 1px) dashed rgb(90 55 25 / 0.5);
}
.book-page :deep(:is(button, input, [role='combobox'])[data-slot='base']:focus-visible) { border-bottom-style: solid; border-color: #8b2a22; }
</style>
