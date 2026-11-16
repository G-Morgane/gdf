<script setup lang="ts">
const route = useRoute()
const { data, refresh } = await useFetch(`/api/raids/${route.params.id}`)
const { me } = useMe()
const { formatDate } = useWow()
const { public: { raidSize: defaultSize } } = useRuntimeConfig()
const raidSize = ref(defaultSize)
const proposal = ref<any>(null)
const loading = ref(false)
const toast = useToast()

const byRole = computed(() => {
  const out: Record<string, any[]> = { Tank: [], Healer: [], Melee: [], Ranged: [], Absent: [] }
  for (const s of data.value?.signups ?? []) (out[s.role ?? 'Absent'] ??= []).push(s)
  return out
})

async function optimize(save = false) {
  loading.value = true
  try {
    proposal.value = await $fetch(`/api/raids/${route.params.id}/optimize`, { method: 'POST', body: { raidSize: raidSize.value, save } })
    if (save) { toast.add({ title: 'Composition enregistrée' }); await refresh() }
  } catch (e: any) {
    toast.add({ title: 'Erreur', description: e?.data?.statusMessage ?? e.message, color: 'error' })
  } finally { loading.value = false }
}
</script>

<template>
  <div v-if="data" class="space-y-6">
    <div>
      <h1 class="text-2xl font-semibold">{{ data.raid.title }}</h1>
      <p class="text-neutral-500">{{ formatDate(data.raid.startAt) }}<span v-if="data.raid.leaderName">, par {{ data.raid.leaderName }}</span></p>
    </div>

    <div class="grid gap-4 md:grid-cols-5">
      <UCard v-for="(list, role) in byRole" :key="role">
        <template #header><span class="font-medium">{{ role }}</span><span class="ml-2 text-neutral-500">{{ list.length }}</span></template>
        <ul class="text-sm space-y-1">
          <li v-for="s in list" :key="s.id" class="flex items-center gap-2">
            <ClassBadge :class-name="s.className" :label="s.name" />
            <span class="ml-auto text-xs text-neutral-500">{{ s.specName ?? s.status }}</span>
          </li>
        </ul>
      </UCard>
    </div>

    <UCard>
      <template #header>
        <div class="flex items-center gap-3">
          <span class="font-medium">Composition proposée</span>
          <UInput v-model.number="raidSize" type="number" class="w-24 ml-auto" size="sm" />
          <UButton label="Optimiser" icon="i-lucide-sparkles" :loading="loading" size="sm" @click="optimize(false)" />
          <UButton v-if="me?.isOfficer && proposal" label="Enregistrer" variant="soft" size="sm" @click="optimize(true)" />
        </div>
      </template>
      <template v-if="proposal">
        <UAlert v-for="w in proposal.warnings" :key="w" color="warning" :title="w" class="mb-3" />
        <p class="text-sm text-neutral-500 mb-3">Score {{ proposal.score }}</p>
        <div class="grid gap-3 md:grid-cols-4">
          <div v-for="g in proposal.groups" :key="g.index" class="rounded border border-neutral-200 dark:border-neutral-800 p-3">
            <p class="text-xs uppercase text-neutral-500 mb-1">Groupe {{ g.index }}</p>
            <ul class="text-sm space-y-0.5">
              <li v-for="m in g.members" :key="m.name"><ClassBadge :class-name="m.className" :label="m.name" /><span class="text-xs text-neutral-500 ml-1">{{ m.role }}</span></li>
            </ul>
          </div>
        </div>
        <p v-if="proposal.bench.length" class="mt-3 text-sm">Banc : {{ proposal.bench.join(', ') }}</p>
      </template>
      <p v-else class="text-neutral-500">Clique sur Optimiser pour proposer des groupes à partir des inscrits.</p>
    </UCard>

    <UCard v-if="data.compositions[0]">
      <template #header><span class="font-medium">Composition enregistrée</span><span class="ml-2 text-xs text-neutral-500">{{ formatDate(data.compositions[0].createdAt) }}, score {{ data.compositions[0].score }}</span></template>
      <div class="grid gap-3 md:grid-cols-4">
        <div v-for="g in data.compositions[0].groups" :key="g.index" class="rounded border border-neutral-200 dark:border-neutral-800 p-3">
          <p class="text-xs uppercase text-neutral-500 mb-1">Groupe {{ g.index }}</p>
          <ul class="text-sm space-y-0.5">
            <li v-for="m in g.members" :key="m.name"><ClassBadge :class-name="m.className" :label="m.name" /><span class="text-xs text-neutral-500 ml-1">{{ m.specName }}</span></li>
          </ul>
        </div>
      </div>
      <p v-if="data.compositions[0].bench.length" class="mt-3 text-sm">Banc : {{ data.compositions[0].bench.join(', ') }}</p>
    </UCard>
  </div>
</template>
