<script setup lang="ts">
/**
 * Pancarte suspendue a la barre de la taverne : « Prochain raid » sur la plaque, le raid sur le parchemin.
 * Image public/accueil/pancarte.webp (640 x 848, cordes en haut). Les zones de texte sont en % de l'image et
 * les tailles de police en cqw (largeur de la pancarte) : tout suit sa taille.
 * Elle se balance doucement (usePendulum, moins fort que l'enseigne) ; un clic la pousse.
 * `still` : immobile (pancarte accrochee au mur de la taverne).
 */
interface NoticeRaid { id: string | number, title: string, startAt: string | Date, leaderName: string | null, signups: number }
const props = defineProps<{ raids: NoticeRaid[], still?: boolean }>()

const next = computed(() => props.raids[0])
const later = computed(() => props.raids.slice(1, 3))

const el = ref<HTMLElement>()
// Choix fixe a la creation : pas de pendule du tout quand la pancarte est immobile
const pendulum = props.still ? null : usePendulum(el, { strength: 0.45 })
const swingStyle = computed(() => pendulum?.style.value)
function onClick(e: MouseEvent) {
  if (!pendulum) return
  // Pas de poussee quand on clique un lien du parchemin
  if ((e.target as HTMLElement).closest('a')) return
  const r = el.value!.getBoundingClientRect()
  pendulum.push(e.clientX > r.left + r.width / 2 ? -1 : 1)
}

const dayFmt = new Intl.DateTimeFormat('fr-FR', { weekday: 'long', day: 'numeric', month: 'long' })
const hourFmt = new Intl.DateTimeFormat('fr-FR', { hour: 'numeric', minute: '2-digit' })
const shortFmt = new Intl.DateTimeFormat('fr-FR', { weekday: 'short', day: 'numeric', month: 'short' })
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
    <div ref="el" class="notice" :class="{ 'is-still': still }" :style="swingStyle" @click="onClick">
      <img src="/accueil/pancarte.webp" alt="" width="640" height="848" class="notice-img" draggable="false">

      <p class="notice-plaque">Prochain raid</p>

      <div class="notice-paper">
        <template v-if="next">
          <NuxtLink :to="`/raids/${next.id}`" class="notice-title hover:underline">{{ next.title }}</NuxtLink>
          <p class="notice-date">{{ day(next.startAt) }}<br>{{ hour(next.startAt) }}</p>
          <p class="notice-badge">{{ fromNow(next.startAt) }}</p>
          <p class="notice-meta">
            {{ next.signups }} inscrit{{ next.signups > 1 ? 's' : '' }}<template v-if="next.leaderName"><br>mené par {{ next.leaderName }}</template>
          </p>
          <ul v-if="later.length" class="notice-later">
            <li v-for="r in later" :key="r.id">
              <NuxtLink :to="`/raids/${r.id}`" class="hover:underline">{{ r.title }}</NuxtLink>, {{ shortFmt.format(new Date(r.startAt)) }}
            </li>
          </ul>
        </template>
        <template v-else>
          <p class="notice-title">Rien d'affiché</p>
          <p class="notice-meta">Les sorties planifiées sur Raid-Helper apparaîtront ici.</p>
        </template>
      </div>
    </div>
  </div>
</template>

<style scoped>
.notice-wrap {
  container-type: inline-size;
}
.notice {
  position: relative;
  aspect-ratio: 640 / 848;
  /* Pivote depuis le haut des cordes, accrochees a la barre */
  transform-origin: 50% 0;
  cursor: pointer;
  filter: drop-shadow(0 8px 14px rgb(0 0 0 / 0.45));
}
.notice.is-still { cursor: default; }
.notice-img {
  position: absolute;
  inset: 0;
  width: 100%;
  height: 100%;
  user-select: none;
}
/* Plaque en bois du haut : x 23-78 %, y 14-28 % de l'image */
.notice-plaque {
  position: absolute;
  left: 23%;
  top: 14%;
  width: 55%;
  height: 13.5%;
  display: flex;
  align-items: center;
  justify-content: center;
  font-family: 'Alegreya', Georgia, serif;
  font-size: 5.6cqw;
  font-weight: 700;
  letter-spacing: 0.02em;
  color: #f3dfb4;
  text-shadow: 0 1px 0 rgb(0 0 0 / 0.6);
}
/* Parchemin : x 1-99 %, y 26-98 % ; marges pour les punaises du haut (y 31 %) et les bords dechires */
.notice-paper {
  position: absolute;
  left: 8%;
  right: 8%;
  top: 34%;
  bottom: 7%;
  display: flex;
  flex-direction: column;
  align-items: center;
  text-align: center;
  gap: 2.4cqw;
  color: #3d2414;
  overflow: hidden;
}
.notice-title {
  font-family: 'Alegreya', Georgia, serif;
  font-size: 8.6cqw;
  font-weight: 800;
  line-height: 1.05;
  color: #3a1f0f;
  text-wrap: balance;
}
.notice-date {
  font-size: 5.4cqw;
  font-weight: 600;
  line-height: 1.25;
}
.notice-badge {
  padding: 0.6cqw 3cqw;
  border-radius: 9999px;
  font-size: 3.9cqw;
  font-weight: 700;
  color: #f6e7c8;
  background: #8a4a1e;
}
.notice-meta {
  font-size: 4.5cqw;
  line-height: 1.35;
  color: #5a3820;
}
.notice-later {
  margin-top: auto;
  padding-top: 2cqw;
  border-top: 1px dashed rgb(90 56 32 / 0.4);
  font-size: 3.6cqw;
  line-height: 1.5;
  color: #5a3820;
}
</style>
