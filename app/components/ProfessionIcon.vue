<script setup lang="ts">
/**
 * Icone d'un metier : le dessin peint (public/metiers) quand il existe, sinon sa silhouette game-icons a la couleur du metier.
 * La taille vient de la classe posee sur le composant (size-7, ou une classe de la page).
 */
const props = defineProps<{ name: string }>()
const image = computed(() => professionImage(props.name))
const def = computed(() => professionDef(props.name))
</script>

<template>
  <img v-if="image" :src="image" :alt="name" class="prof-icon" loading="lazy" draggable="false">
  <span v-else class="prof-icon is-glyph" :style="{ '--tint': def.tint }" :aria-label="name" role="img">
    <UIcon :name="def.icon" class="size-[60%]" />
  </span>
</template>

<style scoped>
.prof-icon { display: inline-block; flex-shrink: 0; object-fit: contain; }
/* Silhouette en sceau de cire, pour un metier sans dessin peint (Secourisme...) */
.prof-icon.is-glyph {
  display: inline-flex; align-items: center; justify-content: center;
  border-radius: 9999px; color: #fbecd0;
  background: radial-gradient(circle at 35% 30%, color-mix(in srgb, var(--tint) 70%, #fff4dc), var(--tint) 55%, color-mix(in srgb, var(--tint) 60%, #1a0c04));
  box-shadow: inset 0 -3px 6px rgb(0 0 0 / 0.3), 0 1px 3px rgb(60 30 10 / 0.4);
}
</style>
