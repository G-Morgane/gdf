<script setup lang="ts">
import { NuxtLink } from '#components'
/**
 * Affiche du prochain raid, clouee au mur de la taverne : plaque de cuir (public/accueil/taverne/plaque.webp,
 * 800 x 596, clous dans les coins), decoupee en neuf pour etre plus haute que l'image sans deformer les clous.
 * Zones de texte en %, polices en cqw (largeur de la plaque) :
 * tout suit sa taille.
 */
interface NoticeRaid { id: string | number, title: string, startAt: string | Date, leaderName: string | null, signups: number }
const props = defineProps<{ raids: NoticeRaid[] }>()

const next = computed(() => props.raids[0])

// Places du prochain raid, d'apres sa feuille (composition enregistree ou proposee) : total et par role
const { data: sheet } = useLazyFetch(() => `/api/raids/${next.value?.id}`, { server: false, immediate: !!next.value, pick: ['sheet'] })
const places = computed(() => {
  const s = sheet.value?.sheet
  if (!s) return null
  const members = s.groups.flatMap(g => g.members)
  return { taken: members.length, size: s.raidSize, free: Math.max(0, s.raidSize - members.length), targets: raidRoleTargets(s.raidSize), counts: raidRoleCounts(members) }
})

const dayFmt = new Intl.DateTimeFormat('fr-FR', { weekday: 'long', day: 'numeric', month: 'short' })
const hourFmt = new Intl.DateTimeFormat('fr-FR', { hour: 'numeric', minute: '2-digit' })
const rel = new Intl.RelativeTimeFormat('fr-FR', { numeric: 'auto' })
const capitalize = (s: string) => s.charAt(0).toUpperCase() + s.slice(1)
const day = (d: string | Date) => capitalize(dayFmt.format(new Date(d)))
// « 21:00 » devient « 21 h », « 20:30 » devient « 20 h 30 »
const hour = (d: string | Date) => hourFmt.format(new Date(d)).replace(/:00$/, '\u00a0h').replace(':', '\u00a0h\u00a0')
function fromNow(d: string | Date) {
  const days = Math.round((new Date(d).setHours(0, 0, 0, 0) - new Date().setHours(0, 0, 0, 0)) / 86_400_000)
  return days <= 1 ? capitalize(rel.format(days, 'day')) : `Dans ${days} jours`
}
</script>

<template>
  <div class="notice-wrap">
    <component :is="next ? NuxtLink : 'div'" :to="next ? `/raids/${next.id}` : undefined" class="notice">
      <!-- Teinte de la carte des donjons voisine, mesuree a l'ecran : chaque canal ramene vers son brun rouge -->
      <svg width="0" height="0" class="absolute" aria-hidden="true">
        <filter id="notice-tint" color-interpolation-filters="sRGB">
          <feColorMatrix type="matrix" values="0.70 0 0 0 0  0 0.50 0 0 0  0 0 0.42 0 0  0 0 0 1 0" />
        </filter>
      </svg>
      <span class="notice-under" aria-hidden="true" />
      <span class="notice-img" aria-hidden="true" />
      <div class="notice-text">
        <p class="notice-kicker">Prochain raid<template v-if="next">, {{ fromNow(next.startAt).toLowerCase() }}</template></p>
        <template v-if="next">
          <p class="notice-title">{{ next.title }}</p>
          <p class="notice-date">{{ day(next.startAt) }}, <span class="whitespace-nowrap">{{ hour(next.startAt) }}</span></p>
          <p v-if="!places" class="notice-meta">{{ next.signups }} inscrit{{ next.signups > 1 ? 's' : '' }}</p>
          <template v-if="places">
            <p class="notice-places" :class="{ 'is-full': !places.free }">
              {{ places.free ? `${places.taken}/${places.size}, ${places.free} place${places.free > 1 ? 's' : ''} libre${places.free > 1 ? 's' : ''}` : `Complet, ${places.size}/${places.size}` }}
            </p>
            <p class="notice-roles">
              <span><RoleIcon role="Tank" />{{ places.counts.tanks }}/{{ places.targets.tanks }}</span>
              <span><RoleIcon role="Healer" />{{ places.counts.healers }}/{{ places.targets.healers }}</span>
              <span><RoleIcon role="Melee" />{{ places.counts.dps }}/{{ places.targets.dps }}</span>
            </p>
          </template>
        </template>
        <template v-else>
          <p class="notice-title">Rien d'affiché</p>
          <p class="notice-meta">Les sorties Raid-Helper apparaîtront ici.</p>
        </template>
      </div>
    </component>
    <!-- Acces aux logs, en haut de la plaque entre les clous : lien frere (pas imbrique dans le lien du raid) -->
    <NuxtLink to="/logs" class="notice-logs">Logs des raids</NuxtLink>
  </div>
</template>

<style scoped>
.notice-wrap {
  position: relative;
  container-type: inline-size;
}
.notice-logs {
  position: absolute;
  top: 4.5cqw;
  left: 50%;
  transform: translateX(-50%) rotate(-1deg);
  padding: 0.6cqw 2.4cqw;
  border-radius: 1.2cqw;
  font-family: 'Almendra', 'Alegreya', Georgia, serif;
  font-size: 5.4cqw;
  font-weight: 700;
  font-variant: small-caps;
  letter-spacing: 0.06em;
  white-space: nowrap;
  color: #f1dcb4;
  background: rgb(28 10 2 / 0.55);
  box-shadow: inset 0 0 0 0.25cqw rgb(241 220 180 / 0.25);
  transition: background 0.15s, color 0.15s;
}
.notice-logs:hover { background: rgb(28 10 2 / 0.8); color: #fff3d6; }
.notice {
  position: relative;
  display: block;
  aspect-ratio: 800 / 840;
  /* Encre brune ecrite a la main, comme les traits de la carte voisine */
  color: #1c0a02;
  /* Ecrit a la main, comme les titres du livre */
  font-family: 'Almendra', 'Alegreya', Georgia, serif;
}
/* Cuir sous la plaque decoupee : bouche les fentes d'un pixel entre les morceaux (arrondis de position) */
.notice-under, .notice-img {
  /* Ton de la carte des donjons voisine : cuir plus sombre et mat, dans l'ombre de la salle */
  filter: sepia(0.85) saturate(1.5) brightness(0.68) hue-rotate(-6deg) url(#notice-tint);
}
.notice-under {
  position: absolute;
  inset: 2.5cqw;
  border-radius: 2cqw;
  background: url('/accueil/taverne/plaque.webp') 50% 50% / 130% 130% no-repeat;
  pointer-events: none;
}
.notice-img {
  position: absolute;
  inset: 0;
  /* Coins de 100 px (clous) gardes tels quels, bords et centre etires */
  border-style: solid;
  border-width: 12.5cqw;
  border-image: url('/accueil/taverne/plaque.webp') 100 fill / 12.5cqw stretch;
  user-select: none;
  pointer-events: none;
}
/* Zone utile entre les clous : x 12-88 %, y 8-92 % (les clous sont dans les coins, le texte centre passe entre) */
.notice-text {
  position: absolute;
  left: 12%;
  right: 12%;
  top: 9%;
  bottom: 9%;
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  gap: 0.7cqw;
  line-height: 1.15;
  text-align: center;
  /* L'encre se multiplie avec le cuir (grain et ombres passent a travers), legere bavure, ecrit un peu de travers */
  mix-blend-mode: multiply;
  text-shadow: 0 0 0.25cqw rgb(28 10 2 / 0.35);
  transform: rotate(-1deg);
  overflow: hidden;
}
.notice-kicker {
  font-size: 6.4cqw;
  font-weight: 700;
  font-variant: small-caps;
  letter-spacing: 0.06em;
  color: #2a1206;
  opacity: 0.85;
}
.notice-title {
  font-size: 11.0cqw;
  font-weight: 700;
  line-height: 1;
  text-wrap: balance;
}
.notice-date {
  font-size: 7.4cqw;
  font-weight: 600;
}
.notice-meta {
  font-size: 6.7cqw;
  font-style: italic;
  line-height: 1.2;
  color: #2a1206;
}
.notice-places {
  font-size: 7.6cqw;
  font-weight: 700;
  color: #12300a;
}
.notice-places.is-full { color: #5a0f08; }
.notice-roles {
  display: flex;
  gap: 4cqw;
  font-size: 7.4cqw;
  font-weight: 700;
  font-variant-numeric: tabular-nums;
}
.notice-roles span { display: inline-flex; align-items: center; gap: 1cqw; }
.notice-roles img { width: 8cqw; height: 8cqw; filter: sepia(0.5) contrast(1.1); }
</style>
