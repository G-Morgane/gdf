<script setup lang="ts">
/** Accueil : l'interieur de la taverne en plein ecran, sans interface de site (pas de barre laterale). */
definePageMeta({ layout: false })
const { public: { guildName } } = useRuntimeConfig()
// Prochains raids pour la pancarte de la taverne
const { data } = await useFetch('/api/dashboard', { pick: ['nextRaids'] })
useHead({ title: guildName })
</script>

<template>
  <HomeHero :title="guildName" :raids="data?.nextRaids" />
</template>
