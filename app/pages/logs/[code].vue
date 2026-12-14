<script setup lang="ts">
/**
 * Chronique d'une soiree de raid, sur le parchemin de la taverne : bilan, hauts faits, fil des combats
 * (vie restante du boss a chaque essai), causes de mort, tableau d'honneur, classement des kills et conseils.
 */
const route = useRoute()
const { data, error } = await useFetch(`/api/logs/${route.params.code}`)
if (error.value) throw createError({ statusCode: 404, statusMessage: 'Rapport inconnu' })
const { formatDate, classColor } = useWow()

type Data = NonNullable<typeof data.value>
type Player = Data['players'][number]

const metric = ref<'dps' | 'hps'>('dps')
const players = computed(() => (data.value?.players ?? []).filter(p => p.metric === metric.value))
const selected = ref<string | null>(null)
const killTab = ref(0)
const kill = computed(() => data.value?.kills[killTab.value] ?? null)

const fmtDuration = (s: number) => `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`
const fmtLong = (s: number) => {
  const h = Math.floor(s / 3600)
  const m = Math.round((s % 3600) / 60)
  return h ? `${h} h ${String(m).padStart(2, '0')}` : `${m} min`
}
const pct = (v: number | null | undefined) => v == null ? 'n.d.' : `${Math.round(v * 100)} %`
const rateTone = (v: number | null | undefined, good = 0.9, warn = 0.7) => v == null ? 'is-muted' : v >= good ? 'is-good' : v >= warn ? 'is-warn' : 'is-bad'
// Couleur de classe passee en encre : moins de couleur pour les teintes claires (blanc du pretre, jaune du voleur)
function ink(className: string | null | undefined) {
  const color = classColor(className)
  const [r, g, b] = [1, 3, 5].map(i => parseInt(color.slice(i, i + 2), 16) / 255)
  const light = 0.2126 * r! + 0.7152 * g! + 0.0722 * b!
  return { '--class': color, '--class-mix': `${Math.round(62 - 48 * light * light)}%` }
}

// Spe WCL (« BeastMastery ») vers le nom francais du coin des classes
const SPEC_ALIASES: Record<string, string> = { guardian: 'Gardien', feral: 'Farouche' }
function specLabel(className: string | null, spec: string | null) {
  if (!spec) return ''
  const slug = spec.replace(/([a-z])([A-Z])/g, '$1-$2').toLowerCase()
  return GUIDE_CLASSES[className ?? '']?.specs.find(s => s.slug === slug)?.name ?? SPEC_ALIASES[slug] ?? spec
}

const HIGHLIGHT_ICONS: Record<string, string> = {
  blade: 'i-game-icons-broadsword', fury: 'i-game-icons-mailed-fist', hands: 'i-game-icons-healing', wall: 'i-game-icons-shield',
  alive: 'i-game-icons-heart-plus', alchemist: 'i-game-icons-potion-ball', first: 'i-game-icons-tombstone'
}

// Fil des combats : barre = vie restante du boss a la fin de l'essai
function pullTitle(p: Data['bosses'][number]['pulls'][number], i: number) {
  const head = p.kill ? `Essai ${i + 1} : victoire en ${fmtDuration(p.durationSec)}` : `Essai ${i + 1} : boss à ${p.bossPercent == null ? '?' : Math.round(p.bossPercent)} %, ${fmtDuration(p.durationSec)}`
  const first = p.firstDeath ? `, premier mort ${p.firstDeath.characterName} (${p.firstDeath.ability}, ${fmtDuration(p.firstDeath.atSec)})` : ''
  return `${head}, ${p.deaths} mort${p.deaths > 1 ? 's' : ''}${first}`
}

const maxCause = computed(() => Math.max(1, ...(data.value?.deathCauses ?? []).map(c => c.count)))
const maxKill = computed(() => Math.max(1, ...(kill.value?.rows ?? []).map(r => r.amount)))

const selectedFights = computed(() => selected.value ? (data.value?.perfs ?? []).filter(p => p.characterName === selected.value) : [])
const adviceByPlayer = computed(() => {
  const out: Record<string, Data['advice']> = {}
  for (const a of data.value?.advice ?? []) (out[a.characterName] ??= []).push(a)
  return out
})
const counsel = computed(() => (data.value?.players ?? [])
  .map(p => ({ player: p, items: (adviceByPlayer.value[p.characterName] ?? []).slice(0, 3) }))
  .filter(x => x.items.length)
  .sort((a, b) => b.items.reduce((s, i) => s + i.impact, 0) - a.items.reduce((s, i) => s + i.impact, 0)))
const SEVERITY: Record<string, string> = { critical: 'Critique', warning: 'À corriger', info: 'Info' }

function toggle(p: Player) {
  selected.value = selected.value === p.characterName ? null : p.characterName
}
</script>

<template>
  <TavernScene v-if="data" class="chronicle-scene">
    <ParchmentSheet>
      <article class="chronicle">
        <header class="chronicle-head">
          <NuxtLink to="/logs" class="back">← Tous les logs</NuxtLink>
          <p class="kicker">Chronique de raid</p>
          <h1 class="title">{{ data.report.title }}</h1>
          <p class="subtitle">
            {{ data.report.zoneName }}, {{ formatDate(data.report.startAt) }}, {{ fmtLong(data.overview.durationSec) }} de soirée
            <template v-if="data.report.eventId">, <NuxtLink :to="`/raids/${data.report.eventId}`" class="link">voir la feuille du raid</NuxtLink></template>
          </p>
        </header>

        <!-- Bilan de la soiree -->
        <section class="seals">
          <div class="seal">
            <span class="seal-value">{{ data.overview.bossesKilled }}<small>/{{ data.overview.bosses }}</small></span>
            <span class="seal-label">Boss vaincus</span>
          </div>
          <div class="seal">
            <span class="seal-value">{{ data.overview.pulls }}</span>
            <span class="seal-label">Essais, dont {{ data.overview.wipes }} wipes</span>
          </div>
          <div class="seal">
            <span class="seal-value">{{ fmtLong(data.overview.combatSec) }}</span>
            <span class="seal-label">En combat, {{ fmtLong(data.overview.wipeSec) }} en wipes</span>
          </div>
          <div class="seal">
            <span class="seal-value">{{ data.overview.deaths }}</span>
            <span class="seal-label">Morts au total</span>
          </div>
          <div class="seal">
            <span class="seal-value"><ParseBadge :value="data.overview.avgParse" ink /></span>
            <span class="seal-label">Parse moyen sur les kills</span>
          </div>
          <div v-if="data.overview.avgItemLevel" class="seal">
            <span class="seal-value">{{ String(data.overview.avgItemLevel).replace('.', ',') }}</span>
            <span class="seal-label">Niveau d'objet moyen</span>
          </div>
        </section>

        <!-- Hauts faits -->
        <div v-if="data.highlights.length" class="section-title"><h2>Les hauts faits de la soirée</h2><span class="rule" /></div>
        <section class="feats">
          <div v-for="h in data.highlights" :key="h.key" class="feat" :class="h.key === 'first' && 'is-jest'">
            <UIcon :name="HIGHLIGHT_ICONS[h.key] ?? 'i-game-icons-laurel-crown'" class="feat-icon" />
            <div class="min-w-0">
              <p class="feat-title">{{ h.title }}</p>
              <p class="feat-name" :style="ink(h.className)">{{ h.characterName }}</p>
              <p class="feat-caption">{{ h.caption }}, <b>{{ h.value }}</b></p>
            </div>
          </div>
        </section>

        <!-- Fil des combats -->
        <div class="section-title"><h2>Le fil des combats</h2><span class="rule" /></div>
        <section class="bosses">
          <div v-for="b in data.bosses" :key="b.name" class="boss">
            <div class="boss-head">
              <UIcon :name="b.killed ? 'i-game-icons-laurel-crown' : 'i-game-icons-dragon-head'" class="boss-icon" :class="b.killed ? 'is-good' : 'is-bad'" />
              <div>
                <h3 class="boss-name">{{ b.name }}</h3>
                <p class="boss-status">
                  <template v-if="b.killed">Vaincu au {{ b.pulls.length }}<sup>e</sup> essai, en {{ fmtDuration(b.killDurationSec ?? 0) }}</template>
                  <template v-else>Toujours debout après {{ b.pulls.length }} essais, meilleur essai à {{ Math.round(b.bestPercent ?? 100) }} %</template>
                  <template v-if="b.wipeSec">, {{ fmtLong(b.wipeSec) }} de wipes</template>
                </p>
              </div>
            </div>
            <div class="pulls" role="list">
              <div v-for="(p, i) in b.pulls" :key="p.id" class="pull" role="listitem" :title="pullTitle(p, i)">
                <span class="pull-pct">{{ p.kill ? '✓' : p.bossPercent == null ? '?' : `${Math.round(p.bossPercent)} %` }}</span>
                <div class="pull-track">
                  <div class="pull-bar" :class="p.kill ? 'is-kill' : 'is-wipe'" :style="{ height: `${p.kill ? 100 : Math.max(4, p.bossPercent ?? 100)}%` }" />
                </div>
                <span class="pull-n">{{ i + 1 }}</span>
                <span class="pull-sub">{{ fmtDuration(p.durationSec) }}</span>
                <span class="pull-sub"><UIcon name="i-game-icons-death-skull" class="size-3 align-[-2px]" /> {{ p.deaths }}</span>
              </div>
            </div>
            <p class="pull-legend">Hauteur de la barre : vie du boss à la fin de l'essai. Survol d'un essai : premier à tomber et ce qui l'a eu.</p>
          </div>
        </section>

        <!-- Morts -->
        <div class="section-title"><h2>Ce qui nous a fauchés</h2><span class="rule" /></div>
        <section class="grid gap-6 md:grid-cols-[3fr_2fr]">
          <ol class="causes">
            <li v-for="c in data.deathCauses" :key="c.ability" class="cause" :title="`Victimes : ${c.victims.join(', ')}`">
              <span class="cause-name">{{ c.ability }}</span>
              <span class="cause-bar"><span :style="{ width: `${100 * c.count / maxCause}%` }" /></span>
              <span class="cause-n">{{ c.count }}</span>
            </li>
          </ol>
          <div>
            <p class="mini-title">Premiers à tomber</p>
            <ul class="firsts">
              <li v-for="p in [...data.players].filter(x => x.firstFalls).sort((a, b) => b.firstFalls - a.firstFalls)" :key="p.characterName">
                <span :style="ink(p.className)" class="who">{{ p.characterName }}</span>
                <span class="dots"><UIcon v-for="n in Math.min(p.firstFalls, 6)" :key="n" name="i-game-icons-death-skull" /></span>
                <b>{{ p.firstFalls }}</b>
              </li>
            </ul>
            <p class="note">Premier mort de chaque essai. Souvent un placement, rarement de la malchance.</p>
          </div>
        </section>

        <!-- Tableau d'honneur -->
        <div class="section-title">
          <h2>Le tableau d'honneur</h2><span class="rule" />
          <div class="switch">
            <button type="button" :class="metric === 'dps' && 'is-on'" @click="metric = 'dps'">Dégâts</button>
            <button type="button" :class="metric === 'hps' && 'is-on'" @click="metric = 'hps'">Soins</button>
          </div>
        </div>
        <section class="overflow-x-auto">
          <table class="honor">
            <thead>
              <tr>
                <th class="text-left">Joueur</th><th class="text-right">Parse</th><th class="text-right">Meilleur</th>
                <th class="text-right" :title="`${metric === 'dps' ? 'DPS' : 'HPS'} moyen sur les kills`">{{ metric === 'dps' ? 'DPS' : 'HPS' }}</th>
                <th class="text-right" title="Temps actif pendant les combats">Actif</th><th class="text-right">Morts</th>
                <th class="text-right" title="Usage des cooldowns majeurs">CD</th><th class="text-right" title="Dégâts évitables, en multiple de la médiane du raid">Évit.</th>
                <th class="text-center" title="Flacon ou élixirs, nourriture, arme (en % des combats), potions bues">Consommables</th>
              </tr>
            </thead>
            <tbody>
              <template v-for="p in players" :key="p.characterName">
                <tr class="honor-row" :class="selected === p.characterName && 'is-open'" @click="toggle(p)">
                  <td>
                    <div class="flex items-center gap-2.5">
                      <CharacterAvatar :character="{ name: p.characterName, avatar: p.avatar, className: p.className, race: p.race }" :size="34" />
                      <div class="min-w-0">
                        <p class="who" :style="ink(p.className)">{{ p.characterName }}</p>
                        <p class="spec"><RoleIcon :role="p.role" :size="14" /> {{ specLabel(p.className, p.specName) }}</p>
                      </div>
                    </div>
                  </td>
                  <td class="text-right"><ParseBadge :value="p.avgParse" ink /></td>
                  <td class="text-right"><ParseBadge :value="p.bestParse" ink /></td>
                  <td class="text-right tabular-nums">{{ p.killAmount ?? p.avgAmount }}</td>
                  <td class="text-right tabular-nums" :class="p.activePercent < 85 && p.role !== 'Healer' && 'is-warn'">{{ p.activePercent }} %</td>
                  <td class="text-right tabular-nums" :class="p.deaths >= 8 && 'is-bad'">{{ p.deaths }}</td>
                  <td class="text-right tabular-nums" :class="p.cooldownUsage != null && p.cooldownUsage < 70 && 'is-warn'">{{ p.cooldownUsage == null ? '' : `${p.cooldownUsage} %` }}</td>
                  <td class="text-right tabular-nums" :class="p.avoidRatio != null && p.avoidRatio >= 1.5 && 'is-bad'">{{ p.avoidRatio == null ? '' : `${String(p.avoidRatio).replace('.', ',')}×` }}</td>
                  <td class="text-center whitespace-nowrap text-sm">
                    <span title="Flacon ou élixirs" :class="rateTone(p.consumables.elixirs, 0.8)"><UIcon name="i-game-icons-potion-ball" class="cons-icon" />{{ pct(p.consumables.elixirs) }}</span>
                    <span title="Nourriture" class="ml-2" :class="rateTone(p.consumables.food, 0.75)"><UIcon name="i-game-icons-meat" class="cons-icon" />{{ pct(p.consumables.food) }}</span>
                    <span title="Huile, pierre ou poison" class="ml-2" :class="rateTone(p.consumables.weapon)"><UIcon name="i-game-icons-stone-sphere" class="cons-icon" />{{ pct(p.consumables.weapon) }}</span>
                    <span title="Potions et runes bues" class="ml-2 is-muted">⚗ {{ p.potions }}</span>
                  </td>
                </tr>
                <tr v-if="selected === p.characterName" class="detail-row">
                  <td colspan="9">
                    <div class="detail">
                      <table class="detail-table">
                        <thead><tr><th class="text-left">Combat</th><th class="text-right">Parse</th><th class="text-right">{{ metric === 'dps' ? 'DPS' : 'HPS' }}</th><th class="text-right">Actif</th><th class="text-left">Mort</th></tr></thead>
                        <tbody>
                          <tr v-for="f in selectedFights" :key="f.fightId">
                            <td>{{ f.encounterName }} <span class="is-muted">{{ (f.details as any)?.kill ? 'kill' : 'wipe' }}</span></td>
                            <td class="text-right"><ParseBadge :value="f.parsePercent" ink /></td>
                            <td class="text-right tabular-nums">{{ Math.round(f.amount ?? 0) }}</td>
                            <td class="text-right tabular-nums">{{ f.activePercent ?? '' }}{{ f.activePercent != null ? ' %' : '' }}</td>
                            <td class="is-muted">{{ ((f.details as any)?.deathEvents ?? []).map((d: any) => `${d.ability === 'Melee' ? 'Corps à corps' : d.ability} à ${fmtDuration(d.atSec)}`).join(', ') }}</td>
                          </tr>
                        </tbody>
                      </table>
                      <ul v-if="adviceByPlayer[p.characterName]?.length" class="detail-advice">
                        <li v-for="a in adviceByPlayer[p.characterName]" :key="a.id">
                          <span class="sev" :class="`sev-${a.severity}`">{{ SEVERITY[a.severity] ?? 'Info' }}</span>
                          <b>{{ a.message }}</b> {{ a.tip }}
                        </li>
                      </ul>
                    </div>
                  </td>
                </tr>
              </template>
            </tbody>
          </table>
          <p class="note">Clic sur un joueur : ses essais un par un et ses conseils.</p>
        </section>

        <!-- Classement des kills -->
        <template v-if="data.kills.length">
          <div class="section-title">
            <h2>Sur les kills</h2><span class="rule" />
            <div class="switch">
              <button v-for="(k, i) in data.kills" :key="k.id" type="button" :class="killTab === i && 'is-on'" @click="killTab = i">{{ k.name }}</button>
            </div>
          </div>
          <section v-if="kill" class="kill">
            <p class="note mb-2">Victoire en {{ fmtDuration(kill.durationSec) }}. Dégâts par seconde pour les combattants et les tanks, soins par seconde pour les soigneurs.</p>
            <ol>
              <li v-for="r in kill.rows" :key="r.characterName" class="kill-row">
                <span class="kill-name" :style="ink(r.className)"><RoleIcon :role="r.role" :size="14" /> {{ r.characterName }}</span>
                <span class="kill-bar"><span :style="{ width: `${100 * r.amount / maxKill}%`, background: classColor(r.className) }" /></span>
                <span class="kill-amount">{{ r.amount }} <small>{{ r.metric === 'hps' ? 'HPS' : 'DPS' }}</small></span>
                <ParseBadge :value="r.parse" ink class="kill-parse" />
              </li>
            </ol>
          </section>
        </template>

        <!-- Conseils -->
        <template v-if="counsel.length">
          <div class="section-title"><h2>Les conseils du tavernier</h2><span class="rule" /></div>
          <section class="counsel">
            <div v-for="c in counsel" :key="c.player.characterName" class="counsel-card">
              <p class="who" :style="ink(c.player.className)">{{ c.player.characterName }}</p>
              <ul>
                <li v-for="a in c.items" :key="a.id">
                  <span class="sev" :class="`sev-${a.severity}`">{{ SEVERITY[a.severity] ?? 'Info' }}</span>
                  <b>{{ a.message }}</b>
                  <span class="tip">{{ a.tip }}</span>
                </li>
              </ul>
            </div>
          </section>
        </template>
      </article>
    </ParchmentSheet>
  </TavernScene>
</template>

<style scoped>
.chronicle-scene :deep(.scene-panel) { width: min(100%, 78rem); }
.chronicle { color: #3a1f0f; font-family: 'Alegreya Sans', ui-sans-serif, sans-serif; padding: 0.25rem 0.5rem 1rem; }

.chronicle-head { text-align: center; position: relative; padding-top: 0.25rem; }
.back { position: absolute; left: 0; top: 0; font-family: 'Alegreya', Georgia, serif; font-weight: 700; color: #6a4426; }
.back:hover, .link:hover { text-decoration: underline; }
.link { color: #8b2a22; font-weight: 700; }
.kicker { font-family: 'Alegreya', Georgia, serif; font-variant: small-caps; letter-spacing: 0.18em; color: #8b2a22; font-weight: 700; }
.title { font-family: 'Alegreya', Georgia, serif; font-size: clamp(1.9rem, 3.6vw, 2.8rem); font-style: italic; font-weight: 800; line-height: 1.05; color: #5a1d0e; text-shadow: none; }
.subtitle { font-family: 'Alegreya', Georgia, serif; color: #6a4426; margin-top: 0.2rem; }

.seals { display: grid; grid-template-columns: repeat(auto-fit, minmax(8rem, 1fr)); gap: 0.6rem; margin: 1.25rem 0 0.5rem; }
.seal { display: flex; flex-direction: column; align-items: center; text-align: center; padding: 0.6rem 0.5rem; border: 1px solid rgb(106 68 38 / 0.35); border-radius: 0.5rem; background: radial-gradient(ellipse at 50% 0%, rgb(255 240 210 / 0.35), rgb(120 80 40 / 0.08)); box-shadow: inset 0 0 0 3px rgb(255 245 225 / 0.25); }
.seal-value { font-family: 'Alegreya', Georgia, serif; font-size: 1.7rem; font-weight: 800; color: #5a1d0e; line-height: 1.1; }
.seal-value small { font-size: 1rem; color: #6a4426; }
.seal-label { font-size: 0.82rem; color: #6a4426; line-height: 1.2; }

.section-title { display: flex; align-items: center; gap: 1rem; margin: 1.6rem 0 0.6rem; flex-wrap: wrap; }
.section-title h2 { font-family: 'Alegreya', Georgia, serif; font-size: clamp(1.3rem, 2.3vw, 1.75rem); font-style: italic; font-weight: 800; color: #4a1f0e; white-space: nowrap; }
.rule { flex: 1; height: 2px; min-width: 2rem; background: linear-gradient(90deg, rgb(106 68 38 / 0.45), rgb(106 68 38 / 0.1)); }
.mini-title { font-family: 'Alegreya', Georgia, serif; font-weight: 800; color: #4a1f0e; margin-bottom: 0.3rem; }
.note { font-size: 0.85rem; font-style: italic; color: #6a4426; margin-top: 0.4rem; }

.who { font-family: 'Alegreya', Georgia, serif; font-weight: 800; color: color-mix(in srgb, var(--class, #3a1f0f) var(--class-mix, 55%), #2a1408); }
.spec { display: flex; align-items: center; gap: 0.3rem; font-size: 0.82rem; color: #6a4426; }
.is-good { color: #2f6b1c; }
.is-warn { color: #8a4b06; }
.is-bad { color: #9b2a1f; }
.is-muted { color: #7a5a3c; }

.feats { display: grid; grid-template-columns: repeat(auto-fill, minmax(14rem, 1fr)); gap: 0.6rem; }
.feat { display: flex; gap: 0.7rem; align-items: center; padding: 0.55rem 0.7rem; border: 1px solid rgb(150 105 45 / 0.45); border-radius: 0.5rem; background: linear-gradient(135deg, rgb(230 190 110 / 0.28), rgb(120 80 40 / 0.06)); }
.feat.is-jest { background: linear-gradient(135deg, rgb(140 60 40 / 0.14), rgb(120 80 40 / 0.04)); border-color: rgb(139 42 34 / 0.35); }
.feat-icon { flex-shrink: 0; width: 2.2rem; height: 2.2rem; color: #8a5a1c; }
.feat.is-jest .feat-icon { color: #8b2a22; }
.feat-title { font-family: 'Alegreya', Georgia, serif; font-style: italic; font-weight: 800; color: #5a1d0e; line-height: 1.1; }
.feat-name { font-family: 'Alegreya', Georgia, serif; font-weight: 800; font-size: 1.05rem; color: color-mix(in srgb, var(--class, #3a1f0f) var(--class-mix, 55%), #2a1408); }
.feat-caption { font-size: 0.8rem; color: #6a4426; line-height: 1.2; }
.feat-caption b { color: #3a1f0f; }

.bosses { display: grid; grid-template-columns: repeat(auto-fill, minmax(min(100%, 24rem), 1fr)); gap: 1rem; }
.boss { padding: 0.75rem 0.9rem; border: 1px solid rgb(106 68 38 / 0.3); border-radius: 0.5rem; background: rgb(120 80 40 / 0.06); }
.boss-head { display: flex; gap: 0.6rem; align-items: center; }
.boss-icon { width: 2rem; height: 2rem; flex-shrink: 0; }
.boss-name { font-family: 'Almendra', 'Alegreya', Georgia, serif; font-size: 1.35rem; font-weight: 700; color: #5a1d0e; line-height: 1.1; }
.boss-status { font-family: 'Alegreya', Georgia, serif; color: #6a4426; font-size: 0.95rem; }
.pulls { display: flex; gap: 0.4rem; align-items: flex-end; margin-top: 0.7rem; overflow-x: auto; padding-bottom: 0.2rem; }
.pull { display: flex; flex-direction: column; align-items: center; min-width: 3.2rem; cursor: default; }
.pull-pct { font-size: 0.75rem; font-weight: 700; color: #6a4426; font-variant-numeric: tabular-nums; }
.pull-track { position: relative; width: 1.9rem; height: 5.5rem; border-radius: 0.3rem 0.3rem 0.15rem 0.15rem; background: rgb(106 68 38 / 0.12); box-shadow: inset 0 0 0 1px rgb(106 68 38 / 0.25); overflow: hidden; }
.pull-bar { position: absolute; bottom: 0; left: 0; right: 0; border-radius: 0.2rem 0.2rem 0 0; transition: height 0.4s; }
.pull-bar.is-wipe { background: linear-gradient(180deg, #b8432f, #7c2416); }
.pull-bar.is-kill { background: linear-gradient(180deg, #d9a74a, #8a5a1c); }
.pull:hover .pull-track { box-shadow: inset 0 0 0 1px rgb(90 29 14 / 0.6), 0 0 0 2px rgb(201 138 66 / 0.35); }
.pull-n { font-family: 'Alegreya', Georgia, serif; font-weight: 800; color: #4a1f0e; margin-top: 0.15rem; }
.pull-sub { font-size: 0.72rem; color: #6a4426; line-height: 1.15; font-variant-numeric: tabular-nums; white-space: nowrap; }
.pull-legend { font-size: 0.75rem; font-style: italic; color: #7a5a3c; margin-top: 0.3rem; }

.causes { display: grid; gap: 0.3rem; }
.cause { display: grid; grid-template-columns: minmax(8rem, 12rem) 1fr 2.5rem; gap: 0.6rem; align-items: center; cursor: default; }
.cause-name { font-family: 'Alegreya', Georgia, serif; font-weight: 700; color: #3a1f0f; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
.cause-bar { height: 0.7rem; border-radius: 999px; background: rgb(106 68 38 / 0.12); overflow: hidden; }
.cause-bar > span { display: block; height: 100%; border-radius: 999px; background: linear-gradient(90deg, #7c2416, #b8432f); }
.cause-n { text-align: right; font-weight: 800; font-variant-numeric: tabular-nums; color: #5a1d0e; }
.firsts { display: grid; gap: 0.2rem; }
.firsts li { display: grid; grid-template-columns: 1fr auto 1.5rem; gap: 0.5rem; align-items: center; }
.firsts .dots { display: inline-flex; gap: 1px; color: #7c2416; font-size: 0.85rem; }
.firsts b { text-align: right; color: #5a1d0e; }

.switch { display: inline-flex; gap: 0.25rem; padding: 0.15rem; border: 1px solid rgb(106 68 38 / 0.35); border-radius: 0.4rem; background: rgb(120 80 40 / 0.08); }
.switch button { padding: 0.15rem 0.65rem; border-radius: 0.3rem; font-family: 'Alegreya', Georgia, serif; font-weight: 700; color: #6a4426; }
.switch button:hover { background: rgb(120 80 40 / 0.12); }
.switch button.is-on { background: linear-gradient(180deg, #ecbf78, #c98a42); color: #2a1606; box-shadow: inset 0 1px 0 rgb(255 240 200 / 0.55); }

.honor { width: 100%; border-collapse: collapse; font-size: 0.95rem; }
.honor thead, .detail-table thead { color: #8b2a22; }
.honor th { padding: 0.3rem 0.5rem; white-space: nowrap; border-bottom: 2px solid rgb(106 68 38 / 0.35); }
.honor td { padding: 0.4rem 0.5rem; border-bottom: 1px solid rgb(106 68 38 / 0.2); white-space: nowrap; }
.honor-row { cursor: pointer; }
.honor tbody tr.honor-row:hover, .honor-row.is-open { background: rgb(120 80 40 / 0.12); }
.cons-icon { width: 0.95rem; height: 0.95rem; vertical-align: -2px; margin-right: 0.15rem; }
.detail-row > td { padding: 0; white-space: normal; max-width: 0; }
.detail-table td { white-space: normal; }
.detail-row:hover { background: transparent !important; }
.detail { padding: 0.5rem 0.75rem 0.8rem 3.4rem; background: rgb(120 80 40 / 0.07); display: grid; gap: 0.6rem; }
.detail-table { width: 100%; font-size: 0.85rem; }
.detail-table th, .detail-table td { padding: 0.15rem 0.4rem; }
.detail-advice { display: grid; gap: 0.3rem; font-size: 0.85rem; }

.sev { display: inline-block; margin-right: 0.35rem; padding: 0 0.35rem; border-radius: 0.25rem; font-size: 0.7rem; font-weight: 800; text-transform: uppercase; letter-spacing: 0.04em; vertical-align: 1px; border: 1px solid currentColor; }
.sev-critical { color: #9b2a1f; background: rgb(155 42 31 / 0.08); }
.sev-warning { color: #a3600f; background: rgb(163 96 15 / 0.08); }
.sev-info { color: #1b56b0; background: rgb(27 86 176 / 0.06); }

.kill ol { display: grid; gap: 0.3rem; }
.kill-row { display: grid; grid-template-columns: minmax(10rem, 14rem) 1fr 5.5rem 2rem; gap: 0.6rem; align-items: center; }
.kill-name { display: flex; align-items: center; gap: 0.3rem; font-family: 'Alegreya', Georgia, serif; font-weight: 800; color: color-mix(in srgb, var(--class, #3a1f0f) var(--class-mix, 55%), #2a1408); white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
.kill-bar { height: 0.85rem; border-radius: 0.2rem; background: rgb(106 68 38 / 0.12); overflow: hidden; }
.kill-bar > span { display: block; height: 100%; border-radius: 0.2rem; box-shadow: inset 0 0 0 1px rgb(0 0 0 / 0.25); filter: saturate(0.85) brightness(0.9); }
.kill-amount { text-align: right; font-weight: 800; font-variant-numeric: tabular-nums; }
.kill-amount small { font-weight: 600; color: #6a4426; }
.kill-parse { text-align: right; }

.counsel { display: grid; grid-template-columns: repeat(auto-fill, minmax(19rem, 1fr)); gap: 0.75rem; }
.counsel-card { padding: 0.6rem 0.8rem; border: 1px solid rgb(106 68 38 / 0.3); border-radius: 0.5rem; background: rgb(120 80 40 / 0.06); }
.counsel-card ul { display: grid; gap: 0.4rem; margin-top: 0.3rem; font-size: 0.88rem; line-height: 1.3; }
.counsel-card .tip { display: block; color: #6a4426; }

@media (max-width: 640px) {
  .back { position: static; display: inline-block; margin-bottom: 0.3rem; }
  .cause { grid-template-columns: 7rem 1fr 2rem; }
  .kill-row { grid-template-columns: 8rem 1fr 4.5rem 1.6rem; }
  .detail { padding-left: 0.75rem; }
}
</style>
