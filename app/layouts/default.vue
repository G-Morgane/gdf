<script setup lang="ts">
const { loggedIn, me, clear, authDisabled } = useMe()
const { public: { guildName } } = useRuntimeConfig()
const route = useRoute()

/** Menu lateral, groupe par usage. */
const groups = [
  { label: 'Guilde', links: [
    { label: 'Roster', to: '/roster', icon: 'i-lucide-users' },
    { label: 'Classes', to: '/classes', icon: 'i-lucide-shield' },
    { label: 'Métiers', to: '/professions', icon: 'i-lucide-hammer' }
  ] },
  { label: 'Progression', links: [
    { label: 'Donjons', to: '/donjons', icon: 'i-lucide-castle' },
    { label: 'Butin', to: '/loot', icon: 'i-lucide-gem' },
    { label: 'Objets', to: '/items', icon: 'i-lucide-package' }
  ] },
  { label: 'Raids', links: [
    { label: 'Calendrier', to: '/raids', icon: 'i-lucide-calendar-days' },
    { label: 'Logs', to: '/logs', icon: 'i-lucide-scroll-text' }
  ] },
  { label: 'Outils', links: [
    { label: 'Import addon', to: '/import', icon: 'i-lucide-upload' }
  ] }
]

const mobileOpen = ref(false)
watch(() => route.path, () => { mobileOpen.value = false })
const isActive = (to: string) => route.path === to || route.path.startsWith(`${to}/`)

async function logout() {
  await clear()
  navigateTo('/login')
}
</script>

<template>
  <div class="min-h-screen lg:flex">
    <!-- Barre du haut, mobile seulement -->
    <header class="tavern-bar sticky top-0 z-40 flex h-14 items-center gap-3 px-4 lg:hidden">
      <UButton v-if="loggedIn" icon="i-lucide-menu" variant="ghost" color="neutral" size="sm" aria-label="Menu" @click="mobileOpen = true" />
      <NuxtLink to="/" class="flex items-center gap-2" :aria-label="`${guildName}, retour à la taverne`">
        <img src="/accueil/logo.webp" alt="" class="h-10 w-auto drop-shadow-[0_2px_4px_rgb(0_0_0/0.6)]">
      </NuxtLink>
    </header>

    <!-- Menu lateral : poutre de bois fixe sur grand ecran, tiroir sur mobile -->
    <aside class="tavern-side hidden w-60 shrink-0 lg:sticky lg:top-0 lg:flex lg:h-screen lg:flex-col">
      <NuxtLink to="/" class="tavern-brand" :title="`${guildName} : retour à la taverne`">
        <img src="/accueil/logo.webp" :alt="guildName" class="mx-auto h-auto w-40">
      </NuxtLink>
      <SideNav v-if="loggedIn" :groups="groups" :is-active="isActive" class="flex-1 overflow-y-auto" />
      <div class="tavern-side-foot p-3">
        <div v-if="loggedIn && me" class="flex items-center gap-2 px-2">
          <div class="min-w-0 flex-1">
            <p class="truncate font-display text-sm font-bold text-parchment">{{ me.username }}</p>
            <p v-if="me.isOfficer" class="text-xs text-gold-400">Officier</p>
          </div>
          <UButton v-if="!authDisabled" icon="i-lucide-log-out" variant="ghost" color="neutral" size="xs" aria-label="Déconnexion" @click="logout" />
        </div>
        <UButton v-else to="/auth/discord" external icon="i-simple-icons-discord" label="Connexion Discord" size="sm" block />
      </div>
    </aside>

    <USlideover v-model:open="mobileOpen" side="left" title="Menu" class="lg:hidden">
      <template #body>
        <SideNav :groups="groups" :is-active="isActive" />
      </template>
    </USlideover>

    <main class="page-main min-w-0 flex-1 px-4 py-6 lg:px-8">
      <div class="mx-auto max-w-6xl">
        <slot />
      </div>
    </main>
  </div>
</template>

<style scoped>
/* Poutre laterale : bois sombre veine, bord droit en planche eclairee par le feu */
.tavern-side {
  background:
    repeating-linear-gradient(180deg, rgb(255 255 255 / 0.015) 0 3px, transparent 3px 11px, rgb(0 0 0 / 0.05) 11px 13px, transparent 13px 24px),
    linear-gradient(90deg, #1d120b, #24170e 70%, #1a100a);
  border-right: 6px solid transparent;
  border-image: linear-gradient(180deg, #6b4428, #4a2e1a 40%, #5a3820) 1;
  box-shadow: 4px 0 18px rgb(0 0 0 / 0.55), inset -1px 0 0 rgb(255 200 140 / 0.06);
}
.tavern-brand {
  display: block;
  padding: 1rem 1rem 0.75rem;
  filter: drop-shadow(0 3px 6px rgb(0 0 0 / 0.6));
  transition: filter 0.2s;
}
.tavern-brand:hover {
  filter: drop-shadow(0 3px 6px rgb(0 0 0 / 0.6)) drop-shadow(0 0 10px rgb(255 170 90 / 0.35));
}
.tavern-side-foot {
  border-top: 1px solid var(--color-wood-600);
  background: rgb(0 0 0 / 0.2);
}
.tavern-bar {
  background: linear-gradient(180deg, #24170e, #1a100a);
  border-bottom: 3px solid var(--color-wood-600);
  box-shadow: 0 4px 14px rgb(0 0 0 / 0.5);
}
</style>
