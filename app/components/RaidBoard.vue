<script setup lang="ts">
/**
 * Panneau d'affichage de la taverne : le prochain raid en grand, les deux suivants en dessous.
 * Le cadre en bois (public/accueil/panneau.webp, 964 x 408) est decoupe en neuf (border-image) :
 * coins intacts, bords etires, planches du centre en fond, quelle que soit la largeur.
 */
interface BoardRaid { id: string | number, title: string, startAt: string | Date, leaderName: string | null, signups: number }
const props = defineProps<{ raids: BoardRaid[] }>()

const next = computed(() => props.raids[0])
const later = computed(() => props.raids.slice(1, 3))

const dayFmt = new Intl.DateTimeFormat('fr-FR', { weekday: 'long', day: 'numeric', month: 'long' })
const hourFmt = new Intl.DateTimeFormat('fr-FR', { hour: 'numeric', minute: '2-digit' })
const shortFmt = new Intl.DateTimeFormat('fr-FR', { weekday: 'short', day: 'numeric', month: 'short', hour: 'numeric', minute: '2-digit' })
const rel = new Intl.RelativeTimeFormat('fr-FR', { numeric: 'auto' })

const capitalize = (s: string) => s.charAt(0).toUpperCase() + s.slice(1)
const day = (d: string | Date) => capitalize(dayFmt.format(new Date(d)))
// « 21:00 » devient « 21 h », « 20:30 » devient « 20 h 30 »
const hour = (d: string | Date) => hourFmt.format(new Date(d)).replace(/:00$/, ' h').replace(':', ' h ')
function fromNow(d: string | Date) {
  const days = Math.round((new Date(d).setHours(0, 0, 0, 0) - new Date().setHours(0, 0, 0, 0)) / 86_400_000)
  return days <= 1 ? capitalize(rel.format(days, 'day')) : `Dans ${days} jours`
}
</script>

<template>
  <section class="board" aria-label="Panneau des raids">
    <p class="board-label">Prochain raid</p>

    <div v-if="next" class="flex flex-wrap items-end gap-x-8 gap-y-4">
      <div class="min-w-0 flex-1">
        <NuxtLink :to="`/raids/${next.id}`" class="board-title hover:underline">{{ next.title }}</NuxtLink>
        <p class="board-date">
          {{ day(next.startAt) }}, {{ hour(next.startAt) }}
          <span class="board-badge">{{ fromNow(next.startAt) }}</span>
        </p>
        <p class="board-meta">
          <span>{{ next.signups }} inscrit{{ next.signups > 1 ? 's' : '' }}</span>
          <span v-if="next.leaderName">, mené par {{ next.leaderName }}</span>
        </p>
      </div>
      <ul v-if="later.length" class="board-later">
        <li v-for="r in later" :key="r.id">
          <NuxtLink :to="`/raids/${r.id}`" class="hover:underline">{{ r.title }}</NuxtLink>
          <span class="opacity-70">, {{ shortFmt.format(new Date(r.startAt)) }}</span>
        </li>
      </ul>
    </div>

    <div v-else>
      <p class="board-title">Rien d'affiché pour le moment</p>
      <p class="board-meta">Les sorties planifiées sur Raid-Helper apparaîtront ici.</p>
    </div>
  </section>
</template>

<style scoped>
.board {
  /* Decoupe en neuf : top 63, right 60, bottom 56, left 56 (px de l'image) ; fill = planches au centre */
  border-style: solid;
  border-width: 54px 52px 48px 48px;
  border-image: url('/accueil/panneau.webp') 63 60 56 56 fill / 54px 52px 48px 48px stretch;
  padding: 0.25rem 0.75rem;
  color: #f1e2c4;
  filter: drop-shadow(0 6px 14px rgb(0 0 0 / 0.45));
}
@media (max-width: 640px) {
  .board {
    border-width: 38px 36px 34px 34px;
    border-image-width: 38px 36px 34px 34px;
    padding: 0;
  }
}
.board-label {
  font-size: 0.6875rem;
  font-weight: 600;
  letter-spacing: 0.12em;
  text-transform: uppercase;
  color: #e0a35c;
}
.board-title {
  display: block;
  font-family: 'Alegreya', Georgia, serif;
  font-size: clamp(1.5rem, 3vw, 2.25rem);
  font-weight: 700;
  line-height: 1.1;
  color: #f6e7c8;
  text-shadow: 0 2px 0 rgb(0 0 0 / 0.35);
}
.board-date {
  margin-top: 0.35rem;
  font-size: 1.05rem;
  color: #f1e2c4;
}
.board-badge {
  display: inline-block;
  white-space: nowrap;
  margin-left: 0.5rem;
  padding: 0.1rem 0.5rem;
  border-radius: 9999px;
  font-size: 0.75rem;
  font-weight: 600;
  color: #2a160c;
  background: #e0a35c;
  vertical-align: 0.1rem;
}
.board-meta {
  margin-top: 0.25rem;
  font-size: 0.875rem;
  color: rgb(241 226 196 / 0.75);
}
.board-later {
  font-size: 0.875rem;
  line-height: 1.6;
  color: rgb(241 226 196 / 0.85);
}
</style>
