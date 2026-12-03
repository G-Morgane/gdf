<script setup lang="ts">
/**
 * Raids de la guilde : un parchemin cloue devant la taverne floutee, comme la feuille d'un raid.
 * Raids a venir puis raids passes ; un clic en dehors du parchemin ramene a la taverne.
 */
definePageMeta({ layout: false })
const { data: raids, refresh } = await useFetch('/api/raids')
const { me } = useMe()
const syncing = ref(false)
const toast = useToast()
async function sync() {
  syncing.value = true
  try {
    const res = await $fetch('/api/sync/raidhelper', { method: 'POST' })
    toast.add({ title: 'Raid-Helper', description: String((res as any)?.result ?? 'ok') })
    await refresh()
  } catch (e) {
    toast.add({ title: 'Erreur', description: errorMessage(e), color: 'error' })
  } finally { syncing.value = false }
}

const dayFmt = new Intl.DateTimeFormat('fr-FR', { weekday: 'long', day: 'numeric', month: 'long' })
const hourFmt = new Intl.DateTimeFormat('fr-FR', { hour: 'numeric', minute: '2-digit' })
function when(d: string | Date) {
  const date = new Date(d)
  const day = dayFmt.format(date)
  return `${day.charAt(0).toUpperCase()}${day.slice(1)}, ${hourFmt.format(date).replace(/:00$/, ' h').replace(':', ' h ')}`
}
function relative(d: string | Date) {
  const days = Math.round((new Date(d).setHours(0, 0, 0, 0) - new Date().setHours(0, 0, 0, 0)) / 86_400_000)
  if (days === 0) return 'Ce soir'
  if (days === 1) return 'Demain'
  return days > 0 ? `Dans ${days} jours` : days === -1 ? 'Hier' : `Il y a ${-days} jours`
}
// A venir : du plus proche au plus lointain ; passes : du plus recent au plus ancien
const now = Date.now()
const upcoming = computed(() => (raids.value ?? []).filter(r => new Date(r.startAt).getTime() >= now - 6 * 3_600_000).reverse())
const past = computed(() => (raids.value ?? []).filter(r => new Date(r.startAt).getTime() < now - 6 * 3_600_000))
const sections = computed(() => [
  { label: 'À venir', items: upcoming.value, empty: 'Aucun raid prévu sur Raid-Helper.' },
  { label: 'Passés', items: past.value, empty: 'Aucun raid passé.' }
])
</script>

<template>
  <TavernScene class="raids-scene">
    <section class="list-frame">
      <div class="list-sheet">
        <header class="flex flex-wrap items-center gap-3">
          <h1 class="list-title">Raids de la guilde</h1>
          <button v-if="me?.isOfficer" type="button" class="list-btn ml-auto" :disabled="syncing" @click="sync">
            <UIcon name="i-lucide-refresh-cw" class="size-4" :class="syncing && 'animate-spin'" /> Synchroniser Raid-Helper
          </button>
        </header>
        <template v-for="s in sections" :key="s.label">
          <div class="list-subtitle">
            <h2>{{ s.label }}</h2>
            <span class="list-rule" />
          </div>
          <ul v-if="s.items.length">
            <li v-for="r in s.items" :key="r.id">
              <NuxtLink :to="`/raids/${r.id}`" class="list-row">
                <span class="list-name">{{ r.title }}</span>
                <span class="list-when">{{ when(r.startAt) }}<template v-if="r.leaderName">, mené par {{ r.leaderName }}</template></span>
                <span class="list-rel">{{ relative(r.startAt) }}</span>
                <span class="list-count"><b>{{ r.signups }}</b> inscrit{{ r.signups > 1 ? 's' : '' }}</span>
              </NuxtLink>
            </li>
          </ul>
          <p v-else class="list-empty">{{ s.empty }}</p>
        </template>
      </div>
    </section>
  </TavernScene>
</template>

<style scoped>
/* Meme parchemin cloue que la feuille d'un raid (public/accueil/parchemin.webp, decoupe en neuf) */
.list-frame {
  --fw: 64px;
  display: flex;
  flex-direction: column;
  min-height: 0;
  max-height: 100%;
  border-style: solid;
  border-width: var(--fw);
  border-image: url('/accueil/parchemin.webp?v=2') 100 fill / var(--fw) stretch round;
  filter: drop-shadow(0 10px 20px rgb(0 0 0 / 0.5));
}
.list-sheet {
  min-height: 0;
  overflow-y: auto;
  margin: -22px;
  padding: 0.5rem 0.75rem;
  color: #3a1f0f;
  scrollbar-width: thin;
  scrollbar-color: rgb(106 68 38 / 0.5) transparent;
}
@media (max-width: 640px) {
  .list-frame { --fw: 44px; }
  .list-sheet { margin: -16px; padding: 0.25rem; }
}
.list-title { font-family: 'Alegreya', Georgia, serif; font-size: clamp(1.75rem, 3.4vw, 2.6rem); font-style: italic; font-weight: 800; line-height: 1; color: #5a1d0e; }
.list-btn {
  display: inline-flex;
  align-items: center;
  gap: 0.4rem;
  padding: 0.4rem 0.8rem;
  border: 1px solid rgb(106 68 38 / 0.45);
  border-radius: 0.375rem;
  font-family: 'Alegreya', Georgia, serif;
  font-weight: 700;
  background: rgb(120 80 40 / 0.1);
}
.list-btn:hover:not(:disabled) { background: rgb(120 80 40 / 0.2); }
.list-btn:disabled { opacity: 0.6; }
.list-subtitle { display: flex; align-items: center; gap: 1rem; margin: 1.1rem 0 0.3rem; }
.list-subtitle h2 { font-family: 'Alegreya', Georgia, serif; font-size: clamp(1.35rem, 2.4vw, 1.85rem); font-style: italic; font-weight: 800; color: #4a1f0e; white-space: nowrap; }
.list-rule { flex: 1; height: 2px; background: rgb(106 68 38 / 0.3); }
.list-row {
  display: grid;
  grid-template-columns: minmax(0, 1fr) auto;
  gap: 0 1rem;
  padding: 0.55rem 0.6rem;
  border-bottom: 1px solid rgb(106 68 38 / 0.25);
  border-radius: 0.25rem;
  transition: background 0.15s;
}
.list-row:hover { background: rgb(120 80 40 / 0.12); }
.list-name { font-family: 'Almendra', 'Alegreya', Georgia, serif; font-size: 1.25rem; font-weight: 700; color: #5a1d0e; }
.list-when { grid-row: 2; font-family: 'Alegreya', Georgia, serif; font-size: 0.95rem; color: #6a4426; }
.list-rel { justify-self: end; font-family: 'Alegreya', Georgia, serif; font-style: italic; font-weight: 700; color: #8b2a22; }
.list-count { grid-row: 2; justify-self: end; font-family: 'Alegreya', Georgia, serif; font-size: 0.95rem; color: #6a4426; }
.list-count b { color: #3a1f0f; }
.list-empty { padding: 0.4rem 0.6rem; font-style: italic; color: #6a4426; }
</style>
