<script setup lang="ts">
const { loggedIn, user, clear } = useUserSession()
const { public: { guildName } } = useRuntimeConfig()
const links = [
  { label: 'Roster', to: '/roster', icon: 'i-lucide-users' },
  { label: 'Métiers', to: '/professions', icon: 'i-lucide-hammer' },
  { label: 'Raids', to: '/raids', icon: 'i-lucide-swords' },
  { label: 'Logs', to: '/logs', icon: 'i-lucide-chart-line' },
  { label: 'Import', to: '/import', icon: 'i-lucide-upload' }
]
async function logout() {
  await clear()
  navigateTo('/login')
}
</script>

<template>
  <div class="min-h-screen bg-neutral-50 dark:bg-neutral-950">
    <header class="border-b border-neutral-200 dark:border-neutral-800 bg-white dark:bg-neutral-900">
      <div class="mx-auto max-w-7xl px-4 h-14 flex items-center gap-6">
        <NuxtLink to="/" class="font-semibold text-lg">{{ guildName }}</NuxtLink>
        <nav v-if="loggedIn" class="flex items-center gap-1">
          <UButton v-for="l in links" :key="l.to" :to="l.to" :icon="l.icon" :label="l.label" variant="ghost" color="neutral" size="sm" />
        </nav>
        <div class="ml-auto flex items-center gap-3">
          <template v-if="loggedIn && user">
            <UBadge v-if="(user as any).isOfficer" color="primary" variant="subtle">Officier</UBadge>
            <span class="text-sm">{{ (user as any).username }}</span>
            <UButton icon="i-lucide-log-out" variant="ghost" color="neutral" size="sm" @click="logout" />
          </template>
          <UButton v-else to="/auth/discord" external icon="i-simple-icons-discord" label="Connexion Discord" size="sm" />
        </div>
      </div>
    </header>
    <main class="mx-auto max-w-7xl px-4 py-6">
      <slot />
    </main>
  </div>
</template>
