<script setup lang="ts">
/**
 * Gramophone a pavillon pose sur le comptoir de la taverne (HomeHero), dessine en SVG (1 unite = 1 px de l'illustration).
 * Socle en bois au premier plan a droite, pavillon en laiton qui s'ouvre vers le haut a gauche.
 * `playing` : le disque tourne, le pavillon vibre doucement et des notes s'en echappent.
 */
defineProps<{ playing: boolean }>()

// Notes qui s'echappent du pavillon : depart (unites SVG), decalage et symbole
const NOTES = [
  { x: 70, y: 70, delay: 0, glyph: '♪' },
  { x: 100, y: 55, delay: 0.9, glyph: '♫' },
  { x: 55, y: 95, delay: 1.7, glyph: '♪' },
  { x: 120, y: 80, delay: 2.5, glyph: '♬' }
]
</script>

<template>
  <svg viewBox="0 0 320 380" class="gramophone" :class="{ 'is-playing': playing }" aria-hidden="true">
    <defs>
      <linearGradient id="gr-wood" x1="0" y1="0" x2="0" y2="1">
        <stop offset="0" stop-color="#7a3d1c" />
        <stop offset="1" stop-color="#4a220f" />
      </linearGradient>
      <linearGradient id="gr-wood-top" x1="0" y1="0" x2="1" y2="0">
        <stop offset="0" stop-color="#5e2c13" />
        <stop offset="1" stop-color="#8c4a22" />
      </linearGradient>
      <linearGradient id="gr-brass" x1="0" y1="0" x2="1" y2="1">
        <stop offset="0" stop-color="#f0c27a" />
        <stop offset="0.45" stop-color="#c98a3c" />
        <stop offset="1" stop-color="#7c4818" />
      </linearGradient>
      <radialGradient id="gr-bell" cx="0.55" cy="0.6" r="0.6">
        <stop offset="0" stop-color="#2a1207" />
        <stop offset="0.7" stop-color="#5a2e12" />
        <stop offset="1" stop-color="#a8692b" />
      </radialGradient>
      <filter id="gr-shadow" x="-20%" y="-50%" width="140%" height="200%">
        <feGaussianBlur stdDeviation="6" />
      </filter>
    </defs>

    <!-- Ombre portee sur le comptoir -->
    <ellipse cx="205" cy="372" rx="105" ry="10" fill="#1a0a04" opacity="0.55" filter="url(#gr-shadow)" />

    <!-- Socle : face avant, cote droit, dessus, liseré de laiton -->
    <path d="M118 300 L292 300 L292 368 L118 368 Z" fill="url(#gr-wood)" />
    <path d="M292 300 L306 288 L306 354 L292 368 Z" fill="#3e1b0b" />
    <path d="M118 300 L134 284 L306 284 L292 300 Z" fill="url(#gr-wood-top)" />
    <path d="M118 300 L292 300" stroke="#d9a45a" stroke-width="3" />
    <rect x="130" y="314" width="150" height="40" rx="3" fill="none" stroke="#2f1408" stroke-width="2" opacity="0.6" />
    <path d="M118 366 L292 366" stroke="#2a1006" stroke-width="3" />
    <!-- Manivelle sur le cote -->
    <path d="M300 322 L318 322 L318 342" fill="none" stroke="url(#gr-brass)" stroke-width="5" stroke-linecap="round" />
    <circle cx="318" cy="344" r="4" fill="#5a2e12" />

    <!-- Plateau et disque (vu en perspective) ; un reflet tourne quand il joue -->
    <ellipse cx="212" cy="290" rx="74" ry="11" fill="#2b1309" />
    <ellipse cx="212" cy="288" rx="68" ry="9.5" fill="#141010" />
    <ellipse cx="212" cy="288" rx="52" ry="7.2" fill="none" stroke="#3a3330" stroke-width="1" />
    <ellipse cx="212" cy="288" rx="38" ry="5.3" fill="none" stroke="#3a3330" stroke-width="1" />
    <ellipse class="disc-shine" cx="212" cy="288" rx="60" ry="8.3" fill="none" stroke="#a99a8a" stroke-width="2" stroke-dasharray="24 160" opacity="0.55" />
    <ellipse cx="212" cy="288" rx="18" ry="2.6" fill="#9b2a1c" />
    <ellipse cx="212" cy="287.6" rx="2.5" ry="1" fill="#e9c98a" />

    <!-- Bras de lecture : pivot a l'arriere droit, tete posee sur le disque -->
    <circle cx="276" cy="280" r="7" fill="url(#gr-brass)" />
    <path d="M276 278 Q262 262 236 280" fill="none" stroke="url(#gr-brass)" stroke-width="5" stroke-linecap="round" />
    <rect x="228" y="276" width="12" height="9" rx="2" fill="#c98a3c" />

    <!-- Pavillon : col qui monte du pivot puis s'evase en fleur vers le haut a gauche -->
    <g class="horn">
      <path d="M272 276 C 268 236 248 206 214 186" fill="none" stroke="url(#gr-brass)" stroke-width="11" stroke-linecap="round" />
      <path
        d="M218 190 C 190 170 168 156 150 120 C 128 76 116 40 112 18 C 70 14 24 44 10 92 C 6 108 8 118 14 124 C 56 120 100 132 134 150 C 160 164 186 182 210 196 Z"
        fill="url(#gr-brass)"
      />
      <!-- Cotes du pavillon (petales) -->
      <path d="M212 192 C 170 168 120 108 60 34" fill="none" stroke="#7c4818" stroke-width="2" opacity="0.7" />
      <path d="M214 194 C 160 160 90 128 12 104" fill="none" stroke="#7c4818" stroke-width="2" opacity="0.7" />
      <!-- Ouverture du pavillon -->
      <ellipse cx="62" cy="70" rx="40" ry="60" transform="rotate(-38 62 70)" fill="url(#gr-bell)" stroke="#e7b36a" stroke-width="4" />
      <ellipse cx="62" cy="70" rx="22" ry="34" transform="rotate(-38 62 70)" fill="#1c0b04" opacity="0.55" />
    </g>

    <!-- Notes de musique qui s'echappent quand il joue -->
    <g v-if="playing" class="notes">
      <text
        v-for="(n, i) in NOTES" :key="i" :x="n.x" :y="n.y" class="note"
        :style="{ animationDelay: `${n.delay}s` }"
      >{{ n.glyph }}</text>
    </g>
  </svg>
</template>

<style scoped>
.gramophone {
  display: block;
  width: 100%;
  height: 100%;
  overflow: visible;
  /* Meme rendu que l'enseigne : un peu assombri et rechauffe pour se fondre dans la peinture de la salle */
  filter: brightness(0.82) saturate(1.25) contrast(0.92) blur(0.35px);
}
.disc-shine { transform-box: fill-box; }
.is-playing .disc-shine { animation: spin 1.1s linear infinite; }
.horn { transform-box: fill-box; transform-origin: 95% 95%; }
.is-playing .horn { animation: hum 0.54s ease-in-out infinite; }
.note {
  font-family: Georgia, serif;
  font-size: 34px;
  fill: #f4d9a0;
  paint-order: stroke;
  stroke: #3a1d0c;
  stroke-width: 3px;
  opacity: 0;
  animation: float 3.4s ease-out infinite;
}
@keyframes spin {
  to { stroke-dashoffset: -184; }
}
@keyframes hum {
  0%, 100% { transform: scale(1); }
  50% { transform: scale(1.012); }
}
@keyframes float {
  0% { opacity: 0; transform: translate(0, 0) rotate(0deg); }
  15% { opacity: 1; }
  100% { opacity: 0; transform: translate(-40px, -110px) rotate(-14deg); }
}
@media (prefers-reduced-motion: reduce) {
  .is-playing .disc-shine, .is-playing .horn { animation: none; }
  .note { animation-duration: 6s; }
}
</style>
