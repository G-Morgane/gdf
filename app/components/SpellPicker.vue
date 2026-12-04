<script setup lang="ts">
/** Recherche d'un sort de la classe par son nom (francais, accents facultatifs) ; Entree prend le premier. */
const props = defineProps<{ spells: ClassSpell[], placeholder?: string }>()
const emit = defineEmits<{ pick: [spell: ClassSpell] }>()

const q = ref('')
const open = ref(false)
const active = ref(0)
const fold = (s: string) => s.normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase()
const matches = computed(() => {
  const n = fold(q.value.trim())
  if (!n) return []
  // Debut du nom d'abord, puis le nom qui contient la saisie
  const starts = props.spells.filter(s => fold(s.name).startsWith(n))
  const contains = props.spells.filter(s => !fold(s.name).startsWith(n) && fold(s.name).includes(n))
  return [...starts, ...contains].slice(0, 10)
})
watch(q, () => { active.value = 0; open.value = true })

function pick(s?: ClassSpell) {
  if (!s) return
  emit('pick', s)
  q.value = ''
  open.value = false
}
function key(e: KeyboardEvent) {
  if (e.key === 'ArrowDown') { active.value = Math.min(active.value + 1, matches.value.length - 1); e.preventDefault() }
  else if (e.key === 'ArrowUp') { active.value = Math.max(active.value - 1, 0); e.preventDefault() }
  else if (e.key === 'Enter') { pick(matches.value[active.value]); e.preventDefault() }
  else if (e.key === 'Escape') open.value = false
}
</script>

<template>
  <div class="spk">
    <UIcon name="i-lucide-search" class="spk-icon size-4" />
    <input
      v-model="q" type="text" :placeholder="placeholder ?? 'Ajouter un sort...'" autocomplete="off"
      role="combobox" :aria-expanded="open && !!matches.length" @keydown="key" @focus="open = true" @blur="open = false"
    >
    <ul v-if="open && matches.length" class="spk-list" role="listbox">
      <li
        v-for="(s, k) in matches" :key="s.id" role="option" :aria-selected="k === active" :class="{ 'is-on': k === active }"
        @mousedown.prevent="pick(s)" @mouseenter="active = k"
      >
        <img :src="itemIconUrl(s.icon, 'medium')" alt="" loading="lazy">
        <span>{{ s.name }}</span>
        <span class="spk-lvl">niv. {{ s.level }}</span>
      </li>
    </ul>
  </div>
</template>

<style scoped>
.spk { position: relative; display: flex; align-items: center; }
.spk-icon { position: absolute; left: 0.4rem; color: #6a4426; pointer-events: none; }
.spk input {
  width: 100%; padding: 0.3rem 0.4rem 0.3rem 1.7rem; border: 0; border-bottom: 1px dashed rgb(90 55 25 / 0.55); outline: 0;
  background: rgb(255 240 210 / 0.25); font-family: 'Alegreya', Georgia, serif; font-size: 0.95rem; color: #3a1f0f;
}
.spk input:focus { border-bottom: 1px solid #8b2a22; background: rgb(255 240 210 / 0.45); }
.spk input::placeholder { color: rgb(106 74 42 / 0.6); font-style: italic; }
.spk-list {
  position: absolute; top: 100%; left: 0; right: 0; z-index: 30; max-height: 18rem; overflow-y: auto; margin-top: 0.15rem;
  border: 1px solid #6b4a2a; border-radius: 0.3rem; background: #f3e2bf; box-shadow: 0 6px 16px rgb(40 20 8 / 0.35);
}
.spk-list li { display: flex; align-items: center; gap: 0.5rem; padding: 0.25rem 0.5rem; cursor: pointer; font-family: 'Alegreya', Georgia, serif; color: #3a1f0f; }
.spk-list li.is-on { background: rgb(107 52 36 / 0.16); }
.spk-list img { width: 1.25rem; height: 1.25rem; border-radius: 0.15rem; }
.spk-lvl { margin-left: auto; font-size: 0.75rem; font-style: italic; color: #6a4426; }
</style>
