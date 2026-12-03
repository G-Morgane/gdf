<script setup lang="ts">
/**
 * Feuille de raid facon parchemin cloue dans un cadre en bois : titre, date, lien Discord, totaux par role,
 * groupes de 5 (avatar, nom, icone de role, places libres), puis reserve et incertains deplies, absents replies.
 * Officier : tout se gere ici (places, validation ou recalcul de la composition, perso relie a chaque ligne).
 * Fond : public/accueil/parchemin.webp (bois, clous et papier) decoupe en neuf (border-image).
 */
interface SheetMember {
  name: string, className: string, role: string, specName?: string, signupId?: string | null
  character: { name: string, avatar: string | null, className: string | null, race: string | null } | null
}
interface SheetSignup {
  id: string, name: string, className: string | null, role: string | null, characterName: string | null, character: SheetMember['character']
  /** Reserve faute de place (plus d'inscrits que de places), et non choisie sur Raid-Helper */
  overflow?: boolean
}

interface SheetMove { signupId: string, toGroup?: number, targetSignupId?: string, out?: boolean }

const props = defineProps<{
  title: string
  startAt: string | Date
  discordUrl: string | null
  groups: { index: number, members: SheetMember[] }[]
  raidSize: number
  reserve: SheetSignup[]
  tentative: SheetSignup[]
  absent: SheetSignup[]
  /** saved : composition enregistree ; auto : proposition automatique ; preview : apercu d'un officier */
  source: 'saved' | 'auto' | 'preview'
  leaderName?: string | null
  /** Inscrits presents impossibles a placer (classe inconnue) */
  unplaced?: SheetSignup[]
  /** Alertes de l'optimiseur (manque de tanks...) */
  warnings?: string[]
  /** Officier : places, composition et liaisons modifiables */
  canManage?: boolean
  busy?: boolean
  characterItems?: { label: string, value: number }[]
  /** Pret pour le raid, par nom de perso relie (cf. /api/raids/:id/readiness) */
  readiness?: Record<string, RaidReadiness>
}>()
const emit = defineEmits<{
  'update:raidSize': [size: number]
  link: [signupId: string, characterId: number | null]
  validate: []
  recompute: []
  cancelPreview: []
  /** Glisser-deposer : vers un groupe (sur une place libre, ou sur un joueur pour echanger), ou hors des groupes */
  move: [move: SheetMove]
}>()

// ---- Glisser-deposer (officiers, souris) ----
const dragOver = ref<string | null>(null)
function onDragStart(e: DragEvent, signupId?: string | null) {
  if (!props.canManage || !signupId || !e.dataTransfer) return
  e.dataTransfer.setData('text/plain', signupId)
  e.dataTransfer.effectAllowed = 'move'
}
function onDragOver(key: string) {
  if (props.canManage) dragOver.value = key
}
function onDrop(e: DragEvent, target: Omit<SheetMove, 'signupId'>) {
  dragOver.value = null
  const signupId = e.dataTransfer?.getData('text/plain')
  if (!props.canManage || !signupId || signupId === target.targetSignupId) return
  emit('move', { signupId, ...target })
}
const SIZE_STEP = 5
const SIZE_MIN = 5
const SIZE_MAX = 40
function changeSize(delta: number) {
  const next = Math.min(SIZE_MAX, Math.max(SIZE_MIN, props.raidSize + delta))
  if (next !== props.raidSize) emit('update:raidSize', next)
}

const GROUP_SIZE = 5
const members = computed(() => props.groups.flatMap(g => g.members))
const targets = computed(() => raidRoleTargets(props.raidSize))
const counts = computed(() => raidRoleCounts(members.value))
// raidSize / 5 groupes completes par des places libres ; plus si une composition enregistree en a davantage
// (places reduites apres coup)
const shownGroups = computed(() => {
  const used = Math.max(0, ...props.groups.filter(g => g.members.length).map(g => g.index))
  const n = Math.max(Math.ceil(props.raidSize / GROUP_SIZE), used)
  return Array.from({ length: n }, (_, i) => {
    const g = props.groups.find(x => x.index === i + 1)
    return { index: i + 1, members: g?.members ?? [], free: Math.max(0, GROUP_SIZE - (g?.members.length ?? 0)) }
  })
})

// Buffs et affaiblissements apportes par les joueurs places dans les groupes
const buffs = computed(() => raidBuffs(props.groups))
const buffKinds = computed(() => [
  { label: 'Buffs', items: buffs.value.filter(b => b.def.kind === 'buff') },
  { label: 'Affaiblissements', items: buffs.value.filter(b => b.def.kind === 'debuff') }
])

// ---- Pret pour le raid : ce qui manque a chaque joueur place, d'apres son dernier scan et son dernier raid ----
interface RaidReadiness {
  itemLevel: number | null, scanDays: number | null, missingEnchants: string[]
  lastRaid: { title: string | null, elixirs: boolean, food: boolean } | null
}
/** Scan plus vieux que ca : le stuff affiche n'est plus fiable */
const SCAN_STALE_DAYS = 7
/** Niveau d'objet sous la mediane des joueurs places de plus de tant */
const ILVL_GAP = 5
const readyRows = computed(() => {
  if (!props.readiness) return null
  const placed = members.value.map(m => ({ m, r: m.character ? props.readiness![m.character.name] : undefined }))
  const levels = placed.map(p => p.r?.itemLevel).filter((v): v is number => v != null).sort((a, b) => a - b)
  const median = levels.length ? levels[Math.floor(levels.length / 2)]! : null
  return placed.map(({ m, r }) => {
    const issues: string[] = []
    if (!m.character) issues.push('Perso non relié : rien à vérifier')
    else if (!r || r.scanDays == null) issues.push('Jamais scanné par l\'addon')
    else {
      if (r.scanDays > SCAN_STALE_DAYS) issues.push(`Dernier scan il y a ${r.scanDays} jours`)
      if (r.missingEnchants.length) issues.push(`Sans enchantement : ${r.missingEnchants.map(s => GEAR_SLOT_LABELS[s] ?? s).join(', ').toLowerCase()}`)
      if (median != null && r.itemLevel != null && r.itemLevel < median - ILVL_GAP) issues.push(`Niveau d'objet ${Math.round(r.itemLevel)} (raid ${Math.round(median)})`)
      if (r.lastRaid && !r.lastRaid.elixirs) issues.push('Ni flacon ni élixirs au dernier raid')
      if (r.lastRaid && !r.lastRaid.food) issues.push('Pas de nourriture au dernier raid')
    }
    return { m, issues }
  }).filter(x => x.issues.length)
})

const dayFmt = new Intl.DateTimeFormat('fr-FR', { weekday: 'long', day: 'numeric', month: 'long' })
const hourFmt = new Intl.DateTimeFormat('fr-FR', { hour: 'numeric', minute: '2-digit' })
const date = computed(() => {
  const d = new Date(props.startAt)
  const day = dayFmt.format(d)
  return `${day.charAt(0).toUpperCase()}${day.slice(1)}, ${hourFmt.format(d).replace(/:00$/, ' h').replace(':', ' h ')}`
})

const lists = computed(() => [
  ...(props.unplaced?.length ? [{ label: 'À vérifier', items: props.unplaced, open: true }] : []),
  { label: 'En réserve', items: props.reserve, open: true },
  { label: 'Incertains', items: props.tentative, open: true },
  { label: 'Absents', items: props.absent, open: false }
])

const SOURCE_NOTE = { saved: 'Composition validée par les officiers', auto: 'Proposition automatique, pas encore validée', preview: 'Aperçu, pas encore enregistré' }
</script>

<template>
  <section class="sheet-frame">
    <div class="sheet">
      <header class="flex flex-wrap items-center gap-x-5 gap-y-2">
        <h1 class="sheet-title">{{ title }}</h1>
        <span class="sheet-date">{{ date }}<template v-if="leaderName">, mené par {{ leaderName }}</template></span>
        <NuxtLink to="/raids" class="sheet-all ml-auto"><UIcon name="i-lucide-scroll-text" class="size-4" /> Tous les raids</NuxtLink>
        <a v-if="discordUrl" :href="discordUrl" target="_blank" rel="noopener" class="sheet-discord">
          Ouvrir sur Discord <UIcon name="i-lucide-arrow-up-right" class="size-4" />
        </a>
      </header>

      <div class="sheet-subtitle">
        <h2>Composition du raid</h2>
        <span class="sheet-rule" />
      </div>
      <div class="flex flex-wrap items-center gap-x-3 gap-y-1">
        <p class="sheet-note">{{ SOURCE_NOTE[source] }}</p>
        <!-- Officier : valider ce qui est affiche, ou recalculer a partir des inscrits actuels -->
        <div v-if="canManage" class="ml-auto flex flex-wrap gap-2">
          <button v-if="source !== 'saved'" type="button" class="sheet-btn is-primary" :disabled="busy" @click="emit('validate')">
            <UIcon name="i-lucide-check" class="size-4" /> {{ source === 'preview' ? 'Enregistrer cette composition' : 'Valider la composition' }}
          </button>
          <button v-if="source === 'preview'" type="button" class="sheet-btn" :disabled="busy" @click="emit('cancelPreview')">Annuler</button>
          <button v-if="source === 'saved'" type="button" class="sheet-btn" :disabled="busy" @click="emit('recompute')">
            <UIcon name="i-lucide-sparkles" class="size-4" /> Recalculer avec les inscrits actuels
          </button>
        </div>
      </div>
      <p v-for="w in warnings ?? []" :key="w" class="sheet-warning"><UIcon name="i-lucide-triangle-alert" class="size-4 shrink-0" /> {{ w }}</p>

      <div class="sheet-totals">
        <span>
          <button v-if="canManage" type="button" class="size-btn" :disabled="busy || raidSize <= SIZE_MIN" aria-label="Retirer 5 places" @click="changeSize(-SIZE_STEP)">−</button>
          <b>{{ members.length }}/{{ raidSize }}</b> équipiers
          <button v-if="canManage" type="button" class="size-btn" :disabled="busy || raidSize >= SIZE_MAX" aria-label="Ajouter 5 places" @click="changeSize(SIZE_STEP)">+</button>
        </span>
        <span><RoleIcon role="Tank" :size="26" /> Tanks <b>{{ counts.tanks }}/{{ targets.tanks }}</b></span>
        <span><RoleIcon role="Healer" :size="26" /> Soigneurs <b>{{ counts.healers }}/{{ targets.healers }}</b></span>
        <span><RoleIcon role="Melee" :size="26" /> DPS <b>{{ counts.dps }}/{{ targets.dps }}</b></span>
      </div>

      <div class="sheet-groups">
        <div
          v-for="g in shownGroups" :key="g.index" class="sheet-group" :class="{ 'is-drop': dragOver === `g${g.index}` }"
          @dragover.prevent="onDragOver(`g${g.index}`)" @dragleave.self="dragOver = null" @drop.prevent="onDrop($event, { toGroup: g.index })"
        >
          <p class="group-title">Groupe {{ g.index }}</p>
          <ul>
            <SheetRow
              v-for="m in g.members" :key="m.name" :name="m.name" :character="m.character" :class-name="m.className" :role="m.role"
              :signup-id="m.signupId" :can-edit="canManage" :character-items="characterItems" @link="(id, c) => emit('link', id, c)"
              :draggable="canManage && !!m.signupId" :class="{ 'is-draggable': canManage && m.signupId }"
              @dragstart="onDragStart($event, m.signupId)" @drop.prevent.stop="onDrop($event, { toGroup: g.index, targetSignupId: m.signupId ?? undefined })"
            />
            <li v-for="i in g.free" :key="`free-${i}`" class="group-row is-free">
              <span class="free-slot" />
              <span class="row-name">Place libre</span>
            </li>
          </ul>
        </div>
      </div>

      <!-- Buffs du raid : vert = couvert, ambre = une partie des groupes ou des sorts, rouge = absent -->
      <div class="sheet-subtitle">
        <h2>Buffs du raid</h2>
        <span class="sheet-rule" />
      </div>
      <div v-for="k in buffKinds" :key="k.label" class="buff-row">
        <span class="buff-kind">{{ k.label }}</span>
        <UPopover
          v-for="b in k.items" :key="b.def.key" mode="hover" :open-delay="100" :close-delay="60"
          :content="{ side: 'top', sideOffset: 6, collisionPadding: 12 }" :ui="{ content: 'bg-transparent ring-0 shadow-none p-0' }"
        >
          <span class="buff" tabindex="0" :class="b.have >= b.of && b.of ? 'is-ok' : b.have ? 'is-part' : 'is-off'">
            <UIcon :name="b.def.icon" class="buff-icon" />{{ b.def.label }}
            <b v-if="b.of > 1">{{ b.have }}/{{ b.of }}</b>
          </span>
          <template #content>
            <div class="buff-tip">
              <p class="buff-tip-title"><UIcon :name="b.def.icon" class="size-4" />{{ b.def.label }}</p>
              <p class="buff-tip-effect">{{ b.def.effect }}</p>
              <p v-for="(line, i) in buffExplain(b)" :key="i">{{ line }}</p>
            </div>
          </template>
        </UPopover>
      </div>

      <!-- Pret pour le raid : seulement les joueurs places a qui il manque quelque chose -->
      <template v-if="readyRows">
        <div class="sheet-subtitle">
          <h2>Prêt pour le raid</h2>
          <span class="sheet-rule" />
        </div>
        <p class="sheet-note">D'après le dernier scan de l'addon et le dernier raid enregistré. Les enchantements de tête, épaules et jambes ne sont pas comptés.</p>
        <p v-if="!readyRows.length" class="ready-ok"><UIcon name="i-lucide-check" class="size-4" /> Rien à signaler pour les joueurs placés.</p>
        <div v-else class="ready-list">
          <ul v-for="x in readyRows" :key="x.m.name" class="ready-player">
            <SheetRow :name="x.m.name" :character="x.m.character" :class-name="x.m.className" :role="x.m.role" :avatar-size="26" />
            <li v-for="issue in x.issues" :key="issue" class="ready-issue">{{ issue }}</li>
          </ul>
        </div>
      </template>

      <!-- Deposer ici retire un joueur des groupes -->
      <div
        class="sheet-footer" :class="{ 'is-drop': dragOver === 'out' }"
        @dragover.prevent="onDragOver('out')" @dragleave.self="dragOver = null" @drop.prevent="onDrop($event, { out: true })"
      >
        <p v-if="canManage" class="drop-hint">Glisse les joueurs entre les groupes, ou ici pour les sortir des groupes.</p>
        <details v-for="list in lists" :key="list.label" class="sheet-list" :open="list.open">
          <summary><UIcon name="i-lucide-chevron-down" class="chevron size-5" /> {{ list.label }} · {{ list.items.length }}</summary>
          <ul v-if="list.items.length">
            <SheetRow
              v-for="s in list.items" :key="s.id" :name="s.name" :character="s.character" :class-name="s.className" :role="s.role"
              :signup-id="s.id" :tag="s.overflow ? 'faute de place' : undefined" :avatar-size="26"
              :can-edit="canManage" :character-items="characterItems" @link="(id, c) => emit('link', id, c)"
              :draggable="canManage" :class="{ 'is-draggable': canManage }" @dragstart="onDragStart($event, s.id)"
            />
          </ul>
          <p v-else class="sheet-empty">Personne</p>
        </details>
      </div>
    </div>
  </section>
</template>

<style scoped>
/* Parchemin cloue dans son cadre (public/accueil/parchemin.webp, 1536 x 1024), decoupe en neuf :
   coins de 100 px (clous et coins dechires intacts), bords etires dans leur longueur, centre marbre etire */
.sheet-frame {
  --fw: 64px;
  border-style: solid;
  border-width: var(--fw);
  /* Largeur : etiree ; hauteur : motif repete (round), sinon de longues trainees quand la feuille est tres haute */
  border-image: url('/accueil/parchemin.webp?v=2') 100 fill / var(--fw) stretch round;
  filter: drop-shadow(0 10px 20px rgb(0 0 0 / 0.5));
}
.sheet {
  --ink: #3a1f0f;
  --ink-soft: #6a4426;
  --line: rgb(106 68 38 / 0.3);
  /* le contenu deborde un peu sur la bordure : le papier commence a ~40 px du bord de l'image */
  margin: -22px;
  padding: 0.5rem 0.75rem;
  color: var(--ink);
  /* Tout le contenu un cran plus petit (textes, avatars, icones) : la feuille tient mieux a l'ecran */
  zoom: 0.86;
}
@media (max-width: 640px) {
  .sheet-frame { --fw: 44px; }
  .sheet { margin: -16px; padding: 0.25rem; }
}

.sheet-title {
  font-family: 'Alegreya', Georgia, serif;
  font-size: clamp(1.75rem, 3.4vw, 2.6rem);
  font-style: italic;
  font-weight: 800;
  line-height: 1;
  color: #5a1d0e;
}
.sheet-date {
  padding-left: 1.25rem;
  border-left: 2px solid var(--line);
  font-family: 'Alegreya', Georgia, serif;
  font-size: 1.15rem;
  font-weight: 600;
}
.sheet-all {
  display: inline-flex;
  align-items: center;
  gap: 0.35rem;
  padding: 0.45rem 0.9rem;
  border: 1px solid rgb(106 68 38 / 0.45);
  border-radius: 0.375rem;
  font-family: 'Alegreya', Georgia, serif;
  font-weight: 700;
  background: rgb(120 80 40 / 0.1);
}
.sheet-all:hover { background: rgb(120 80 40 / 0.2); }
.sheet-discord {
  display: inline-flex;
  align-items: center;
  gap: 0.35rem;
  padding: 0.45rem 0.9rem;
  border-radius: 0.375rem;
  font-family: 'Alegreya', Georgia, serif;
  font-weight: 700;
  color: #f6e7c8;
  background: linear-gradient(#8e2418, #6e1a10);
  box-shadow: inset 0 1px 0 rgb(255 200 170 / 0.25), 0 2px 4px rgb(0 0 0 / 0.3);
}
.sheet-discord:hover { background: linear-gradient(#a32a1c, #7d1e13); }

.sheet-subtitle {
  display: flex;
  align-items: center;
  gap: 1rem;
  margin-top: 1.1rem;
}
.sheet-subtitle h2 {
  font-family: 'Alegreya', Georgia, serif;
  font-size: clamp(1.35rem, 2.4vw, 1.85rem);
  font-style: italic;
  font-weight: 800;
  color: #4a1f0e;
  white-space: nowrap;
}
.sheet-rule { flex: 1; height: 2px; background: var(--line); }
.ready-ok { display: flex; align-items: center; gap: 0.35rem; margin-top: 0.5rem; font-weight: 700; color: #2f5a14; }
.ready-list { margin-top: 0.5rem; display: grid; gap: 0.4rem 1.5rem; grid-template-columns: repeat(auto-fill, minmax(18rem, 1fr)); }
.ready-issue { padding-left: 2.4rem; font-size: 0.85rem; font-style: italic; color: #8b2a22; }
.ready-issue::before { content: '· '; }
.buff-row { display: flex; flex-wrap: wrap; align-items: center; gap: 0.35rem 0.5rem; margin-top: 0.6rem; }
.buff-kind { width: 8.5rem; font-size: 0.75rem; font-weight: 800; letter-spacing: 0.08em; text-transform: uppercase; color: var(--ink-soft); }
.buff {
  display: inline-flex;
  align-items: center;
  gap: 0.3rem;
  padding: 0.15rem 0.55rem 0.15rem 0.35rem;
  border: 1px solid currentColor;
  border-radius: 9999px;
  font-family: 'Alegreya', Georgia, serif;
  font-size: 0.85rem;
  font-weight: 700;
  cursor: help;
}
.buff:focus-visible { outline: 2px solid currentColor; outline-offset: 1px; }
.buff-tip {
  max-width: 19rem;
  padding: 0.6rem 0.75rem;
  border: 1px solid #8a6a3a;
  border-radius: 0.375rem;
  background: #f3e3c3;
  box-shadow: 0 6px 18px rgb(0 0 0 / 0.35);
  font-family: 'Alegreya', Georgia, serif;
  font-size: 0.85rem;
  line-height: 1.35;
  color: #3a1f0f;
}
.buff-tip p + p { margin-top: 0.3rem; }
.buff-tip-title { display: flex; align-items: center; gap: 0.35rem; font-weight: 800; color: #5a1d0e; }
.buff-tip-effect { font-style: italic; color: #6a4426; }
.buff b { font-variant-numeric: tabular-nums; }
.buff-icon { width: 1.05rem; height: 1.05rem; }
.buff.is-ok { color: #2f5a14; background: rgb(60 110 30 / 0.1); }
.buff.is-part { color: #8a4b08; background: rgb(200 120 20 / 0.12); }
.buff.is-off { color: #8b2a22; border-style: dashed; opacity: 0.6; }
.sheet-note { margin-top: 0.15rem; font-size: 0.8rem; font-style: italic; color: var(--ink-soft); }

.sheet-totals {
  display: flex;
  flex-wrap: wrap;
  margin: 0.9rem 0 1rem;
  padding: 0.6rem 0;
  border-block: 2px solid var(--line);
  font-family: 'Alegreya', Georgia, serif;
  font-size: 1.15rem;
  font-weight: 600;
}
.sheet-totals > span {
  display: inline-flex;
  flex: 1 1 auto;
  align-items: center;
  justify-content: center;
  gap: 0.5rem;
  padding: 0.15rem 1rem;
}
.sheet-totals > span + span { border-left: 2px solid var(--line); }
.sheet-totals b { font-weight: 800; }
/* Boutons des places (officiers) : petits jetons en bois sur le parchemin */
/* Glisser-deposer */
.is-draggable { cursor: grab; }
.is-draggable:active { cursor: grabbing; }
.sheet-group.is-drop, .sheet-footer.is-drop {
  border-radius: 6px;
  background: rgb(110 74 28 / 0.14);
  outline: 2px dashed rgb(110 74 28 / 0.55);
  outline-offset: 2px;
}
.drop-hint {
  flex-basis: 100%;
  font-size: 0.8rem;
  font-style: italic;
  color: var(--ink-soft);
}
.sheet-btn {
  display: inline-flex;
  align-items: center;
  gap: 0.35rem;
  padding: 0.3rem 0.75rem;
  border-radius: 0.375rem;
  font-family: 'Alegreya', Georgia, serif;
  font-size: 0.95rem;
  font-weight: 700;
  color: var(--ink);
  background: rgb(106 68 38 / 0.14);
  border: 1px solid rgb(106 68 38 / 0.35);
}
.sheet-btn:hover:not(:disabled) { background: rgb(106 68 38 / 0.24); }
.sheet-btn.is-primary { color: #f6e7c8; background: #6e4a1c; border-color: #5a3b14; }
.sheet-btn.is-primary:hover:not(:disabled) { background: #7f5622; }
.sheet-btn:disabled { opacity: 0.5; cursor: default; }
.sheet-warning {
  display: flex;
  align-items: center;
  gap: 0.4rem;
  margin-top: 0.35rem;
  font-size: 0.85rem;
  font-weight: 600;
  color: #8a3a14;
}
.size-btn {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  width: 1.6rem;
  height: 1.6rem;
  border-radius: 9999px;
  font-size: 1.1rem;
  font-weight: 800;
  line-height: 1;
  color: #f6e7c8;
  background: #7a4426;
  box-shadow: inset 0 1px 0 rgb(255 220 180 / 0.25), 0 1px 2px rgb(0 0 0 / 0.35);
  transition: background 0.15s;
}
.size-btn:hover:not(:disabled) { background: #8e5230; }
.size-btn:disabled { opacity: 0.35; cursor: default; }
@media (max-width: 640px) {
  .sheet-totals { display: grid; grid-template-columns: 1fr 1fr; gap: 0.35rem 0; font-size: 1rem; }
  .sheet-totals > span { justify-content: flex-start; padding: 0.1rem 0.25rem; }
  .sheet-totals > span + span { border-left: none; }
}

.sheet-groups {
  display: grid;
  grid-template-columns: repeat(auto-fill, minmax(210px, 1fr));
  gap: 1.25rem 0;
}
.sheet-group { padding: 0 1rem; border-left: 1px solid var(--line); }
.group-title {
  margin-bottom: 0.4rem;
  padding: 0.15rem 0.6rem;
  font-family: 'Alegreya', Georgia, serif;
  font-size: 1.15rem;
  font-style: italic;
  font-weight: 800;
  color: #4a1f0e;
  /* Coup de pinceau sous le titre */
  background: linear-gradient(90deg, rgb(140 85 40 / 0.35), rgb(140 85 40 / 0.18) 80%, transparent);
  border-radius: 2px;
}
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
.is-free .row-name { font-weight: 500; font-style: italic; color: var(--ink-soft); }
.free-slot { width: 30px; height: 30px; flex-shrink: 0; border: 1.5px dashed rgb(106 68 38 / 0.55); border-radius: 4px; }

.sheet-footer {
  display: flex;
  flex-wrap: wrap;
  gap: 0.5rem 2rem;
  margin-top: 1.25rem;
  padding-top: 0.75rem;
  border-top: 2px solid var(--line);
}
.sheet-list { min-width: 220px; }
.sheet-list summary {
  display: flex;
  align-items: center;
  gap: 0.4rem;
  cursor: pointer;
  list-style: none;
  font-family: 'Alegreya', Georgia, serif;
  font-size: 1.2rem;
  font-weight: 700;
}
.sheet-list summary::-webkit-details-marker { display: none; }
.sheet-list .chevron { transition: transform 0.2s; transform: rotate(-90deg); }
.sheet-list[open] .chevron { transform: none; }
.sheet-list ul { margin-top: 0.4rem; }
.row-tag {
  flex-shrink: 0;
  font-size: 0.75rem;
  font-style: italic;
  color: var(--ink-soft);
}
.sheet-empty { margin-top: 0.3rem; font-style: italic; color: var(--ink-soft); }
</style>
