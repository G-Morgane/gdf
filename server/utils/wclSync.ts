/**
 * Synchro Warcraft Logs : rapports de la guilde, puis par combat les parses, l'activite,
 * les morts, les consommables, les cooldowns et les degats evitables.
 * Non teste contre l'API reelle tant que WCL n'a pas ouvert Forever : verifier les
 * formes des tables (entries, killingBlow, auras) au premier rapport.
 */
import { eq } from 'drizzle-orm'
import { checkConsumables, hasElixirCoverage, POTION_CASTS, PROTECTION_CASTS } from './consumables'
import { ALL_COOLDOWN_NAMES, AVOIDABLE_ABILITIES, cooldownUsage, median, type PerfDetails } from './gameplay'
import { generateAdvice, windowsFrom } from './advice'

/** bossPercentage : vie restante du boss a la fin du pull (0 a 100), pour suivre la progression des wipes */
interface WclFight { id: number, name: string, kill: boolean | null, startTime: number, endTime: number, friendlyPlayers: number[] | null, bossPercentage?: number | null, averageItemLevel?: number | null }
interface WclReport {
  code: string, title: string, startTime: number, endTime: number, zone: { name: string } | null
  fights: WclFight[]
  masterData: { actors: Array<{ id: number, name: string, subType: string }>, abilities: Array<{ gameID: number, name: string }> }
}
interface RankingCharacter { id: number, name: string, class: string, spec: string, amount: number, rankPercent: number, bracketPercent: number }
interface TableEntry { id: number, name: string, type?: string, total?: number, activeTime?: number, overheal?: number, timestamp?: number, killingBlow?: { name: string }, events?: Array<{ type: string, ability?: { name: string } }>, abilities?: Array<{ name: string, total: number }> }
interface CombatantEvent { sourceID: number, auras?: Array<{ ability: number, name?: string }>, gear?: Array<{ id: number, temporaryEnchant?: number }> }
interface CastEvent { sourceID: number, abilityGameID: number }

const MAIN_HAND_SLOT = 15
const quote = (s: string) => `"${s.replace(/"/g, '\\"')}"`
const CAST_FILTER = `ability.name in (${[...POTION_CASTS, ...PROTECTION_CASTS, ...ALL_COOLDOWN_NAMES].map(quote).join(', ')})`
const toClassFile = (wclClass?: string) => wclClass ? wclClass.replace(/\s/g, '').toUpperCase() : null
const entriesOf = (table: any): TableEntry[] => table?.data?.entries ?? []

function roleFor(rankingRole: string | undefined, className: string | null, spec?: string) {
  if (rankingRole === 'tanks') return 'Tank'
  if (rankingRole === 'healers') return 'Healer'
  // Sans classement, tank et soigneur ne se devinent pas : on ne garde que melee ou distance
  const r = spec ? inferRole(className ?? undefined, spec) : null
  if (r === 'Melee' || r === 'Ranged') return r
  return ['HUNTER', 'MAGE', 'WARLOCK'].includes(className ?? '') ? 'Ranged' : 'Melee'
}

async function fetchRankings(code: string, fightIds: number[]) {
  const out: Record<string, { role: string, c: RankingCharacter }> = {}
  if (!fightIds.length) return out
  for (const metric of ['dps', 'hps'] as const) {
    const res = await wclQuery<any>(FIGHT_RANKINGS_QUERY, { code, fightIds, metric })
    for (const fight of res.reportData.report.rankings?.data ?? []) {
      for (const [role, group] of Object.entries<any>(fight.roles ?? {})) {
        // dps : on garde les dps et tanks, hps : les soigneurs
        if ((metric === 'hps') !== (role === 'healers')) continue
        for (const c of group.characters ?? []) out[`${fight.fightID}:${c.name}`] = { role, c }
      }
    }
  }
  return out
}

export async function syncWclReport(code: string) {
  const db = useDb()
  const { report } = (await wclQuery<{ reportData: { report: WclReport } }>(REPORT_FIGHTS_QUERY, { code })).reportData
  const abilityName = new Map(report.masterData.abilities.map(a => [a.gameID, a.name]))
  const actors = new Map(report.masterData.actors.map(a => [a.id, a]))
  const fights = report.fights.map(f => ({ ...f, kill: Boolean(f.kill) }))

  await db.insert(schema.logReports).values({
    code, title: report.title, zoneName: report.zone?.name ?? null, startAt: new Date(report.startTime), endAt: new Date(report.endTime), raw: { fights }, syncedAt: new Date()
  }).onConflictDoUpdate({ target: schema.logReports.code, set: { title: report.title, endAt: new Date(report.endTime), raw: { fights }, syncedAt: new Date() } })

  const rankings = await fetchRankings(code, fights.filter(f => f.kill).map(f => f.id))
  // WCL ne classe que les kills : le role et la spe vus sur un kill valent pour les wipes du meme rapport
  const rankByPlayer = new Map<string, { role: string, c: RankingCharacter }>()
  for (const [key, rank] of Object.entries(rankings)) {
    const name = key.slice(key.indexOf(':') + 1)
    if (!rankByPlayer.has(name)) rankByPlayer.set(name, rank)
  }
  const perfs: Array<typeof schema.playerPerformances.$inferInsert> = []

  for (const f of fights) {
    const avoidList = AVOIDABLE_ABILITIES[f.name]
    const avoidFilter = avoidList?.length ? `ability.name in (${avoidList.map(quote).join(', ')})` : null
    const res = await wclQuery<any>(fightDetailsQuery(CAST_FILTER, avoidFilter), { code, fightIds: [f.id] })
    const r = res.reportData.report
    const durationSec = Math.max(1, Math.round((f.endTime - f.startTime) / 1000))
    const damage = new Map(entriesOf(r.damage).map(e => [e.id, e]))
    const healing = new Map(entriesOf(r.healing).map(e => [e.id, e]))
    const deaths = entriesOf(r.deaths)
    const combatants = new Map(((r.combatants?.data ?? []) as CombatantEvent[]).map(e => [e.sourceID, e]))
    const casts = (r.casts?.data ?? []) as CastEvent[]
    const avoidEntries = new Map(entriesOf(r.avoidable).map(e => [e.id, e]))
    const players = f.friendlyPlayers ?? []
    const avoidMedian = avoidFilter ? median(players.map(id => avoidEntries.get(id)?.total ?? 0)) : 0

    for (const pid of players) {
      const actor = actors.get(pid)
      if (!actor) continue
      const className = toClassFile(actor.subType)
      const rank = rankings[`${f.id}:${actor.name}`]
      const known = rank ?? rankByPlayer.get(actor.name)
      const role = roleFor(known?.role, className, known?.c.spec)
      const main = role === 'Healer' ? healing.get(pid) : damage.get(pid)
      const heal = healing.get(pid)
      const combatant = combatants.get(pid)
      const castNames = casts.filter(c => c.sourceID === pid).map(c => abilityName.get(c.abilityGameID) ?? '')
      const auraNames = (combatant?.auras ?? []).map(a => a.name ?? abilityName.get(a.ability) ?? '')
      const weapon = combatant?.gear ? Boolean(combatant.gear[MAIN_HAND_SLOT]?.temporaryEnchant) : null
      const consumables = checkConsumables(auraNames, castNames, weapon)
      // Esprit de redemption (pretre) : WCL compte une seconde mort, sans aucun evenement, quand l'esprit s'eteint
      const myDeaths = deaths.filter(d => d.id === pid).filter((d, i) => i === 0 || (d.events?.length ?? 0) > 0)
      const avoid = avoidEntries.get(pid)

      const details: PerfDetails = {
        kill: f.kill,
        durationSec,
        consumables,
        flask: hasElixirCoverage(consumables),
        food: consumables.food,
        cooldowns: cooldownUsage(className, castNames, durationSec),
        deathEvents: myDeaths.map(d => {
          const atSec = Math.max(0, ((d.timestamp ?? f.endTime) - f.startTime) / 1000)
          return { atSec: Math.round(atSec), pct: atSec / durationSec, ability: d.killingBlow?.name ?? d.events?.findLast(e => e.type === 'damage' && e.ability)?.ability?.name ?? 'Inconnu' }
        }),
        avoidable: avoidFilter ? { amount: avoid?.total ?? 0, raidMedian: avoidMedian, topAbility: avoid?.abilities?.sort((a, b) => b.total - a.total)[0]?.name ?? avoidList?.[0] } : undefined,
        // la table Healing de WCL n'a pas toujours de champ overheal (absent sur Forever) : inconnu plutot que 0 %
        overhealPercent: heal?.total && heal.overheal != null ? Math.round(100 * (heal.overheal ?? 0) / (heal.total + (heal.overheal ?? 0))) : null
      }
      perfs.push({
        reportCode: code, fightId: f.id, encounterName: f.name, characterName: actor.name, className,
        specName: known?.c.spec ?? null, role, metric: role === 'Healer' ? 'hps' : 'dps',
        amount: rank?.c.amount ?? (main?.total ? Math.round(main.total / durationSec) : null),
        parsePercent: rank?.c.rankPercent ?? null, ilvlParsePercent: rank?.c.bracketPercent ?? null,
        deaths: myDeaths.length,
        activePercent: main?.activeTime ? Math.min(100, Math.round(100 * main.activeTime / (f.endTime - f.startTime))) : null,
        details
      })
    }
  }

  await db.delete(schema.playerPerformances).where(eq(schema.playerPerformances.reportCode, code))
  await db.delete(schema.performanceAdvice).where(eq(schema.performanceAdvice.reportCode, code))
  if (perfs.length) await db.insert(schema.playerPerformances).values(perfs)
  const advice = generateAdvice(windowsFrom(perfs))
  if (advice.length) await db.insert(schema.performanceAdvice).values(advice.map(a => ({ ...a, reportCode: code })))
  return { fights: fights.length, perfs: perfs.length, advice: advice.length }
}

/** Importe les derniers rapports de la guilde, et re-synchronise ceux qui ont grandi (log en direct) */
export async function syncWcl(limit = 10) {
  const { wcl } = useRuntimeConfig()
  const db = useDb()
  // Rapports de la guilde, sinon ceux d'un uploadeur (logs non rattaches a une guilde sur WCL)
  const res = await wclQuery<any>(GUILD_REPORTS_QUERY, wcl.guildId ? { guildId: Number(wcl.guildId), limit } : { userId: Number(wcl.userId), limit })
  const done: string[] = []
  for (const r of res.reportData.reports.data as Array<{ code: string, startTime: number, endTime: number }>) {
    const known = await db.query.logReports.findFirst({ where: eq(schema.logReports.code, r.code) })
    // Upload rate (debut = fin, aucun combat) : rien a importer
    if (r.startTime < LOGS_SINCE.getTime() || r.endTime <= r.startTime) continue
    if (known?.endAt && known.endAt.getTime() >= r.endTime) continue
    await syncWclReport(r.code)
    done.push(r.code)
  }
  return done
}
