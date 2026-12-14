<script setup lang="ts">
/** Registre des soirees loggees sur Warcraft Logs, depuis le premier raid Forever. */
const { data: reports } = await useFetch('/api/logs')
const { formatDate } = useWow()
const fmtLong = (ms: number) => {
  const m = Math.round(ms / 60000)
  return m >= 60 ? `${Math.floor(m / 60)} h ${String(m % 60).padStart(2, '0')}` : `${m} min`
}
</script>

<template>
  <TavernScene class="logs-scene">
    <ParchmentSheet>
      <header>
        <p class="list-kicker">Registre de Warcraft Logs</p>
        <h1 class="list-title">Chroniques de raid</h1>
      </header>
      <div class="list-subtitle"><h2>Soirées loggées</h2><span class="list-rule" /></div>
      <ul v-if="reports?.length">
        <li v-for="r in reports" :key="r.code">
          <NuxtLink :to="`/logs/${r.code}`" class="list-row">
            <span class="list-name">{{ r.title }}</span>
            <span class="list-when">{{ r.zoneName }}, {{ formatDate(r.startAt) }}<template v-if="r.startAt && r.endAt">, {{ fmtLong(new Date(r.endAt).getTime() - new Date(r.startAt).getTime()) }}</template></span>
            <span class="list-stats">
              <span><b class="is-good">{{ r.kills }}</b> boss</span>
              <span v-if="r.wipes"><b class="is-bad">{{ r.wipes }}</b> wipe{{ r.wipes > 1 ? 's' : '' }}</span>
              <span><b>{{ r.deaths }}</b> morts</span>
              <span>parse <ParseBadge :value="Math.round(r.avgParse)" ink /></span>
            </span>
            <span class="list-count"><b>{{ r.players }}</b> joueurs</span>
          </NuxtLink>
        </li>
      </ul>
      <p v-else class="list-empty">Aucune soirée loggée pour l'instant. Les prochains rapports Warcraft Logs de la guilde apparaîtront ici.</p>
    </ParchmentSheet>
  </TavernScene>
</template>

<style scoped>
.list-kicker { font-family: 'Alegreya', Georgia, serif; font-variant: small-caps; letter-spacing: 0.18em; color: #8b2a22; font-weight: 700; }
.list-title { font-family: 'Alegreya', Georgia, serif; font-size: clamp(1.75rem, 3.4vw, 2.6rem); font-style: italic; font-weight: 800; line-height: 1; color: #5a1d0e; text-shadow: none; }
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
  color: #3a1f0f;
}
.list-row:hover { background: rgb(120 80 40 / 0.12); }
.list-name { font-family: 'Almendra', 'Alegreya', Georgia, serif; font-size: 1.25rem; font-weight: 700; color: #5a1d0e; }
.list-when { grid-row: 2; font-family: 'Alegreya', Georgia, serif; font-size: 0.95rem; color: #6a4426; }
.list-stats { display: flex; gap: 0.9rem; justify-self: end; font-family: 'Alegreya', Georgia, serif; color: #6a4426; }
.list-stats b { color: #3a1f0f; }
.list-stats .is-good { color: #2f6b1c; }
.list-stats .is-bad { color: #9b2a1f; }
.list-count { grid-row: 2; justify-self: end; font-family: 'Alegreya', Georgia, serif; font-size: 0.95rem; color: #6a4426; }
.list-count b { color: #3a1f0f; }
.list-empty { padding: 0.4rem 0.6rem; font-style: italic; color: #6a4426; }
</style>
