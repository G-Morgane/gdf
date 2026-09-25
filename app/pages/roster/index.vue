<script setup lang="ts">
const { data: roster } = await useFetch('/api/roster')
const { classLabel, formatDate } = useWow()
const search = ref('')
const rows = computed(() => (roster.value ?? []).filter(c => c.name.toLowerCase().includes(search.value.toLowerCase())))
const columns = [
  { accessorKey: 'name', header: 'Personnage' },
  { accessorKey: 'className', header: 'Classe' },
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
      <UInput v-model="search" placeholder="Rechercher" icon="i-lucide-search" class="ml-auto w-64" />
    </div>
    <UTable :data="rows" :columns="columns">
      <template #name-cell="{ row }">
        <NuxtLink :to="`/roster/${row.original.name}`" class="font-medium hover:underline">{{ row.original.name }}</NuxtLink>
      </template>
      <template #className-cell="{ row }"><ClassBadge :class-name="row.original.className" /></template>
      <template #averageItemLevel-cell="{ row }">{{ row.original.averageItemLevel ? Math.round(row.original.averageItemLevel) : '' }}</template>
      <template #lastSeenAt-cell="{ row }">{{ formatDate(row.original.lastSeenAt) }}</template>
      <template #updatedAt-cell="{ row }">{{ formatDate(row.original.updatedAt) }}</template>
    </UTable>
    <p v-if="!rows.length" class="text-neutral-500">Aucun personnage. Importe un export de l'addon depuis la page Import.</p>
  </div>
</template>
