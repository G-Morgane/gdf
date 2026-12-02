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
    <header class="sticky top-0 z-40 flex h-12 items-center gap-3 border-b border-default bg-default px-4 lg:hidden">
      <UButton v-if="loggedIn" icon="i-lucide-menu" variant="ghost" color="neutral" size="sm" aria-label="Menu" @click="mobileOpen = true" />
      <NuxtLink to="/" class="text-sm font-semibold text-highlighted">{{ guildName }}</NuxtLink>
    </header>

    <!-- Menu lateral : fixe sur grand ecran, tiroir sur mobile -->
    <aside class="hidden w-56 shrink-0 border-r border-default bg-muted lg:sticky lg:top-0 lg:flex lg:h-screen lg:flex-col">
      <NuxtLink to="/" class="flex h-14 items-center px-5 text-sm font-semibold text-highlighted">{{ guildName }}</NuxtLink>
      <SideNav v-if="loggedIn" :groups="groups" :is-active="isActive" class="flex-1 overflow-y-auto" />
      <div class="border-t border-default p-3">
        <div v-if="loggedIn && me" class="flex items-center gap-2 px-2">
          <div class="min-w-0 flex-1">
            <p class="truncate text-sm text-highlighted">{{ me.username }}</p>
            <p v-if="me.isOfficer" class="text-xs text-muted">Officier</p>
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
