<script setup lang="ts">
const { data: raids, refresh } = await useFetch('/api/raids')
const { user } = useUserSession()
const { formatDate } = useWow()
const syncing = ref(false)
const toast = useToast()
async function sync() {
  syncing.value = true
  try {
    const res = await $fetch('/api/sync/raidhelper', { method: 'POST' })
    toast.add({ title: 'Raid-Helper', description: String((res as any)?.result ?? 'ok') })
    await refresh()
  } catch (e: any) {
    toast.add({ title: 'Erreur', description: e?.data?.statusMessage ?? e.message, color: 'error' })
  } finally { syncing.value = false }
}
</script>

<template>
  <div class="space-y-4">
    <div class="flex items-center gap-4">
      <h1 class="text-2xl font-semibold">Raids</h1>
      <UButton v-if="(user as any)?.isOfficer" class="ml-auto" icon="i-lucide-refresh-cw" label="Synchroniser Raid-Helper" :loading="syncing" variant="soft" @click="sync" />
    </div>
    <ul class="divide-y divide-neutral-200 dark:divide-neutral-800 rounded-lg border border-neutral-200 dark:border-neutral-800 bg-white dark:bg-neutral-900">
      <li v-for="r in raids" :key="r.id" class="p-4 flex items-center gap-4">
        <div>
          <NuxtLink :to="`/raids/${r.id}`" class="font-medium hover:underline">{{ r.title }}</NuxtLink>
          <p class="text-sm text-neutral-500">{{ formatDate(r.startAt) }}<span v-if="r.leaderName">, par {{ r.leaderName }}</span></p>
        </div>
        <UBadge class="ml-auto" variant="subtle" color="neutral">{{ r.signups }} inscrit(s)</UBadge>
      </li>
    </ul>
    <p v-if="!raids?.length" class="text-neutral-500">Aucun raid. Renseigne RAIDHELPER_API_KEY et RAIDHELPER_SERVER_ID puis synchronise.</p>
  </div>
</template>
