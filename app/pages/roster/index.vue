<script setup lang="ts">
const { data: roster } = await useFetch('/api/roster')
const { me } = useMe()
const openNew = ref(false)
const { classLabel, formatDate } = useWow()
const search = ref('')
const classFilter = ref<string | null>(null)
const classes = computed(() => [...new Set((roster.value ?? []).map(c => c.className).filter(Boolean))].sort() as string[])
const rows = computed(() => (roster.value ?? []).filter(c => c.name.toLowerCase().includes(search.value.toLowerCase()) && (!classFilter.value || c.className === classFilter.value)))
const columns = [
  { accessorKey: 'name', header: 'Personnage' },
  { accessorKey: 'className', header: 'Classe' },
  { accessorKey: 'specName', header: 'Spé' },
  { accessorKey: 'bisObtained', header: 'BiS' },
  { accessorKey: 'level', header: 'Niveau' },
  { accessorKey: 'averageItemLevel', header: 'iLvl' },
  { accessorKey: 'guildRank', header: 'Rang' },
  { accessorKey: 'lastSeenAt', header: 'Vu le' },
  { accessorKey: 'updatedAt', header: 'Mis à jour' }
]
</script>

<template>
  <div class="space-y-4">
    <div class="flex items-center gap-4">
      <h1 class="text-2xl font-semibold">Roster</h1>
      <span class="text-sm text-neutral-500">{{ rows.length }} personnage(s)</span>
      <UInput v-model="search" placeholder="Rechercher" icon="i-lucide-search" class="ml-auto w-64" />
      <UButton v-if="me?.isOfficer" icon="i-lucide-user-plus" label="Ajouter un joueur" @click="openNew = true" />
    </div>
    <div class="flex flex-wrap gap-1.5">
      <UButton size="xs" :variant="classFilter === null ? 'solid' : 'ghost'" color="neutral" label="Toutes" @click="classFilter = null" />
      <UButton v-for="c in classes" :key="c" size="xs" :variant="classFilter === c ? 'solid' : 'ghost'" color="neutral" @click="classFilter = classFilter === c ? null : c"><ClassBadge :class-name="c" /></UButton>
    </div>
    <UTable :data="rows" :columns="columns">
      <template #name-cell="{ row }">
        <NuxtLink :to="`/roster/${row.original.name}`" class="flex items-center gap-2.5 font-medium hover:underline">
          <CharacterAvatar :character="row.original" :size="28" />{{ row.original.name }}
        </NuxtLink>
      </template>
      <template #className-cell="{ row }"><ClassBadge :class-name="row.original.className" /><span class="text-xs text-neutral-500 ml-1">{{ row.original.note }}</span></template>
      <template #specName-cell="{ row }">{{ row.original.specName ?? '' }}<span v-if="!row.original.isMain" class="ml-1 text-xs text-neutral-500">reroll</span></template>
      <template #bisObtained-cell="{ row }"><span v-if="row.original.bisTotal" class="tabular-nums">{{ row.original.bisObtained }} / {{ row.original.bisTotal }}</span></template>
      <template #averageItemLevel-cell="{ row }">{{ row.original.averageItemLevel ? Math.round(row.original.averageItemLevel) : '' }}</template>
      <template #lastSeenAt-cell="{ row }">{{ formatDate(row.original.lastSeenAt) }}</template>
      <template #updatedAt-cell="{ row }">{{ formatDate(row.original.updatedAt) }}</template>
    </UTable>
    <p v-if="!rows.length" class="text-neutral-500">Aucun personnage. Ajoute un joueur ou importe un export de l'addon depuis la page Import.</p>
    <UModal v-model:open="openNew" title="Ajouter un joueur">
      <template #body><NewPlayerForm @created="n => navigateTo(`/roster/${n}?tab=butin`)" @cancel="openNew = false" /></template>
    </UModal>
  </div>
</template>
