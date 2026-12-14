<script setup lang="ts">
/**
 * Donjons : on choisit un donjon, la feuille dit qui y cherche un objet (guide Wowhead de sa spe ou liste BiS perso)
 * et comment le convaincre de venir. Parchemin devant la taverne, comme la feuille d'un raid.
 */
definePageMeta({ layout: false })
const { me } = useMe()
const toast = useToast()
const route = useRoute()
const router = useRouter()
const { data, refresh } = await useFetch('/api/dungeons', { key: 'guild-dungeons' })
const syncing = ref(false)

async function sync() {
  syncing.value = true
  toast.add({ title: 'Import des listes Wowhead lancé (environ 2 minutes)', color: 'neutral' })
  try {
    const r = await $fetch<{ result: string }>('/api/sync/wowhead', { method: 'POST' })
    toast.add({ title: r.result, color: 'success' })
    await refresh()
  } catch (e) { toast.add({ title: errorMessage(e), color: 'error' }) } finally { syncing.value = false }
}

// Donjon choisi : dans l'adresse (?d=zoneId), pour pouvoir partager le lien
const dungeons = computed(() => data.value?.dungeons ?? [])
const selected = computed(() => dungeons.value.find(d => String(d.zoneId) === route.query.d) ?? null)
// Fiche du donjon (niveaux, lieu, duree, boss), meme si personne n'y cherche rien
const info = computed(() => DUNGEON_BY_ZONE[Number(route.query.d)] ?? null)
const choose = (zoneId: number) => router.replace({ query: { d: zoneId } })

// Membres dont le niveau tombe dans la tranche du donjon
const atLevel = (d: DungeonInfo) => (data.value?.roster ?? []).filter(c => c.level >= d.minLevel && c.level <= d.maxLevel).sort((a, b) => b.level - a.level)
const needsOf = (zoneId: number) => dungeons.value.find(d => d.zoneId === zoneId)?.players ?? 0
const bands = computed(() => {
  let min = 0
  return DUNGEON_BANDS.map((b) => {
    const list = DUNGEON_CATALOG.filter(d => d.minLevel > min && d.minLevel <= b.max)
    min = b.max
    return { ...b, list }
  })
})

// Recherche : tape un bout du nom, Entree prend le premier
const search = ref('')
const norm = (s: string) => s.normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase()
const matches = computed(() => {
  const q = norm(search.value.trim())
  return q ? dungeons.value.filter(d => norm(d.zoneName).includes(q)) : dungeons.value
})
function chooseFirst() {
  const q = norm(search.value.trim())
  const d = matches.value[0] ?? (q ? DUNGEON_CATALOG.find(c => norm(c.name).includes(q)) : undefined)
  if (d) { choose(d.zoneId); search.value = '' }
}

const QUALITY_INK = (q: number | null) => `color-mix(in srgb, ${QUALITY_COLORS[q ?? 4] ?? QUALITY_COLORS[4]} 72%, #2a160a)`
const ROLE_ORDER: Record<string, number> = { Tank: 0, Healer: 1, Melee: 2, Ranged: 2 }
</script>

<template>
  <TavernScene class="dungeons-scene">
    <ParchmentSheet>
      <header class="flex flex-wrap items-center gap-3">
        <h1 class="dg-title">Les donjons</h1>
        <button v-if="me?.isOfficer" type="button" class="dg-btn ml-auto" :disabled="syncing" @click="sync">
          <UIcon name="i-lucide-refresh-cw" class="size-4" :class="syncing && 'animate-spin'" /> Mettre à jour les listes Wowhead
        </button>
      </header>

      <p v-if="!data?.imported" class="dg-note mt-3">Les listes BiS Wowhead ne sont pas encore importées.<template v-if="me?.isOfficer"> Lance la mise à jour ci-dessus.</template></p>
      <template v-else>
        <!-- Choix du donjon : recherche, ou un des donjons ou la guilde a le plus a gagner -->
        <label class="dg-search">
          <UIcon name="i-game-icons-magnifying-glass" class="size-5 shrink-0" />
          <input v-model="search" type="search" placeholder="Quel donjon ? (Stratholme, Scholomance...)" aria-label="Chercher un donjon" autocomplete="off" @keydown.enter="chooseFirst">
        </label>
        <div class="dg-chips">
          <button
            v-for="d in matches" :key="d.zoneId" type="button" class="dg-chip" :class="{ 'is-on': selected?.zoneId === d.zoneId }"
            @click="choose(d.zoneId); search = ''"
          >
            {{ d.zoneName }} <b>{{ d.players }}</b>
          </button>
          <p v-if="!matches.length" class="dg-note">Personne ne cherche rien dans un donjon qui porte ce nom.</p>
        </div>

        <template v-if="info">
          <div class="dg-subtitle">
            <h2>{{ info.name }}</h2>
            <span v-if="info.isNew" class="dg-new">Nouveau dans Forever</span>
            <span class="dg-rule" />
          </div>
          <DungeonFacts :dungeon="info" />
        </template>

        <template v-if="selected">
          <p class="dg-note mt-2">
            {{ selected.players }} membre{{ selected.players > 1 ? 's' : '' }} y {{ selected.players > 1 ? 'cherchent' : 'cherche' }} quelque chose.
            Objets du guide Wowhead de leur spé, et de leur liste BiS perso (marqués d'une étoile).
          </p>

          <ul class="dg-list">
            <li v-for="e in selected.entries" :key="e.name" class="dg-card">
              <CharacterAvatar :character="{ name: e.name, avatar: e.avatar, className: e.className, race: e.race }" :size="38" />
              <div class="min-w-0 flex-1">
                <p class="dg-quip">
                  <template v-for="(part, k) in dungeonQuip(e.name, selected.zoneId, e.items[0]?.inList ?? false)" :key="k">
                    <NuxtLink v-if="'name' in part" :to="`/roster/${e.name}`" class="dg-name" :style="{ '--class': CLASS_COLORS[e.className ?? ''] ?? '#6a4426' }">{{ e.name }}</NuxtLink>
                    <span v-else-if="'item' in part" class="dg-item" :style="{ color: QUALITY_INK(e.items[0]!.quality) }">[{{ e.items[0]!.name }}]</span>
                    <template v-else>{{ part.text }}</template>
                  </template>
                </p>
                <div class="dg-items">
                  <UPopover
                    v-for="it in e.items" :key="it.id" mode="hover" :open-delay="80" :close-delay="60"
                    :content="{ side: 'top', sideOffset: 6, collisionPadding: 12 }" :ui="{ content: 'bg-transparent ring-0 shadow-none p-0' }"
                  >
                    <NuxtLink :to="`/items/${it.id}`" class="dg-icon" :style="{ '--q': QUALITY_COLORS[it.quality ?? 4] ?? QUALITY_COLORS[4] }" :aria-label="it.name">
                      <img v-if="it.icon" :src="itemIconUrl(it.icon, 'medium')" alt="" loading="lazy" draggable="false">
                      <UIcon v-else name="i-game-icons-swap-bag" class="size-5" />
                      <UIcon v-if="it.inList" name="i-lucide-star" class="dg-star" />
                    </NuxtLink>
                    <template #content>
                      <ItemTooltip
                        :name="it.name" :item-level="it.itemLevel" :quality="it.quality" :slot-label="ITEM_SLOT_LABELS[it.slot ?? ''] ?? ''"
                        :binding="it.binding" :stats="it.stats" :source="it.boss" :item-id="it.wowItemId"
                        :header="it.inList ? 'Dans sa liste BiS' : 'Guide Wowhead de sa spé'" :header-tone="it.inList ? 'gold' : 'neutral'"
                      />
                    </template>
                  </UPopover>
                </div>
              </div>
              <RoleIcon v-if="e.role in ROLE_LABELS" :role="e.role" :size="20" />
            </li>
          </ul>

          <div class="dg-subtitle">
            <h2>Groupe proposé</h2>
            <span class="dg-rule" />
          </div>
          <ul class="dg-group">
            <li v-for="m in [...selected.group].sort((a, b) => (ROLE_ORDER[a.role] ?? 3) - (ROLE_ORDER[b.role] ?? 3))" :key="m.name">
              <RoleIcon :role="m.role" :size="20" />
              <NuxtLink :to="`/roster/${m.name}`" class="dg-name" :style="{ '--class': CLASS_COLORS[m.className ?? ''] ?? '#6a4426' }">{{ m.name }}</NuxtLink>
              <span class="dg-boss">{{ m.helper ? 'pour accompagner' : 'y trouve son compte' }}</span>
            </li>
            <li v-if="selected.group.length < 5" class="dg-note">Il manque {{ 5 - selected.group.length }} joueur{{ 5 - selected.group.length > 1 ? 's' : '' }} d'un rôle utile.</li>
          </ul>
        </template>
        <template v-else-if="info">
          <p class="dg-note mt-2">Personne n'y cherche d'objet du guide de sa spé ni de sa liste BiS.</p>
          <p class="dg-level">
            <template v-if="atLevel(info).length">
              Au bon niveau :
              <template v-for="(c, k) in atLevel(info)" :key="c.name"><template v-if="k">, </template><NuxtLink :to="`/roster/${c.name}`" class="dg-name" :style="{ '--class': CLASS_COLORS[c.className ?? ''] ?? '#6a4426' }">{{ c.name }}</NuxtLink> <span class="dg-boss">({{ c.level }})</span></template>.
            </template>
            <template v-else>Aucun membre entre les niveaux {{ info.minLevel }} et {{ info.maxLevel }}.</template>
          </p>
        </template>
        <p v-else class="dg-hint">Choisis un donjon : la taverne te dit qui y traîner.</p>

        <p v-if="data.unmapped.length" class="dg-note mt-4">
          Sans liste du guide (spé non renseignée ou non couverte) :
          <template v-for="(u, k) in data.unmapped" :key="u.name"><template v-if="k">, </template><NuxtLink :to="`/roster/${u.name}?tab=butin`" class="hover:underline">{{ u.name }}</NuxtLink></template>.
          Leur liste BiS perso compte quand même.
        </p>
      </template>

      <!-- Tous les donjons, par tranche de niveau -->
      <div class="dg-subtitle mt-6">
        <h2>Tous les donjons</h2>
        <span class="dg-rule" />
      </div>
      <p class="dg-note">Niveaux et lieux du guide Wowhead Forever. Durées d'un tour complet avec un groupe au niveau, à titre indicatif.</p>
      <section v-for="b in bands" :key="b.label" class="dg-band">
        <h3>{{ b.label }}</h3>
        <ul>
          <li v-for="d in b.list" :key="d.zoneId">
            <button type="button" class="dg-row" :class="{ 'is-on': info?.zoneId === d.zoneId }" @click="choose(d.zoneId); scrollTo({ top: 0, behavior: 'smooth' })">
              <span class="dg-row-name">
                {{ d.name }}
                <span v-if="d.isNew" class="dg-new">Nouveau</span>
              </span>
              <span class="dg-row-lvl">{{ d.minLevel }}-{{ d.maxLevel }}</span>
              <span class="dg-row-loc">{{ d.location }}</span>
              <span class="dg-row-time">~{{ dungeonDuration(d.minutes) }}</span>
              <span class="dg-row-boss">{{ d.bosses }} boss</span>
              <span class="dg-row-who" :title="`${atLevel(d).length} au bon niveau, ${needsOf(d.zoneId)} y cherchent un objet`">
                <UIcon name="i-lucide-users" class="size-3.5" /> {{ atLevel(d).length }}
                <template v-if="needsOf(d.zoneId)"><UIcon name="i-game-icons-swap-bag" class="size-3.5 ml-1" /> {{ needsOf(d.zoneId) }}</template>
              </span>
            </button>
          </li>
        </ul>
      </section>
    </ParchmentSheet>
  </TavernScene>
</template>

<style scoped>
.dungeons-scene :deep(.scene-panel) { width: min(100%, 60rem); }
.dg-title { font-family: 'Alegreya', Georgia, serif; font-size: clamp(1.6rem, 3vw, 2.3rem); font-style: italic; font-weight: 800; line-height: 1; color: #5a1d0e; }
.dg-btn {
  display: inline-flex;
  align-items: center;
  gap: 0.4rem;
  padding: 0.35rem 0.75rem;
  border: 1px solid rgb(106 68 38 / 0.45);
  border-radius: 0.375rem;
  font-family: 'Alegreya', Georgia, serif;
  font-size: 0.9rem;
  font-weight: 700;
  background: rgb(120 80 40 / 0.1);
}
.dg-btn:hover:not(:disabled) { background: rgb(120 80 40 / 0.2); }
.dg-btn:disabled { opacity: 0.6; }
.dg-note { font-size: 0.85rem; font-style: italic; color: #6a4426; }
.dg-hint { margin-top: 1.5rem; text-align: center; font-family: 'Almendra', 'Alegreya', Georgia, serif; font-size: 1.2rem; color: #6a4426; }
/* Recherche ecrite a l'encre sur une ligne du parchemin */
.dg-search {
  display: flex;
  align-items: center;
  gap: 0.5rem;
  margin-top: 0.9rem;
  padding: 0.25rem 0.3rem;
  border-bottom: 1px dashed rgb(90 55 25 / 0.55);
  color: #8b2a22;
}
.dg-search:focus-within { border-bottom-style: solid; border-color: #8b2a22; }
.dg-search input { flex: 1; min-width: 0; background: transparent; border: 0; outline: 0; font-family: 'Alegreya', Georgia, serif; font-size: 1rem; font-weight: 700; color: #3a1f0f; }
.dg-search input::placeholder { color: rgb(106 74 42 / 0.7); font-style: italic; font-weight: 500; }
.dg-chips { display: flex; flex-wrap: wrap; gap: 0.35rem; margin-top: 0.6rem; }
.dg-chip {
  padding: 0.15rem 0.6rem;
  border: 1px solid rgb(106 68 38 / 0.4);
  border-radius: 9999px;
  font-family: 'Alegreya', Georgia, serif;
  font-size: 0.85rem;
  font-weight: 700;
  color: #5a3a1a;
  transition: background 0.15s;
}
.dg-chip b { margin-left: 0.2rem; color: #8b2a22; font-variant-numeric: tabular-nums; }
.dg-chip:hover { background: rgb(120 70 30 / 0.12); }
.dg-chip.is-on { color: #f1dcb4; background: #6b3424; border-color: #6b3424; }
.dg-chip.is-on b { color: #f1dcb4; }
.dg-subtitle { display: flex; align-items: center; gap: 1rem; margin: 1.2rem 0 0.2rem; }
.dg-subtitle h2 { font-family: 'Alegreya', Georgia, serif; font-size: clamp(1.25rem, 2.2vw, 1.6rem); font-style: italic; font-weight: 800; color: #4a1f0e; white-space: nowrap; }
.dg-rule { flex: 1; height: 2px; background: rgb(106 68 38 / 0.3); }
.dg-list { display: grid; gap: 0.2rem; margin-top: 0.5rem; }
.dg-card { display: flex; align-items: flex-start; gap: 0.7rem; padding: 0.55rem 0.4rem; border-bottom: 1px solid rgb(106 68 38 / 0.22); }
/* Phrase de taverne, ecrite a la main */
.dg-quip { font-family: 'Almendra', 'Alegreya', Georgia, serif; font-size: 1.08rem; line-height: 1.3; color: #3a1f0f; mix-blend-mode: multiply; }
/* Nom a l'encre teintee de la couleur de classe (comme la feuille de raid) */
.dg-name { font-family: 'Almendra', 'Alegreya', Georgia, serif; font-weight: 700; color: color-mix(in srgb, var(--class) 55%, #2a1206); }
.dg-name:hover { text-decoration: underline; }
.dg-item { font-weight: 700; }
.dg-items { display: flex; flex-wrap: wrap; gap: 0.3rem; margin-top: 0.35rem; }
/* Petite case d'objet bordee de la couleur de qualite, comme dans le sac */
.dg-icon {
  position: relative;
  display: flex;
  align-items: center;
  justify-content: center;
  width: 2rem;
  height: 2rem;
  border: 2px solid var(--q);
  border-radius: 0.25rem;
  background: #1a1410;
  color: var(--q);
  box-shadow: 0 1px 3px rgb(60 30 10 / 0.45);
  transition: transform 0.12s;
}
.dg-icon:hover { transform: translateY(-1px); }
.dg-icon img { width: 100%; height: 100%; border-radius: 1px; object-fit: cover; filter: url(#gouache) saturate(1.15) contrast(0.92) brightness(1.04) sepia(0.08); }
.dg-star { position: absolute; top: -0.4rem; right: -0.4rem; width: 0.8rem; height: 0.8rem; color: #e0a92a; filter: drop-shadow(0 0 1px #2a1206); }
.dg-boss { font-weight: 400; font-style: italic; color: #6a4426; }
.dg-group { display: grid; gap: 0.3rem 1.5rem; grid-template-columns: repeat(auto-fill, minmax(16rem, 1fr)); margin-top: 0.5rem; }
.dg-group li { display: flex; align-items: center; gap: 0.5rem; }
.dg-new {
  padding: 0.05rem 0.45rem;
  border-radius: 9999px;
  font-family: 'Alegreya', Georgia, serif;
  font-size: 0.72rem;
  font-weight: 800;
  font-style: normal;
  letter-spacing: 0.02em;
  white-space: nowrap;
  color: #f1dcb4;
  background: #2f5a3a;
}
.dg-level { margin-top: 0.4rem; font-family: 'Alegreya', Georgia, serif; color: #3a1f0f; }
.dg-band { margin-top: 0.8rem; }
.dg-band h3 { font-family: 'Alegreya', Georgia, serif; font-size: 1.05rem; font-style: italic; font-weight: 800; color: #6b3424; }
.dg-row {
  display: grid;
  grid-template-columns: minmax(11rem, 1.3fr) 3.5rem minmax(12rem, 2fr) 4.5rem 4rem 4.5rem;
  align-items: baseline;
  gap: 0.6rem;
  width: 100%;
  padding: 0.3rem 0.4rem;
  border-bottom: 1px solid rgb(106 68 38 / 0.18);
  text-align: left;
  font-family: 'Alegreya', Georgia, serif;
  font-size: 0.92rem;
  color: #3a1f0f;
}
.dg-row:hover { background: rgb(120 70 30 / 0.08); }
.dg-row.is-on { background: rgb(107 52 36 / 0.14); }
.dg-row-name { display: flex; align-items: center; gap: 0.4rem; font-weight: 700; }
.dg-row-lvl { font-variant-numeric: tabular-nums; color: #8b2a22; font-weight: 700; }
.dg-row-loc, .dg-row-boss { font-style: italic; color: #6a4426; }
.dg-row-time { font-variant-numeric: tabular-nums; }
.dg-row-who { display: inline-flex; align-items: center; gap: 0.15rem; justify-content: flex-end; color: #6a4426; font-variant-numeric: tabular-nums; }
@media (max-width: 720px) {
  .dg-row { grid-template-columns: 1fr auto; }
  .dg-row-loc, .dg-row-boss { grid-column: 1; }
}
</style>
