<script setup lang="ts">
/**
 * Parchemin cloue dans son cadre en bois (public/accueil/parchemin.webp decoupe en neuf), contenu qui defile dedans.
 * Meme papier que la feuille d'un raid ; a poser dans une TavernScene.
 */
</script>

<template>
  <section class="parchment-frame">
    <div class="parchment-sheet">
      <slot />
    </div>
  </section>
</template>

<style scoped>
.parchment-frame {
  --fw: 64px;
  display: flex;
  flex-direction: column;
  min-height: 0;
  max-height: 100%;
  border-style: solid;
  border-width: var(--fw);
  border-image: url('/accueil/parchemin.webp?v=2') 100 fill / var(--fw) stretch round;
  filter: drop-shadow(0 10px 20px rgb(0 0 0 / 0.5));
}
.parchment-sheet {
  min-height: 0;
  overflow-y: auto;
  /* le papier commence a ~40 px du bord de l'image : le contenu deborde un peu sur la bordure */
  margin: -22px;
  padding: 0.5rem 0.75rem;
  color: #3a1f0f;
  scrollbar-width: thin;
  scrollbar-color: rgb(106 68 38 / 0.5) transparent;
}
@media (max-width: 640px) {
  .parchment-frame { --fw: 44px; }
  .parchment-sheet { margin: -16px; padding: 0.25rem; }
}
</style>
