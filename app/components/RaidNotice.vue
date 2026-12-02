<script setup lang="ts">
import { NuxtLink } from '#components'
/**
 * Affiche du prochain raid, clouee au mur de la taverne : plaque de cuir (public/accueil/taverne/plaque.webp,
 * 800 x 596, clous dans les coins). Zones de texte en % de l'image, polices en cqw (largeur de la plaque) :
 * tout suit sa taille.
 */
interface NoticeRaid { id: string | number, title: string, startAt: string | Date, leaderName: string | null, signups: number }
const props = defineProps<{ raids: NoticeRaid[] }>()

const next = computed(() => props.raids[0])

const dayFmt = new Intl.DateTimeFormat('fr-FR', { weekday: 'long', day: 'numeric', month: 'long' })
const hourFmt = new Intl.DateTimeFormat('fr-FR', { hour: 'numeric', minute: '2-digit' })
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
  <div class="notice-wrap">
    <component :is="next ? NuxtLink : 'div'" :to="next ? `/raids/${next.id}` : undefined" class="notice">
      <img src="/accueil/taverne/plaque.webp" alt="" width="800" height="596" class="notice-img" draggable="false">
      <div class="notice-text">
        <p class="notice-kicker">Prochain raid</p>
        <template v-if="next">
          <p class="notice-title">{{ next.title }}</p>
          <p class="notice-date">{{ day(next.startAt) }}, {{ hour(next.startAt) }}</p>
          <p class="notice-meta">{{ fromNow(next.startAt) }}, {{ next.signups }} inscrit{{ next.signups > 1 ? 's' : '' }}</p>
        </template>
        <template v-else>
          <p class="notice-title">Rien d'affiché</p>
          <p class="notice-meta">Les sorties Raid-Helper apparaîtront ici.</p>
        </template>
      </div>
    </component>
  </div>
</template>

<style scoped>
.notice-wrap {
  container-type: inline-size;
}
.notice {
  position: relative;
  display: block;
  aspect-ratio: 800 / 596;
  color: #3a1f0f;
}
.notice-img {
  position: absolute;
  inset: 0;
  width: 100%;
  height: 100%;
  user-select: none;
}
/* Zone utile entre les clous : x 12-88 %, y 11-89 % */
.notice-text {
  position: absolute;
  left: 12%;
  right: 12%;
  top: 11%;
  bottom: 11%;
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  gap: 2.2cqw;
  text-align: center;
  overflow: hidden;
}
.notice-kicker {
  font-family: 'Alegreya', Georgia, serif;
  font-size: 6cqw;
  font-weight: 700;
  font-variant: small-caps;
  letter-spacing: 0.06em;
  color: #6a3c1c;
}
.notice-title {
  font-family: 'Alegreya', Georgia, serif;
  font-size: 11cqw;
  font-weight: 800;
  line-height: 1.05;
  text-wrap: balance;
}
.notice-date {
  font-size: 6cqw;
  font-weight: 600;
}
.notice-meta {
  font-size: 5.6cqw;
  font-style: italic;
  line-height: 1.3;
  color: #4f2f18;
}
</style>
