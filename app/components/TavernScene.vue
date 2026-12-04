<script setup lang="ts">
/**
 * Plein ecran devant la salle de la taverne floutee, sans interface de site (comme le livre du registre).
 * Le contenu (un panneau, un parchemin...) se pose au centre ; un clic en dehors, ou Echap, ramene a la taverne.
 * Les menus et infobulles teleportes (hors de la scene) ne sont pas concernes : leurs clics n'arrivent pas ici.
 */
const router = useRouter()
const panel = ref<HTMLElement | null>(null)

function onSceneClick(e: MouseEvent) {
  const target = e.target as Node
  // Un bouton du panneau qui disparait a son propre clic (v-if) n'est plus dans la page : ce n'est pas un clic dehors
  if (!target.isConnected || panel.value?.contains(target)) return
  router.push('/')
}
function onKey(e: KeyboardEvent) {
  const t = e.target as HTMLElement | null
  if (e.key !== 'Escape' || t?.closest('input, textarea, select, [contenteditable], [role="dialog"], [role="listbox"]')) return
  router.push('/')
}
onMounted(() => window.addEventListener('keydown', onKey))
onUnmounted(() => window.removeEventListener('keydown', onKey))
</script>

<template>
  <div class="scene" @click="onSceneClick">
    <div ref="panel" class="scene-panel">
      <slot />
    </div>
  </div>
</template>

<style scoped>
.scene {
  position: relative;
  height: 100dvh;
  display: flex;
  align-items: center;
  justify-content: center;
  padding: 1.25rem 1rem;
  /* Meme salle que derriere le livre du registre (public/fiche/taverne-flou.webp) */
  background: radial-gradient(ellipse 75% 70% at 50% 55%, rgb(10 4 2 / 0.25) 30%, rgb(10 4 2 / 0.7)), url('/fiche/taverne-flou.webp') center / cover no-repeat, #24130a;
  overflow: hidden;
}
/* Lueur de la cheminee qui vacille */
.scene::after {
  content: '';
  position: absolute;
  inset: 0;
  pointer-events: none;
  background: radial-gradient(ellipse 60% 55% at 50% 60%, rgb(255 160 70 / 0.2), rgb(255 130 50 / 0.07) 50%, transparent 80%);
  mix-blend-mode: screen;
  animation: candle 3.7s ease-in-out infinite;
}
@keyframes candle {
  0%, 100% { opacity: 0.85; }
  18% { opacity: 1; }
  31% { opacity: 0.72; }
  47% { opacity: 0.95; }
  63% { opacity: 0.8; }
  79% { opacity: 1; }
}
.scene-panel {
  position: relative;
  z-index: 1;
  width: min(100%, 72rem);
  max-height: 100%;
  display: flex;
  flex-direction: column;
  animation: panel-arrive 0.6s cubic-bezier(0.2, 0.7, 0.2, 1) both;
}
@keyframes panel-arrive {
  from { opacity: 0; transform: translateY(4%) scale(0.95); }
  to { opacity: 1; transform: none; }
}
@media (prefers-reduced-motion: reduce) {
  .scene::after, .scene-panel { animation: none; }
}
</style>
