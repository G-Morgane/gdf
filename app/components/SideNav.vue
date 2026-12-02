<script setup lang="ts">
/** Liens du menu lateral, par groupe. */
defineProps<{
  groups: { label: string, links: { label: string, to: string, icon: string }[] }[]
  isActive: (to: string) => boolean
}>()
</script>

<template>
  <nav class="space-y-5 px-3 py-2">
    <div v-for="g in groups" :key="g.label">
      <p class="mb-1 px-2 text-[11px] font-medium uppercase tracking-wider text-dimmed">{{ g.label }}</p>
      <NuxtLink
        v-for="l in g.links" :key="l.to" :to="l.to"
        class="flex items-center gap-2.5 rounded-md px-2 py-1.5 text-sm transition-colors"
        :class="isActive(l.to) ? 'bg-accented text-highlighted' : 'text-muted hover:bg-elevated hover:text-highlighted'"
      >
        <UIcon :name="l.icon" class="size-4 shrink-0" :class="isActive(l.to) && 'text-primary'" />
        {{ l.label }}
      </NuxtLink>
    </div>
  </nav>
</template>
