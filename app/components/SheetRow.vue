<script setup lang="ts">
/**
 * Ligne de la feuille de raid : avatar, nom du perso relie (pseudo Discord en info-bulle), icone de role.
 * Officier : crayon au survol pour choisir le perso du roster (liaison verrouillee et retenue pour ce compte Discord).
 */
type Char = { name: string, avatar: string | null, className: string | null, race: string | null } | null
const props = withDefaults(defineProps<{
  name: string
  character: Char
  className?: string | null
  role?: string | null
  signupId?: string | null
  tag?: string
  avatarSize?: number
  canEdit?: boolean
  characterItems?: { label: string, value: number }[]
}>(), { avatarSize: 30, characterItems: () => [] })
const emit = defineEmits<{ link: [signupId: string, characterId: number | null] }>()

// Couleurs de classe du jeu en tons clairs, toutes a la meme luminosite (HSL ~82 %) pour une palette harmonieuse
// sur le parchemin cuivre ; seule la teinte change d'une classe a l'autre
const PARCHMENT_CLASS_COLORS: Record<string, string> = {
  WARRIOR: '#f8d4aa', PALADIN: '#f8aad1', HUNTER: '#d4f8aa', ROGUE: '#f8f0aa', PRIEST: '#ddd5c6',
  SHAMAN: '#aacef8', MAGE: '#aae9f8', WARLOCK: '#b4aaf8', DRUID: '#f8c9aa'
}
const nameStyle = computed(() => {
  const color = PARCHMENT_CLASS_COLORS[(props.character?.className ?? props.className ?? '').toUpperCase().replace(/[^A-Z]/g, '')]
  return color ? { color } : undefined
})

const editing = ref(false)
const avatar = computed(() => props.character ?? { name: props.name, avatar: null, className: props.className ?? null, race: null })
const currentId = computed(() => props.characterItems.find(i => i.label === props.character?.name)?.value)

function pick(id: number) {
  editing.value = false
  if (props.signupId) emit('link', props.signupId, id)
}
</script>

<template>
  <li class="group-row" :class="{ 'is-unlinked': !character }">
    <CharacterAvatar :character="avatar" :size="avatarSize" />
    <template v-if="editing">
      <USelectMenu
        :items="characterItems" value-key="value" :model-value="currentId" size="xs" class="min-w-0 flex-1"
        placeholder="Choisir le perso" :search-input="{ placeholder: 'Rechercher' }" :loading="!characterItems.length"
        default-open @update:model-value="pick"
      />
      <button type="button" class="row-action" aria-label="Annuler" @click="editing = false"><UIcon name="i-lucide-x" class="size-4" /></button>
    </template>
    <template v-else>
      <NuxtLink v-if="character" :to="`/roster/${character.name}`" class="row-name hover:underline" :style="nameStyle" :title="`Inscrit sur Discord : ${name}`">{{ character.name }}</NuxtLink>
      <span v-else class="row-name" :style="nameStyle" title="Perso du roster non reconnu">{{ name }} <UIcon name="i-lucide-circle-help" class="size-3.5 align-[-2px] opacity-70" /></span>
      <span v-if="tag" class="row-tag">{{ tag }}</span>
      <button v-if="canEdit && signupId" type="button" class="row-action" aria-label="Changer le perso" title="Choisir le perso du roster" @click="editing = true">
        <UIcon name="i-lucide-pencil" class="size-3.5" />
      </button>
      <RoleIcon :role="role" :size="avatarSize > 28 ? 22 : 20" />
    </template>
  </li>
</template>

<style scoped>
.group-row {
  display: flex;
  align-items: center;
  gap: 0.6rem;
  min-height: 38px;
  padding: 3px 0;
  border-bottom: 1px solid var(--line);
}
.row-name {
  flex: 1;
  min-width: 0;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
  font-family: 'Alegreya', Georgia, serif;
  font-size: 1.05rem;
  font-weight: 700;
}
.is-unlinked .row-name { color: #8a3a14; }
.row-tag {
  flex-shrink: 0;
  font-size: 0.75rem;
  font-style: italic;
  color: var(--ink-soft);
}
/* Crayon discret, visible au survol de la ligne (toujours visible au tactile) */
.row-action {
  display: inline-flex;
  flex-shrink: 0;
  padding: 2px;
  border-radius: 4px;
  color: var(--ink-soft);
  opacity: 0;
  transition: opacity 0.15s, background 0.15s;
}
.group-row:hover .row-action, .row-action:focus-visible { opacity: 1; }
.row-action:hover { background: rgb(106 68 38 / 0.15); }
@media (hover: none) { .row-action { opacity: 0.7; } }
</style>
