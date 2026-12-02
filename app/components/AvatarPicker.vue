<script setup lang="ts">
/**
 * Choix du portrait d'un personnage : ceux de sa classe d'abord, puis tous les autres par planche.
 * « Avatar automatique » revient au portrait attribue selon la classe.
 */
const props = defineProps<{ character: { name: string, avatar?: string | null, className?: string | null, race?: string | null } }>()
const emit = defineEmits<{ select: [avatar: string | null] }>()
const open = defineModel<boolean>('open', { default: false })

const current = computed(() => characterAvatar(props.character))
const automatic = computed(() => defaultAvatar(props.character.name, props.character.className, props.character.race))
const forClass = computed(() => AVATARS.filter(a => props.character.className && a.classes.includes(props.character.className as WowClass)))
const others = computed(() => AVATAR_SHEETS.map(s => ({
  label: s.label,
  avatars: AVATARS.filter(a => a.sheet === s.id && !forClass.value.includes(a))
})).filter(g => g.avatars.length))

function pick(id: string | null) {
  emit('select', id)
  open.value = false
}
</script>

<template>
  <UModal v-model:open="open" title="Choisir un avatar" :ui="{ content: 'max-w-3xl' }">
    <template #body>
      <div class="space-y-5">
        <div class="flex items-center gap-3">
          <img :src="avatarUrl(automatic)" alt="" class="size-12 rounded-md">
          <div class="flex-1 text-sm">
            <p class="text-highlighted">Avatar automatique</p>
            <p class="text-muted">Attribué selon la classe, il change si la classe change.</p>
          </div>
          <UButton size="sm" variant="outline" color="neutral" label="Utiliser" :disabled="!character.avatar" @click="pick(null)" />
        </div>

        <section v-if="forClass.length">
          <p class="mb-2 text-[11px] font-medium uppercase tracking-wider text-dimmed">Pour ta classe</p>
          <div class="grid grid-cols-5 gap-2 sm:grid-cols-8">
            <button
              v-for="a in forClass" :key="a.id" type="button" class="avatar-choice" :class="{ 'is-current': a.id === current && character.avatar }"
              :aria-label="`Avatar ${a.id}`" @click="pick(a.id)"
            >
              <img :src="avatarUrl(a.id)" alt="" loading="lazy">
            </button>
          </div>
        </section>

        <section v-for="g in others" :key="g.label">
          <p class="mb-2 text-[11px] font-medium uppercase tracking-wider text-dimmed">{{ g.label }}</p>
          <div class="grid grid-cols-5 gap-2 sm:grid-cols-8">
            <button
              v-for="a in g.avatars" :key="a.id" type="button" class="avatar-choice" :class="{ 'is-current': a.id === current && character.avatar }"
              :aria-label="`Avatar ${a.id}`" @click="pick(a.id)"
            >
              <img :src="avatarUrl(a.id)" alt="" loading="lazy">
            </button>
          </div>
        </section>
      </div>
    </template>
  </UModal>
</template>

<style scoped>
.avatar-choice {
  border-radius: 0.5rem;
  overflow: hidden;
  outline: 2px solid transparent;
  outline-offset: 2px;
  transition: outline-color 0.15s, transform 0.15s;
}
.avatar-choice:hover {
  outline-color: var(--ui-border-accented);
  transform: translateY(-1px);
}
.avatar-choice.is-current {
  outline-color: var(--ui-primary);
}
.avatar-choice img {
  display: block;
  width: 100%;
  aspect-ratio: 1;
}
</style>
