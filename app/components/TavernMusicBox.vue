<script setup lang="ts">
/**
 * Machine a musique posee sur le comptoir de la taverne (HomeHero) : calque peint machine.webp (473 x 560, detoure).
 * La lanterne vacille en permanence comme les bougies du lustre.
 * `playing` : la machine bat doucement la mesure (78 bpm, tempo lofi typique), la lanterne s'avive
 * et des notes s'echappent du pavillon.
 */
defineProps<{ playing: boolean }>()

// Notes qui sortent du pavillon (en % de l'image) : decalage et symbole
const NOTES = [
  { x: 78, y: 16, delay: 0, glyph: '♪' },
  { x: 86, y: 10, delay: 0.9, glyph: '♫' },
  { x: 72, y: 22, delay: 1.7, glyph: '♪' },
  { x: 90, y: 20, delay: 2.5, glyph: '♬' }
]
</script>

<template>
  <span class="music-box" :class="{ 'is-playing': playing }" aria-hidden="true">
    <img src="/accueil/taverne/machine.webp" alt="" width="473" height="560" draggable="false" class="machine select-none">
    <!-- Eclairage de la salle sur la seule forme de la machine (comme l'enseigne) : chaud cote feu, penombre a droite -->
    <span class="machine-light" />
    <!-- Lueur de la lanterne suspendue a gauche -->
    <span class="lantern-glow" />
    <template v-if="playing">
      <span
        v-for="(n, i) in NOTES" :key="i" class="note"
        :style="{ left: `${n.x}%`, top: `${n.y}%`, animationDelay: `${n.delay}s` }"
      >{{ n.glyph }}</span>
    </template>
  </span>
</template>

<style scoped>
.music-box {
  position: relative;
  display: block;
  width: 100%;
  height: 100%;
}
.machine {
  display: block;
  width: 100%;
  height: 100%;
  transform-origin: 50% 100%;
  /* Ramene l'image, eclairee de face, dans la penombre chaude de la salle : un peu assombrie et rechauffee
     (sepia puis saturation : le laiton rejoint le dore des chopes ; desature, il tirait vers le gris),
     contour adouci comme la peinture autour,
     ombre portee sur le comptoir */
  filter: brightness(0.86) contrast(0.95) sepia(0.3) saturate(1.45) hue-rotate(-6deg) blur(0.35px) drop-shadow(0 6px 6px rgb(20 8 3 / 0.55));
}
.machine-light {
  position: absolute;
  inset: 0;
  transform-origin: 50% 100%;
  /* Lumiere du feu et de la lanterne a gauche, penombre vers la droite et le haut du pavillon */
  background:
    radial-gradient(90% 80% at 0% 55%, rgb(255 165 75 / 0.5) 0%, rgb(255 140 60 / 0.18) 45%, transparent 75%),
    linear-gradient(100deg, transparent 45%, rgb(25 10 4 / 0.45) 100%);
  mix-blend-mode: soft-light;
  -webkit-mask: url('/accueil/taverne/machine.webp') center / 100% 100% no-repeat;
  mask: url('/accueil/taverne/machine.webp') center / 100% 100% no-repeat;
  pointer-events: none;
}
/* Bat la mesure : un petit tassement par temps (78 bpm, tempo lofi typique ; pas cale sur le morceau) */
.is-playing .machine, .is-playing .machine-light { animation: beat calc(60s / 78) ease-in-out infinite; }
.lantern-glow {
  position: absolute;
  left: 10.6%;
  top: 34.8%;
  width: 34%;
  aspect-ratio: 1;
  translate: -50% -50%;
  border-radius: 9999px;
  background: radial-gradient(circle, rgb(255 210 130 / 0.5), rgb(255 160 70 / 0.16) 45%, transparent 70%);
  mix-blend-mode: screen;
  animation: candle 1.9s ease-in-out infinite;
  pointer-events: none;
}
.is-playing .lantern-glow { width: 42%; }
.note {
  position: absolute;
  font-family: Georgia, serif;
  font-size: clamp(0.8rem, 1.4vw, 1.6rem);
  line-height: 1;
  color: #f4d9a0;
  text-shadow: 0 0 2px #3a1d0c, 0 0 6px rgb(255 170 80 / 0.6);
  opacity: 0;
  pointer-events: none;
  animation: float 3.4s ease-out infinite;
}
@keyframes beat {
  0%, 100% { transform: scale(1, 1); }
  12% { transform: scale(1.012, 0.985); }
  40% { transform: scale(1, 1.004); }
}
@keyframes candle {
  0%, 100% { opacity: 0.75; transform: scale(1); }
  40% { opacity: 1; transform: scale(1.1); }
  70% { opacity: 0.85; transform: scale(0.95); }
}
@keyframes float {
  0% { opacity: 0; transform: translate(0, 0) rotate(0deg); }
  15% { opacity: 1; }
  100% { opacity: 0; transform: translate(2.5em, -4em) rotate(12deg); }
}
@media (prefers-reduced-motion: reduce) {
  .is-playing .machine, .is-playing .machine-light, .lantern-glow { animation: none; }
  .note { animation-duration: 6s; }
}
</style>
