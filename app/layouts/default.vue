<script setup lang="ts">
const { loggedIn, me, clear, authDisabled } = useMe()
const { public: { guildName } } = useRuntimeConfig()
const links = [
  { label: 'Roster', to: '/roster', icon: 'i-game-icons-three-friends' },
  { label: 'Classes', to: '/classes', icon: 'i-game-icons-swords-emblem' },
  { label: 'Butin', to: '/loot', icon: 'i-game-icons-chest' },
  { label: 'Objets', to: '/items', icon: 'i-game-icons-swap-bag' },
  { label: 'Donjons', to: '/donjons', icon: 'i-game-icons-dungeon-gate' },
  { label: 'Métiers', to: '/professions', icon: 'i-game-icons-anvil' },
  { label: 'Raids', to: '/raids', icon: 'i-game-icons-crossed-swords' },
  { label: 'Logs', to: '/logs', icon: 'i-game-icons-scroll-unfurled' },
  { label: 'Import', to: '/import', icon: 'i-game-icons-open-treasure-chest' }
]
async function logout() {
  await clear()
  navigateTo('/login')
}
</script>

<template>
  <div class="min-h-screen">
    <header class="wow-topbar sticky top-0 z-40">
      <div class="mx-auto max-w-7xl px-4 h-14 flex items-center gap-6">
        <NuxtLink to="/" class="flex shrink-0 items-center gap-2 font-[family-name:var(--font-display)] text-lg font-bold text-gold-400 [text-shadow:0_1px_0_#000]"><UIcon name="i-game-icons-lion" class="size-7 text-gold-500" />{{ guildName }}</NuxtLink>
        <nav v-if="loggedIn" class="flex items-center gap-1 overflow-x-auto self-end">
          <UButton v-for="l in links" :key="l.to" :to="l.to" :icon="l.icon" :label="l.label" variant="ghost" color="neutral" class="wow-tab h-11" active-class="wow-tab-active" />
        </nav>
        <div class="ml-auto flex items-center gap-3">
          <template v-if="loggedIn && me">
            <UBadge v-if="me.isOfficer" color="primary" variant="subtle">Officier</UBadge>
            <span class="text-sm">{{ me.username }}</span>
            <UButton v-if="!authDisabled" icon="i-lucide-log-out" variant="ghost" color="neutral" size="sm" @click="logout" />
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
