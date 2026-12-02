<script setup lang="ts">
/** Donjons utiles a la guilde : qui y gagne quoi, et un groupe de 5 propose pour chacun. */
const { me } = useMe()
const { classColor } = useWow()
const toast = useToast()
const { data, refresh } = await useFetch('/api/dungeons', { key: 'guild-dungeons' })
const open = ref<number | null>(null)
const syncing = ref(false)

async function sync() {
  syncing.value = true
  toast.add({ title: 'Import des listes Wowhead lancé (environ 2 minutes)', color: 'neutral' })
  try {
    const r = await $fetch<{ result: string }>('/api/sync/wowhead', { method: 'POST' })
    toast.add({ title: r.result, color: 'success' })
    await refresh()
  } catch (e) { toast.add({ title: errorMessage(e), color: 'error' }) } finally { syncing.value = false }
}
</script>

<template>
  <div class="space-y-4">
    <div class="flex flex-wrap items-center gap-3">
      <h1 class="text-3xl font-bold">Donjons</h1>
      <span class="text-sm text-neutral-400">Classés selon ce que chaque membre (niveau 55+) peut y gagner, d'après les listes BiS Wowhead de sa spé.</span>
      <UButton v-if="me?.isOfficer" class="ml-auto" size="sm" variant="outline" icon="i-lucide-refresh-cw" label="Mettre à jour les listes Wowhead" :loading="syncing" @click="sync" />
    </div>

    <UCard v-if="!data?.imported">
      <p class="text-sm text-neutral-300">Les listes BiS Wowhead ne sont pas encore importées.<template v-if="me?.isOfficer"> Lance la mise à jour ci-dessus.</template></p>
    </UCard>

    <template v-else>
      <div class="grid gap-4 lg:grid-cols-2">
        <UCard v-for="(d, i) in data.dungeons" :key="d.zoneId">
          <template #header>
            <div class="flex flex-wrap items-baseline gap-3">
              <span class="text-lg font-bold tabular-nums text-gold-300">#{{ i + 1 }}</span>
              <span class="text-base">{{ d.zoneName }}</span>
              <span class="text-xs normal-case text-neutral-400">{{ d.players }} membre(s) intéressé(s)</span>
              <UBadge class="ml-auto" color="primary" variant="subtle">Intérêt {{ d.score }}</UBadge>
            </div>
          </template>

          <p class="mb-1 text-[11px] uppercase tracking-wider text-neutral-500">Groupe proposé</p>
          <ul class="mb-3 grid gap-1 text-sm sm:grid-cols-2">
            <li v-for="m in d.group" :key="m.name" class="flex items-center gap-2">
              <RoleIcon v-if="m.role in ROLE_LABELS" :role="m.role" :size="20" />
              <UIcon v-else name="i-lucide-user" class="size-4 text-neutral-400" />
              <NuxtLink :to="`/roster/${m.name}?tab=donjons`" class="font-medium hover:underline" :style="{ color: classColor(m.className) }">{{ m.name }}</NuxtLink>
              <span v-if="m.helper" class="text-xs text-neutral-500">accompagne</span>
              <span v-else class="text-xs tabular-nums text-neutral-400">intérêt {{ m.score }}</span>
            </li>
            <li v-if="d.group.length < 5" class="text-xs text-neutral-500">Il manque {{ 5 - d.group.length }} joueur(s) d'un rôle utile.</li>
          </ul>

          <UButton size="xs" variant="ghost" color="neutral" :icon="open === d.zoneId ? 'i-lucide-chevron-up' : 'i-lucide-chevron-down'" :label="open === d.zoneId ? 'Masquer le détail' : 'Qui y gagne quoi'" @click="open = open === d.zoneId ? null : d.zoneId" />
          <ul v-if="open === d.zoneId" class="mt-2 space-y-2 text-sm">
            <li v-for="e in d.entries" :key="e.name">
              <div class="flex items-baseline gap-2">
                <NuxtLink :to="`/roster/${e.name}?tab=donjons`" class="font-medium hover:underline" :style="{ color: classColor(e.className) }">{{ e.name }}</NuxtLink>
                <span class="text-xs text-neutral-500">{{ e.specName }}, {{ e.slots }} emplacement(s)</span>
                <span class="ml-auto text-xs tabular-nums text-neutral-400">{{ e.score }}</span>
              </div>
              <p class="text-xs">
                <template v-for="(it, k) in e.items" :key="it.id"><template v-if="k">, </template><ItemName :id="it.id" :name="it.name" :quality="it.quality" /><span class="text-neutral-500"> ({{ it.boss }})</span></template>
              </p>
            </li>
          </ul>
        </UCard>
      </div>

      <UCard v-if="data.unmapped.length">
        <template #header><span>Sans liste Wowhead</span><span class="ml-2 text-neutral-500">{{ data.unmapped.length }}</span></template>
        <p class="mb-2 text-xs text-neutral-500">Spécialisation non renseignée, ou pas encore couverte par Wowhead (druide farouche par exemple).</p>
        <p class="text-sm">
          <template v-for="(u, k) in data.unmapped" :key="u.name"><template v-if="k">, </template><NuxtLink :to="`/roster/${u.name}?tab=butin`" class="hover:underline" :style="{ color: classColor(u.className) }">{{ u.name }}</NuxtLink><span class="text-neutral-500"> ({{ u.specName ?? 'spé ?' }})</span></template>
        </p>
      </UCard>
    </template>
  </div>
</template>
