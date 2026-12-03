<script setup lang="ts">
/**
 * Filtre SVG « gouache » des icones d'objets (PaperdollSlot .slot-image : filter: url(#gouache)).
 * Pose une seule fois dans app.vue, hors de tout conteneur masque : un filtre dans un bloc en display: none
 * ne s'applique plus, et la fiche perso affiche deux mises en page (panneau sur grand ecran, sinon Paperdoll).
 */
</script>

<template>
  <!-- Filtre « gouache » des icones d'objets (PaperdollSlot .slot-image) : aplats, bords de pinceau, grain du papier -->
  <svg width="0" height="0" class="absolute" aria-hidden="true" focusable="false">
    <filter id="gouache" x="0" y="0" width="100%" height="100%" color-interpolation-filters="sRGB">
      <!-- Bords de touche de pinceau : leger tremble -->
      <feTurbulence type="fractalNoise" baseFrequency="0.08" numOctaves="2" seed="3" result="wobble" />
      <feDisplacementMap in="SourceGraphic" in2="wobble" scale="2.5" xChannelSelector="R" yChannelSelector="G" result="brushed" />
      <!-- Peinture couvrante : on fond les details puis on pose des aplats -->
      <feGaussianBlur in="brushed" stdDeviation="0.8" result="soft" />
      <feComponentTransfer in="soft" result="flat">
        <feFuncR type="discrete" tableValues="0.05 0.22 0.4 0.58 0.76 0.94" />
        <feFuncG type="discrete" tableValues="0.05 0.22 0.4 0.58 0.76 0.94" />
        <feFuncB type="discrete" tableValues="0.05 0.22 0.4 0.58 0.76 0.94" />
      </feComponentTransfer>
      <!-- Un peu du dessin d'origine pour garder la forme lisible -->
      <feComposite in="flat" in2="soft" operator="arithmetic" k2="0.75" k3="0.25" result="painted" />
      <!-- Grain du papier, en multiplication legere -->
      <feTurbulence type="fractalNoise" baseFrequency="0.9" numOctaves="3" seed="7" result="grain" />
      <feColorMatrix in="grain" type="matrix" values="0 0 0 0 1  0 0 0 0 0.97  0 0 0 0 0.9  -0.9 -0.9 -0.9 0 1.55" result="paper" />
      <feBlend in="painted" in2="paper" mode="multiply" result="textured" />
      <!-- Pas de grain ni de bavure hors de l'image (bords tires par le tremble) -->
      <feFlood flood-color="#1b1712" result="ground" />
      <feMerge result="filled"><feMergeNode in="ground" /><feMergeNode in="textured" /></feMerge>
      <feComposite in="filled" in2="SourceAlpha" operator="in" />
    </filter>
  </svg>
</template>
