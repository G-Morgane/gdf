<script setup lang="ts">
definePageMeta({ layout: 'default' })
const route = useRoute()
const { public: { guildName } } = useRuntimeConfig()
</script>

<template>
  <div class="max-w-md mx-auto mt-20 text-center space-y-6">
    <h1 class="text-3xl font-semibold">{{ guildName }}</h1>
    <p class="text-neutral-500">Outil de guilde WoW Forever. Connexion réservée aux membres du Discord.</p>
    <UAlert v-if="route.query.error" color="error" title="Connexion refusée" description="Tu dois être membre du serveur Discord de la guilde." />
    <UButton to="/auth/discord" external icon="i-simple-icons-discord" label="Se connecter avec Discord" size="lg" />
  </div>
</template>
