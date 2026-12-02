<script setup lang="ts">
/** Liens du menu lateral, par groupe : petites enseignes, le lien actif eclaire comme par une lanterne. */
defineProps<{
  groups: { label: string, links: { label: string, to: string, icon: string }[] }[]
  isActive: (to: string) => boolean
}>()
</script>

<template>
  <nav class="space-y-5 px-3 py-2">
    <div v-for="g in groups" :key="g.label">
      <p class="nav-group">{{ g.label }}</p>
      <NuxtLink
        v-for="l in g.links" :key="l.to" :to="l.to"
        class="nav-link"
        :class="isActive(l.to) && 'is-active'"
      >
        <UIcon :name="l.icon" class="size-4 shrink-0" />
        {{ l.label }}
      </NuxtLink>
    </div>
  </nav>
</template>

<style scoped>
.nav-group {
  display: flex;
  align-items: center;
  gap: 0.5rem;
  margin-bottom: 0.25rem;
  padding: 0 0.5rem;
  font-family: 'Alegreya', Georgia, serif;
  font-size: 0.75rem;
  font-weight: 700;
  text-transform: uppercase;
  letter-spacing: 0.1em;
  color: var(--color-gold-600);
}
.nav-group::after {
  content: '';
  flex: 1;
  height: 1px;
  background: linear-gradient(90deg, var(--color-gold-800), transparent);
}
.nav-link {
  display: flex;
  align-items: center;
  gap: 0.625rem;
  padding: 0.375rem 0.625rem;
  border-radius: 0.25rem;
  border: 1px solid transparent;
  font-family: 'Alegreya', Georgia, serif;
  font-size: 1rem;
  color: var(--ui-text-muted);
  transition: color 0.15s, background-color 0.15s;
}
.nav-link:hover {
  color: var(--color-parchment);
  background: rgb(255 190 120 / 0.05);
}
/* Actif : petite plaque de parchemin, comme les etiquettes de la taverne */
.nav-link.is-active {
  color: var(--color-ink);
  font-weight: 700;
  background: linear-gradient(var(--color-parchment), var(--color-parchment-dark));
  border-color: #8a5a2b;
  box-shadow: 0 2px 6px rgb(0 0 0 / 0.45), 0 0 14px rgb(255 160 80 / 0.15);
}
.nav-link.is-active :deep(svg),
.nav-link.is-active > span {
  color: #8a3a14;
}
</style>
